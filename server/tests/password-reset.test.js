import request from 'supertest';
import { createApp } from '../src/app.js';
import { PasswordReset, User } from '../src/models/index.js';
import { outbox } from '../src/services/email.service.js';
import { passwordChangedEmail, resetEmail } from '../src/services/emailTemplates.js';
import { authCookie, challengeCookie } from './helpers.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(async () => {
  outbox.length = 0;
  await clearTestDB();
});
afterAll(stopTestDB);

// High limits for this file; one test below checks the limiter on its own app.
process.env.FORGOT_RATE_LIMIT = '1000';
process.env.RESET_RATE_LIMIT = '1000';
const app = createApp();

const OLD_PASSWORD = 'correct-horse-1';
const NEW_PASSWORD = 'new-trail-2027';

async function makeUser(extra = {}) {
  const user = new User({
    name: 'Emma Clarke',
    email: 'emma@example.com',
    country: 'United Kingdom',
    role: 'traveller',
    emailVerified: true,
    ...extra,
  });
  user.password = OLD_PASSWORD;
  await user.save();
  return user;
}

const resetMails = (to) => outbox.filter((m) => m.to === to && /Reset your/.test(m.subject));

/** The reset email is sent after the response, so wait for it briefly. */
async function waitForToken(to, count = 1) {
  for (let i = 0; i < 50; i += 1) {
    const mails = resetMails(to);
    if (mails.length >= count) return mails.at(-1).text.match(/#token=([A-Za-z0-9_-]+)/)[1];
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('no reset email');
}
const settle = () => new Promise((r) => setTimeout(r, 150));

const forgot = (email) => request(app).post('/api/auth/forgot-password').send({ email });
const check = (token) => request(app).post('/api/auth/reset-password/check').send({ token });
const reset = (token, password = NEW_PASSWORD, ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0') =>
  request(app).post('/api/auth/reset-password').set('User-Agent', ua).send({ token, password });
const login = (password) =>
  request(app).post('/api/auth/login').send({ email: 'emma@example.com', password });

describe('POST /api/auth/forgot-password', () => {
  it('emails a single-use link for a registered email', async () => {
    const user = await makeUser();
    const res = await forgot('Emma@Example.com');
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/If there’s an account for this email/);

    const token = await waitForToken('emma@example.com');
    expect(token.length).toBeGreaterThanOrEqual(40);
    const mail = resetMails('emma@example.com')[0];
    expect(mail.text).toContain(`/reset-password#token=${token}`);
    expect(mail.html).toContain(`/reset-password#token=${token}`);
    expect(mail.text).toMatch(/30 minutes/);

    const saved = await PasswordReset.findOne({ user: user._id });
    expect(saved.tokenHash).not.toContain(token); // only a hash is stored
    const minutes = (saved.expiresAt - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
  });

  it('gives an unknown email exactly the same answer, and sends nothing', async () => {
    await makeUser();
    const real = await forgot('emma@example.com');
    const unknown = await forgot('nobody@example.com');
    expect(unknown.status).toBe(real.status);
    expect(unknown.body).toEqual(real.body);
    await settle();
    expect(outbox.filter((m) => m.to === 'nobody@example.com')).toHaveLength(0);
  });

  it('sends nothing to a suspended account (same answer)', async () => {
    await makeUser({ isSuspended: true });
    const res = await forgot('emma@example.com');
    expect(res.status).toBe(200);
    await settle();
    expect(resetMails('emma@example.com')).toHaveLength(0);
  });

  it('rejects a missing or malformed email', async () => {
    expect((await forgot('not-an-email')).status).toBe(400);
    expect((await request(app).post('/api/auth/forgot-password').send({})).status).toBe(400);
  });

  it('sends at most one link every 30 seconds, and only the newest link works', async () => {
    await makeUser();
    await forgot('emma@example.com');
    const first = await waitForToken('emma@example.com');
    await forgot('emma@example.com');
    await settle();
    expect(resetMails('emma@example.com')).toHaveLength(1);

    // Straight to the collection: Mongoose won't change createdAt.
    await PasswordReset.collection.updateMany(
      {},
      { $set: { createdAt: new Date(Date.now() - 31_000) } },
    );
    await forgot('emma@example.com');
    const second = await waitForToken('emma@example.com', 2);
    expect(second).not.toBe(first);
    expect((await check(first)).status).toBe(400);
    expect((await check(second)).status).toBe(200);
  });

  it('is rate limited per IP address', async () => {
    process.env.FORGOT_RATE_LIMIT = '2';
    const limited = createApp();
    process.env.FORGOT_RATE_LIMIT = '1000';
    const send = () =>
      request(limited).post('/api/auth/forgot-password').send({ email: 'a@example.com' });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/Too many reset requests/);
  });
});

describe('POST /api/auth/reset-password/check', () => {
  it('says who a good link is for', async () => {
    await makeUser();
    await forgot('emma@example.com');
    const res = await check(await waitForToken('emma@example.com'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ email: 'emma@example.com' });
  });

  it.each([
    ['an unknown link', 'x'.repeat(43)],
    ['a too-short link', 'abc'],
  ])('rejects %s', async (_, token) => {
    const res = await check(token);
    expect(res.status).toBe(400);
  });

  it('rejects an expired link with RESET_INVALID', async () => {
    await makeUser();
    await forgot('emma@example.com');
    const token = await waitForToken('emma@example.com');
    await PasswordReset.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    const res = await check(token);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'This link has expired or was already used. Ask for a new one.',
      code: 'RESET_INVALID',
    });
  });
});

