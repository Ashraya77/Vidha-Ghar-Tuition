import PageShell from '../../components/PageShell';
import AgencyForm from '../../components/AgencyForm';
export const metadata = {title:'Find a Tutor | VidyaGhar Pokhara'};
export default function Page() { return <PageShell><h1>Find a Tutor</h1><p className="form-intro">Tell us what your family needs. Our team will help you find a suitable tutor in Pokhara.</p><AgencyForm kind="parents"/></PageShell>; }
