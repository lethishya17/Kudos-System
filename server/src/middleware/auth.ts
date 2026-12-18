import type { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../lib/session.js';
import type { AuthenticatedUser, UserRole } from '../types/express.js';

function normalizeRole(role: string): UserRole {
  return role === 'ADMIN' ? 'ADMIN' : 'USER';
}

export function createAuthMiddleware(prisma: PrismaClient, sessionSecret: string) {
  const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const token = cookies?.[SESSION_COOKIE_NAME];
      const verified = verifySessionToken(token, sessionSecret);

      if (!verified) {
        next(new UnauthorizedError('Authentication required'));
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: verified.userId },
        select: {
          id: true,
          email: true,
          name: true,
          department: true,
          role: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        next(new UnauthorizedError('User session is invalid or inactive'));
        return;
      }

      const authUser: AuthenticatedUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        department: user.department,
        role: normalizeRole(user.role),
      };

      req.user = authUser;
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin = (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (req.user.role !== 'ADMIN') {
      next(new ForbiddenError('Administrator privileges required'));
      return;
    }

    next();
  };

  return { requireAuth, requireAdmin };
}
