import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase';
import prisma from '../config/database';

type UserRole = 'STUDENT' | 'CLASS_REP' | 'UNI_ADMIN' | 'ADMIN';

export interface AuthPayload {
  userId: string;
  email: string;
  universityId: string | null;
  majorId: string | null;
  role: UserRole;
}

interface CachedAuthPayload {
  payload: AuthPayload;
  expiresAt: number;
}

// Short-lived in-memory cache to prevent auth call bursts from repeatedly
// hitting Supabase for the same token on dense pages.
const AUTH_CACHE_TTL_MS = Number(process.env.AUTH_CACHE_TTL_MS || 15000);
const AUTH_CACHE_MAX_ENTRIES = Number(process.env.AUTH_CACHE_MAX_ENTRIES || 1000);
const authPayloadCache = new Map<string, CachedAuthPayload>();
const inFlightAuthPayloads = new Map<string, Promise<AuthPayload | null>>();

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
    // ADMIN (super admin) should NOT be associated with any university
    if (user.role === 'ADMIN' && user.universityId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { universityId: null, majorId: null },
      });
    }
    // Non-admin without university: try to auto-associate from email domain
    if (!user.universityId && user.role !== 'ADMIN') {
      const domain = email.split('@')[1];
      if (domain) {
        const university = await prisma.university.findUnique({ where: { emailDomain: domain } });
        if (university) {
          user = await prisma.user.update({
            where: { id: user.id },
            data: { universityId: university.id },
          });
        }
      }
    }
    return user;
  }

  // Try to find by email (pre-existing user before Supabase migration)
  user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    // Link existing user to Supabase + auto-associate university if missing
    // ADMIN (super admin) should NOT be auto-associated with any university
    const domain = email.split('@')[1];
    const university = (!user.universityId && user.role !== 'ADMIN' && domain)
      ? await prisma.university.findUnique({ where: { emailDomain: domain } })
      : null;

    return prisma.user.update({
      where: { id: user.id },
      data: {
        supabaseId: supabaseUser.id,
        isVerified: true,
        ...(university ? { universityId: university.id } : {}),
      },
    });
  }

  // New user — auto-detect university from email domain
  const domain = email.split('@')[1];
  const university = domain
    ? await prisma.university.findUnique({ where: { emailDomain: domain } })
    : null;

  const displayName =
    supabaseUser.user_metadata?.full_name ||
    supabaseUser.user_metadata?.name ||
    email.split('@')[0];

  return prisma.user.create({
    data: {
      supabaseId: supabaseUser.id,
      email,
      displayName,
      universityId: university?.id || null,
      isVerified: true, // Supabase already verified the email
      avatarUrl: supabaseUser.user_metadata?.avatar_url || null,
    },
  });
}

function isTokenInvalidError(error: any): boolean {
  const status = typeof error?.status === 'number' ? error.status : undefined;
  const code = String(error?.code || '');
  return status === 401 || status === 403 || code === 'PGRST301';
}

function getCachedAuthPayload(token: string): AuthPayload | null {
  const cached = authPayloadCache.get(token);
  if (!cached) return null;

  if (cached.expiresAt <= Date.now()) {
    authPayloadCache.delete(token);
    return null;
  }

  return cached.payload;
}

function setCachedAuthPayload(token: string, payload: AuthPayload): void {
  authPayloadCache.set(token, {
    payload,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });

  // Prune oldest entries when cache grows too large.
  if (authPayloadCache.size > AUTH_CACHE_MAX_ENTRIES) {
    const oldestKey = authPayloadCache.keys().next().value as string | undefined;
    if (oldestKey) authPayloadCache.delete(oldestKey);
  }
}

async function resolveAuthPayloadFromToken(token: string): Promise<AuthPayload | null> {
  const cached = getCachedAuthPayload(token);
  if (cached) return cached;

  const existingPromise = inFlightAuthPayloads.get(token);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    const { data: { user: supabaseUser }, error } = await supabaseAdmin.auth.getUser(token);

    if (error) throw error;
    if (!supabaseUser) return null;

    const user = await findOrCreateUser(supabaseUser);
    if (!user) return null;

    const payload: AuthPayload = {
      userId: user.id,
      email: user.email,
      universityId: user.universityId,
      majorId: user.majorId,
      role: user.role as UserRole,
    };

    setCachedAuthPayload(token, payload);
    return payload;
  })();

  inFlightAuthPayloads.set(token, promise);

  try {
    return await promise;
  } finally {
    inFlightAuthPayloads.delete(token);
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const token = authHeader.split(' ')[1];

    const payload = await resolveAuthPayloadFromToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Could not resolve user account' });
      return;
    }

    req.user = payload;

    next();
  } catch (error: any) {
    // Distinguish auth errors from infrastructure errors (DB/network/upstream)
    // using structured status/code only; avoid message-based false positives.
    if (isTokenInvalidError(error)) {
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

    const payload = await resolveAuthPayloadFromToken(token);
    if (payload) {
      req.user = payload;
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
