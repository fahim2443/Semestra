import SemesterPage from './ClientPage';
export async function generateStaticParams() { return [{ slug: '_', majorId: '_', semesterId: '_' }]; }
export default function Page() { return <SemesterPage />; }
