import type { NextFunction, Request, Response } from 'express';
import { TooManyRequestsError } from './errors.js';

export interface RateLimiter {
  middleware: (req: Request, res: Response, next: NextFunction) => void;
  reset: () => void;
}

export function createUserRateLimiter(options: { windowMs: number; max: number }): RateLimiter {
  const buckets = new Map<string, number[]>();

  const middleware = (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.user?.id ?? req.ip ?? 'anonymous';
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= options.max) {
      buckets.set(key, recent);
      next(new TooManyRequestsError());
      return;
    }

    recent.push(now);
    buckets.set(key, recent);
    next();
  };

  return {
    middleware,
    reset: () => buckets.clear(),
  };
}
