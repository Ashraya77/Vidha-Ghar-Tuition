import PageShell from '../../components/PageShell';
import AgencyForm from '../../components/AgencyForm';
export const metadata = {title:'Become a Tutor | VidyaGhar Pokhara'};
export default function Page() { return <PageShell><h1>Become a Tutor</h1><p className="form-intro">Share your subjects and availability. Use the same contact number when applying for vacancies.</p><AgencyForm kind="tutors"/></PageShell>; }
