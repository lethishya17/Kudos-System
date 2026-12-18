import { afterEach, describe, expect, it, vi } from 'vitest';

const ORIGINAL_ENV = { ...process.env };

async function loadEnvModule(overrides: Record<string, string | undefined>) {
  vi.resetModules();
  process.env = { ...ORIGINAL_ENV, ...overrides };
  return import('./env.js');
}

describe('env configuration', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.resetModules();
  });

  it('allows dev auth mode in development', async () => {
    const mod = await loadEnvModule({
      NODE_ENV: 'development',
      AUTH_MODE: 'dev',
      DATABASE_URL: 'file:./dev.db',
      SESSION_SECRET: 'dev-only-secret-change-in-production-32chars',
    });

    expect(mod.isDevAuthEnabled()).toBe(true);
  });

  it('strictly rejects dev auth mode when NODE_ENV is production', async () => {
    await expect(
      loadEnvModule({
        NODE_ENV: 'production',
        AUTH_MODE: 'dev',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/kudos',
        SESSION_SECRET: 'a-strong-production-session-secret-value-1234',
      })
    ).rejects.toThrow(/strictly forbidden in production/);
  });

  it('disables dev auth in production with sso mode', async () => {
    const mod = await loadEnvModule({
      NODE_ENV: 'production',
      AUTH_MODE: 'sso',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/kudos',
      SESSION_SECRET: 'a-strong-production-session-secret-value-1234',
    });

    expect(mod.isDevAuthEnabled()).toBe(false);
  });
});
