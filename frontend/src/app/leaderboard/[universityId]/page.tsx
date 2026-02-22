'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Trophy, Medal, TrendingUp } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export default function LeaderboardPage() {
  const params = useParams<{ universityId: string }>();
  const [leaders, setLeaders] = useState<any[]>([]);
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const lb = await api.leaderboard.get(params.universityId);
        setLeaders(lb.leaderboard || []);
        setUniversity(lb.university || null);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [params.universityId]);

  const getMedalColor = (rank: number) => {
    if (rank === 1) return 'text-yellow-500';
    if (rank === 2) return 'text-gray-400 dark:text-surface-500';
    if (rank === 3) return 'text-amber-700 dark:text-amber-500';
    return 'text-gray-300 dark:text-surface-600';
  };

  if (loading) return <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />)}</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Trophy className="h-7 w-7 text-yellow-500" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Top Contributors</h1>
          {university && <p className="text-gray-500 dark:text-surface-400">{university.name}</p>}
        </div>
      </div>

      {leaders.length === 0 ? (
        <div className="text-center py-20 text-gray-400 dark:text-surface-500">No contributors yet. Be the first!</div>
      ) : (
        <div className="space-y-2">
          {/* Top 3 Hero */}
          {leaders.length >= 3 && (
            <div className="grid grid-cols-3 gap-4 mb-6">
              {[leaders[1], leaders[0], leaders[2]].map((u, idx) => {
                const rank = idx === 0 ? 2 : idx === 1 ? 1 : 3;
                return (
                  <div key={u.id} className={`card text-center ${rank === 1 ? 'ring-2 ring-yellow-400 bg-yellow-50 scale-105 dark:ring-yellow-600 dark:bg-yellow-950/50' : ''}`}>
                    <div className="relative inline-block mx-auto mb-2">
                      <div className={`h-14 w-14 rounded-full flex items-center justify-center text-xl font-bold mx-auto ${
                        rank === 1 ? 'bg-yellow-200 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                        rank === 2 ? 'bg-gray-200 text-gray-700 dark:bg-surface-700 dark:text-surface-300' :
                        'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300'
                      }`}>
                        {u.displayName.charAt(0).toUpperCase()}
                      </div>
                      <Medal className={`absolute -top-1 -right-1 h-5 w-5 ${getMedalColor(rank)}`} />
                    </div>
                    <Link href={`/profile/${u.id}`} className="font-semibold text-gray-900 hover:text-brand-600 transition-colors flex items-center justify-center gap-1 dark:text-surface-50 dark:hover:text-brand-400">
                      {u.displayName}
                    </Link>
                    <div className="text-xs text-gray-400 dark:text-surface-500 mt-0.5">{u.email}</div>
                    <div className="text-lg font-bold text-brand-600 dark:text-brand-400 mt-2 flex items-center justify-center gap-1">
                      <TrendingUp className="h-4 w-4" /> {u.contributionScore}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Rest of the list */}
          {leaders.map((u: any, idx: number) => (
            <div key={u.id} className="card flex items-center gap-4 py-3">
              <div className={`w-8 text-center font-bold text-lg ${getMedalColor(idx + 1)}`}>
                {idx < 3 ? <Medal className={`h-5 w-5 mx-auto ${getMedalColor(idx + 1)}`} /> : idx + 1}
              </div>
              <div className="h-10 w-10 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-brand-700 dark:text-brand-300 font-bold text-sm flex-shrink-0">
                {u.displayName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <Link href={`/profile/${u.id}`} className="font-semibold text-gray-900 hover:text-brand-600 transition-colors truncate dark:text-surface-50 dark:hover:text-brand-400">{u.displayName}</Link>
                </div>
                <div className="text-xs text-gray-400 dark:text-surface-500">{u.email}</div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="font-bold text-brand-600 dark:text-brand-400">{u.contributionScore}</div>
                <div className="text-xs text-gray-400 dark:text-surface-500">score</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
