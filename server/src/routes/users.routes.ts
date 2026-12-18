import type { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { listUsersQuerySchema } from '../schemas/kudos.schemas.js';

interface UsersRouterOptions {
  prisma: PrismaClient;
  requireAuth: RequestHandler;
}

export function createUsersRouter({ prisma, requireAuth }: UsersRouterOptions): Router {
  const router = Router();

  router.get('/users', requireAuth, async (req, res, next) => {
    try {
      const { search, limit } = listUsersQuerySchema.parse(req.query);
      const currentUserId = req.user!.id;

      const activeColleagues = await prisma.user.findMany({
        where: {
          isActive: true,
          id: { not: currentUserId },
        },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          email: true,
          name: true,
          department: true,
        },
      });

      const normalizedSearch = search?.toLowerCase();
      const filtered = normalizedSearch
        ? activeColleagues.filter(
            (u) =>
              u.name.toLowerCase().includes(normalizedSearch) ||
              u.email.toLowerCase().includes(normalizedSearch)
          )
        : activeColleagues;

      res.json({ users: filtered.slice(0, limit) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
