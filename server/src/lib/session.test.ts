import { describe, expect, it } from 'vitest';
import { createSessionToken, verifySessionToken } from './session.js';

const SECRET = 'test-session-secret-with-sufficient-length';

describe('session token signing and verification', () => {
  it('creates and verifies a valid session token', () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken('user-123', SECRET, now);
    const verified = verifySessionToken(token, SECRET, now + 1000);

    expect(verified).toEqual({ userId: 'user-123' });
  });

  it('rejects tampered tokens', () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken('user-123', SECRET, now);
    const [payload, sig] = token.split('.');
    const tampered = `${payload}.${sig.slice(0, -1)}X`;

    expect(verifySessionToken(tampered, SECRET, now + 1000)).toBeNull();
    expect(verifySessionToken(token, 'wrong-secret', now + 1000)).toBeNull();
  });

  it('rejects expired tokens', () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken('user-123', SECRET, now);
    const eightDaysLater = now + 8 * 24 * 60 * 60 * 1000;

    expect(verifySessionToken(token, SECRET, eightDaysLater)).toBeNull();
  });
});
