import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin, supabasePublic } from '../config/supabase';
import prisma from '../config/database';

type UserRole = 'STUDENT' | 'CLASS_REP' | 'UNI_ADMIN' | 'ADMIN';
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'fahim2443@gmail.com').toLowerCase();
const AUTH_TOKEN_CACHE_TTL_MS = parseInt(process.env.AUTH_TOKEN_CACHE_TTL_MS || '120000', 10);
const AUTH_TOKEN_STALE_GRACE_MS = parseInt(process.env.AUTH_TOKEN_STALE_GRACE_MS || '600000', 10);
const AUTH_REMOTE_RETRY_COUNT = Math.max(1, parseInt(process.env.AUTH_REMOTE_RETRY_COUNT || '2', 10));

type SupabaseAuthUser = { id: string; email?: string; user_metadata?: any };

interface CachedTokenUser {
  user: SupabaseAuthUser;
  expiresAt: number;
}

const tokenUserCache = new Map<string, CachedTokenUser>();
const TOKEN_CACHE_MAX_SIZE = 10000;

const cleanupTokenCache = () => {
  const now = Date.now();
  for (const [key, value] of tokenUserCache.entries()) {
    if (value.expiresAt < now) {
      tokenUserCache.delete(key);
    }
  }
  if (tokenUserCache.size > TOKEN_CACHE_MAX_SIZE) {
    const entries = Array.from(tokenUserCache.entries());
    entries.sort((a, b) => a[1].expiresAt - b[1].expiresAt);
    const toRemove = entries.slice(0, entries.length - TOKEN_CACHE_MAX_SIZE);
    for (const [key] of toRemove) {
      tokenUserCache.delete(key);
    }
  }
};

setInterval(cleanupTokenCache, 60000);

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
      authValidationUnavailable?: boolean;
    }
  }
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const parseJwtExpMs = (token: string): number | null => {
  try {
    const payloadRaw = token.split('.')[1];
    if (!payloadRaw) return null;
    const padded = payloadRaw.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as { exp?: number };
    if (!payload?.exp || typeof payload.exp !== 'number') return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
};

const isAuthError = (error: any): boolean => {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '').toUpperCase();
  return (
    msg.includes('expired') ||
    msg.includes('invalid') ||
    msg.includes('jwt') ||
    msg.includes('token') ||
    msg.includes('session') ||
    error?.status === 401 ||
    code === 'PGRST301'
  );
};

const getFreshCachedUser = (token: string): SupabaseAuthUser | null => {
  const entry = tokenUserCache.get(token);
  if (!entry) return null;
  if (entry.expiresAt > Date.now()) return entry.user;
  return null;
};

const getStaleCachedUser = (token: string): SupabaseAuthUser | null => {
  const entry = tokenUserCache.get(token);
  if (!entry) return null;
  const ageMs = Date.now() - entry.expiresAt;
  if (ageMs >= 0 && ageMs <= AUTH_TOKEN_STALE_GRACE_MS) {
    return entry.user;
  }
  return null;
};

const setCachedUser = (token: string, user: SupabaseAuthUser): void => {
  const now = Date.now();
  const expMs = parseJwtExpMs(token);
  const ttlFromExp = expMs ? Math.max(5_000, expMs - now - 5_000) : AUTH_TOKEN_CACHE_TTL_MS;
  const ttl = Math.min(AUTH_TOKEN_CACHE_TTL_MS, ttlFromExp);
  tokenUserCache.set(token, { user, expiresAt: now + ttl });
};

