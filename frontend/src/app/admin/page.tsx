'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Shield, Search, ChevronLeft, ChevronRight, Check, X, UserCog, Building2, ShieldCheck, ShieldX, Flag, ExternalLink, CheckCircle2, XCircle, AlertTriangle, Inbox, Clock, ThumbsUp, ThumbsDown, MessageSquare } from 'lucide-react';
import { Report, REPORT_REASON_LABELS, ReportReason, ReportStatus, AdminRequest } from '@/types';
import Loading from '@/components/ui/circle-unique-load';

const ROLES = ['STUDENT', 'CLASS_REP', 'UNI_ADMIN', 'ADMIN'] as const;

const ROLE_COLORS: Record<string, string> = {
  STUDENT: 'bg-gray-100 text-gray-700 dark:bg-surface-800 dark:text-surface-300',
  CLASS_REP: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
  UNI_ADMIN: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  ADMIN: 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300',
};

interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isVerified: boolean;
  contributionScore: number;
  avatarUrl: string | null;
  createdAt: string;
  university: { id: string; name: string; slug: string } | null;
}

export default function AdminPage() {
  const router = useRouter();
  const { user, loading: authLoading, session } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [editingRole, setEditingRole] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [universities, setUniversities] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState<string>('');

  const isSuperAdmin = user?.role === 'ADMIN';
  const isAdmin = isSuperAdmin || user?.role === 'UNI_ADMIN';
  const [activeAdminTab, setActiveAdminTab] = useState<'users' | 'reports' | 'requests'>('users');

  // Reports state
  const [reports, setReports] = useState<Report[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportCounts, setReportCounts] = useState<Record<string, number>>({ PENDING: 0, APPROVED: 0, DISMISSED: 0 });
  const [reportStatusFilter, setReportStatusFilter] = useState<'PENDING' | 'APPROVED' | 'DISMISSED'>('PENDING');
  const [reportPage, setReportPage] = useState(1);
  const [reportTotalPages, setReportTotalPages] = useState(1);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'dismiss'>('dismiss');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewDeleteFile, setReviewDeleteFile] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Admin requests state
  const [adminRequests, setAdminRequests] = useState<AdminRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestCounts, setRequestCounts] = useState<Record<string, number>>({ PENDING: 0, APPROVED: 0, REJECTED: 0 });
  const [requestStatusFilter, setRequestStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [requestPage, setRequestPage] = useState(1);
  const [requestTotalPages, setRequestTotalPages] = useState(1);
  const [reviewingRequestId, setReviewingRequestId] = useState<string | null>(null);
  const [requestReviewAction, setRequestReviewAction] = useState<'approve' | 'reject'>('approve');
  const [requestReviewNote, setRequestReviewNote] = useState('');
  const [requestReviewSubmitting, setRequestReviewSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const data = await api.admin.listUsers({
        page,
        limit: 20,
        search: search || undefined,
        universityId: selectedUniversity || undefined,
      });
      setUsers(data.users);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, selectedUniversity]);

  const fetchReports = useCallback(async () => {
    if (!session) return;
    setReportsLoading(true);
    try {
      const data = await api.reports.list({ status: reportStatusFilter, page: reportPage, limit: 15 });
      setReports(data.reports as Report[]);
      setReportTotalPages(data.totalPages);
      setReportCounts(data.counts);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setReportsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportStatusFilter, reportPage]);

  const fetchAdminRequests = useCallback(async () => {
    if (!session) return;
    setRequestsLoading(true);
    try {
      const data = await api.adminRequests.list({ status: requestStatusFilter, page: requestPage, limit: 15 });
      setAdminRequests(data.requests);
      setRequestTotalPages(data.totalPages);
      setRequestCounts(data.counts);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRequestsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestStatusFilter, requestPage]);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push('/');
    }
  }, [authLoading, isAdmin, router]);

  useEffect(() => {
    if (isAdmin && session) {
      api.universities.list().then(setUniversities).catch(() => {});
    }
    if (isSuperAdmin && session) {
      // Preload request counts for badge
      api.adminRequests.list({ status: 'PENDING', page: 1, limit: 1 }).then(data => {
        setRequestCounts(data.counts);
      }).catch(() => {});
    }
  }, [isAdmin, isSuperAdmin, session]);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin, fetchUsers]);

  useEffect(() => {
    if (isAdmin && activeAdminTab === 'reports') {
      fetchReports();
    }
  }, [isAdmin, activeAdminTab, fetchReports]);

  useEffect(() => { setReportPage(1); }, [reportStatusFilter]);
  useEffect(() => { setRequestPage(1); }, [requestStatusFilter]);

  useEffect(() => {
    if (isSuperAdmin && activeAdminTab === 'requests') {
      fetchAdminRequests();
    }
  }, [isSuperAdmin, activeAdminTab, fetchAdminRequests]);

  // Debounce search
  useEffect(() => {
    setPage(1);
  }, [search, selectedUniversity]);

  const handleToggleVerified = async (userId: string) => {
    setActionLoading(userId);
    try {
      const result = await api.admin.toggleVerified(userId);
      setMessage({ type: 'success', text: result.message });
      fetchUsers();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRoleUpdate = async (userId: string) => {
    if (!selectedRole) return;
    setActionLoading(userId);
    try {
      const result = await api.admin.updateUserRole(userId, selectedRole);
      setMessage({ type: 'success', text: result.message });
      setEditingRole(null);
      fetchUsers();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReviewReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingId || reviewSubmitting) return;
    setReviewSubmitting(true);
    try {
      const res = await api.reports.review(reviewingId, {
        action: reviewAction,
        reviewNote: reviewNote || undefined,
        deleteFile: reviewDeleteFile,
      });
      setMessage({ type: 'success', text: res.message });
      setReviewingId(null);
      setReviewNote('');
      setReviewDeleteFile(false);
      fetchReports();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleReviewAdminRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingRequestId || requestReviewSubmitting) return;
    setRequestReviewSubmitting(true);
    try {
      const res = await api.adminRequests.review(reviewingRequestId, {
        action: requestReviewAction,
        reviewNote: requestReviewNote || undefined,
      });
      setMessage({ type: 'success', text: res.message });
      setReviewingRequestId(null);
      setRequestReviewNote('');
      fetchAdminRequests();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRequestReviewSubmitting(false);
    }
  };

  if (authLoading || !isAdmin) {
    return <Loading message="Loading admin panel..." />;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface-950">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center">
            <Shield className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Admin Panel</h1>
            <p className="text-sm text-gray-500 dark:text-surface-400">{total} user{total !== 1 ? 's' : ''} total</p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 mb-6 border-b border-gray-200 dark:border-surface-700">
          <button
            onClick={() => setActiveAdminTab('users')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeAdminTab === 'users' ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-200'}`}
          >
            Users ({total})
          </button>
          {isSuperAdmin && (
            <button
              onClick={() => setActiveAdminTab('requests')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeAdminTab === 'requests' ? 'border-emerald-500 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-200'}`}
            >
              <Inbox className="h-3.5 w-3.5" />
              Requests
              {requestCounts.PENDING > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white">
                  {requestCounts.PENDING}
                </span>
              )}
            </button>
          )}
          {isSuperAdmin && (
            <button
              onClick={() => setActiveAdminTab('reports')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeAdminTab === 'reports' ? 'border-red-500 text-red-600 dark:border-red-400 dark:text-red-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-200'}`}
            >
              <Flag className="h-3.5 w-3.5" />
              Reports
              {reportCounts.PENDING > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold bg-red-500 text-white">
                  {reportCounts.PENDING}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Message */}
        {message && (
          <div
            className={`mb-4 p-3 rounded-lg text-sm ${
              message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200 dark:bg-green-950/50 dark:text-green-300' : 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300'
            }`}
          >
            {message.text}
            <button onClick={() => setMessage(null)} className="ml-2 font-medium underline">dismiss</button>
          </div>
        )}

        {/* ── Users ───────────────────────────────────────────── */}
        {activeAdminTab === 'users' && (<>
        {/* Search & Filters */}
        <div className="mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-100 focus:ring-2 focus:ring-brand-500 focus:border-transparent"
            />
          </div>
          <div className="relative sm:w-64">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
            <select
              value={selectedUniversity}
              onChange={(e) => setSelectedUniversity(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 dark:border-surface-700 focus:ring-2 focus:ring-brand-500 focus:border-transparent appearance-none bg-white dark:bg-surface-900 dark:text-surface-100 text-sm"
            >
              <option value="">All Universities</option>
              {universities.map((uni) => (
                <option key={uni.id} value={uni.id}>{uni.name}</option>
              ))}
              <option value="none">No University</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white dark:bg-surface-900 rounded-xl border border-gray-200 dark:border-surface-700 overflow-hidden">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600 mx-auto" />
            </div>
          ) : users.length === 0 ? (
            <div className="p-12 text-center text-gray-500 dark:text-surface-400">No users found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 dark:bg-surface-800 border-b border-gray-200 dark:border-surface-700">
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">User</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">University</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">Verified</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">Role</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">Score</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-surface-400 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-surface-800">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-surface-800">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-brand-700 dark:text-brand-300 font-medium text-sm">
                            {(u.displayName && u.displayName[0]) ? u.displayName[0].toUpperCase() : '?'}
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 dark:text-surface-50 text-sm">{u.displayName}</div>
                            <div className="text-xs text-gray-500 dark:text-surface-400">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {u.university ? (
                          <span className="text-sm text-gray-700 dark:text-surface-300">{u.university.name}</span>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-surface-500 italic">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 dark:text-green-400">
                            <ShieldCheck className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                            <ShieldX className="h-3.5 w-3.5" /> Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editingRole === u.id ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={selectedRole}
                              onChange={(e) => setSelectedRole(e.target.value)}
                              className="text-sm border rounded px-2 py-1 dark:bg-surface-800 dark:border-surface-700 dark:text-surface-100"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>{r.replace('_', ' ')}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleRoleUpdate(u.id)}
                              disabled={actionLoading === u.id}
                              className="text-green-600 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setEditingRole(null)}
                              className="text-gray-400 hover:text-gray-600 dark:text-surface-500 dark:hover:text-surface-400"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[u.role] || ROLE_COLORS.STUDENT}`}>
                            {u.role.replace('_', ' ')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-surface-400">
                        {u.contributionScore}
                      </td>
                      <td className="px-4 py-3">
                        {u.id !== user?.id && isSuperAdmin && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleVerified(u.id)}
                              disabled={actionLoading === u.id}
                              className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                                u.isVerified
                                  ? 'bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/50 dark:hover:bg-red-900 dark:text-red-300'
                                  : 'bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-950/50 dark:hover:bg-green-900 dark:text-green-300'
                              }`}
                              title={u.isVerified ? 'Unverify user' : 'Verify user'}
                            >
                              {u.isVerified ? <ShieldX className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                              {u.isVerified ? 'Unverify' : 'Verify'}
                            </button>
                            <button
                              onClick={() => {
                                setEditingRole(u.id);
                                setSelectedRole(u.role);
                              }}
                              className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-surface-800 dark:hover:bg-surface-700 dark:text-surface-300 flex items-center gap-1"
                              title="Change role"
                            >
                              <UserCog className="h-3 w-3" /> Role
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-surface-700 bg-gray-50 dark:bg-surface-800">
              <div className="text-sm text-gray-500 dark:text-surface-400">
                Page {page} of {totalPages}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
        </>)}

        {/* ── Reports ──────────────────────────────────────────── */}
        {activeAdminTab === 'reports' && (
          <div>
            {/* Status filter */}
            <div className="flex gap-2 mb-5">
              {(['PENDING', 'APPROVED', 'DISMISSED'] as ReportStatus[]).map(s => (
                <button
                  key={s}
                  onClick={() => setReportStatusFilter(s)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    reportStatusFilter === s
                      ? s === 'PENDING' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        : s === 'APPROVED' ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                        : 'bg-gray-200 text-gray-700 dark:bg-surface-700 dark:text-surface-200'
                      : 'bg-surface-100 text-gray-500 hover:bg-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:hover:bg-surface-700'
                  }`}
                >
                  {s === 'PENDING' && <AlertTriangle className="h-3.5 w-3.5" />}
                  {s === 'APPROVED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {s === 'DISMISSED' && <XCircle className="h-3.5 w-3.5" />}
                  {s.charAt(0) + s.slice(1).toLowerCase()} ({reportCounts[s] ?? 0})
                </button>
              ))}
            </div>

            {reportsLoading ? (
              <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
              </div>
            ) : reports.length === 0 ? (
              <div className="text-center py-16 text-gray-400 dark:text-surface-500">
                <Flag className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No {reportStatusFilter.toLowerCase()} reports</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reports.map((report) => (
                  <div key={report.id} className="bg-white dark:bg-surface-900 rounded-xl border border-gray-200 dark:border-surface-700 p-5">
                    {/* Material info */}
                    <div className="flex items-start gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 dark:text-surface-50 text-sm">{report.material?.title ?? '—'}</span>
                          {report.material?.isDeleted && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400">Deleted</span>
                          )}
                          <span className="text-xs text-gray-400 dark:text-surface-500">
                            {report.material?.subject?.semester?.major?.university?.name}
                            {report.material?.subject?.name ? ` › ${report.material.subject.name}` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-surface-400 mt-0.5">
                          Uploaded by <span className="font-medium">{report.material?.uploader?.displayName}</span>
                          {' · '}
                          <a href={`/profile/${report.material?.uploader?.id}`} className="hover:underline text-brand-600 dark:text-brand-400">view profile</a>
                        </p>
                      </div>
                      {report.material?.id && !report.material.isDeleted && (
                        <a
                          href={`/university/${report.material?.subject?.semester?.major?.university?.slug ?? ''}`}
                          target="_blank"
                          className="flex-shrink-0 text-gray-400 hover:text-brand-600 dark:text-surface-500 dark:hover:text-brand-400"
                          title="View material"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>

                    {/* Report info */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-surface-400 mb-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 font-medium border border-amber-200 dark:border-amber-800">
                        <Flag className="h-3 w-3" />
                        {REPORT_REASON_LABELS[report.reason]}
                      </span>
                      <span>Reported by <span className="font-medium text-gray-700 dark:text-surface-300">{report.reporter?.displayName}</span> ({report.reporter?.email})</span>
                      <span>{new Date(report.createdAt).toLocaleDateString()}</span>
                      {report.status !== 'PENDING' && (
                        <span className={`font-medium ${report.status === 'APPROVED' ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-surface-400'}`}>
                          {report.status === 'APPROVED' ? '✓ Approved' : '✗ Dismissed'} by {report.reviewedBy?.displayName}
                        </span>
                      )}
                    </div>

                    {report.description && (
                      <p className="text-sm text-gray-600 dark:text-surface-300 bg-surface-50 dark:bg-surface-800 rounded-lg px-3 py-2 mb-3 italic">&ldquo;{report.description}&rdquo;</p>
                    )}
                    {report.reviewNote && (
                      <p className="text-xs text-gray-500 dark:text-surface-400 mb-3">Admin note: <span className="italic">{report.reviewNote}</span></p>
                    )}

                    {/* Actions (only for pending) */}
                    {report.status === 'PENDING' && reviewingId !== report.id && (
                      <div className="flex gap-2 mt-1">
                        <button
                          onClick={() => { setReviewingId(report.id); setReviewAction('approve'); setReviewNote(''); setReviewDeleteFile(false); }}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-950/40 dark:hover:bg-green-900/60 dark:text-green-400 border border-green-200 dark:border-green-800 transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => { setReviewingId(report.id); setReviewAction('dismiss'); setReviewNote(''); setReviewDeleteFile(false); }}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 dark:bg-surface-800 dark:hover:bg-surface-700 dark:text-surface-300 border border-gray-200 dark:border-surface-700 transition-colors"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Dismiss
                        </button>
                      </div>
                    )}

                    {/* Inline review form */}
                    {reviewingId === report.id && (
                      <form onSubmit={handleReviewReport} className="mt-3 p-3 bg-surface-50 dark:bg-surface-800 rounded-lg border border-surface-200 dark:border-surface-700 space-y-3">
                        <p className="text-sm font-medium text-gray-700 dark:text-surface-300">
                          {reviewAction === 'approve' ? '✓ Approving report' : '✗ Dismissing report'}
                        </p>
                        {reviewAction === 'approve' && !report.material?.isDeleted && (
                          <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={reviewDeleteFile} onChange={e => setReviewDeleteFile(e.target.checked)} className="rounded text-red-500" />
                            <span className="text-red-600 dark:text-red-400 font-medium">Also soft-delete the material</span>
                          </label>
                        )}
                        <textarea
                          value={reviewNote}
                          onChange={e => setReviewNote(e.target.value)}
                          placeholder="Optional admin note (visible in report history)..."
                          rows={2}
                          maxLength={500}
                          className="w-full px-3 py-2 text-sm bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={reviewSubmitting}
                            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white disabled:opacity-50 transition-colors ${reviewAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-500 hover:bg-gray-600'}`}
                          >
                            {reviewSubmitting ? 'Saving…' : `Confirm ${reviewAction === 'approve' ? 'Approval' : 'Dismissal'}`}
                          </button>
                          <button type="button" onClick={() => setReviewingId(null)} className="text-xs px-3 py-1.5 rounded-lg text-gray-500 hover:text-gray-700 dark:text-surface-400">
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {reportTotalPages > 1 && (
              <div className="flex items-center justify-between mt-5">
                <span className="text-sm text-gray-500 dark:text-surface-400">Page {reportPage} of {reportTotalPages}</span>
                <div className="flex gap-2">
                  <button onClick={() => setReportPage(p => Math.max(1, p - 1))} disabled={reportPage === 1} className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button onClick={() => setReportPage(p => Math.min(reportTotalPages, p + 1))} disabled={reportPage === reportTotalPages} className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Admin Requests ──────────────────────────────────── */}
        {activeAdminTab === 'requests' && isSuperAdmin && (
          <div>
            {/* Status filter */}
            <div className="flex gap-2 mb-5">
              {(['PENDING', 'APPROVED', 'REJECTED'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setRequestStatusFilter(s)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    requestStatusFilter === s
                      ? s === 'PENDING' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        : s === 'APPROVED' ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                      : 'bg-surface-100 text-gray-500 hover:bg-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:hover:bg-surface-700'
                  }`}
                >
                  {s === 'PENDING' && <Clock className="h-3.5 w-3.5" />}
                  {s === 'APPROVED' && <ThumbsUp className="h-3.5 w-3.5" />}
                  {s === 'REJECTED' && <ThumbsDown className="h-3.5 w-3.5" />}
                  {s.charAt(0) + s.slice(1).toLowerCase()} ({requestCounts[s] ?? 0})
                </button>
              ))}
            </div>

            {requestsLoading ? (
              <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
              </div>
            ) : adminRequests.length === 0 ? (
              <div className="text-center py-16 text-gray-400 dark:text-surface-500">
                <Inbox className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No {requestStatusFilter.toLowerCase()} admin requests</p>
              </div>
            ) : (
              <div className="space-y-4">
                {adminRequests.map((req) => (
                  <div key={req.id} className="bg-white dark:bg-surface-900 rounded-xl border border-gray-200 dark:border-surface-700 p-5">
                    {/* Applicant info */}
                    <div className="flex items-start gap-3 mb-3">
                      <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                        {req.user?.displayName?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 dark:text-surface-50 text-sm">{req.user?.displayName}</span>
                          <span className="text-xs text-gray-400 dark:text-surface-500">{req.user?.email}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-surface-400">
                          <Building2 className="h-3 w-3" />
                          <span>{req.university?.name}</span>
                          <span className="text-gray-300 dark:text-surface-600">|</span>
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">{req.major?.name}</span>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 dark:text-surface-500">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Message */}
                    {req.message && (
                      <div className="flex items-start gap-2 mb-3 bg-surface-50 dark:bg-surface-800 rounded-lg px-3 py-2">
                        <MessageSquare className="h-3.5 w-3.5 mt-0.5 text-gray-400 dark:text-surface-500 flex-shrink-0" />
                        <p className="text-sm text-gray-600 dark:text-surface-300 italic">{req.message}</p>
                      </div>
                    )}

                    {/* Status badge for non-pending */}
                    {req.status !== 'PENDING' && (
                      <div className="flex items-center gap-2 text-xs mb-3">
                        <span className={`font-medium ${req.status === 'APPROVED' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {req.status === 'APPROVED' ? '✓ Approved' : '✗ Rejected'}
                        </span>
                        {req.reviewNote && (
                          <span className="text-gray-500 dark:text-surface-400">— {req.reviewNote}</span>
                        )}
                      </div>
                    )}

                    {/* Actions (only for pending) */}
                    {req.status === 'PENDING' && reviewingRequestId !== req.id && (
                      <div className="flex gap-2 mt-1">
                        <button
                          onClick={() => { setReviewingRequestId(req.id); setRequestReviewAction('approve'); setRequestReviewNote(''); }}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-950/40 dark:hover:bg-green-900/60 dark:text-green-400 border border-green-200 dark:border-green-800 transition-colors"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => { setReviewingRequestId(req.id); setRequestReviewAction('reject'); setRequestReviewNote(''); }}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/40 dark:hover:bg-red-900/60 dark:text-red-400 border border-red-200 dark:border-red-800 transition-colors"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}

                    {/* Inline review form */}
                    {reviewingRequestId === req.id && (
                      <form onSubmit={handleReviewAdminRequest} className="mt-3 p-3 bg-surface-50 dark:bg-surface-800 rounded-lg border border-surface-200 dark:border-surface-700 space-y-3">
                        <p className="text-sm font-medium text-gray-700 dark:text-surface-300">
                          {requestReviewAction === 'approve' ? '✓ Approving admin request' : '✗ Rejecting admin request'}
                        </p>
                        {requestReviewAction === 'approve' && (
                          <p className="text-xs text-emerald-600 dark:text-emerald-400">
                            This will promote <span className="font-semibold">{req.user?.displayName}</span> to UNI ADMIN for <span className="font-semibold">{req.major?.name}</span>
                          </p>
                        )}
                        <textarea
                          value={requestReviewNote}
                          onChange={e => setRequestReviewNote(e.target.value)}
                          placeholder="Optional note for the applicant..."
                          rows={2}
                          maxLength={500}
                          className="w-full px-3 py-2 text-sm bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={requestReviewSubmitting}
                            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white disabled:opacity-50 transition-colors ${requestReviewAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-500 hover:bg-red-600'}`}
                          >
                            {requestReviewSubmitting ? 'Saving…' : `Confirm ${requestReviewAction === 'approve' ? 'Approval' : 'Rejection'}`}
                          </button>
                          <button type="button" onClick={() => setReviewingRequestId(null)} className="text-xs px-3 py-1.5 rounded-lg text-gray-500 hover:text-gray-700 dark:text-surface-400">
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {requestTotalPages > 1 && (
              <div className="flex items-center justify-between mt-5">
                <span className="text-sm text-gray-500 dark:text-surface-400">Page {requestPage} of {requestTotalPages}</span>
                <div className="flex gap-2">
                  <button onClick={() => setRequestPage(p => Math.max(1, p - 1))} disabled={requestPage === 1} className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button onClick={() => setRequestPage(p => Math.min(requestTotalPages, p + 1))} disabled={requestPage === requestTotalPages} className="px-3 py-1.5 text-sm rounded border dark:border-surface-700 hover:bg-white dark:hover:bg-surface-900 disabled:opacity-50">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
