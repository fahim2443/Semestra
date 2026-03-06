import PublicProfilePage from './ClientPage';
export async function generateStaticParams() { return [{ userId: '_' }]; }
export default function Page() { return <PublicProfilePage />; }
