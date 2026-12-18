import { z } from 'zod';
import { BadRequestError } from '../lib/errors.js';

const cursorPayloadSchema = z.object({
  createdAt: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
});

export interface FeedCursor {
  createdAt: Date;
  id: string;
}

export function encodeFeedCursor(cursor: FeedCursor): string {
  const payload = {
    createdAt: cursor.createdAt.toISOString(),
    id: cursor.id,
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeFeedCursor(rawCursor: string): FeedCursor {
  try {
    const decoded = Buffer.from(rawCursor, 'base64url').toString('utf8');
    const parsedJson: unknown = JSON.parse(decoded);
    const parsed = cursorPayloadSchema.parse(parsedJson);
    const createdAt = new Date(parsed.createdAt);

    if (Number.isNaN(createdAt.getTime())) {
      throw new BadRequestError('Invalid pagination cursor');
    }

    return {
      createdAt,
      id: parsed.id,
    };
  } catch {
    throw new BadRequestError('Invalid pagination cursor');
  }
}
