'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { University, Material } from '@/types';
import {
  BookOpen, Users, FolderTree, ArrowRight, Search,
  Trophy, Upload, Clock, TrendingUp, FileText, Star,
  GraduationCap, Building2, Shield
} from 'lucide-react';
import MajorSelectBanner from '@/components/MajorSelectBanner';
import Loading from '@/components/ui/circle-unique-load';
import { ShimmerLink } from '@/components/ui/shimmer-button';
import { BackgroundPaths } from '@/components/ui/background-paths';

// ─── Landing page for guests ───────────────────────────────────────────────────

function GuestHome() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.universities.list()
      .then(setUniversities)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      {/* Hero */}
      <BackgroundPaths
        title="Semestra"
        subtitle="Access lecture notes, question papers, assignments, and more — organized by university, major, semester, and subject."
        ctaText="Get Started"
        ctaHref="/auth/register"
        secondaryText="Browse Materials"
        secondaryHref="/search"
      />

      <div className="space-y-12">
      {/* Universities */}
      <section>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-surface-100 mb-6">Universities</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="card animate-pulse">
                <div className="h-5 w-2/3 bg-surface-200 rounded mb-3" />
                <div className="h-4 w-1/2 bg-surface-100 rounded" />
              </div>
            ))}
          </div>
        ) : universities.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-gray-500 dark:text-surface-400">No universities registered yet.</p>
            <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">Contact admin to register your university.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {universities.map(uni => (
              <Link key={uni.id} href={`/university/${uni.slug}`} className="card group">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                      {uni.name}
                    </h3>
                    <p className="text-sm text-gray-400 dark:text-surface-500 mt-0.5">@{uni.emailDomain}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-gray-300 dark:text-surface-600 group-hover:text-brand-500 dark:group-hover:text-brand-400 transition-colors" />
                </div>
                {uni.description && (
                  <p className="text-sm text-gray-500 dark:text-surface-400 mt-2 line-clamp-2">{uni.description}</p>
                )}
                <div className="mt-3 flex items-center gap-4 text-xs text-gray-400 dark:text-surface-500">
                  <span className="flex items-center gap-1">
                    <FolderTree className="h-3.5 w-3.5" />
                    {uni._count?.majors || 0} majors
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {uni._count?.users || 0} students
                  </span>
                </div>
                <div className="mt-2">
                  <span className={`badge ${
                    uni.viewAccess === 'PUBLIC' ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                  }`}>
                    {uni.viewAccess === 'PUBLIC' ? 'Public' : 'University Only'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Features */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-8">
        {[
          {
            title: 'Version Controlled',
            desc: 'Every update creates a new version. Nothing is ever lost.',
            icon: '📚',
          },
          {
            title: 'Exam-Focused',
            desc: 'Question papers organized by year and exam type for quick access.',
            icon: '🎯',
          },
          {
            title: 'Contribution Rewards',
            desc: 'Earn points, badges, and climb the leaderboard by sharing materials.',
            icon: '🏆',
          },
        ].map((feature, i) => (
          <div key={i} className="text-center p-6">
            <div className="text-3xl mb-3">{feature.icon}</div>
            <h3 className="font-semibold text-gray-900 dark:text-surface-100 mb-1">{feature.title}</h3>
            <p className="text-sm text-gray-500 dark:text-surface-400">{feature.desc}</p>
          </div>
        ))}
      </section>
      </div>
    </>
  );
}

// ─── Dashboard for logged-in users ─────────────────────────────────────────────

