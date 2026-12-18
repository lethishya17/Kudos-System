import type { PrismaClient } from '@prisma/client';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { NotFoundError, errorHandler } from './lib/errors.js';
import { createUserRateLimiter, type RateLimiter } from './lib/rateLimit.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createKudosRouter } from './routes/kudos.routes.js';
import { createUsersRouter } from './routes/users.routes.js';

export interface CreateAppOptions {
  prisma: PrismaClient;
  sessionSecret: string;
  isProduction: boolean;
  devAuthEnabled: boolean;
  clientOrigin: string;
  kudosRateLimiter?: RateLimiter;
}

export function createApp(options: CreateAppOptions): Express {
  const {
    prisma,
    sessionSecret,
    isProduction,
    devAuthEnabled,
    clientOrigin,
    kudosRateLimiter = createUserRateLimiter({
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 20,
    }),
  } = options;

  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(
    cors({
      origin: clientOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '16kb' }));

  const { requireAuth, requireAdmin } = createAuthMiddleware(prisma, sessionSecret);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    '/api',
    createAuthRouter({
      prisma,
      sessionSecret,
      isProduction,
      devAuthEnabled,
      requireAuth,
    })
  );
  app.use('/api', createUsersRouter({ prisma, requireAuth }));
  app.use(
    '/api',
    createKudosRouter({
      prisma,
      requireAuth,
      requireAdmin,
      postRateLimiter: kudosRateLimiter.middleware,
    })
  );

  app.use('/api/*', (_req, _res, next) => {
    next(new NotFoundError('API endpoint not found'));
  });

  app.use(errorHandler);
  return app;
}
