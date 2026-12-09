import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { requireAuth, requireRole } from '../src/middleware/auth.middleware.js';
import { setAuthCookie } from '../src/services/token.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

/** Creates a user with the given role and returns a Cookie header for them. */
async function cookieFor(role, { twoStep = role !== 'traveller' } = {}) {
  const user = new User({
    name: `${role} user`,
    email: `${role}@example.com`,
    country: 'Nepal',
    role,
    emailVerified: true,
    twoStep: twoStep ? { enabled: true, method: 'email' } : {},
  });
  user.password = 'correct-horse-1';
  await user.save();
  let header;
  setAuthCookie({ cookie: (name, value) => (header = `${name}=${value}`) }, user);
  return header;
}

describe('admin endpoints', () => {
  it('returns 401 { error } with no token', async () => {
    const res = await request(app).get('/api/admin/summary');
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });

  it.each(['traveller', 'host', 'guide'])('returns 403 { error } for a %s', async (role) => {
    const res = await request(app)
      .get('/api/admin/summary')
      .set('Cookie', await cookieFor(role));
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('You do not have permission to do this');
  });

  it('lets an admin through and returns user counts', async () => {
    await cookieFor('traveller');
    await cookieFor('host');
    const res = await request(app)
      .get('/api/admin/summary')
      .set('Cookie', await cookieFor('admin'));
    expect(res.status).toBe(200);
    expect(res.body.users).toEqual({ traveller: 1, host: 1, guide: 0, admin: 1 });
    expect(res.body.pendingVerification).toBe(0);
  });
});

describe('two-step sign-in for hosts, guides and admins', () => {
  it.each(['host', 'guide', 'admin'])(
    'a %s without two-step is sent to set it up (403 TWO_STEP_SETUP_REQUIRED)',
    async (role) => {
      const mini = express();
      mini.use(cookieParser());
      mini.get('/tools', requireAuth, requireRole(role), (req, res) => res.json({ ok: true }));
      const res = await request(mini)
        .get('/tools')
        .set('Cookie', await cookieFor(role, { twoStep: false }));
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('TWO_STEP_SETUP_REQUIRED');
    },
  );
});

describe('requireRole with several roles', () => {
  const mini = express();
  mini.use(cookieParser());
  mini.get('/host-tools', requireAuth, requireRole('host', 'guide'), (req, res) =>
    res.json({ ok: true }),
  );

  it.each([
    ['host', 200],
    ['guide', 200],
    ['traveller', 403],
    ['admin', 403],
  ])('%s gets %i', async (role, status) => {
    const res = await request(mini)
      .get('/host-tools')
      .set('Cookie', await cookieFor(role));
    expect(res.status).toBe(status);
  });
});
