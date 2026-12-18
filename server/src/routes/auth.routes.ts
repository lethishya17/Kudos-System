import type { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { ForbiddenError, NotFoundError } from '../lib/errors.js';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
} from '../lib/session.js';
import { loginBodySchema } from '../schemas/kudos.schemas.js';

interface AuthRouterOptions {
  prisma: PrismaClient;
  sessionSecret: string;
  isProduction: boolean;
  devAuthEnabled: boolean;
  requireAuth: RequestHandler;
}

export function createAuthRouter({
  prisma,
  sessionSecret,
  isProduction,
  devAuthEnabled,
  requireAuth,
}: AuthRouterOptions): Router {
  const router = Router();

  if (devAuthEnabled && !isProduction) {
    router.get('/auth/dev-users', async (_req, res, next) => {
      try {
        const users = await prisma.user.findMany({
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            email: true,
            name: true,
            department: true,
            role: true,
          },
        });
        res.json({ users });
      } catch (err) {
        next(err);
      }
    });

    router.post('/auth/login', async (req, res, next) => {
      try {
        const { userId } = loginBodySchema.parse(req.body);
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            name: true,
            department: true,
            role: true,
            isActive: true,
          },
        });

        if (!user) {
          throw new NotFoundError('User not found');
        }

        if (!user.isActive) {
          throw new ForbiddenError('User account is inactive');
        }

        const token = createSessionToken(user.id, sessionSecret);
        res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(isProduction));

        res.json({
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            department: user.department,
            role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
          },
        });
      } catch (err) {
        next(err);
      }
    });
  } else {
    router.get('/auth/dev-users', (_req, _res, next) => {
      next(new NotFoundError('Route not found'));
    });

    router.post('/auth/login', (_req, _res, next) => {
      next(new ForbiddenError('Development login is disabled in this environment'));
    });
  }

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.status(204).send();
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
