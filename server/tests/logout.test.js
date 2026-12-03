import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { authCookie, validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

describe('POST /api/auth/logout', () => {
  it('clears the auth cookie', async () => {
    const signup = await request(app).post('/api/auth/register').send(validTraveller);
    const res = await request(app).post('/api/auth/logout').set('Cookie', authCookie(signup));

    expect(res.status).toBe(204);
    const cleared = [].concat(res.headers['set-cookie']).find((c) => c.startsWith('ys_token='));
    expect(cleared).toMatch(/^ys_token=;/);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cleared).toMatch(/HttpOnly/i);
  });

  it('works even when nobody is logged in', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
  });

  it('leaves protected endpoints returning 401 once the browser drops the cookie', async () => {
    await request(app).post('/api/auth/logout');
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
