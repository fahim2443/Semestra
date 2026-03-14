import { createSupabaseClient } from './supabase';

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || '';
const API_BASE = (() => {
  if (!configuredApiUrl) return '/api';
  const normalized = configuredApiUrl.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
})();

const BACKEND_BASE = (() => {
  if (!configuredApiUrl) return 'http://localhost:4000';
  const normalized = configuredApiUrl.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized.slice(0, -4) : normalized;
})();

let refreshPromise: Promise<string | null> | null = null;
let universitiesListPromise: Promise<any[]> | null = null;
let universitiesListCache: { data: any[]; expiresAt: number } | null = null;
const UNIVERSITIES_LIST_CACHE_TTL_MS = 10000;
const RATE_LIMIT_COOLDOWN_MS = 30000;
const rateLimitCooldownByRequest = new Map<string, number>();
export const BOOKMARKS_ENABLED = false;

const AUTHZ_DENIAL_PATTERNS = [
  /insufficient permissions/i,
  /access restricted/i,
  /authentication required for this university/i,
  /university members/i,
  /authentication required/i,
  /forbidden/i,
];

async function shouldRefreshAfter401(res: Response, hadToken: boolean): Promise<boolean> {
  if (!hadToken) return false;

  try {
    const body = await res.clone().json();
    const message = String(body?.message || body?.error || '');
    return !AUTHZ_DENIAL_PATTERNS.some((pattern) => pattern.test(message));
  } catch {
    // If response body is not JSON, keep the previous behavior and try once.
    return true;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const supabase = createSupabaseClient();
      const { data: { session }, error } = await supabase.auth.refreshSession();
      if (error) return null;
      return session?.access_token || null;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

async function doFetch(url: string, options: RequestInit, token?: string): Promise<Response> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Don't set Content-Type for FormData
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(`${API_BASE}${url}`, { ...options, headers });
}

const getRequestCooldownKey = (url: string, options: RequestInit): string => {
  const method = String(options.method || 'GET').toUpperCase();
  return `${method}:${url}`;
};

async function request<T>(url: string, options: RequestInit = {}, accessToken?: string): Promise<T> {
  let token = accessToken;
  const requestKey = getRequestCooldownKey(url, options);
  const cooldownUntil = rateLimitCooldownByRequest.get(requestKey) || 0;
  if (Date.now() < cooldownUntil) {
    const err: any = new Error('Too many requests, please try again later.');
    err.code = 'RATE_LIMIT_COOLDOWN';
    err.status = 429;
    throw err;
  }

  // If no token provided, get it from Supabase session
  if (!token && typeof window !== 'undefined') {
    const supabase = createSupabaseClient();
    const { data: { session } } = await supabase.auth.getSession();
    token = session?.access_token || undefined;
  }

  const hadToken = Boolean(token);
  const isProfileRequest = /^\/auth\/profile(?:$|[/?])/.test(url);

  let res = await doFetch(url, options, token);

  // On 401, refresh the Supabase token and retry once.
  // This covers both implicit session token usage and explicit tokens passed by callers.
  if (
    res.status === 401 &&
    !isProfileRequest &&
    typeof window !== 'undefined' &&
    await shouldRefreshAfter401(res, hadToken)
  ) {
    try {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        token = refreshedToken;
        res = await doFetch(url, options, token);
      }
    } catch {
      // Refresh failed — surface original 401
    }
  }

  if (res.status === 429) {
    rateLimitCooldownByRequest.set(requestKey, Date.now() + RATE_LIMIT_COOLDOWN_MS);
  } else if (rateLimitCooldownByRequest.has(requestKey)) {
    rateLimitCooldownByRequest.delete(requestKey);
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    const err: any = new Error(error.message || error.error || `HTTP ${res.status}`);
    err.code = error.error || null;
    err.status = res.status;
    throw err;
  }

  return res.json();
}

async function getUniversitiesList(): Promise<any[]> {
  const now = Date.now();
  if (universitiesListCache && universitiesListCache.expiresAt > now) {
    return universitiesListCache.data;
  }

  if (!universitiesListPromise) {
    universitiesListPromise = request<any[]>('/universities')
      .then((data) => {
        universitiesListCache = {
          data,
          expiresAt: Date.now() + UNIVERSITIES_LIST_CACHE_TTL_MS,
        };
        return data;
      })
      .finally(() => {
        universitiesListPromise = null;
      });
  }

  return universitiesListPromise;
}

