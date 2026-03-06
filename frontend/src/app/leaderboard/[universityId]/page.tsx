import LeaderboardPage from './ClientPage';
export async function generateStaticParams() { return [{ universityId: '_' }]; }
export default function Page() { return <LeaderboardPage />; }
