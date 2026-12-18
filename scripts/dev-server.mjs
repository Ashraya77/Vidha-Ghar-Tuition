import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import nextEnv from '@next/env';
import ts from 'typescript';

function limiter(limit) {
  let windowStart = Date.now();
  let count = 0;
  return { async limit() {
    if (Date.now() - windowStart >= 60000) { windowStart = Date.now(); count = 0; }
    count += 1;
    return { success: count <= limit };
  } };
}

export async function createApiHandler(settings) {
  const source = readFileSync(new URL('../cloudflare/worker.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
  const env = {
    ...settings,
    READ_LIMITER: limiter(30),
    WRITE_LIMITER: limiter(6),
  };
  return async function handleApi(req, res) {
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      }
      const options = { method: req.method, headers };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        options.body = Readable.toWeb(req);
        options.duplex = 'half';
      }
      const request = new Request(new URL(req.url, 'http://' + req.headers.host), options);
      const response = await worker.fetch(request, env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: false, message: 'Local API unavailable. Please restart the development server.' }));
    }
  };
}

export function loadDevelopmentEnvironment() {
  process.env.NODE_ENV = 'development';
}

export function loadApiEnvironment() {
  // Load Worker settings after Next initializes its development environment snapshot.
  if (existsSync('.dev.vars')) {
    nextEnv.processEnv(
      [{ path: '.dev.vars', contents: readFileSync('.dev.vars', 'utf8'), env: {} }],
      process.cwd(), console, true
    );
  }
}

async function main() {
  loadDevelopmentEnvironment();
  const { default: next } = await import('next');
  const port = Number(process.env.PORT || 3000);
  const app = next({ dev: true, hostname: 'localhost', port });
  const handleNext = app.getRequestHandler();
  await app.prepare();
  loadApiEnvironment();
  const settings = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')).vars;
  const handleApi = await createApiHandler({
    APPS_SCRIPT_URL: process.env.APPS_SCRIPT_URL || settings.APPS_SCRIPT_URL,
    API_SECRET: process.env.API_SECRET,
  });
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/api/')) void handleApi(req, res);
    else void handleNext(req, res);
  });
  server.on('error', () => {
    console.error('Unable to start development server. Check that the port is available.');
    process.exit(1);
  });
  server.listen(port, () => console.log('VidyaGhar development server ready at http://localhost:' + port));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error('Unable to initialize development server. Check local configuration.'); process.exit(1); });
}
