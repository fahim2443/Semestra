import type { User } from '@/types';

/**
 * Permission helpers based on role hierarchy:
 *
 * Gmail user (no university)  → view + download public groups only
 * STUDENT (verified, with uni) → create structure, upload materials, no delete
 * CLASS_REP                    → everything STUDENT can + delete files/folders
 * UNI_ADMIN                    → major-level admin, can manage their major's students
 * ADMIN                        → highest role, full control across all universities (super admin)
 */

const DELETE_ROLES = ['CLASS_REP', 'UNI_ADMIN', 'ADMIN'] as const;
const ELEVATED_ROLES = ['CLASS_REP', 'UNI_ADMIN', 'ADMIN'] as const;

/** User belongs to a university (not a Gmail-only viewer). */
export function hasUniversity(user: User | null | undefined): boolean {
  return !!user?.university;
}

/** User can create structure (majors, semesters, subjects) and upload materials. */
export function canContribute(user: User | null | undefined): boolean {
  if (!user || !user.isVerified) return false;
  if (user.role === 'ADMIN') return true; // Admin can contribute to any university
  return !!user.university;
}

/** User can delete files and structure folders. */
export function canDelete(user: User | null | undefined): boolean {
  return !!user && DELETE_ROLES.includes(user.role as any);
}

/** User can delete materials (same as canDelete but for clarity). */
export function canDeleteMaterial(user: User | null | undefined, uploaderId?: string): boolean {
  if (!user) return false;
  return DELETE_ROLES.includes(user.role as any);
}

/** User has elevated privileges (CLASS_REP+). */
export function isElevated(user: User | null | undefined): boolean {
  return !!user && ELEVATED_ROLES.includes(user.role as any);
}

/** User can manage university settings. */
export function canManageUniversity(user: User | null | undefined): boolean {
  return !!user && user.role === 'ADMIN';
}

/** Check if the user belongs to the given university. ADMIN belongs to all universities. */
export function belongsToUniversity(user: User | null | undefined, universityId: string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return user.university?.id === universityId;
}

/** User can create/upload within a specific university. */
export function canContributeToUniversity(user: User | null | undefined, universityId: string): boolean {
  if (!user || !user.isVerified) return false;
  if (user.role === 'ADMIN') return true;
  return user.university?.id === universityId;
}

/** User can upload to a specific major (must be their own major within their university). */
export function canUploadToMajor(user: User | null | undefined, universityId: string, majorId: string): boolean {
  if (!user || !user.isVerified) return false;
  if (user.role === 'ADMIN') return true;
  return user.university?.id === universityId && user.major?.id === majorId;
}
