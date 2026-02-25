export interface University {
  id: string;
  name: string;
  slug: string;
  emailDomain: string;
  viewAccess: 'UNIVERSITY_ONLY' | 'PUBLIC';
  logoUrl?: string;
  description?: string;
  _count?: { majors: number; users: number };
}

export interface Major {
  id: string;
  name: string;
  code: string;
  universityId: string;
  _count?: { semesters: number };
}

export interface Semester {
  id: string;
  name: string;
  number: number;
  majorId: string;
  _count?: { subjects: number };
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  semesterId: string;
  topics?: Topic[];
  _count?: { materials: number };
  semester?: Semester & { major: Major & { university: University } };
}

export interface Topic {
  id: string;
  name: string;
  subjectId: string;
  _count?: { materials: number };
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'STUDENT' | 'CLASS_REP' | 'UNI_ADMIN' | 'ADMIN';
  isVerified: boolean;
  contributionScore: number;
  avatarUrl?: string;
  createdAt?: string;
  university?: { id: string; name: string; slug: string };
  major?: { id: string; name: string; code: string };
  _count?: { materials: number; upvotes: number };
}

export interface Material {
  id: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileSize: number;
  fileType: string;
  originalFileName: string;
  subjectId: string;
  uploaderId: string;
  materialType: MaterialType;
  currentVersion: number;
  downloadCount: number;
  upvoteCount: number;
  isDeleted: boolean;
  examYear?: number;
  examType?: ExamType;
  difficultyLevel?: DifficultyLevel;
  isImportant: boolean;
  chapters: string[];
  createdAt: string;
  updatedAt: string;
  uploader: {
    id: string;
    email: string;
    displayName: string;
    contributionScore: number;
  };
  versions?: MaterialVersion[];
  topics?: { topicId: string; topic: Topic }[];
  subject?: Subject;
  hasUpvoted?: boolean;
  _count?: { upvotes: number; downloads: number };
}

export interface MaterialVersion {
  id: string;
  materialId: string;
  versionNumber: number;
  fileUrl: string;
  fileSize: number;
  fileType: string;
  originalFileName: string;
  changeNote?: string;
  uploadedById: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  userId: string;
  materialId?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  user?: { id: string; email: string; displayName: string };
  material?: { id: string; title: string };
}

export interface BookmarkCollection {
  id: string;
  userId: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { bookmarks: number };
}

export interface Bookmark {
  id: string;
  userId: string;
  materialId: string;
  collectionId: string;
  createdAt: string;
  collection?: { id: string; name: string };
}

export interface PaginatedResponse<T> {
  materials: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type RequestStatus = 'OPEN' | 'FULFILLED' | 'CLOSED';

export interface MaterialRequest {
  id: string;
  subjectId: string;
  requesterId: string;
  title: string;
  description?: string | null;
  materialType?: MaterialType | null;
  examType?: ExamType | null;
  examYear?: number | null;
  status: RequestStatus;
  closedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  requester?: { id: string; displayName: string; avatarUrl?: string | null };
  fulfillments?: RequestFulfillment[];
  _count?: { fulfillments: number };
  subject?: {
    id: string;
    name: string;
    code: string;
    semester?: { name: string; major?: { name: string; university?: { name: string; slug: string } } };
  };
}

export interface RequestFulfillment {
  id: string;
  requestId: string;
  materialId: string;
  fulfillerId: string;
  createdAt: string;
  material?: {
    id: string;
    title: string;
    materialType: MaterialType;
    fileUrl: string;
    originalFileName: string;
    uploader?: { id: string; displayName: string };
  };
}

export interface Comment {
  id: string;
  materialId: string;
  authorId: string;
  content: string;
  parentId: string | null;
  upvoteCount: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  hasUpvoted?: boolean;
  author?: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
    role: string;
    contributionScore: number;
  };
  replies?: Comment[];
  _count?: { upvotes: number; replies: number };
}

export type ReportReason = 'WRONG_COURSE' | 'SPAM' | 'COPYRIGHT' | 'OTHER';
export type ReportStatus = 'PENDING' | 'APPROVED' | 'DISMISSED';

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  WRONG_COURSE: 'Wrong course / misclassified',
  SPAM: 'Spam or irrelevant content',
  COPYRIGHT: 'Copyright violation',
  OTHER: 'Other issue',
};

export interface Report {
  id: string;
  materialId: string;
  reporterId: string;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
  reporter?: { id: string; displayName: string; email: string; avatarUrl: string | null; role: string };
  reviewedBy?: { id: string; displayName: string } | null;
  material?: {
    id: string;
    title: string;
    materialType: string;
    isDeleted: boolean;
    uploader?: { id: string; displayName: string; email: string };
    subject?: { name: string; semester?: { name: string; major?: { name: string; university?: { name: string; slug: string } } } };
  };
}

export type MaterialType =
  | 'LECTURE_NOTE'
  | 'SLIDE'
  | 'ASSIGNMENT'
  | 'LAB_REPORT'
  | 'QUESTION_PAPER'
  | 'SOLUTION'
  | 'REFERENCE'
  | 'SYLLABUS'
  | 'OTHER';

export type ExamType = 'MIDTERM' | 'FINAL' | 'RETAKE' | 'QUIZ' | 'CLASS_TEST';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  LECTURE_NOTE: 'Lecture Note',
  SLIDE: 'Slide',
  ASSIGNMENT: 'Assignment',
  LAB_REPORT: 'Lab Report',
  QUESTION_PAPER: 'Question Paper',
  SOLUTION: 'Solution',
  REFERENCE: 'Reference',
  SYLLABUS: 'Syllabus',
  OTHER: 'Other',
};

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  MIDTERM: 'Midterm',
  FINAL: 'Final',
  RETAKE: 'Retake',
  QUIZ: 'Quiz',
  CLASS_TEST: 'Class Test',
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  EASY: 'Easy',
  MEDIUM: 'Medium',
  HARD: 'Hard',
};

// ─── Notifications ────────────────────────────────────────────────────────────

export type NotificationType = 'UPVOTE' | 'COMMENT' | 'REPLY' | 'REQUEST_FULFILLED' | 'ROLE_UPDATED' | 'ADMIN_REQUEST';

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  UPVOTE: 'Upvote',
  COMMENT: 'Comment',
  REPLY: 'Reply',
  REQUEST_FULFILLED: 'Request Fulfilled',
  ROLE_UPDATED: 'Role Updated',
  ADMIN_REQUEST: 'Admin Request',
};

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  actorId: string | null;
  materialId: string | null;
  createdAt: string;
  actor?: { id: string; displayName: string; avatarUrl: string | null } | null;
}

// ─── Admin Requests ───────────────────────────────────────────────────────────

export type AdminRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AdminRequest {
  id: string;
  userId: string;
  universityId: string;
  majorId: string;
  status: AdminRequestStatus;
  message: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    role: string;
    isVerified: boolean;
  };
  university?: { id: string; name: string; slug: string };
  major?: { id: string; name: string; code: string };
}

export interface PredefinedUniversity {
  id: string;
  name: string;
  emailDomain: string;
  country?: string;
}
