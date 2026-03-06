import MaterialDetailPage from './ClientPage';
export async function generateStaticParams() { return [{ slug: '_', majorId: '_', semesterId: '_', subjectId: '_', materialId: '_' }]; }
export default function Page() { return <MaterialDetailPage />; }
