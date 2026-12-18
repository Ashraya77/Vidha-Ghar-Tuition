interface RateLimiter { limit(options: { key: string }): Promise<{ success: boolean }> }
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  READ_LIMITER: RateLimiter;
  WRITE_LIMITER: RateLimiter;
  APPS_SCRIPT_URL: string;
  API_SECRET: string;
}
const publicFields = ['Vacancy ID','Location','Class','Subjects','Number of Students','Tuition Time','Salary','Teacher Preference','Tuition Period'];
function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const action = url.pathname.slice(5).replace(/\/$/, '');
    const reading = action === 'vacancies';
    if (!['vacancies','parents','tutors','applications'].includes(action)) return json({ok:false,message:'Not found.'},404);
    if (request.method !== (reading ? 'GET' : 'POST')) return json({ok:false,message:'Method not allowed.'},405);
    try {
      if (!env.API_SECRET || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.APPS_SCRIPT_URL || '')) throw new Error('Configuration');
      if (!reading && request.headers.get('Origin') !== url.origin) return json({ok:false,message:'Please submit from the website.'},403);
      const limiter = reading ? env.READ_LIMITER : env.WRITE_LIMITER;
      if (!(await limiter.limit({key:request.headers.get('CF-Connecting-IP') || 'local'})).success) return json({ok:false,message:'Too many requests. Please wait a minute and retry.'},429);
      let payload: Record<string, unknown> = {};
      if (!reading) {
        if (!request.headers.get('Content-Type')?.includes('application/json')) return json({ok:false,message:'Expected JSON.'},415);
        // Stream with a byte cap, including clients without a Content-Length header.
        const reader = request.body?.getReader();
        if (!reader) return json({ok:false,message:'Missing form.'},400);
        let body = '';
        let size = 0;
        const decoder = new TextDecoder();
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > 12000) { await reader.cancel(); return json({ok:false,message:'Form is too large.'},413); }
          body += decoder.decode(chunk.value, {stream:true});
        }
        body += decoder.decode();
        try { payload = JSON.parse(body); } catch { return json({ok:false,message:'Invalid form.'},400); }
        if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object' || typeof payload.requestId !== 'string' || !/^[\w-]{8,100}$/.test(payload.requestId)) return json({ok:false,message:'Invalid form.'},400);
        if (payload.website || typeof payload.startedAt !== 'number' || Date.now()-payload.startedAt < 1500) return json({ok:false,message:'Please review your form and try again.'},400);
      }
      const upstream = await fetch(env.APPS_SCRIPT_URL, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,secret:env.API_SECRET,data:payload.data,requestId:payload.requestId}),
        redirect:'follow', signal:AbortSignal.timeout(25000)
      });
      if (!upstream.ok) throw new Error('Upstream');
      const result = await upstream.json() as {ok?:boolean; code?:string; message?:string; vacancies?:Record<string,unknown>[]};
      if (result.ok !== true) {
        const errors: Record<string, [number, string]> = {
          VALIDATION:[400,'Please check all required fields and your contact number.'],
          VACANCY_CLOSED:[409,'This vacancy is no longer available. Please browse the current vacancies.'],
          REGISTRATION_REQUIRED:[409,'Please register as a tutor first. If already registered, contact the team about your registration.']
        };
        const [status,message] = errors[result.code || ''] || [503,'We could not confirm your submission. Please retry shortly using this form.'];
        return json({ok:false,code:(result.code || "") in errors ? result.code : 'UNAVAILABLE',message},status);
      }
      if (reading) {
        if (!Array.isArray(result.vacancies)) throw new Error('Invalid response');
        return json({ok:true,vacancies:result.vacancies.map(v=>Object.fromEntries(publicFields.map(key=>[key,String(v[key] ?? '')])))});
      }
      return json({ok:true});
    } catch {
      return json({ok:false,message:reading ? 'Vacancies are temporarily unavailable. Please retry shortly.' : 'We could not confirm your submission. Please retry shortly using this form.'},503);
    }
  }
};
