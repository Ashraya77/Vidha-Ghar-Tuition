import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createApiHandler } from '../scripts/dev-server.mjs';
const handle = await createApiHandler({ API_SECRET: 'synthetic-test-secret', APPS_SCRIPT_URL: 'https://script.google.com/macros/s/test/exec' });
const originalFetch = globalThis.fetch;
const calls = [];
globalThis.fetch = async (url, options) => {
  calls.push(JSON.parse(options.body));
  return Response.json(calls.at(-1).action === 'vacancies' ? {ok:true,vacancies:[]} : {ok:true});
};
async function invoke(path, method = 'GET', payload) {
  const req = Readable.from(payload ? [Buffer.from(JSON.stringify(payload))] : []);
  req.url = path;
  req.method = method;
  req.headers = { host:'localhost:3000', origin:'http://localhost:3000', 'content-type':'application/json' };
  let status;
  let body;
  await handle(req, { writeHead(code) { status=code; }, end(value) { body=JSON.parse(value.toString()); } });
  return {status,body};
}
try {
  const payload = {data:{consent:true},requestId:'synthetic-request',startedAt:Date.now()-5000,website:''};
  for (const path of ['/api/parents','/api/parents/','/api/tutors','/api/applications/']) {
    assert.deepEqual(await invoke(path,'POST',payload),{status:200,body:{ok:true}});
  }
  assert.deepEqual(await invoke('/api/vacancies'),{status:200,body:{ok:true,vacancies:[]}});
  assert.equal(calls[0].secret,'synthetic-test-secret');
  assert.equal(calls[0].action,'parents');
  assert.equal((await invoke('/api/unknown')).status,404);
  globalThis.fetch = async () => { throw new Error('Simulated network failure'); };
  const failed = await invoke('/api/parents','POST',payload);
  assert.equal(failed.status,503); assert.equal(failed.body.ok,false);
  console.log('Local development API tests passed for all routes, trailing slashes and network failures.');
} finally { globalThis.fetch=originalFetch; }


// Next's config reload must retain the mode captured when .dev.vars was loaded.
const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
const { tmpdir } = await import('node:os');
const { join } = await import('node:path');
const { default: nextEnv } = await import('@next/env');
const { loadDevelopmentEnvironment, loadApiEnvironment } = await import('../scripts/dev-server.mjs');
const originalDirectory = process.cwd();
const directory = mkdtempSync(join(tmpdir(), 'vidyaghar-dev-env-'));
try {
  process.chdir(directory);
  delete process.env.NODE_ENV;
  writeFileSync('.dev.vars', 'DEV_TEST_VALUE=synthetic');
  loadDevelopmentEnvironment();
  // NextCustomServer.prepare sets this before its first config load.
  process.env.__NEXT_DEV_SERVER = '1';
  nextEnv.loadEnvConfig(directory, true);
  loadApiEnvironment();
  assert.equal(process.env.DEV_TEST_VALUE, 'synthetic');
  nextEnv.loadEnvConfig(directory, true, console, true);
  assert.equal(process.env.NODE_ENV, 'development');
  assert.equal(process.env.__NEXT_DEV_SERVER, '1');
  console.log('Next development-server flag survives API environment loading and configuration reload.');
} finally {
  process.chdir(originalDirectory);
  rmSync(directory, { recursive: true, force: true });
}
