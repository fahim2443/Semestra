import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase';
import prisma from '../config/database';

type UserRole = 'STUDENT' | 'CLASS_REP' | 'UNI_ADMIN' | 'ADMIN';
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'fahim2443@gmail.com').toLowerCase();

const getEmailDomain = (email: string): string | null => {
  const at = email.lastIndexOf('@');
  if (at === -1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain || null;
};

const isSuperAdminEmail = (email: string): boolean => email.toLowerCase() === SUPER_ADMIN_EMAIL;

export interface AuthPayload {
  userId: string;
  email: string;
  universityId: string | null;
  majorId: string | null;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

/**
 * Find or create a Prisma User record linked to the Supabase auth user.
 * On first login (Google OAuth or email), we look up by supabaseId or email,
 * and auto-associate with a university if the email domain matches.
 */
async function findOrCreateUser(supabaseUser: { id: string; email?: string; user_metadata?: any }) {
  const email = supabaseUser.email?.toLowerCase();
  if (!email) return null;

  // Try to find by supabaseId first
  let user = await prisma.user.findUnique({ where: { supabaseId: supabaseUser.id } });
  if (user) {
    const isSuperAdmin = isSuperAdminEmail(user.email);

    // Enforce single super-admin ownership by email.
    if (user.role === 'ADMIN' && !isSuperAdmin) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { role: 'STUDENT' },
      });
    }

    // Super admin should not be associated with any university/major.
    if (user.role === 'ADMIN' && isSuperAdmin && (user.universityId || user.majorId)) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { universityId: null, majorId: null },
      });
    }

    // If the configured super-admin account exists but lacks ADMIN role, restore it.
    if (user.role !== 'ADMIN' && isSuperAdmin) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { role: 'ADMIN', universityId: null, majorId: null },
      });
    }

    // Non-admin users should follow their current verified email domain mapping.
    // This self-heals stale/wrong university links when users change email/provider.
    if (user.role !== 'ADMIN') {
      const domain = getEmailDomain(email);
      if (domain) {
        const university = await prisma.university.findUnique({ where: { emailDomain: domain } });
        if (university && user.universityId !== university.id) {
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              universityId: university.id,
              // Prevent cross-university stale major references.
              ...(user.majorId ? { majorId: null } : {}),
            },
          });
        }
      }
    }
    return user;
  }

  // Try to find by email (pre-existing user before Supabase migration)
  user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    const isSuperAdmin = isSuperAdminEmail(user.email);
    const shouldPromoteToAdmin = isSuperAdmin && user.role !== 'ADMIN';
    const shouldDowngradeAdmin = !isSuperAdmin && user.role === 'ADMIN';
    const effectiveRole: UserRole = shouldPromoteToAdmin
      ? 'ADMIN'
      : shouldDowngradeAdmin
        ? 'STUDENT'
        : (user.role as UserRole);

    // Link existing user to Supabase and reconcile university by verified email domain.
    // ADMIN (super admin) should NOT be associated with any university.
    const domain = getEmailDomain(email);
    const university = (effectiveRole !== 'ADMIN' && domain)
      ? await prisma.university.findUnique({ where: { emailDomain: domain } })
      : null;

    const shouldMoveUniversity = !!(university && user.universityId !== university.id);

    return prisma.user.update({
      where: { id: user.id },
      data: {
        supabaseId: supabaseUser.id,
        isVerified: true,
        ...(shouldPromoteToAdmin ? { role: 'ADMIN' } : {}),
        ...(shouldDowngradeAdmin ? { role: 'STUDENT' } : {}),
        ...(effectiveRole === 'ADMIN'
          ? { universityId: null, majorId: null }
          : shouldMoveUniversity
            ? { universityId: university!.id, majorId: null }
            : {}),
      },
    });
  }

  // New user — auto-detect university from email domain
  const domain = getEmailDomain(email);
  const university = domain
    ? await prisma.university.findUnique({ where: { emailDomain: domain } })
    : null;

  const displayName =
    supabaseUser.user_metadata?.full_name ||
    supabaseUser.user_metadata?.name ||
    email.split('@')[0];

  const isSuperAdmin = isSuperAdminEmail(email);

  return prisma.user.create({
    data: {
      supabaseId: supabaseUser.id,
      email,
      displayName,
      universityId: isSuperAdmin ? null : (university?.id || null),
      ...(isSuperAdmin ? { role: 'ADMIN' as const } : {}),
      isVerified: true, // Supabase already verified the email
      avatarUrl: supabaseUser.user_metadata?.avatar_url || null,
    },
  });
}

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const token = authHeader.split(' ')[1];

    // Verify the Supabase JWT
    const { data: { user: supabaseUser }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !supabaseUser) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    // Find or create the Prisma user record
    const user = await findOrCreateUser(supabaseUser);
    if (!user) {
      res.status(401).json({ error: 'Could not resolve user account' });
      return;
    }

    req.user = {
      userId: user.id,
      email: user.email,
      universityId: user.universityId,
      majorId: user.majorId,
      role: user.role as UserRole,
    };

    next();
  } catch (error: any) {
    // Distinguish auth errors from infrastructure errors (DB, network)
    // Auth errors → 401 so client knows token is bad
    // Infrastructure errors → 503 so client retains session and retries later
    const isAuthError =
      error?.message?.includes('expired') ||
      error?.message?.includes('invalid') ||
      error?.message?.includes('jwt') ||
      error?.message?.includes('token') ||
      error?.code === 'PGRST301';

    if (isAuthError) {
      res.status(401).json({ error: 'Invalid or expired token' });
    } else {
      console.error('Auth middleware infrastructure error:', error?.message || error);
      res.status(503).json({ error: 'Service temporarily unavailable' });
    }
  }
};

