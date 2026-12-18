import type { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { logModerationEvent } from '../lib/audit.js';
import { BadRequestError, ConflictError, NotFoundError } from '../lib/errors.js';
import {
  createKudosBodySchema,
  deleteKudosBodySchema,
  hideKudosBodySchema,
  kudosIdParamSchema,
  listKudosQuerySchema,
  listModerationKudosQuerySchema,
  unhideKudosBodySchema,
} from '../schemas/kudos.schemas.js';
import { decodeFeedCursor, encodeFeedCursor } from '../utils/cursor.js';

interface KudosRouterOptions {
  prisma: PrismaClient;
  requireAuth: RequestHandler;
  requireAdmin: RequestHandler;
  postRateLimiter: RequestHandler;
}

const kudosPublicSelect = {
  id: true,
  message: true,
  createdAt: true,
  sender: {
    select: {
      id: true,
      name: true,
      department: true,
    },
  },
  recipient: {
    select: {
      id: true,
      name: true,
      department: true,
    },
  },
} as const;

export function createKudosRouter({
  prisma,
  requireAuth,
  requireAdmin,
  postRateLimiter,
}: KudosRouterOptions): Router {
  const router = Router();

  router.get('/kudos', requireAuth, async (req, res, next) => {
    try {
      const { limit, cursor } = listKudosQuerySchema.parse(req.query);
      const decodedCursor = cursor ? decodeFeedCursor(cursor) : null;

      const rows = await prisma.kudos.findMany({
        where: {
          isVisible: true,
          ...(decodedCursor
            ? {
                OR: [
                  { createdAt: { lt: decodedCursor.createdAt } },
                  {
                    AND: [
                      { createdAt: decodedCursor.createdAt },
                      { id: { lt: decodedCursor.id } },
                    ],
                  },
                ],
              }
            : {}),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: kudosPublicSelect,
      });

      const hasMore = rows.length > limit;
      const pageItems = hasMore ? rows.slice(0, limit) : rows;
      const lastItem = pageItems[pageItems.length - 1];

      const nextCursor =
        hasMore && lastItem
          ? encodeFeedCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
          : null;

      res.json({
        items: pageItems.map((item) => ({
          id: item.id,
          message: item.message,
          createdAt: item.createdAt.toISOString(),
          sender: item.sender,
          recipient: item.recipient,
        })),
        nextCursor,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/kudos/moderation', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const { status, limit, cursor } = listModerationKudosQuerySchema.parse(req.query);
      const decodedCursor = cursor ? decodeFeedCursor(cursor) : null;

      const rows = await prisma.kudos.findMany({
        where: {
          ...(status === 'hidden' ? { isVisible: false } : {}),
          ...(decodedCursor
            ? {
                OR: [
                  { createdAt: { lt: decodedCursor.createdAt } },
                  {
                    AND: [
                      { createdAt: decodedCursor.createdAt },
                      { id: { lt: decodedCursor.id } },
                    ],
                  },
                ],
              }
            : {}),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: {
          ...kudosPublicSelect,
          isVisible: true,
          moderatedBy: true,
          moderatedAt: true,
          reasonForModeration: true,
          moderator: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      const hasMore = rows.length > limit;
      const pageItems = hasMore ? rows.slice(0, limit) : rows;
      const lastItem = pageItems[pageItems.length - 1];

      const nextCursor =
        hasMore && lastItem
          ? encodeFeedCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
          : null;

      res.json({
        items: pageItems.map((item) => ({
          id: item.id,
          message: item.message,
          createdAt: item.createdAt.toISOString(),
          isVisible: item.isVisible,
          moderatedBy: item.moderatedBy,
          moderatedAt: item.moderatedAt?.toISOString() ?? null,
          reasonForModeration: item.reasonForModeration,
          moderator: item.moderator,
          sender: item.sender,
          recipient: item.recipient,
        })),
        nextCursor,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/kudos', requireAuth, postRateLimiter, async (req, res, next) => {
    try {
      const { recipientId, message } = createKudosBodySchema.parse(req.body);
      const senderId = req.user!.id;

      if (recipientId === senderId) {
        throw new BadRequestError('Cannot send kudos to yourself');
      }

      const recipient = await prisma.user.findUnique({
        where: { id: recipientId },
        select: { id: true, isActive: true },
      });

      if (!recipient || !recipient.isActive) {
        throw new NotFoundError('Recipient user not found or inactive');
      }

      const created = await prisma.kudos.create({
        data: {
          senderId,
          recipientId,
          message,
          isVisible: true,
        },
        select: kudosPublicSelect,
      });

      res.status(201).json({
        kudos: {
          id: created.id,
          message: created.message,
          createdAt: created.createdAt.toISOString(),
          sender: created.sender,
          recipient: created.recipient,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/kudos/:id/hide', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const { id } = kudosIdParamSchema.parse(req.params);
      const { reason } = hideKudosBodySchema.parse(req.body);
      const moderatorId = req.user!.id;

      const existing = await prisma.kudos.findUnique({
        where: { id },
        select: { id: true, isVisible: true },
      });

      if (!existing) {
        throw new NotFoundError('Kudos message not found');
      }

      if (!existing.isVisible) {
        throw new ConflictError('Kudos message is already hidden');
      }

      const moderatedAt = new Date();
      const updated = await prisma.kudos.update({
        where: { id },
        data: {
          isVisible: false,
          moderatedBy: moderatorId,
          moderatedAt,
          reasonForModeration: reason,
        },
        select: {
          id: true,
          isVisible: true,
          moderatedBy: true,
          moderatedAt: true,
          reasonForModeration: true,
        },
      });

      logModerationEvent({
        action: 'HIDE_KUDOS',
        kudosId: updated.id,
        moderatedBy: moderatorId,
        moderatedAt: moderatedAt.toISOString(),
        reason,
      });

      res.json({
        kudos: {
          id: updated.id,
          isVisible: updated.isVisible,
          moderatedBy: updated.moderatedBy,
          moderatedAt: updated.moderatedAt?.toISOString() ?? null,
          reasonForModeration: updated.reasonForModeration,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/kudos/:id/unhide', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const { id } = kudosIdParamSchema.parse(req.params);
      const { reason } = unhideKudosBodySchema.parse(req.body ?? {});
      const moderatorId = req.user!.id;

      const existing = await prisma.kudos.findUnique({
        where: { id },
        select: { id: true, isVisible: true },
      });

      if (!existing) {
        throw new NotFoundError('Kudos message not found');
      }

      if (existing.isVisible) {
        throw new ConflictError('Kudos message is already visible');
      }

      const moderatedAt = new Date();
      const effectiveReason = reason ?? 'Restored by administrator';
      const updated = await prisma.kudos.update({
        where: { id },
        data: {
          isVisible: true,
          moderatedBy: moderatorId,
          moderatedAt,
          reasonForModeration: effectiveReason,
        },
        select: {
          id: true,
          isVisible: true,
          moderatedBy: true,
          moderatedAt: true,
          reasonForModeration: true,
        },
      });

      logModerationEvent({
        action: 'UNHIDE_KUDOS',
        kudosId: updated.id,
        moderatedBy: moderatorId,
        moderatedAt: moderatedAt.toISOString(),
        reason: effectiveReason,
      });

      res.json({
        kudos: {
          id: updated.id,
          isVisible: updated.isVisible,
          moderatedBy: updated.moderatedBy,
          moderatedAt: updated.moderatedAt?.toISOString() ?? null,
          reasonForModeration: updated.reasonForModeration,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/kudos/:id', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const { id } = kudosIdParamSchema.parse(req.params);
      const { reason } = deleteKudosBodySchema.parse(req.body ?? {});
      const moderatorId = req.user!.id;

      const existing = await prisma.kudos.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundError('Kudos message not found');
      }

      await prisma.kudos.delete({ where: { id } });

      logModerationEvent({
        action: 'DELETE_KUDOS',
        kudosId: id,
        moderatedBy: moderatorId,
        moderatedAt: new Date().toISOString(),
        reason: reason ?? null,
      });

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
