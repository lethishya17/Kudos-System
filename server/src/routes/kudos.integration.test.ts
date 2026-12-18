import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createUserRateLimiter } from '../lib/rateLimit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
const testDbPath = path.join(serverRoot, 'prisma', 'test-integration.db');
const testDbUrl = `file:${testDbPath.replace(/\\/g, '/')}`;

const USER_1_ID = '11111111-1111-4111-8111-111111111101';
const USER_2_ID = '11111111-1111-4111-8111-111111111102';
const ADMIN_ID = '11111111-1111-4111-8111-111111111105';
const INACTIVE_ID = '11111111-1111-4111-8111-111111111106';

const SESSION_SECRET = 'integration-test-session-secret-32chars';

let prisma: PrismaClient;
let rateLimiter = createUserRateLimiter({ windowMs: 60_000, max: 50 });

function buildApp(overrides?: { isProduction?: boolean; devAuthEnabled?: boolean; maxRate?: number }) {
  const limiter = overrides?.maxRate
    ? createUserRateLimiter({ windowMs: 60_000, max: overrides.maxRate })
    : rateLimiter;

  return createApp({
    prisma,
    sessionSecret: SESSION_SECRET,
    isProduction: overrides?.isProduction ?? false,
    devAuthEnabled: overrides?.devAuthEnabled ?? true,
    clientOrigin: 'http://localhost:5173',
    kudosRateLimiter: limiter,
  });
}

async function loginAs(app: ReturnType<typeof createApp>, userId: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ userId });
  expect(res.status).toBe(200);
  return agent;
}