export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.split(' ')[1];
    const { data: { user: supabaseUser }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !supabaseUser) {
      next();
      return;
    }

    const user = await findOrCreateUser(supabaseUser);
    if (user) {
      req.user = {
        userId: user.id,
        email: user.email,
        universityId: user.universityId,
        majorId: user.majorId,
        role: user.role as UserRole,
      };
    }

    next();
  } catch {
    next();
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
};

export const requireVerified = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { isVerified: true },
  });

  if (!user?.isVerified) {
    res.status(403).json({ error: 'Email verification required' });
    return;
  }

  next();
};

export const requireUniversityAccess = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const universityId = req.params.universityId || req.body?.universityId;
  const slugParam = req.params.slug;
  const slug = Array.isArray(slugParam) ? slugParam[0] : slugParam;

  if (!universityId && !slug) {
    next();
    return;
  }

  const university = await prisma.university.findUnique({
    where: universityId ? { id: Array.isArray(universityId) ? universityId[0] : universityId } : { slug },
    select: { id: true, viewAccess: true },
  });

  if (!university) {
    res.status(404).json({ error: 'University not found' });
    return;
  }

  if (university.viewAccess === 'PUBLIC') {
    next();
    return;
  }

  // University-only access: require auth and matching university
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required for this university' });
    return;
  }

  if (req.user.universityId !== university.id && req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access restricted to university members' });
    return;
  }

  next();
};

/**
 * Require that the authenticated user belongs to the target university.
 * The university is resolved from the request body or by looking up the
 * related entity (major → university, semester → major → university, etc.).
 * ADMIN bypasses the check.
 */
export const requireUniversityMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  // ADMIN can act on any university
  if (req.user.role === 'ADMIN') {
    next();
    return;
  }

  // Gmail / non-university user can never create or modify structure
  if (!req.user.universityId) {
    res.status(403).json({ error: 'You must belong to a university to perform this action' });
    return;
  }

  // Resolve target universityId from body or by traversing relations
  let targetUniversityId: string | null = req.body?.universityId || null;

  if (!targetUniversityId && req.body?.majorId) {
    const major = await prisma.major.findUnique({
      where: { id: req.body.majorId },
      select: { universityId: true },
    });
    targetUniversityId = major?.universityId || null;
  }

  if (!targetUniversityId && req.body?.semesterId) {
    const semester = await prisma.semester.findUnique({
      where: { id: req.body.semesterId },
      include: { major: { select: { universityId: true } } },
    });
    targetUniversityId = semester?.major?.universityId || null;
  }

  if (!targetUniversityId && req.body?.subjectId) {
    const subject = await prisma.subject.findUnique({
      where: { id: req.body.subjectId },
      include: { semester: { include: { major: { select: { universityId: true } } } } },
    });
    targetUniversityId = subject?.semester?.major?.universityId || null;
  }

  if (targetUniversityId && req.user.universityId !== targetUniversityId) {
    res.status(403).json({ error: 'You can only modify structure within your own university' });
    return;
  }

  next();
};
