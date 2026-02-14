import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import prisma from '../config/database';

type UserRole = 'STUDENT' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN';

export interface AuthPayload {
  userId: string;
  email: string;
  universityId: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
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
    const decoded = jwt.verify(token, config.jwt.secret) as AuthPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, universityId: true, role: true, isVerified: true },
    });

    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    req.user = {
      userId: user.id,
      email: user.email,
      universityId: user.universityId,
      role: user.role,
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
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
    const decoded = jwt.verify(token, config.jwt.secret) as AuthPayload;
    req.user = decoded;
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
  
  if (!universityId) {
    next();
    return;
  }

  const university = await prisma.university.findUnique({
    where: { id: universityId },
    select: { viewAccess: true },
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

  if (req.user.universityId !== universityId && req.user.role !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Access restricted to university members' });
    return;
  }

  next();
};
