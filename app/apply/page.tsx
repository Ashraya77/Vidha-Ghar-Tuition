import PageShell from '../../components/PageShell';
import AgencyForm from '../../components/AgencyForm';
export const metadata = {title:'Apply for a Vacancy | VidyaGhar Pokhara'};
export default function Page() { return <PageShell><h1>Apply for a Vacancy</h1><p className="form-intro">Enter your registered contact number so our team can match this application to your tutor registration.</p><AgencyForm kind="applications"/></PageShell>; }
