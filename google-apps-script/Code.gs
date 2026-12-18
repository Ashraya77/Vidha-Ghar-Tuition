const SCHEMA = {
  Parents: ['Parent ID','Full Name','Contact Number','Location','Class','Subjects','Number of Students','Tuition Time','Monthly Budget','Teacher Preference','Tuition Period','Status','Date'],
  Tutors: ['Tutor ID','Full Name','Contact Number','Gender','Location','Qualification','Experience','Subjects','Classes','Available Time','CV Link','Status'],
  Vacancies: ['Vacancy ID','Parent ID','Location','Class','Subjects','Number of Students','Tuition Time','Salary','Teacher Preference','Tuition Period','Status'],
  Applications: ['Application ID','Vacancy ID','Tutor ID','Status','Date'],
  Placements: ['Placement ID','Vacancy ID','Tutor ID','Tuition Fee','Tutor Salary','Commission','Payment Status','Start Date','Status'],
  Notifications: ['Vacancy ID','WhatsApp Message','Status','Date']
};
const STATES = {
  Parents: {Status:['Pending','Matched','Cancelled']}, Tutors: {Status:['Pending','Verified','Inactive']},
  Vacancies: {Status:['Pending','Open','Closed']}, Applications: {Status:['Pending','Accepted','Rejected']},
  Placements: {Status:['Active','Completed','Cancelled'], 'Payment Status':['Unpaid','Partial','Paid']},
  Notifications: {Status:['Ready','Posted']}
};
function config(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key) ||
    (key === 'SPREADSHEET_ID' ? '1w4qbwvrNL7H6SIt2hjUkyZYld6a1M-az6dLfzt39CFk' : '');
  if (!value) throw new Error('Missing configuration');
  return value;
}
function book() { return SpreadsheetApp.openById(config('SPREADSHEET_ID')); }
function sheet(name) {
  const tab = book().getSheetByName(name);
  if (!tab || JSON.stringify(tab.getRange(1,1,1,SCHEMA[name].length).getValues()[0]) !== JSON.stringify(SCHEMA[name])) throw new Error('Schema mismatch');
  return tab;
}
function rows(name) {
  const values = sheet(name).getDataRange().getValues();
  return values.slice(1).filter(row => row[0]).map(row => Object.fromEntries(SCHEMA[name].map((key,i)=>[key,row[i]])));
}
function safe(value) { return typeof value === 'string' && /^[\s]*[=+\-@]/.test(value) ? "'"+value : value; }
function append(name, record) {
  const tab = sheet(name);
  tab.getRange(tab.getLastRow()+1,1,1,SCHEMA[name].length).setValues([SCHEMA[name].map(key=>safe(record[key] === undefined ? '' : record[key]))]);
  SpreadsheetApp.flush();
}
function locked(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Busy');
  try { return fn(); } finally { lock.releaseLock(); }
}
function invalid(message, code) { const error = new Error(message); error.publicCode = code || 'VALIDATION'; throw error; }
function textField(data,key,optional) {
  const value = data[key];
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > 500) invalid('Please check '+key+'.');
  return value.trim();
}
function choice(data,key,choices) {
  const value = textField(data,key);
  if (!choices.includes(value)) invalid('Please check '+key+'.');
  return value;
}
function numberField(data,key,min,max) {
  const value = textField(data,key);
  if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value)<min || Number(value)>max) invalid('Please check '+key+'.');
  return Number(value);
}
function contact(value) {
  if (typeof value !== 'string' || !/^[+\d\s()-]{7,25}$/.test(value)) invalid('Enter a valid contact number.');
  let digits = value.replace(/\D/g,'');
  if (digits.startsWith('00')) digits=digits.slice(2);
  if (/^9\d{9}$/.test(digits)) digits='977'+digits;
  if (!/^\d{7,15}$/.test(digits)) invalid('Enter a valid contact number.');
  return digits;
}
function hash(value) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('').slice(0,24).toUpperCase(); }
function identifier(prefix,key) { return prefix+'-'+hash(key); }
function validate(kind,data) {
  if (!data || data.consent !== true) invalid('Consent to be contacted is required.');
  const out = {'Contact Number':contact(data['Contact Number'])};
  if (kind === 'applications') { out['Vacancy ID']=textField(data,'Vacancy ID'); return out; }
  ['Full Name','Location','Subjects'].forEach(key=>out[key]=textField(data,key));
  const classes=['Nursery','LKG','UKG',...Array.from({length:12},(_,i)=>String(i+1)),'Bachelor','Other'];
  if (kind === 'parents') {
    out.Class=choice(data,'Class',classes);
    out['Number of Students']=numberField(data,'Number of Students',1,10);
    if (!Number.isInteger(out['Number of Students'])) invalid('Select a whole number of students.');
    out['Tuition Time']=textField(data,'Tuition Time');
    out['Monthly Budget']=numberField(data,'Monthly Budget',0,1000000);
    out['Teacher Preference']=choice(data,'Teacher Preference',['Male','Female','No preference']);
    out['Tuition Period']=choice(data,'Tuition Period',['Short-term','Long-term','Exam preparation']);
  } else {
    out.Gender=choice(data,'Gender',['Male','Female','Other','Prefer not to say']);
    out.Qualification=choice(data,'Qualification',['Higher secondary','Bachelor studying','Bachelor completed','Master studying','Master completed','Other']);
    out.Experience=choice(data,'Experience',['New tutor','Less than 1 year','1–3 years','3–5 years','More than 5 years']);
    if (!Array.isArray(data.Classes) || !data.Classes.length || data.Classes.length>classes.length || data.Classes.some(c=>!classes.includes(c))) invalid('Select your classes.');
    out.Classes=[...new Set(data.Classes)].join(', ');
    out['Available Time']=textField(data,'Available Time');
    out['CV Link']=textField(data,'CV Link',true);
    if (out['CV Link'] && !/^https?:\/\/[^\s]+$/i.test(out['CV Link'])) invalid('Enter a valid CV URL.');
  }
  return out;
}
function ensureVacancy(parent) {
  const id=identifier('VG',parent['Parent ID']);
  if (!rows('Vacancies').some(v=>v['Vacancy ID']===id)) {
    const vacancy={'Vacancy ID':id,'Parent ID':parent['Parent ID'],Location:'',Salary:'',Status:'Pending'};
    ['Class','Subjects','Number of Students','Tuition Time','Teacher Preference','Tuition Period'].forEach(key=>vacancy[key]=parent[key]);
    append('Vacancies',vacancy);
  }
}
function processSubmission(kind,data,key) {
  if (!['parents','tutors','applications'].includes(kind)) invalid('Unknown operation.');
  if (typeof key !== 'string' || !/^[a-zA-Z0-9:_-]{8,150}$/.test(key)) invalid('Invalid request identifier.');
  const validated=validate(kind,data);
  return locked(()=>{
    if (kind==='parents') {
      const id=identifier('P',key+JSON.stringify(validated));
      const existing=rows('Parents').find(p=>p['Parent ID']===id || (Date.now()-new Date(p.Date).getTime()<86400000 && Object.keys(validated).every(k=>String(p[k])===String(safe(validated[k])))));
      const parent=existing || {...validated,'Parent ID':id,Status:'Pending',Date:new Date().toISOString()};
      if (!existing) append('Parents',parent);
      ensureVacancy(parent); // Repair a previous interrupted two-sheet write on retry.
    } else if (kind==='tutors') {
      if (!rows('Tutors').some(t=>contact(String(t['Contact Number']))===validated['Contact Number'])) append('Tutors',{...validated,'Tutor ID':identifier('T',validated['Contact Number']),Status:'Pending'});
    } else {
      const vacancy=rows('Vacancies').find(v=>v['Vacancy ID']===validated['Vacancy ID'] && publishable(v));
      if (!vacancy) invalid('This vacancy is no longer available.','VACANCY_CLOSED');
      const tutor=rows('Tutors').find(t=>contact(String(t['Contact Number']))===validated['Contact Number'] && ['Pending','Verified'].includes(t.Status));
      if (!tutor) invalid('Register as a tutor before applying, or contact the team if your registration is inactive.','REGISTRATION_REQUIRED');
      if (!rows('Applications').some(a=>a['Vacancy ID']===vacancy['Vacancy ID'] && a['Tutor ID']===tutor['Tutor ID'])) append('Applications',{'Application ID':identifier('A',vacancy['Vacancy ID']+tutor['Tutor ID']),'Vacancy ID':vacancy['Vacancy ID'],'Tutor ID':tutor['Tutor ID'],Status:'Pending',Date:new Date().toISOString()});
    }
    return {ok:true};
  });
}
function publishable(v) {
  const required=['Vacancy ID','Location','Class','Subjects','Number of Students','Tuition Time','Salary','Teacher Preference','Tuition Period'];
  return v.Status==='Open' && required.every(key=>v[key]!==undefined && String(v[key]).trim()!=='') &&
    Number.isFinite(Number(v.Salary)) && Number(v.Salary)>=0 &&
    Number.isInteger(Number(v['Number of Students'])) && Number(v['Number of Students'])>=1 &&
    ['Male','Female','No preference'].includes(v['Teacher Preference']) &&
    ['Short-term','Long-term','Exam preparation'].includes(v['Tuition Period']);
}
function publicVacancies() {
  const keys=['Vacancy ID','Location','Class','Subjects','Number of Students','Tuition Time','Salary','Teacher Preference','Tuition Period'];
  return rows('Vacancies').filter(publishable).map(v=>Object.fromEntries(keys.map(k=>[k,String(v[k])])));
}
function doPost(event) {
  let response;
  try {
    const request=JSON.parse(event.postData.contents);
    if (request.secret!==config('API_SECRET')) invalid('Unauthorized.','UNAUTHORIZED');
    response=request.action==='vacancies' ? {ok:true,vacancies:publicVacancies()} : processSubmission(request.action,request.data,request.requestId);
  } catch(error) {
    response={ok:false,code:error.publicCode || 'UNAVAILABLE',message:error.publicCode ? error.message : 'Service temporarily unavailable. Please retry shortly.'};
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(ContentService.MimeType.JSON);
}
function announcement(v) {
  return ['Home Tuition Vacancy — '+v['Vacancy ID'],'','Location: '+v.Location,'Class: '+v.Class,'Subjects: '+v.Subjects,'Students: '+v['Number of Students'],'Time: '+v['Tuition Time'],'Salary: Rs. '+Number(v.Salary).toLocaleString('en-US')+'/month','Teacher Preference: '+v['Teacher Preference'],'Tuition Period: '+v['Tuition Period'],'','Interested teachers can apply through VidyaGhar Pokhara using vacancy ID '+v['Vacancy ID']+'.',config('WEBSITE_URL').replace(/\/$/,'')+'/apply/?vacancy='+encodeURIComponent(v['Vacancy ID'])].join('\n');
}
function syncAnnouncements() {
  locked(()=>{
    const notifications=rows('Notifications');
    rows('Vacancies').filter(publishable).forEach(v=>{
      const existing=notifications.find(n=>n['Vacancy ID']===v['Vacancy ID']);
      const message=announcement(v);
      if (!existing) append('Notifications',{'Vacancy ID':v['Vacancy ID'],'WhatsApp Message':message,Status:'Ready',Date:new Date().toISOString()});
      else if (existing['WhatsApp Message']!==message) {
        const tab=sheet('Notifications');
        const index=tab.getDataRange().getValues().findIndex(row=>row[0]===v['Vacancy ID']);
        tab.getRange(index+1,2,1,3).setValues([[safe(message),'Ready',new Date().toISOString()]]);
      }
    });
  });
}
function managerEdit(event) {
  if (event.range.getSheet().getName()==='Vacancies' && event.range.getLastRow()>1) syncAnnouncements();
}
function formSubmission(event) {
  const tab=event.range.getSheet();
  const kind={'Raw_Parent_Responses':'parents','Raw_Tutor_Responses':'tutors'}[tab.getName()];
  if (!kind) return;
  const data={};
  Object.keys(event.namedValues).forEach(key=>data[key]=event.namedValues[key][0]);
  // Keep these Google Form question titles identical to the website field labels.
  data.consent=data['Consent']==='I agree to be contacted';
  if (kind==='tutors') data.Classes=(data.Classes || '').split(',').map(s=>s.trim());
  processSubmission(kind,data,'form:'+tab.getSheetId()+':'+event.range.getRow());
}
function setup() {
  const spreadsheet=book();
  Object.keys(SCHEMA).forEach(name=>{
    let tab=spreadsheet.getSheetByName(name);
    if (!tab) { tab=spreadsheet.insertSheet(name); tab.appendRow(SCHEMA[name]); }
    sheet(name); // Fail safely if existing headers differ.
    tab.setFrozenRows(1);
    Object.keys(STATES[name]).forEach(key=>{
      const rule=SpreadsheetApp.newDataValidation().requireValueInList(STATES[name][key],true).setAllowInvalid(false).build();
      tab.getRange(2,SCHEMA[name].indexOf(key)+1,Math.max(tab.getMaxRows()-1,1)).setDataValidation(rule);
    });
  });
}
function installTriggers() {
  const handlers=['formSubmission','managerEdit','syncAnnouncements'];
  ScriptApp.getProjectTriggers().filter(t=>handlers.includes(t.getHandlerFunction())).forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('formSubmission').forSpreadsheet(book()).onFormSubmit().create();
  ScriptApp.newTrigger('managerEdit').forSpreadsheet(book()).onEdit().create();
  ScriptApp.newTrigger('syncAnnouncements').timeBased().everyMinutes(5).create();
}
// Select a raw response row and run this after fixing a failed submission's values.
function retrySelectedResponse() {
  const range=SpreadsheetApp.getActiveRange();
  if (!range || range.getRow()<2) throw new Error('Select a response row');
  const tab=range.getSheet();
  const headers=tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  const values=tab.getRange(range.getRow(),1,1,headers.length).getDisplayValues()[0];
  formSubmission({range:range,namedValues:Object.fromEntries(headers.map((h,i)=>[h,[values[i]]]))});
}