export const api = {
  // Auth (mostly handled by Supabase now, backend only has check-domain and profile)
  auth: {
    getProfile: (accessToken?: string) => request<any>('/auth/profile', {}, accessToken),
    checkDomain: (domain: string) =>
      request<{ exists: boolean; university: { name: string; slug: string; viewAccess: string } | null; domain: string }>(
        `/auth/check-domain?domain=${encodeURIComponent(domain)}`
      ),
    setMajor: (majorId: string) =>
      request<{ message: string; major: { id: string; name: string; code: string } }>(
        '/auth/major',
        { method: 'PATCH', body: JSON.stringify({ majorId }) }
      ),
  },

  // Universities
  universities: {
    list: () => getUniversitiesList(),
    getBySlug: (slug: string) => request<any>(`/universities/${slug}`),
    listPredefined: () => request<any[]>('/universities/predefined'),
    groupStats: () => request<{ currentCount: number; maxCount: number; slotsRemaining: number; isFull: boolean }>('/universities/group-stats'),
    createGroup: (data: { universityName: string; emailDomain: string; viewAccess?: 'PUBLIC' | 'UNIVERSITY_ONLY' }) =>
      request<{ message: string; university: { id: string; name: string; slug: string } }>(
        '/universities/create-group',
        { method: 'POST', body: JSON.stringify(data) }
      ),
    voteDelete: (universityId: string) =>
      request<{ message: string; deleted: boolean; voteCount: number; requiredVotes: number }>(
        `/universities/${universityId}/vote-delete`,
        { method: 'POST' }
      ),
    getDeleteVoteStatus: (universityId: string) =>
      request<{ voteCount: number; requiredVotes: number; hasVoted: boolean }>(
        `/universities/${universityId}/vote-delete`
      ),
    updateSettings: (slug: string, data: { name?: string; viewAccess?: 'PUBLIC' | 'UNIVERSITY_ONLY'; description?: string }) =>
      request<any>(`/universities/${slug}/settings`, { method: 'PATCH', body: JSON.stringify(data) }),
    getStorageUsage: (universityId: string) =>
      request<{ storageUsedBytes: number; storageLimitBytes: number; percentUsed: number }>(
        `/universities/${universityId}/storage`
      ),
  },

  // Structure
  structure: {
    getMajors: (universityId: string) => request<any[]>(`/structure/majors/${universityId}`),
    getSemesters: (majorId: string) => request<any[]>(`/structure/semesters/${majorId}`),
    getSubjects: (semesterId: string) => request<any[]>(`/structure/subjects/${semesterId}`),
    getSubject: (subjectId: string) => request<any>(`/structure/subject/${subjectId}`),
    getTopics: (subjectId: string) => request<any[]>(`/structure/topics/${subjectId}`),
    getHierarchy: (universityId: string) => request<any[]>(`/structure/hierarchy/${universityId}`),
    checkStructure: (universityId: string) =>
      request<{ hasStructure: boolean; majorCount: number; message?: string }>(`/structure/check-structure/${universityId}`),
    createFullStructure: (data: {
      universityId: string;
      majorName: string;
      majorCode: string;
      semesterNumber: number;
      semesterName?: string;
      subjectName: string;
      subjectCode?: string;
    }) => request<any>('/structure/create-full', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    createMajor: (data: { universityId: string; name: string; code: string }) =>
      request<any>('/structure/majors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    createSemester: (data: { majorId: string; name: string; number: number }) =>
      request<any>('/structure/semesters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    createSubject: (data: { semesterId: string; name: string; code?: string }) =>
      request<any>('/structure/subjects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    deleteMajor: (majorId: string) =>
      request<any>(`/structure/majors/${majorId}`, { method: 'DELETE' }),
    deleteSemester: (semesterId: string) =>
      request<any>(`/structure/semesters/${semesterId}`, { method: 'DELETE' }),
    deleteSubject: (subjectId: string) =>
      request<any>(`/structure/subjects/${subjectId}`, { method: 'DELETE' }),
    downloadMajor: async (majorId: string, accessToken: string) => {
      const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
      const res = await fetch(`${API_BASE}/structure/majors/${majorId}/download`, { headers });
      if (!res.ok) throw new Error('Download failed: ' + res.statusText);
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'major.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
    downloadSemester: async (semesterId: string, accessToken: string) => {
      const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
      const res = await fetch(`${API_BASE}/structure/semesters/${semesterId}/download`, { headers });
      if (!res.ok) throw new Error('Download failed: ' + res.statusText);
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'semester.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
    downloadSubject: async (subjectId: string, accessToken: string) => {
      const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
      const res = await fetch(`${API_BASE}/structure/subjects/${subjectId}/download`, { headers });
      if (!res.ok) throw new Error('Download failed: ' + res.statusText);
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'subject.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
  },

  // Materials
  materials: {
    upload: (formData: FormData) =>
      request<any>('/materials', { method: 'POST', body: formData }),
    batchUpload: (formData: FormData) =>
      request<{ uploaded: number; failed: number; results: any[]; errors: any[] }>('/materials/batch', { method: 'POST', body: formData }),
    update: (materialId: string, formData: FormData) =>
      request<any>(`/materials/${materialId}`, { method: 'PUT', body: formData }),
    getById: (materialId: string) => request<any>(`/materials/${materialId}`),
    listBySubject: (subjectId: string, params: Record<string, string> = {}) => {
      const searchParams = new URLSearchParams(params).toString();
      return request<any>(`/materials/subject/${subjectId}${searchParams ? `?${searchParams}` : ''}`);
    },
    getQuestionPapers: (subjectId: string) =>
      request<any>(`/materials/subject/${subjectId}/question-papers`),
    softDelete: (materialId: string) =>
      request<any>(`/materials/${materialId}`, { method: 'DELETE' }),
    restore: (materialId: string) =>
      request<any>(`/materials/${materialId}/restore`, { method: 'POST' }),
    permanentDelete: (materialId: string) =>
      request<any>(`/materials/${materialId}/permanent`, { method: 'DELETE' }),
    toggleUpvote: (materialId: string) =>
      request<any>(`/materials/${materialId}/upvote`, { method: 'POST' }),
    download: (materialId: string) =>
      request<any>(`/materials/${materialId}/download`, { method: 'POST' }),
    getVersions: (materialId: string) =>
      request<any[]>(`/materials/${materialId}/versions`),
    getLogs: (materialId: string) =>
      request<any>(`/materials/${materialId}/logs`),
  },

  // Search
  search: (params: Record<string, string>) => {
    const searchParams = new URLSearchParams(params).toString();
    return request<any>(`/search?${searchParams}`);
  },

  // Leaderboard
  leaderboard: {
    get: (universityId: string, limit?: number) =>
      request<any>(`/leaderboard/${universityId}${limit ? `?limit=${limit}` : ''}`),
    getGlobal: (limit?: number) =>
      request<any>(`/leaderboard/global${limit ? `?limit=${limit}` : ''}`),
    getUniversityLogs: (universityId: string) =>
      request<any>(`/leaderboard/${universityId}/logs`),
  },

  // Public profile
  publicProfile: {
    get: (userId: string) => request<any>(`/auth/profile/${userId}`),
  },

  admin: {
    listUsers: (params?: { page?: number; limit?: number; search?: string; universityId?: string }) => {
      const q = new URLSearchParams();
      if (params?.page) q.set('page', String(params.page));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.search) q.set('search', params.search);
      if (params?.universityId) q.set('universityId', params.universityId);
      return request<any>(`/admin/users?${q.toString()}`);
    },
    updateUserRole: (userId: string, role: string) =>
      request<any>(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    toggleVerified: (userId: string) =>
      request<any>(`/admin/users/${userId}/verified`, {
        method: 'PATCH',
      }),
  },

  comments: {
    listByMaterial: (materialId: string) =>
      request<{ comments: any[]; total: number }>(`/comments/material/${materialId}`),

    create: (data: { materialId: string; content: string; parentId?: string }) =>
      request<{ comment: any }>('/comments', { method: 'POST', body: JSON.stringify(data) }),

    edit: (commentId: string, content: string) =>
      request<{ comment: any }>(`/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      }),

    delete: (commentId: string) =>
      request<{ message: string }>(`/comments/${commentId}`, { method: 'DELETE' }),

    toggleUpvote: (commentId: string) =>
      request<{ upvoted: boolean; upvoteCount: number }>(`/comments/${commentId}/upvote`, { method: 'POST' }),
  },

  requests: {
    create: (data: {
      subjectId: string;
      title: string;
      description?: string;
      materialType?: string;
      examType?: string;
      examYear?: number;
    }) => request<any>('/requests', { method: 'POST', body: JSON.stringify(data) }),

    listBySubject: (subjectId: string, params?: { status?: string; page?: number; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.page) q.set('page', String(params.page));
      if (params?.limit) q.set('limit', String(params.limit));
      const qs = q.toString();
      return request<any>(`/requests/subject/${subjectId}${qs ? `?${qs}` : ''}`);
    },

    getMy: (params?: { status?: string; page?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.page) q.set('page', String(params.page));
      return request<any>(`/requests/my?${q.toString()}`);
    },

    fulfill: (requestId: string, materialId: string) =>
      request<any>(`/requests/${requestId}/fulfill`, {
        method: 'POST',
        body: JSON.stringify({ materialId }),
      }),

    close: (requestId: string) =>
      request<any>(`/requests/${requestId}/close`, { method: 'PATCH' }),
  },

  bookmarks: {
    listCollections: () =>
      BOOKMARKS_ENABLED ? request<any[]>('/bookmarks/collections') : Promise.resolve([]),
    createCollection: (data: { name: string; description?: string }) =>
      BOOKMARKS_ENABLED
        ? request<any>('/bookmarks/collections', {
            method: 'POST',
            body: JSON.stringify(data),
          })
        : Promise.resolve({
            id: 'bookmarks-disabled',
            name: data.name,
            description: data.description || null,
            _count: { bookmarks: 0 },
          }),
    updateCollection: (collectionId: string, data: { name?: string; description?: string | null }) =>
      BOOKMARKS_ENABLED
        ? request<any>(`/bookmarks/collections/${collectionId}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
          })
        : Promise.resolve({ id: collectionId, ...data, _count: { bookmarks: 0 } }),
    deleteCollection: (collectionId: string) =>
      BOOKMARKS_ENABLED
        ? request<{ message: string }>(`/bookmarks/collections/${collectionId}`, {
            method: 'DELETE',
          })
        : Promise.resolve({ message: 'Bookmarks are disabled.' }),
    getCollectionMaterials: (collectionId: string) =>
      BOOKMARKS_ENABLED
        ? request<{ collection: any; bookmarks: any[]; materials: any[] }>(`/bookmarks/collections/${collectionId}/materials`)
        : Promise.resolve({ collection: null, bookmarks: [], materials: [] }),
    getCollectionItems: (collectionId: string) =>
      BOOKMARKS_ENABLED
        ? request<{ collection: any; materials: any[]; folderBookmarks: any[]; totalCount: number }>(`/bookmarks/collections/${collectionId}/items`)
        : Promise.resolve({ collection: null, materials: [], folderBookmarks: [], totalCount: 0 }),
    toggle: (materialId: string, collectionId?: string) =>
      BOOKMARKS_ENABLED
        ? request<{ bookmarked: boolean; bookmarkId?: string; message: string }>('/bookmarks/toggle', {
            method: 'POST',
            body: JSON.stringify({ materialId, collectionId }),
          })
        : Promise.resolve({ bookmarked: false, message: 'Bookmarks are disabled.' }),
    toggleFolder: (itemType: string, itemId: string, collectionId?: string) =>
      BOOKMARKS_ENABLED
        ? request<{ bookmarked: boolean; bookmarkId?: string; message: string }>('/bookmarks/toggle-folder', {
            method: 'POST',
            body: JSON.stringify({ itemType, itemId, collectionId }),
          })
        : Promise.resolve({ bookmarked: false, message: 'Bookmarks are disabled.' }),
    getMaterialStatus: (materialId: string) =>
      BOOKMARKS_ENABLED
        ? request<{ isBookmarked: boolean; bookmarks: any[]; collectionIds: string[] }>(`/bookmarks/material/${materialId}/status`)
        : Promise.resolve({ isBookmarked: false, bookmarks: [], collectionIds: [] }),
    getFolderStatus: (itemType: string, itemId: string) =>
      BOOKMARKS_ENABLED
        ? request<{ isBookmarked: boolean; bookmarks: any[]; collectionIds: string[] }>(`/bookmarks/folder/${itemType}/${itemId}/status`)
        : Promise.resolve({ isBookmarked: false, bookmarks: [], collectionIds: [] }),
    getFolderStatusesBatch: (itemType: string, itemIds: string[]) =>
      BOOKMARKS_ENABLED
        ? request<{ itemType: string; statuses: Record<string, { isBookmarked: boolean; collectionIds: string[] }> }>('/bookmarks/folder/status-batch', {
            method: 'POST',
            body: JSON.stringify({ itemType, itemIds }),
          })
        : Promise.resolve({
            itemType,
            statuses: Object.fromEntries(itemIds.map((id) => [id, { isBookmarked: false, collectionIds: [] }])),
          }),
  },

  reports: {
    create: (data: { materialId: string; reason: string; description?: string }) =>
      request<{ report: any; message: string }>('/reports', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    check: (materialId: string) =>
      request<{ reported: boolean; report: any | null }>(`/reports/check/${materialId}`),

    list: (params?: { status?: string; page?: number; limit?: number; materialId?: string }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.page) q.set('page', String(params.page));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.materialId) q.set('materialId', params.materialId);
      return request<{ reports: any[]; total: number; page: number; totalPages: number; counts: Record<string, number> }>(`/reports?${q.toString()}`);
    },

    review: (reportId: string, data: { action: 'approve' | 'dismiss'; reviewNote?: string; deleteFile?: boolean }) =>
      request<{ message: string }>(`/reports/${reportId}/review`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },

  notifications: {
    list: (page = 1) =>
      request<{ notifications: any[]; unreadCount: number; total: number; page: number; totalPages: number }>(
        `/notifications?page=${page}`
      ),

    unreadCount: () =>
      request<{ count: number }>('/notifications/unread-count'),

    markRead: (id: string) =>
      request<{ success: boolean }>(`/notifications/${id}/read`, { method: 'PATCH' }),

    markAllRead: () =>
      request<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' }),

    remove: (id: string) =>
      request<{ success: boolean }>(`/notifications/${id}`, { method: 'DELETE' }),
  },

  adminRequests: {
    create: (data: { majorId: string; message?: string }) =>
      request<{ message: string; request: any }>('/admin-requests', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    getMyRequests: () => request<any[]>('/admin-requests/my'),

    list: (params?: { status?: string; page?: number; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.page) q.set('page', String(params.page));
      if (params?.limit) q.set('limit', String(params.limit));
      return request<any>(`/admin-requests?${q.toString()}`);
    },

    review: (requestId: string, data: { action: 'approve' | 'reject'; reviewNote?: string }) =>
      request<{ message: string }>(`/admin-requests/${requestId}/review`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },

  // Assignment Generator — calls backend directly to bypass Next.js proxy timeout
  assignment: {
    getQuestions: async (subject: string, topic: string, templateType: string) => {
      const supabase = createSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${BACKEND_BASE}/api/assignment/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ subject, topic, templateType }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({ error: 'Request failed' }));
        const err: any = new Error(error.message || error.error || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return res.json() as Promise<{ questions: string[] }>;
    },

    generate: async (data: {
      subject: string;
      topic: string;
      academicLevel: string;
      wordCount: number;
      citationStyle: string;
      language: string;
      templateType: string;
      customSections?: string[];
      teacherInstructions: string;
      questionAnswers: string;
      deadline?: string;
    }) => {
      const supabase = createSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 180_000);
      try {
        const res = await fetch(`${BACKEND_BASE}/api/assignment/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(data),
          signal: controller.signal,
        });
        if (!res.ok) {
          const error = await res.json().catch(() => ({ error: 'Request failed' }));
          const err: any = new Error(error.message || error.error || `HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }
        return res.json() as Promise<{
          raw: string;
          humanized: string;
          metadata: { wordCount: number; generatedAt: string; sections: string[] };
        }>;
      } finally {
        clearTimeout(timeout);
      }
    },
  },
};
