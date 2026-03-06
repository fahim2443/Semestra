import MajorPage from './ClientPage';
export async function generateStaticParams() { return [{ slug: '_', majorId: '_' }]; }
export default function Page() { return <MajorPage />; }