describe('Kudos API & Admin Moderation Integration', () => {
  beforeAll(() => {
    for (const file of [testDbPath, `${testDbPath}-journal`]) {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }

    const prismaBin = path.resolve(
      serverRoot,
      '..',
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'prisma.cmd' : 'prisma'
    );

    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: serverRoot,
      env: { ...process.env, DATABASE_URL: testDbUrl },
      shell: process.platform === 'win32',
      stdio: 'pipe',
    });

    prisma = new PrismaClient({
      datasources: { db: { url: testDbUrl } },
    });
  });

  beforeEach(async () => {
    rateLimiter.reset();
    await prisma.kudos.deleteMany();
    await prisma.user.deleteMany();

    await prisma.user.createMany({
      data: [
        {
          id: USER_1_ID,
          email: 'jordan.lee@company.internal',
          name: 'Jordan Lee',
          department: 'Engineering',
          role: 'USER',
          isActive: true,
        },
        {
          id: USER_2_ID,
          email: 'alex.rivera@company.internal',
          name: 'Alex Rivera',
          department: 'Design',
          role: 'USER',
          isActive: true,
        },
        {
          id: ADMIN_ID,
          email: 'morgan.patel@company.internal',
          name: 'Morgan Patel',
          department: 'People Ops',
          role: 'ADMIN',
          isActive: true,
        },
        {
          id: INACTIVE_ID,
          email: 'casey.former@company.internal',
          name: 'Casey Former',
          department: 'Engineering',
          role: 'USER',
          isActive: false,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    for (const file of [testDbPath, `${testDbPath}-journal`]) {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }
  });

  describe('Authentication & Production Guards', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const app = buildApp();
      const fakeId = '33333333-3333-4333-8333-333333333301';

      expect((await request(app).get('/api/me')).status).toBe(401);
      expect((await request(app).get('/api/users')).status).toBe(401);
      expect((await request(app).get('/api/kudos')).status).toBe(401);
      expect((await request(app).get('/api/kudos/moderation')).status).toBe(401);
      expect((await request(app).post('/api/kudos').send({ recipientId: USER_2_ID, message: 'Hi' })).status).toBe(401);
      expect((await request(app).patch(`/api/kudos/${fakeId}/hide`).send({ reason: 'Spam' })).status).toBe(401);
      expect((await request(app).patch(`/api/kudos/${fakeId}/unhide`).send({})).status).toBe(401);
      expect((await request(app).delete(`/api/kudos/${fakeId}`)).status).toBe(401);
    });

    it('disables dev login and dev-users endpoints in production mode', async () => {
      const prodApp = buildApp({ isProduction: true, devAuthEnabled: false });

      const devUsersRes = await request(prodApp).get('/api/auth/dev-users');
      expect(devUsersRes.status).toBe(404);

      const devLoginRes = await request(prodApp).post('/api/auth/login').send({ userId: USER_1_ID });
      expect(devLoginRes.status).toBe(403);
    });

    it('blocks inactive users from logging in and supports logout', async () => {
      const app = buildApp();

      const inactiveRes = await request(app).post('/api/auth/login').send({ userId: INACTIVE_ID });
      expect(inactiveRes.status).toBe(403);

      const agent = await loginAs(app, USER_1_ID);
      const meRes = await agent.get('/api/me');
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.role).toBe('USER');

      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).toBe(204);

      const afterLogout = await agent.get('/api/me');
      expect(afterLogout.status).toBe(401);
    });
  });

  describe('Colleague Directory & Kudos Submission / Feed', () => {
    it('lists active colleagues excluding self and supports case-insensitive search', async () => {
      const app = buildApp();
      const agent = await loginAs(app, USER_1_ID);

      const allRes = await agent.get('/api/users');
      expect(allRes.status).toBe(200);
      const ids = allRes.body.users.map((u: { id: string }) => u.id);
      expect(ids).toEqual([USER_2_ID, ADMIN_ID]); // Alex Rivera, Morgan Patel (alphabetical)
      expect(ids).not.toContain(USER_1_ID);
      expect(ids).not.toContain(INACTIVE_ID);

      const searchRes = await agent.get('/api/users?search=alex');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.users).toHaveLength(1);
      expect(searchRes.body.users[0].id).toBe(USER_2_ID);
    });

    it('allows submitting kudos and retrieves them newest-first on the public feed', async () => {
      const app = buildApp();
      const agent = await loginAs(app, USER_1_ID);

      const createRes = await agent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: '  Thank you for pairing on the accessibility review!  ',
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.kudos.message).toBe(
        'Thank you for pairing on the accessibility review!'
      );
      expect(createRes.body.kudos.sender.id).toBe(USER_1_ID);
      expect(createRes.body.kudos.recipient.id).toBe(USER_2_ID);

      const feedRes = await agent.get('/api/kudos');
      expect(feedRes.status).toBe(200);
      expect(feedRes.body.items).toHaveLength(1);
      expect(feedRes.body.items[0].id).toBe(createRes.body.kudos.id);
      expect(feedRes.body.nextCursor).toBeNull();
    });

    it('enforces self-kudos prevention, message length bounds, and active recipient checks', async () => {
      const app = buildApp();
      const agent = await loginAs(app, USER_1_ID);

      const selfRes = await agent.post('/api/kudos').send({
        recipientId: USER_1_ID,
        message: 'Kudos to myself!',
      });
      expect(selfRes.status).toBe(400);

      const emptyRes = await agent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: '    ',
      });
      expect(emptyRes.status).toBe(400);

      const tooLongRes = await agent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'a'.repeat(501),
      });
      expect(tooLongRes.status).toBe(400);

      const inactiveRecipientRes = await agent.post('/api/kudos').send({
        recipientId: INACTIVE_ID,
        message: 'Thanks!',
      });
      expect(inactiveRecipientRes.status).toBe(404);
    });

    it('paginates the public feed in 20-item pages without duplicates', async () => {
      const app = buildApp();
      const agent = await loginAs(app, USER_1_ID);

      const baseTime = new Date('2026-12-18T10:00:00.000Z').getTime();
      for (let i = 0; i < 25; i++) {
        await prisma.kudos.create({
          data: {
            senderId: USER_1_ID,
            recipientId: USER_2_ID,
            message: `Appreciation #${i + 1}`,
            createdAt: new Date(baseTime + i * 1000),
            isVisible: true,
          },
        });
      }

      const page1 = await agent.get('/api/kudos');
      expect(page1.status).toBe(200);
      expect(page1.body.items).toHaveLength(20);
      expect(page1.body.items[0].message).toBe('Appreciation #25');
      expect(page1.body.nextCursor).toBeTruthy();

      const page2 = await agent.get(`/api/kudos?cursor=${encodeURIComponent(page1.body.nextCursor)}`);
      expect(page2.status).toBe(200);
      expect(page2.body.items).toHaveLength(5);
      expect(page2.body.items[4].message).toBe('Appreciation #1');
      expect(page2.body.nextCursor).toBeNull();

      const allIds = [...page1.body.items, ...page2.body.items].map((k: { id: string }) => k.id);
      expect(new Set(allIds).size).toBe(25);
    });

    it('enforces per-user rate limiting on kudos creation', async () => {
      const app = buildApp({ maxRate: 2 });
      const agent = await loginAs(app, USER_1_ID);

      expect((await agent.post('/api/kudos').send({ recipientId: USER_2_ID, message: 'One' })).status).toBe(201);
      expect((await agent.post('/api/kudos').send({ recipientId: USER_2_ID, message: 'Two' })).status).toBe(201);
      expect((await agent.post('/api/kudos').send({ recipientId: USER_2_ID, message: 'Three' })).status).toBe(429);
    });
  });

  describe('Administrator Content Moderation', () => {
    it('allows an admin to hide a kudos message, records audit fields, and removes it from the public feed', async () => {
      const app = buildApp();
      const memberAgent = await loginAs(app, USER_1_ID);
      const adminAgent = await loginAs(app, ADMIN_ID);

      const created = await memberAgent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'Inappropriate message for moderation test',
      });
      const kudosId = created.body.kudos.id as string;

      const hideRes = await adminAgent.patch(`/api/kudos/${kudosId}/hide`).send({
        reason: 'Violates workplace tone policy',
      });
      expect(hideRes.status).toBe(200);
      expect(hideRes.body.kudos.isVisible).toBe(false);
      expect(hideRes.body.kudos.moderatedBy).toBe(ADMIN_ID);
      expect(hideRes.body.kudos.moderatedAt).toBeTruthy();
      expect(hideRes.body.kudos.reasonForModeration).toBe('Violates workplace tone policy');

      // Public feed must no longer include hidden kudos
      const feedRes = await memberAgent.get('/api/kudos');
      expect(feedRes.status).toBe(200);
      expect(feedRes.body.items).toHaveLength(0);

      // Verify DB persistence directly
      const dbRow = await prisma.kudos.findUnique({ where: { id: kudosId } });
      expect(dbRow?.isVisible).toBe(false);
      expect(dbRow?.moderatedBy).toBe(ADMIN_ID);
      expect(dbRow?.moderatedAt).toBeInstanceOf(Date);
      expect(dbRow?.reasonForModeration).toBe('Violates workplace tone policy');

      // Re-hiding returns 409 Conflict to preserve original audit record
      const repeatHide = await adminAgent.patch(`/api/kudos/${kudosId}/hide`).send({
        reason: 'Second attempt',
      });
      expect(repeatHide.status).toBe(409);
    });

    it('allows an admin to unhide a hidden kudos message and restores it to the public feed', async () => {
      const app = buildApp();
      const adminAgent = await loginAs(app, ADMIN_ID);

      const created = await prisma.kudos.create({
        data: {
          senderId: USER_1_ID,
          recipientId: USER_2_ID,
          message: 'Hidden then restored message',
          isVisible: false,
          moderatedBy: ADMIN_ID,
          moderatedAt: new Date(),
          reasonForModeration: 'Accidental hide',
        },
      });

      const beforeFeed = await adminAgent.get('/api/kudos');
      expect(beforeFeed.body.items).toHaveLength(0);

      const unhideRes = await adminAgent.patch(`/api/kudos/${created.id}/unhide`).send({
        reason: 'Reviewed and cleared',
      });
      expect(unhideRes.status).toBe(200);
      expect(unhideRes.body.kudos.isVisible).toBe(true);
      expect(unhideRes.body.kudos.moderatedBy).toBe(ADMIN_ID);
      expect(unhideRes.body.kudos.reasonForModeration).toBe('Reviewed and cleared');

      const afterFeed = await adminAgent.get('/api/kudos');
      expect(afterFeed.body.items).toHaveLength(1);
      expect(afterFeed.body.items[0].id).toBe(created.id);
    });

    it('allows an admin to permanently delete a kudos message', async () => {
      const app = buildApp();
      const memberAgent = await loginAs(app, USER_1_ID);
      const adminAgent = await loginAs(app, ADMIN_ID);

      const created = await memberAgent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'Message to permanently delete',
      });
      const kudosId = created.body.kudos.id as string;

      const deleteRes = await adminAgent.delete(`/api/kudos/${kudosId}`).send({
        reason: 'Severe policy violation',
      });
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body).toEqual({ deleted: true, id: kudosId });

      const dbRow = await prisma.kudos.findUnique({ where: { id: kudosId } });
      expect(dbRow).toBeNull();

      const feedRes = await memberAgent.get('/api/kudos');
      expect(feedRes.body.items).toHaveLength(0);

      const secondDelete = await adminAgent.delete(`/api/kudos/${kudosId}`);
      expect(secondDelete.status).toBe(404);
    });

    it('prevents non-admin users from hiding, unhiding, or deleting kudos (403 Forbidden)', async () => {
      const app = buildApp();
      const memberAgent = await loginAs(app, USER_1_ID);

      const created = await memberAgent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'Protected kudos entry',
      });
      const kudosId = created.body.kudos.id as string;

      const hideRes = await memberAgent.patch(`/api/kudos/${kudosId}/hide`).send({
        reason: 'Unauthorized attempt',
      });
      expect(hideRes.status).toBe(403);

      const unhideRes = await memberAgent.patch(`/api/kudos/${kudosId}/unhide`).send({});
      expect(unhideRes.status).toBe(403);

      const deleteRes = await memberAgent.delete(`/api/kudos/${kudosId}`);
      expect(deleteRes.status).toBe(403);

      const modListRes = await memberAgent.get('/api/kudos/moderation');
      expect(modListRes.status).toBe(403);

      // Verify record remains untouched and visible
      const dbRow = await prisma.kudos.findUnique({ where: { id: kudosId } });
      expect(dbRow?.isVisible).toBe(true);
      expect(dbRow?.moderatedBy).toBeNull();
    });

    it('allows an admin to list hidden kudos in the moderation endpoint', async () => {
      const app = buildApp();
      const memberAgent = await loginAs(app, USER_1_ID);
      const adminAgent = await loginAs(app, ADMIN_ID);

      const first = await memberAgent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'Visible message',
      });
      const second = await memberAgent.post('/api/kudos').send({
        recipientId: USER_2_ID,
        message: 'Moderated message',
      });

      await adminAgent.patch(`/api/kudos/${second.body.kudos.id}/hide`).send({
        reason: 'Off-topic comment',
      });

      const hiddenOnly = await adminAgent.get('/api/kudos/moderation?status=hidden');
      expect(hiddenOnly.status).toBe(200);
      expect(hiddenOnly.body.items).toHaveLength(1);
      expect(hiddenOnly.body.items[0].id).toBe(second.body.kudos.id);
      expect(hiddenOnly.body.items[0].isVisible).toBe(false);
      expect(hiddenOnly.body.items[0].reasonForModeration).toBe('Off-topic comment');
      expect(hiddenOnly.body.items[0].moderator.id).toBe(ADMIN_ID);

      const allItems = await adminAgent.get('/api/kudos/moderation?status=all');
      expect(allItems.status).toBe(200);
      expect(allItems.body.items.map((i: { id: string }) => i.id)).toContain(first.body.kudos.id);
      expect(allItems.body.items.map((i: { id: string }) => i.id)).toContain(second.body.kudos.id);
    });
  });
});