const resolveSupabaseUser = async (token: string): Promise<{ user: SupabaseAuthUser | null; error?: any }> => {
  const cached = getFreshCachedUser(token);
  if (cached) {
    return { user: cached };
  }

  let lastError: any = null;

  for (let attempt = 1; attempt <= AUTH_REMOTE_RETRY_COUNT; attempt++) {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (!error && user) {
      setCachedUser(token, user as SupabaseAuthUser);
      return { user: user as SupabaseAuthUser };
    }

    lastError = error || new Error('Token validation failed');

    // Do not retry invalid/expired token responses.
    if (isAuthError(lastError)) {
      break;
    }

    if (attempt < AUTH_REMOTE_RETRY_COUNT) {
      await delay(100 * attempt);
    }
  }

  // Fallback to public client token validation when admin validation fails.
  // This mitigates transient admin-key issues while still verifying the token
  // against Supabase Auth before trusting it.
  if (lastError && isAuthError(lastError)) {
    let publicError: any = null;

    for (let attempt = 1; attempt <= AUTH_REMOTE_RETRY_COUNT; attempt++) {
      const {
        data: { user },
        error,
      } = await supabasePublic.auth.getUser(token);

      if (!error && user) {
        setCachedUser(token, user as SupabaseAuthUser);
        return { user: user as SupabaseAuthUser };
      }

      publicError = error || new Error('Public token validation failed');

      // Do not retry invalid/expired token responses.
      if (isAuthError(publicError)) {
        break;
      }

      if (attempt < AUTH_REMOTE_RETRY_COUNT) {
        await delay(100 * attempt);
      }
    }

    lastError = publicError || lastError;
  }

  // If Supabase is temporarily unavailable, use recent stale cache as fallback.
  if (lastError && !isAuthError(lastError)) {
    const stale = getStaleCachedUser(token);
    if (stale) {
      return { user: stale };
    }
  }

  return { user: null, error: lastError };
};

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
      res.status(401).json({ error: 'Authentication required', retryable: false });
      return;
    }

    const token = authHeader.split(' ')[1];

    const { user: supabaseUser, error } = await resolveSupabaseUser(token);
    if (!supabaseUser) {
      if (error && !isAuthError(error)) {
        console.error('Auth middleware token validation unavailable:', error?.message || error);
        res.status(503).json({ error: 'Service temporarily unavailable', retryable: true });
        return;
      }
      res.status(401).json({ error: 'Invalid or expired token', retryable: false });
      return;
    }

    // Find or create the Prisma user record
    const user = await findOrCreateUser(supabaseUser);
    if (!user) {
      res.status(401).json({ error: 'Could not resolve user account', retryable: false });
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
    if (isAuthError(error)) {
      res.status(401).json({ error: 'Invalid or expired token', retryable: false });
    } else {
      console.error('Auth middleware infrastructure error:', error?.message || error);
      res.status(503).json({ error: 'Service temporarily unavailable', retryable: true });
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
    const { user: supabaseUser, error } = await resolveSupabaseUser(token);

    if (!supabaseUser) {
      if (error && !isAuthError(error)) {
        req.authValidationUnavailable = true;
      }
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
  } catch (error: any) {
    if (!isAuthError(error)) {
      req.authValidationUnavailable = true;
    }
    next();
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', retryable: false });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions', retryable: false });
      return;
    }
    next();
  };
};

export const requireVerified = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required', retryable: false });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { isVerified: true },
  });

  if (!user?.isVerified) {
    res.status(403).json({ error: 'Email verification required', retryable: false });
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
    res.status(404).json({ error: 'University not found', retryable: false });
    return;
  }

  if (university.viewAccess === 'PUBLIC') {
    next();
    return;
  }

  // University-only access: require auth and matching university
  if (!req.user) {
    if (req.authValidationUnavailable) {
      res.status(503).json({ error: 'Service temporarily unavailable', retryable: true });
      return;
    }
    res.status(401).json({ error: 'Authentication required for this university', retryable: false });
    return;
  }

  if (req.user.universityId !== university.id && req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access restricted to university members', retryable: false });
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
    res.status(401).json({ error: 'Authentication required', retryable: false });
    return;
  }

  // ADMIN can act on any university
  if (req.user.role === 'ADMIN') {
    next();
    return;
  }

  // Gmail / non-university user can never create or modify structure
  if (!req.user.universityId) {
    res.status(403).json({ error: 'You must belong to a university to perform this action', retryable: false });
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
    res.status(403).json({ error: 'You can only modify structure within your own university', retryable: false });
    return;
  }

  next();
};
