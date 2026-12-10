import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { authCookie, challengeCookie, lastCode, validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

describe('POST /api/auth/register (traveller)', () => {
  it('creates a traveller, stores only a bcrypt hash and asks for the emailed code', async () => {
    const reg = await request(app).post('/api/auth/register').send(validTraveller);

    expect(reg.status).toBe(201);
    expect(reg.body.twoStep).toMatchObject({
      purpose: 'signup',
      method: 'email',
      email: 'm••••@example.com',
    });
    expect(authCookie(reg)).toBeUndefined(); // not signed in until the code is entered
    expect(lastCode('maya@example.com')).toMatch(/^\d{6}$/);

    const res = await request(app)
      .post('/api/auth/two-step/verify')
      .set('Cookie', challengeCookie(reg))
      .send({ code: lastCode('maya@example.com') });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Maya Traveller',
      email: 'maya@example.com',
      role: 'traveller',
      country: 'Australia',
      emailVerified: true,
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'maya@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toContain('correct-horse-1');
    expect(await stored.checkPassword('correct-horse-1')).toBe(true);

    const cookie = [].concat(res.headers['set-cookie']).join(';');
    expect(authCookie(res)).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it('returns 409 for an email that is already registered and creates no account', async () => {
    await request(app).post('/api/auth/register').send(validTraveller);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validTraveller, email: 'MAYA@example.com', name: 'Someone Else' });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('An account with this email already exists');
    expect(await User.countDocuments()).toBe(1);
  });

  it.each([
    ['email', { email: 'not-an-email' }, 'Please enter a valid email address'],
    ['password', { password: 'short' }, 'Password must be at least 8 characters'],
    ['password', { password: 'no-numbers-here' }, 'Include at least one number'],
    ['name', { name: '   ' }, 'Please enter your name'],
    ['country', { country: '' }, 'Please enter your country'],
  ])('returns 400 with a message for the %s field (%j)', async (field, override, message) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validTraveller, ...override });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
    expect(res.body.fields[field]).toBe(message);
    expect(await User.countDocuments()).toBe(0);
  });
});
