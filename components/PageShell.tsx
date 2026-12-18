import type { ReactNode } from 'react';
export default function PageShell({children}:{children:ReactNode}) {
  return <><header className="site-header"><div className="nav container form-nav">
    <a href="/" className="brand"><img src="/logo.jpeg" alt="" width="52" height="52"/><span>VidyaGhar<small>POKHARA</small></span></a>
    <nav aria-label="Main navigation"><a href="/#vacancies">Vacancies</a><a href="/find-a-tutor/">Find a Tutor</a><a href="/become-a-tutor/">Become a Tutor</a></nav>
  </div></header><main className="container form-page">{children}</main><footer className="footer"><div className="container">VidyaGhar Pokhara · <a href="/">Home</a></div></footer></>;
}