function Dashboard() {
  const { user } = useAuth();
  const [recentMaterials, setRecentMaterials] = useState<Material[]>([]);
  const [topContributors, setTopContributors] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.university) {
      // Admin without university: still load, just skip university-specific data
      if (user?.role === 'ADMIN') setLoading(false);
      return;
    }

    const universityId = user.university.id;

    Promise.allSettled([
      api.search({ universityId, sort: 'newest', limit: '6' }),
      api.leaderboard.get(universityId, 5),
      api.leaderboard.getUniversityLogs(universityId),
    ]).then(([materialsResult, leaderboardResult, logsResult]) => {
      if (materialsResult.status === 'fulfilled') {
        setRecentMaterials(materialsResult.value?.materials || []);
      }
      if (leaderboardResult.status === 'fulfilled') {
        setTopContributors(leaderboardResult.value?.leaderboard || []);
      }
      if (logsResult.status === 'fulfilled') {
        const logs = Array.isArray(logsResult.value) ? logsResult.value : logsResult.value?.logs || [];
        setRecentActivity(logs.slice(0, 8));
      }
    }).finally(() => setLoading(false));
  }, [user]);

  if (!user) return null;

  // Admin without university — show admin-friendly landing
  if (!user.university && user.role === 'ADMIN') {
    return (
      <div className="space-y-8">
        <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-surface-50">
              Welcome back, {user.displayName}!
            </h1>
            <p className="text-gray-500 dark:text-surface-400 mt-1 flex items-center gap-2">
              <Shield className="h-4 w-4 text-purple-500" />
              Super Admin
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin" className="btn-secondary gap-1.5">
              <Shield className="h-4 w-4" />
              Admin Panel
            </Link>
            <ShimmerLink href="/universities" className="gap-1.5">
              <Building2 className="h-4 w-4" />
              Browse Universities
            </ShimmerLink>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link href="/universities" className="card group hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
                <FolderTree className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-brand-600 dark:group-hover:text-brand-400">Browse Universities</h3>
                <p className="text-xs text-gray-500 dark:text-surface-400">Visit any university group</p>
              </div>
            </div>
          </Link>
          <Link href="/admin" className="card group hover:border-purple-300 dark:hover:border-purple-700 transition-colors">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center">
                <Shield className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-purple-600 dark:group-hover:text-purple-400">Admin Panel</h3>
                <p className="text-xs text-gray-500 dark:text-surface-400">Manage users, reports & requests</p>
              </div>
            </div>
          </Link>
          <Link href="/search" className="card group hover:border-amber-300 dark:hover:border-amber-700 transition-colors">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center">
                <Search className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">Search Materials</h3>
                <p className="text-xs text-gray-500 dark:text-surface-400">Find materials across all universities</p>
              </div>
            </div>
          </Link>
        </section>
      </div>
    );
  }

  // Non-admin without university — prompt to join
  if (!user.university) {
    return (
      <div className="space-y-8">
        <section className="text-center py-16">
          <Building2 className="h-16 w-16 text-gray-300 dark:text-surface-600 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-900 dark:text-surface-50 mb-3">Welcome, {user.displayName}!</h1>
          <p className="text-lg text-gray-500 dark:text-surface-400 max-w-md mx-auto mb-6">
            You&apos;re not associated with any university yet. Browse available universities to get started.
          </p>
          <ShimmerLink href="/search" className="text-base px-6 py-3">
            Browse Universities
          </ShimmerLink>
        </section>
      </div>
    );
  }

  const materialTypeIcons: Record<string, string> = {
    LECTURE_NOTE: '📝', SLIDE: '📊', ASSIGNMENT: '📋', LAB_REPORT: '🔬',
    QUESTION_PAPER: '📄', SOLUTION: '✅', REFERENCE: '📖', SYLLABUS: '📃', OTHER: '📁',
  };

  const actionLabels: Record<string, string> = {
    UPLOAD: 'uploaded', UPDATE: 'updated', DOWNLOAD: 'downloaded',
    UPVOTE: 'upvoted', SOFT_DELETE: 'deleted', RESTORE: 'restored', VERSION_CREATE: 'versioned',
  };

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-surface-50">
            Welcome back, {user.displayName}!
          </h1>
          <p className="text-gray-500 dark:text-surface-400 mt-1 flex items-center gap-2">
            <GraduationCap className="h-4 w-4" />
            {user.university.name}
            {user.major && <span className="text-xs bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 px-2 py-0.5 rounded-full">{user.major.name}</span>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/university/${user.university.slug}`} className="btn-secondary gap-1.5">
            <FolderTree className="h-4 w-4" />
            My University
          </Link>
          <ShimmerLink href="/search" className="gap-1.5">
            <Search className="h-4 w-4" />
            Find Materials
          </ShimmerLink>
        </div>
      </section>

      {/* Major Selection Prompt */}
      <MajorSelectBanner />

      {/* Stats Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card text-center">
          <div className="text-2xl font-bold text-brand-600 dark:text-brand-400">{user._count?.materials || 0}</div>
          <div className="text-xs text-gray-500 dark:text-surface-400 mt-1">Your Uploads</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{user.contributionScore}</div>
          <div className="text-xs text-gray-500 dark:text-surface-400 mt-1">Score</div>
        </div>
        <div className="card text-center">
          <div className={`text-2xl font-bold ${user.isVerified ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>{user.isVerified ? '✓ Verified' : '✗ Not Verified'}</div>
          <div className="text-xs text-gray-500 dark:text-surface-400 mt-1">Account Status</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{user._count?.upvotes || 0}</div>
          <div className="text-xs text-gray-500 dark:text-surface-400 mt-1">Upvotes Given</div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/universities" className="card group hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
              <FolderTree className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-brand-600 dark:group-hover:text-brand-400">Explore Other Universities</h3>
              <p className="text-xs text-gray-500 dark:text-surface-400">Visit other university groups</p>
            </div>
          </div>
        </Link>
        <Link href="/leaderboard" className="card group hover:border-amber-300 dark:hover:border-amber-700 transition-colors">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center">
              <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">Leaderboard</h3>
              <p className="text-xs text-gray-500 dark:text-surface-400">See top contributors</p>
            </div>
          </div>
        </Link>
        <Link href="/profile" className="card group hover:border-purple-300 dark:hover:border-purple-700 transition-colors">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center">
              <Upload className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-surface-100 group-hover:text-purple-600 dark:group-hover:text-purple-400">My Profile</h3>
              <p className="text-xs text-gray-500 dark:text-surface-400">Your uploads & contribution history</p>
            </div>
          </div>
        </Link>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Materials */}
        <section className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900 dark:text-surface-100 flex items-center gap-2">
              <Clock className="h-5 w-5 text-gray-400 dark:text-surface-500" />
              Latest Materials
            </h2>
            <Link href={`/search?universityId=${user.university.id}`} className="text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-medium">
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="card animate-pulse">
                  <div className="h-4 w-3/4 bg-surface-200 rounded mb-2" />
                  <div className="h-3 w-1/2 bg-surface-100 rounded" />
                </div>
              ))}
            </div>
          ) : recentMaterials.length === 0 ? (
            <div className="card text-center py-8">
              <FileText className="h-10 w-10 text-gray-300 dark:text-surface-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-surface-400 font-medium">No materials yet</p>
              <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">Be the first to upload materials for your university!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentMaterials.map((material) => {
                const subject = material.subject;
                const semester = subject?.semester;
                const major = semester?.major;
                const uni = major?.university;
                const basePath = uni && major && semester && subject
                  ? `/university/${uni.slug}/${major.id}/${semester.id}/${subject.id}`
                  : '#';
                return (
                  <Link key={material.id} href={`${basePath}/material/${material.id}`} className="card group block hover:border-brand-200 dark:hover:border-brand-800 transition-colors">
                    <div className="flex items-start gap-3">
                      <span className="text-xl mt-0.5">{materialTypeIcons[material.materialType] || '📁'}</span>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 dark:text-surface-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 truncate">{material.title}</h3>
                        <div className="flex items-center gap-3 text-xs text-gray-400 dark:text-surface-500 mt-1">
                          {subject && <span>{subject.code} - {subject.name}</span>}
                          <span>by {material.uploader?.displayName}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-400 dark:text-surface-500 mt-1.5">
                          <span className="flex items-center gap-1">
                            <TrendingUp className="h-3 w-3" />
                            {material.upvoteCount} upvotes
                          </span>
                          <span>{material.downloadCount} downloads</span>
                          {material.examYear && (
                            <span className="badge bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 text-[10px]">{material.examType} {material.examYear}</span>
                          )}
                          {material.difficultyLevel && (
                            <span className={`badge text-[10px] ${
                              material.difficultyLevel === 'EASY' ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300' :
                              material.difficultyLevel === 'MEDIUM' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300' :
                              'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                            }`}>{material.difficultyLevel}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Top Contributors */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-surface-100 flex items-center gap-2 mb-4">
              <Star className="h-5 w-5 text-amber-400" />
              Top Contributors
            </h2>
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="card animate-pulse py-3"><div className="h-4 w-2/3 bg-surface-200 rounded" /></div>
                ))}
              </div>
            ) : topContributors.length === 0 ? (
              <div className="card text-center py-6"><p className="text-sm text-gray-400 dark:text-surface-500">No contributors yet</p></div>
            ) : (
              <div className="card divide-y divide-surface-100 dark:divide-surface-800">
                {topContributors.map((c: any, i: number) => (
                  <div key={c.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className={`text-sm font-bold w-6 text-center ${
                      i === 0 ? 'text-amber-500' : i === 1 ? 'text-gray-400 dark:text-surface-500' : i === 2 ? 'text-amber-700 dark:text-amber-600' : 'text-gray-300 dark:text-surface-600'
                    }`}>#{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <Link href={`/profile/${c.id}`} className="text-sm font-medium text-gray-900 dark:text-surface-100 hover:text-brand-600 dark:hover:text-brand-400 transition-colors truncate block">
                        {c.displayName}
                      </Link>
                      <p className="text-xs text-gray-400 dark:text-surface-500">{c.contributionScore} pts</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link href="/leaderboard" className="text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-medium mt-3 inline-block">
              See full leaderboard →
            </Link>
          </div>

          {/* Recent Activity */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-surface-100 flex items-center gap-2 mb-4">
              <Clock className="h-5 w-5 text-gray-400 dark:text-surface-500" />
              Recent Activity
            </h2>
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse py-2"><div className="h-3 w-full bg-surface-100 rounded" /></div>
                ))}
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="card text-center py-6"><p className="text-sm text-gray-400 dark:text-surface-500">No recent activity</p></div>
            ) : (
              <div className="space-y-2">
                {recentActivity.map((log: any) => (
                  <div key={log.id} className="text-sm py-1.5 border-b border-surface-100 dark:border-surface-800 last:border-0">
                    <p className="text-gray-700 dark:text-surface-300">
                      <span className="font-medium">{log.user?.displayName || 'Someone'}</span>
                      {' '}{actionLabels[log.action] || log.action.toLowerCase()}{' '}
                      {log.metadata?.title && <span className="text-gray-500 dark:text-surface-400">&ldquo;{log.metadata.title}&rdquo;</span>}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-surface-500 mt-0.5">
                      {new Date(log.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export default function HomePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loading />;
  }

  return user ? <Dashboard /> : <GuestHome />;
}
