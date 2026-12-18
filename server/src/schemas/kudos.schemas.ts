import { z } from 'zod';

export const loginBodySchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const listKudosQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().min(1).max(512).optional(),
});

export const listModerationKudosQuerySchema = z.object({
  status: z.enum(['hidden', 'all']).default('hidden'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().min(1).max(512).optional(),
});

export const createKudosBodySchema = z.object({
  recipientId: z.string().uuid('Invalid recipient ID'),
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(500, 'Message cannot exceed 500 characters'),
});

export const kudosIdParamSchema = z.object({
  id: z.string().uuid('Invalid kudos ID'),
});

export const hideKudosBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Moderation reason is required')
    .max(500, 'Moderation reason cannot exceed 500 characters'),
});

export const unhideKudosBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Moderation reason cannot be empty')
    .max(500, 'Moderation reason cannot exceed 500 characters')
    .optional(),
});

export const deleteKudosBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Deletion reason cannot be empty')
    .max(500, 'Deletion reason cannot exceed 500 characters')
    .optional(),
});
