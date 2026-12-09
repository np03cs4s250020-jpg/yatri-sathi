import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { verifyToken } from '../src/services/token.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { authCookie, validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

async function createUser(overrides = {}) {
  const user = new User({ ...validTraveller, ...overrides });
  user.password = overrides.password || validTraveller.password;
  return user.save();
}

describe('POST /api/auth/login', () => {
  const app = createApp();

  it('logs in with valid details and sets a secure HTTP-only cookie holding a JWT', async () => {
    // A traveller with a confirmed email and two-step off signs in with the password alone.
    const saved = await createUser({ emailVerified: true });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'MAYA@example.com', password: validTraveller.password });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'maya@example.com', role: 'traveller' });

    const setCookie = [].concat(res.headers['set-cookie']).join(';');
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const payload = verifyToken(authCookie(res).split('=')[1]);
    expect(payload).toMatchObject({ sub: saved.id, role: 'traveller', typ: 'session' });
  });

  it('gives the same 401 message for a wrong password and an unknown email', async () => {
    await createUser();
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: validTraveller.email, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: validTraveller.password });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Invalid email or password' });
      expect(authCookie(res)).toBeUndefined();
    }
  });

  it('refuses a suspended account with 403 and a clear message', async () => {
    await createUser({ isSuspended: true });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validTraveller.email, password: validTraveller.password });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/suspended/);
    expect(authCookie(res)).toBeUndefined();
  });

  it('returns 400 when the email or password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'maya@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.fields.password).toBe('Please enter your password');
  });
});

describe('login rate limit', () => {
  it('blocks an IP after 10 failed attempts with 429', async () => {
    const app = createApp(); // fresh counters
    await createUser();
    const attempt = () =>
      request(app)
        .post('/api/auth/login')
        .send({ email: validTraveller.email, password: 'wrong-password' });

    for (let i = 0; i < 10; i += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/Too many login attempts/);
  });
});
