import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';
const tables = {};
let failVacancy = false;
let lockHeld = false;
const properties = {SPREADSHEET_ID:'test',API_SECRET:'test-secret',WEBSITE_URL:'https://example.org'};
const context = vm.createContext({
  Date, console,
  PropertiesService:{getScriptProperties:()=>({getProperty:key=>properties[key]})},
  Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,value)=>[...crypto.createHash('sha256').update(value).digest()]},
  LockService:{getScriptLock:()=>({tryLock:()=>{if(lockHeld)return false;lockHeld=true;return true;},releaseLock:()=>{lockHeld=false;}})},
  SpreadsheetApp:{openById:()=>({getSheetByName:name=>{
    if (!tables[name]) return null;
    return {
      getRange:(row,col,height=1,width=1)=>({
        getValues:()=>tables[name].slice(row-1,row-1+height).map(r=>r.slice(col-1,col-1+width)),
        setValues:values=>{
          if(name==='Vacancies'&&failVacancy){failVacancy=false;throw Error('Simulated service failure');}
          values.forEach((values,i)=>{tables[name][row-1+i] ||= [];values.forEach((v,j)=>tables[name][row-1+i][col-1+j]=v);});
        }
      }),getDataRange:()=>({getValues:()=>tables[name]}),getLastRow:()=>tables[name].length
    };
  }}),flush:()=>{}},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})}
});
vm.runInContext(fs.readFileSync('google-apps-script/Code.gs','utf8'),context);
const schema=vm.runInContext('SCHEMA',context);
for(const [name,headers] of Object.entries(schema)) tables[name]=[[...headers]];
const parent={consent:true,'Full Name':'Test Parent','Contact Number':'9841234567',Location:'Private house address',Class:'6',Subjects:'Mathematics','Number of Students':'1','Tuition Time':'5:00 PM – 6:30 PM','Monthly Budget':'10000','Teacher Preference':'Female','Tuition Period':'Long-term'};
const tutor={consent:true,'Full Name':'Test Tutor','Contact Number':'+977 9847654321',Gender:'Female',Location:'Pokhara',Qualification:'Bachelor completed',Experience:'1–3 years',Subjects:'Mathematics',Classes:['6','7'],'Available Time':'5 PM – 7 PM','CV Link':''};
const submit=(action,data,requestId='request-1234')=>context.doPost({postData:{contents:JSON.stringify({secret:'test-secret',action,data,requestId})}});
assert.equal(submit('parents',parent).ok,true);
assert.equal(tables.Parents.length,2); assert.equal(tables.Vacancies.length,2);
assert.equal(context.rows('Vacancies')[0].Status,'Pending'); assert.equal(context.rows('Vacancies')[0].Location,''); assert.equal(context.publicVacancies().length,0);
submit('parents',parent); submit('parents',parent,'another-request'); assert.equal(tables.Parents.length,2);
failVacancy=true;
assert.equal(submit('parents',{...parent,'Full Name':'Another parent'},'partial-request').ok,false);
assert.equal(tables.Parents.length,3);
assert.equal(submit('parents',{...parent,'Full Name':'Another parent'},'partial-request').ok,true);
assert.equal(tables.Parents.length,3); assert.equal(tables.Vacancies.length,3);
assert.equal(submit('tutors',tutor).ok,true); submit('tutors',{...tutor,'Contact Number':'9847654321'});
assert.equal(tables.Tutors.length,2);
const vacancyRow=tables.Vacancies[1];
vacancyRow[schema.Vacancies.indexOf('Location')]='Birauta-17, Pokhara';
vacancyRow[schema.Vacancies.indexOf('Salary')]=7500;
vacancyRow[schema.Vacancies.indexOf('Status')]='Open';
context.syncAnnouncements(); context.syncAnnouncements();
assert.equal(tables.Notifications.length,2); assert.match(tables.Notifications[1][1],/7,500/); assert.match(tables.Notifications[1][1],/https:\/\/example.org\/apply/);
const publicData=context.publicVacancies(); assert.equal(publicData.length,1);
assert.equal('Parent ID' in publicData[0],false); assert.doesNotMatch(JSON.stringify(publicData),/9841234567|Private house|Monthly Budget|Commission|10000/);
const application={consent:true,'Contact Number':'9847654321','Vacancy ID':vacancyRow[0]};
assert.equal(submit('applications',application).ok,true); submit('applications',application,'repeat-application'); assert.equal(tables.Applications.length,2);
assert.equal(submit('applications',{...application,'Contact Number':'9840000000'}).code,'REGISTRATION_REQUIRED');
vacancyRow[schema.Vacancies.indexOf('Status')]='Closed'; assert.equal(context.publicVacancies().length,0); assert.equal(submit('applications',application).code,'VACANCY_CLOSED');
assert.equal(submit('parents',{...parent,consent:false}).code,'VALIDATION');
assert.equal(submit('parents',{...parent,'Number of Students':'1.5'}).ok,false);
assert.equal(context.safe(' =IMPORTXML("evil")'),'\' =IMPORTXML("evil")');
assert.equal(context.doPost({postData:{contents:JSON.stringify({secret:'wrong',action:'vacancies'})}}).code,'UNAUTHORIZED');
lockHeld=true; assert.equal(submit('tutors',tutor).ok,false); lockHeld=false;
// Google Forms and web use the same validated processing function.
context.formSubmission({range:{getSheet:()=>({getName:()=> 'Raw_Tutor_Responses',getSheetId:()=>42}),getRow:()=>2},namedValues:Object.fromEntries(Object.entries({...tutor,consent:undefined,Classes:'6, 7',Consent:'I agree to be contacted'}).filter(([k])=>k!=='consent').map(([k,v])=>[k,[v]]))});
assert.equal(tables.Tutors.length,2);
console.log('Apps Script workflow tests passed, including partial-write repair and privacy projection.');
const compiled=ts.transpileModule(fs.readFileSync('cloudflare/worker.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const originalFetch=globalThis.fetch;
const env={ASSETS:{fetch:()=>new Response('asset')},API_SECRET:'test-secret',APPS_SCRIPT_URL:'https://script.google.com/macros/s/test/exec',READ_LIMITER:{limit:async()=>({success:true})},WRITE_LIMITER:{limit:async()=>({success:true})}};
const request=(path,body)=>new Request('https://example.org/api/'+path,body?{method:'POST',headers:{Origin:'https://example.org','Content-Type':'application/json'},body:JSON.stringify(body)}:{});
const body={data:parent,requestId:'test-request',startedAt:Date.now()-5000,website:''};
try {
  globalThis.fetch=async(url,options)=>{const result=context.doPost({postData:{contents:options.body}});return Response.json(result);};
  assert.equal((await worker.fetch(request('parents',body),env)).status,200);
  assert.equal((await worker.fetch(request('parents',{...body,website:'spam'}),env)).status,400);
  assert.equal((await worker.fetch(request('parents',body),{...env,WRITE_LIMITER:{limit:async()=>({success:false})}})).status,429);
  assert.equal((await worker.fetch(new Request('https://example.org/api/parents',{method:'POST',headers:{Origin:'https://evil.example'}}),env)).status,403);
  globalThis.fetch=async()=>Response.json({ok:true,vacancies:[{...publicData[0],'Parent ID':'SECRET','Contact Number':'PRIVATE'}]});
  const result=await (await worker.fetch(request('vacancies'),env)).json(); assert.doesNotMatch(JSON.stringify(result),/SECRET|PRIVATE/);
  globalThis.fetch=async()=>new Response('Quota exceeded',{status:429}); assert.equal((await worker.fetch(request('parents',body),env)).status,503);
  globalThis.fetch=async()=>Response.json({ok:false,code:'UNAVAILABLE',message:'private upstream information'}); assert.doesNotMatch(await (await worker.fetch(request('parents',body),env)).text(),/private upstream/);
  console.log('Worker tests passed for authentication boundary, rate limiting, spam rejection, response filtering and upstream failures.');
} finally { globalThis.fetch=originalFetch; }
