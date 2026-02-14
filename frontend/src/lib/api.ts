const API_BASE = '/api';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('semestra_token') : null;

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

  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  // Auth
  auth: {
    register: (data: { email: string; password: string; displayName: string }) =>
      request<{ message: string; userId: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    login: (data: { email: string; password: string }) =>
      request<{ token: string; user: any }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    verifyEmail: (data: { userId: string; code: string }) =>
      request<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    resendOtp: (email: string) =>
      request<{ message: string }>('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    getProfile: () => request<any>('/auth/profile'),
  },

  // Universities
  universities: {
    list: () => request<any[]>('/universities'),
    getBySlug: (slug: string) => request<any>(`/universities/${slug}`),
  },

  // Structure
  structure: {
    getMajors: (universityId: string) => request<any[]>(`/structure/majors/${universityId}`),
    getSemesters: (majorId: string) => request<any[]>(`/structure/semesters/${majorId}`),
    getSubjects: (semesterId: string) => request<any[]>(`/structure/subjects/${semesterId}`),
    getSubject: (subjectId: string) => request<any>(`/structure/subject/${subjectId}`),
    getTopics: (subjectId: string) => request<any[]>(`/structure/topics/${subjectId}`),
    getHierarchy: (universityId: string) => request<any[]>(`/structure/hierarchy/${universityId}`),
    createMajor: (data: { universityId: string; name: string; code: string }) =>
      request<any>('/structure/majors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    createSemester: (data: { majorId: string; name: string; number: number }) =>
      request<any>('/structure/semesters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    createSubject: (data: { semesterId: string; name: string; code: string }) =>
      request<any>('/structure/subjects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  },

  // Materials
  materials: {
    upload: (formData: FormData) =>
      request<any>('/materials', { method: 'POST', body: formData }),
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
    getUniversityLogs: (universityId: string) =>
      request<any>(`/leaderboard/${universityId}/logs`),
  },
};
