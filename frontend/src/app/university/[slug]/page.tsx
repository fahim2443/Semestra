import UniversityPage from './ClientPage';
export async function generateStaticParams() { return [{ slug: '_' }]; }
export default function Page() { return <UniversityPage />; }
