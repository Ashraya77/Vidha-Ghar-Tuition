"use client";
import { useState } from "react";
import { BookOpen, MapPin, GraduationCap, UsersRound, MessageCircle, Phone, Mail, Menu, X, ChevronDown, CalendarDays, House } from "lucide-react";
import Vacancies from "./Vacancies";

const wa = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g,"");
const phone = process.env.NEXT_PUBLIC_PHONE_NUMBER || "";
const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
const group = process.env.NEXT_PUBLIC_WHATSAPP_GROUP || "https://chat.whatsapp.com/BmXsFHu5haD79n80ZyOPwy";
const faqs = [
 {q:"How do I request a home tutor?",a:"Choose Find a tutor and tell us the grade, subject, area and preferred schedule. VidyaGhar can discuss your requirements and availability with you."},
 {q:"How can I apply for a tuition vacancy?",a:"Browse the vacancies, choose an opportunity that fits your skills and apply using your registered contact number. We can then discuss your qualifications, schedule and suitability."},
 {q:"Which areas do you serve?",a:"VidyaGhar is based in Pokhara. Tell us your neighborhood when you inquire so we can discuss whether tuition is available in your area."},
 {q:"How much does tuition cost?",a:"Fees depend on the grade, subjects, frequency, schedule and tutor. Contact us to discuss your specific needs."}
];
export default function Home() {
 const [menu,setMenu]=useState(false);
 const [faq,setFaq]=useState<number|null>(null);
 function start(kind:"parent"|"teacher") {
   window.location.assign(kind==="parent"?"/find-a-tutor/":"/become-a-tutor/");
 }
 return <>
 <header className="site-header">
  <div className="nav container">
   <a href="#top" className="brand" aria-label="VidyaGhar Pokhara home"><img src="/logo.jpeg" alt="" width="52" height="52"/><span>VidyaGhar<small>POKHARA</small></span></a>
   <button className="menu-toggle" aria-label={menu?"Close menu":"Open menu"} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
   <nav className={menu?"navlinks open":"navlinks"} aria-label="Main navigation">
    <a onClick={()=>setMenu(false)} href="#top">Home</a><a onClick={()=>setMenu(false)} href="#vacancies">Vacancies</a><a onClick={()=>setMenu(false)} href="#how">How it works</a><a onClick={()=>setMenu(false)} href="#about">About us</a>
    <button className="btn btn-green nav-cta" onClick={()=>start("parent")}>Find a Tutor</button>
   </nav>
  </div>
 </header>
 <main id="top">
 <section className="hero container">
  <div className="hero-content">
   <div className="hero-location"><MapPin size={16}/> Pokhara, Nepal</div>
   <h1>Better learning<br/>starts at <span>home.</span></h1>
   <p>Connecting families with tutors right here in Pokhara. Personalized learning, closer to home.</p>
   <div className="hero-actions"><button className="btn btn-green" onClick={()=>start("parent")}>Find a tutor</button><a className="btn btn-outline" href="#vacancies">Explore tutor vacancies</a></div>
   <div className="hero-note"><BookOpen size={19}/><span>Home tuition for school and college students.</span></div>
  </div>
  <div className="hero-visual">
    <img src="/hero.webp" alt="Illustrative scene of a tutor helping a student with their schoolwork" fetchPriority="high"/>
    <div className="photo-note"><span className="photo-icon"><House size={21}/></span><div><strong>Learn at your own pace.</strong><small>In the comfort of your home.</small></div></div>
  </div>
 </section>
 <section className="audience container" id="how">
   <div className="audience-card parent-card"><div className="audience-icon"><UsersRound size={26}/></div><div><h2>For parents</h2><p>Tell us what your child needs. We’ll help you explore suitable tuition options.</p><button className="text-link" onClick={()=>start("parent")}>Request a tutor</button></div></div>
   <div className="audience-card teacher-card"><div className="audience-icon"><GraduationCap size={28}/></div><div><h2>For tutors</h2><p>Find teaching opportunities that match your subjects, location and availability.</p><a className="text-link" href="#vacancies">View vacancies</a></div></div>
 </section>
 <Vacancies/>
 <section className="process container" id="about">
  <div className="process-intro"><div className="eyebrow">A human approach</div><h2>Learning is personal.<br/>So are we.</h2><p>VidyaGhar is a Pokhara-based tuition agency helping families and tutors connect. Our goal is to make the search for tuition simpler and more personal.</p><button className="btn btn-outline" onClick={()=>start("parent")}>Talk to us</button></div>
  <div className="steps">
   <div><span><MessageCircle size={23}/></span><section><h3>Tell us what you need</h3><p>Share your subject, grade, preferred location and schedule.</p></section></div>
   <div><span><UsersRound size={23}/></span><section><h3>Explore a suitable match</h3><p>We discuss available tuition options and what works for both sides.</p></section></div>
   <div><span><CalendarDays size={23}/></span><section><h3>Start learning</h3><p>Agree on the schedule, fees and expectations before starting tuition.</p></section></div>
  </div>
 </section>
 <section className="contact-section" id="contact">
  <div className="container contact-grid">
   <div className="contact-intro"><div className="eyebrow">Let's connect</div><h2>Every great lesson starts with a conversation.</h2><p>Looking for a tutor or interested in teaching? Tell us a little about yourself.</p>
    <div className="contact-methods"><span><MapPin size={21}/> Pokhara, Nepal</span>{phone&&<a href={"tel:"+phone}><Phone size={21}/>{phone}</a>}{wa&&<a href={"https://wa.me/"+wa} target="_blank" rel="noreferrer"><MessageCircle size={21}/> WhatsApp us</a>}{email&&<a href={"mailto:"+email}><Mail size={21}/>{email}</a>}{group&&<a className="whatsapp-group" href={group} target="_blank" rel="noreferrer"><MessageCircle size={21}/> Join our WhatsApp group</a>}</div>
   </div>
   <div className="contact-form"><h3>How can we help?</h3><p>Tell us your tuition requirements or register your teaching experience.</p><div className="contact-page-links"><a className="btn btn-green" href="/find-a-tutor/">Find a Tutor</a><a className="btn btn-outline" href="/become-a-tutor/">Become a Tutor</a></div></div>
  </div>
 </section>
 <section className="faq container"><div><div className="eyebrow">FAQs</div><h2>Common questions.</h2></div><div>{faqs.map((f,i)=><div className="faq-item" key={f.q}><button onClick={()=>setFaq(faq===i?null:i)} aria-expanded={faq===i}>{f.q}<ChevronDown size={20} className={faq===i?"rotated":""}/></button>{faq===i&&<p>{f.a}</p>}</div>)}</div></section>
 </main>
 <footer className="footer"><div className="container footer-inner"><a href="#top" className="brand footer-brand"><img src="/logo.jpeg" alt="" width="49" height="49"/><span>VidyaGhar<small>POKHARA</small></span></a><span>Connecting families and tutors in Pokhara.</span><div><a href="#vacancies">Vacancies</a><a href="#contact">Contact</a></div></div><div className="container copyright">© {new Date().getFullYear()} VidyaGhar Pokhara.</div></footer>
 </>;
}
