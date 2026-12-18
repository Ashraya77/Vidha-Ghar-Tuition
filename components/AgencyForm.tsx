'use client';
import { useEffect, useRef, useState } from 'react';
import { parentFields, tutorFields, type Field } from '../lib/forms';
export default function AgencyForm({kind}:{kind:'parents'|'tutors'|'applications'}) {
  const [vacancy, setVacancy] = useState('');
  const [pending,setPending] = useState(false);
  const [success,setSuccess] = useState(false);
  const [error,setError] = useState('');
  const [registrationRequired,setRegistrationRequired] = useState(false);
  const requestId = useRef('');
  const startedAt = useRef(0);
  const busy = useRef(false);
  useEffect(()=>{
    startedAt.current=Date.now();
    const id=new URLSearchParams(window.location.search).get('vacancy') || '';
    setVacancy(id.slice(0,100));
    // Persist only the retry key, never personal form data.
    const storageKey='vidyaghar-'+kind+'-'+id;
    try { requestId.current=sessionStorage.getItem(storageKey) || crypto.randomUUID(); sessionStorage.setItem(storageKey,requestId.current); }
    catch { requestId.current=crypto.randomUUID(); }
  },[kind]);
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current=true; setPending(true); setError(''); setRegistrationRequired(false);
    const form=new FormData(event.currentTarget);
    if (kind==='tutors' && !form.getAll('Classes').length) {
      setError('Select at least one class you can teach.');
      busy.current=false; setPending(false); return;
    }
    const data:Record<string,unknown>=Object.fromEntries(form.entries());
    data.consent=form.get('consent')==='on';
    if (kind==='tutors') data.Classes=form.getAll('Classes');
    const website=form.get('website'); delete data.website;
    try {
      const response=await fetch('/api/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,requestId:requestId.current,startedAt:startedAt.current,website}),signal:AbortSignal.timeout(30000)});
      const result=await response.json();
      if (!response.ok || result.ok!==true) {
        setRegistrationRequired(result.code==='REGISTRATION_REQUIRED');
        throw new Error(result.message || 'We could not confirm your submission. Please try again.');
      }
      setSuccess(true);
      try { sessionStorage.removeItem('vidyaghar-'+kind+'-'+vacancy); } catch { /* Storage is optional. */ }
    } catch (cause) {
      setError(cause instanceof Error && cause.name!=='TimeoutError' && cause.name!=='SyntaxError' ? cause.message : 'We could not confirm your submission. Please retry using this form.');
    } finally { busy.current=false; setPending(false); }
  }
  if(success) return <section className="submission-result" role="status"><h2>{kind==='parents'?'Your tutor request has been received.':kind==='tutors'?'Your registration has been received.':'Your application has been received.'}</h2><p>{kind==='parents'?'Our team will contact you to discuss your requirements and a suitable tutor.':kind==='tutors'?'Our team will review your registration and contact you about suitable opportunities.':'Our team will review your application and contact you if there is a suitable match.'}</p>{kind==='tutors'&&vacancy?<a className="btn btn-green" href={'/apply/?vacancy='+encodeURIComponent(vacancy)}>Continue application for {vacancy}</a>:<a className="btn btn-outline" href="/#vacancies">Browse vacancies</a>}</section>;
  const fields:Field[]=kind==='parents'?parentFields:kind==='tutors'?tutorFields:[{name:'Contact Number',type:'tel',autocomplete:'tel',placeholder:'Your registered contact number'}];
  return <form className="agency-form" onSubmit={submit}>
    {kind==='applications'&&<label className="application-id">Vacancy ID<input name="Vacancy ID" required maxLength={100} value={vacancy} onChange={event=>setVacancy(event.target.value)}/></label>}
    <fieldset disabled={pending} className="form-fields"><legend className="sr-only">{kind==='parents'?'Tuition requirements':kind==='tutors'?'Tutor details':'Application details'}</legend>
      {fields.map(field=>field.type==='checkboxes'?<fieldset className="class-options full" key={field.name}><legend>Classes you can teach</legend><div>{field.options?.map(option=><label key={option}><input type="checkbox" name="Classes" value={option}/>{option}</label>)}</div></fieldset>:<label key={field.name}>{field.name==='Monthly Budget'?'Monthly Budget (NPR)':field.name}{field.optional?' (optional)':''}
        {field.options?<select name={field.name} required defaultValue=""><option value="" disabled>Select an option</option>{field.options.map(option=><option key={option}>{option}</option>)}</select>:<input name={field.name} type={field.type || 'text'} required={!field.optional} autoComplete={field.autocomplete} maxLength={500} min={field.type==='number'?0:undefined} max={field.type==='number'?1000000:undefined} step={field.type==='number'?'0.01':undefined} placeholder={field.placeholder}/>}
      </label>)}
      <div className="honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
      <p className="full form-privacy">Your details are stored privately for VidyaGhar’s managers to arrange tuition and contact you. We publish only reviewed tuition requirements and a general location.</p>
      <label className="consent full"><input type="checkbox" name="consent" required/>I agree to be contacted by VidyaGhar Pokhara about tuition opportunities.</label>
      <button className="btn btn-green full" type="submit">{pending?'Submitting…':kind==='parents'?'Request a tutor':kind==='tutors'?'Register as a tutor':'Submit application'}</button>
    </fieldset>
    {error&&<p className="form-error" role="alert">{error}</p>}
    {(kind==='applications'||registrationRequired)&&<p className="registration-link">New to VidyaGhar? <a href={'/become-a-tutor/?vacancy='+encodeURIComponent(vacancy)}>Register as a tutor</a>, then return to apply.</p>}
  </form>;
}
