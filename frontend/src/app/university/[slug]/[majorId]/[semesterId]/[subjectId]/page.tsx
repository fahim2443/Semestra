import SubjectPage from './ClientPage';
export async function generateStaticParams() { return [{ slug: '_', majorId: '_', semesterId: '_', subjectId: '_' }]; }
export default function Page() { return <SubjectPage />; }