describe('POST /api/auth/reset-password', () => {
  async function linkFor(extra) {
    const user = await makeUser(extra);
    await forgot('emma@example.com');
    return { user, token: await waitForToken('emma@example.com') };
  }

  it('sets the new password and signs in', async () => {
    const { token } = await linkFor();
    const res = await reset(token);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('emma@example.com');
    const cookie = authCookie(res);
    expect(cookie).toBeDefined();
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);

    expect((await login(OLD_PASSWORD)).status).toBe(401);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
  });

  it('works only once', async () => {
    const { token } = await linkFor();
    expect((await reset(token)).status).toBe(200);
    const again = await reset(token, 'another-pass-3');
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('RESET_INVALID');
    expect((await check(token)).status).toBe(400);
  });

  it('lets only one of two requests with the same link through', async () => {
    const { token } = await linkFor();
    const results = await Promise.all([
      reset(token, 'first-pass-11'),
      reset(token, 'second-pass-22'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('rejects an expired link', async () => {
    const { token } = await linkFor();
    await PasswordReset.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    const res = await reset(token);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('RESET_INVALID');
    expect((await login(OLD_PASSWORD)).status).toBe(200);
  });

  it('signs out every other session and trusted device', async () => {
    const { user, token } = await linkFor();
    const before = authCookie(await login(OLD_PASSWORD));
    expect((await request(app).get('/api/auth/me').set('Cookie', before)).status).toBe(200);

    await reset(token);
    const res = await request(app).get('/api/auth/me').set('Cookie', before);
    expect(res.status).toBe(401);
    const saved = await User.findById(user._id);
    expect(saved.sessionVersion).toBe(1);
    expect(saved.twoStep.trustVersion).toBe(1);
  });

  it('emails "Your password was changed"', async () => {
    const { token } = await linkFor();
    await reset(token);
    await settle();
    const mail = outbox.find((m) => m.subject === 'Your password was changed');
    expect(mail.to).toBe('emma@example.com');
    expect(mail.text).toMatch(/Chrome on Windows/);
    expect(mail.text).toMatch(/signed you out on every other device/);
    expect(mail.text).toContain('/forgot-password');
  });

  it.each([
    ['short', 'abc1', 'Password must be at least 8 characters'],
    ['without a number', 'no-numbers-here', 'Include at least one number'],
  ])('rejects a password that is %s', async (_, password, message) => {
    const { token } = await linkFor();
    const res = await reset(token, password);
    expect(res.status).toBe(400);
    expect(res.body.fields.password).toBe(message);
  });

  it('rejects the current password and keeps the link usable', async () => {
    const { token } = await linkFor();
    const res = await reset(token, OLD_PASSWORD);
    expect(res.status).toBe(400);
    expect(res.body.fields.password).toBe('That’s your current password. Choose a new one.');
    expect((await reset(token)).status).toBe(200);
  });

  it('confirms the email of an account that never entered its sign-up code', async () => {
    const { user, token } = await linkFor({ emailVerified: false });
    const res = await reset(token);
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect((await User.findById(user._id)).emailVerified).toBe(true);
  });

  it('still asks a two-step account for its second step', async () => {
    const { token } = await linkFor({
      role: 'host',
      twoStep: { enabled: true, method: 'email' },
    });
    const res = await reset(token);
    expect(res.status).toBe(200);
    expect(res.body.user).toBeUndefined();
    expect(res.body.twoStep).toMatchObject({ purpose: 'login', method: 'email' });
    expect(authCookie(res)).toBeUndefined();
    expect(challengeCookie(res)).toBeDefined();
    expect((await login(NEW_PASSWORD)).body.twoStep).toBeDefined();
  });

  it('refuses a suspended account', async () => {
    const { user, token } = await linkFor();
    await User.updateOne({ _id: user._id }, { isSuspended: true });
    expect((await reset(token)).status).toBe(400);
  });
});

describe('reset emails', () => {
  it('the reset email has the link in the button and the text version', () => {
    const url = 'https://yatrisathi.example/reset-password#token=abc';
    const mail = resetEmail({ url, minutes: 30 });
    expect(mail.subject).toBe('Reset your Yatri Sathi password');
    expect(mail.html).toContain(`href="${url}"`);
    expect(mail.html).toContain('Choose a new password');
    expect(mail.text).toContain(url);
    expect(mail.html).not.toMatch(/Sathi · your travel friend/); // Sathi stays quiet
  });

  it('the changed email escapes the browser name', () => {
    const mail = passwordChangedEmail({ device: '<b>x</b>', resetUrl: 'https://x/forgot' });
    expect(mail.html).not.toContain('<b>x</b>');
    expect(mail.html).toContain('Reset my password');
  });
});
