import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { authCookie, validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

describe('GET /api/auth/me', () => {
  it('returns the logged-in user from the cookie and is never cached', async () => {
    const signup = await request(app).post('/api/auth/register').send(validTraveller);
    const res = await request(app).get('/api/auth/me').set('Cookie', authCookie(signup));

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'maya@example.com', role: 'traveller' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('returns 401 with no cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });

  it('returns 401 for an expired token', async () => {
    const user = new User(validTraveller);
    user.password = validTraveller.password;
    await user.save();
    const expired = jwt.sign({ sub: user.id, role: 'traveller' }, process.env.JWT_SECRET, {
      expiresIn: -10,
    });
    const res = await request(app).get('/api/auth/me').set('Cookie', `ys_token=${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/expired/);
  });

  it('returns 401 for a token signed with another secret', async () => {
    const forged = jwt.sign({ sub: '64b000000000000000000000', role: 'admin' }, 'attacker-secret');
    const res = await request(app).get('/api/auth/me').set('Cookie', `ys_token=${forged}`);
    expect(res.status).toBe(401);
  });

  it('returns 403 once the account is suspended', async () => {
    const signup = await request(app).post('/api/auth/register').send(validTraveller);
    await User.updateOne({ email: validTraveller.email }, { isSuspended: true });
    const res = await request(app).get('/api/auth/me').set('Cookie', authCookie(signup));
    expect(res.status).toBe(403);
  });
});
