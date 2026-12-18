'use client';
import { useEffect, useState } from 'react';
import { preferences, type Vacancy } from '../lib/forms';
export default function Vacancies() {
  const [vacancies,setVacancies]=useState<Vacancy[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [location,setLocation]=useState('');
  const [subject,setSubject]=useState('');
  const [grade,setGrade]=useState('');
  const [preference,setPreference]=useState('');
  useEffect(()=>{
    let active=true;
    let controller:AbortController;
    async function refresh() {
      controller?.abort();
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),30000);
      try {
        const response=await fetch('/api/vacancies',{cache:'no-store',signal:controller.signal});
        const result=await response.json();
        if (!response.ok || result.ok!==true || !Array.isArray(result.vacancies)) throw new Error('Unavailable');
        if(active) { setVacancies(result.vacancies); setError(''); }
      } catch { if(active) { setVacancies([]); setError('Vacancies are temporarily unavailable. Please try again shortly.'); } }
      finally { clearTimeout(timeout); if(active) setLoading(false); }
    }
    setLoading(true); void refresh();
    const interval=setInterval(()=>{if(!document.hidden) void refresh();},60000);
    const focus=()=>{void refresh();};
    window.addEventListener('focus',focus);
    return ()=>{active=false;controller?.abort();clearInterval(interval);window.removeEventListener('focus',focus);};
  },[attempt]);
  const filtered=vacancies.filter(v=>v.Location.toLowerCase().includes(location.trim().toLowerCase())&&v.Subjects.toLowerCase().includes(subject.trim().toLowerCase())&&(!grade||v.Class===grade)&&(!preference||v['Teacher Preference']===preference));
  return <section className="vacancy-section" id="vacancies"><div className="container">
    <div className="section-head"><div><div className="eyebrow">For teachers</div><h2>Find your next teaching role.</h2><p>Explore tuition opportunities in Pokhara.</p></div><a className="btn btn-outline" href="/become-a-tutor/">Become a Tutor</a></div>
    <div className="vacancy-filters">
      <label>Location<input placeholder="Search area" value={location} onChange={e=>setLocation(e.target.value)}/></label>
      <label>Subject<input placeholder="Search subject" value={subject} onChange={e=>setSubject(e.target.value)}/></label>
      <label>Class<select value={grade} onChange={e=>setGrade(e.target.value)}><option value="">All classes</option>{[...new Set(vacancies.map(v=>v.Class))].map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Teacher preference<select value={preference} onChange={e=>setPreference(e.target.value)}><option value="">All preferences</option>{preferences.map(p=><option key={p}>{p}</option>)}</select></label>
    </div>
    {loading?<p role="status" className="empty">Loading vacancies…</p>:error?<div className="empty" role="alert"><p>{error}</p><button className="btn btn-outline" onClick={()=>setAttempt(attempt+1)}>Try again</button></div>:filtered.length?<div className="vacancy-grid">{filtered.map(v=><article className="vacancy-card" key={v['Vacancy ID']}>
      <div className="vacancy-top"><strong className="vacancy-id">{v['Vacancy ID']}</strong><span className="status">Open</span></div>
      <h3>{v.Subjects}</h3><p className="vacancy-location">{v.Location}</p>
      <dl className="vacancy-facts">{(['Class','Number of Students','Tuition Time','Salary','Teacher Preference','Tuition Period'] as const).map(key=><div key={key}><dt>{key==='Salary'?'Monthly Salary':key}</dt><dd>{key==='Salary'?'Rs. '+Number(v[key]).toLocaleString('en-NP'):v[key]}</dd></div>)}</dl>
      <a className="btn btn-green vacancy-apply" href={'/apply/?vacancy='+encodeURIComponent(v['Vacancy ID'])} aria-label={'Apply for '+v['Vacancy ID']}>Apply</a>
    </article>)}</div>:<div className="empty"><h3>{vacancies.length?'No matching vacancies':'No open vacancies right now'}</h3><p>{vacancies.length?'Try another area, subject, class or preference.':'Register as a tutor so our team can contact you about suitable opportunities.'}</p>{vacancies.length?<button className="btn btn-outline" onClick={()=>{setLocation('');setSubject('');setGrade('');setPreference('');}}>Clear filters</button>:<a className="btn btn-outline" href="/become-a-tutor/">Become a Tutor</a>}</div>}
  </div></section>;
}
