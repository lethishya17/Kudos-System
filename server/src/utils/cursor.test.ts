import { describe, expect, it } from 'vitest';
import { BadRequestError } from '../lib/errors.js';
import { decodeFeedCursor, encodeFeedCursor } from './cursor.js';

describe('feed cursor encoding and decoding', () => {
  it('round-trips a valid cursor', () => {
    const createdAt = new Date('2026-12-18T12:00:00.000Z');
    const id = '11111111-1111-4111-8111-111111111101';

    const encoded = encodeFeedCursor({ createdAt, id });
    const decoded = decodeFeedCursor(encoded);

    expect(decoded.createdAt.toISOString()).toBe(createdAt.toISOString());
    expect(decoded.id).toBe(id);
  });

  it('throws BadRequestError on invalid cursor strings', () => {
    expect(() => decodeFeedCursor('not-valid-base64-json')).toThrow(BadRequestError);

    const badUuidCursor = Buffer.from(
      JSON.stringify({ createdAt: '2026-12-18T12:00:00.000Z', id: 'not-a-uuid' }),
      'utf8'
    ).toString('base64url');
    expect(() => decodeFeedCursor(badUuidCursor)).toThrow(BadRequestError);
  });
});
