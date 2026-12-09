import { jest } from '@jest/globals';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuthChallenge, User } from '../src/models/index.js';
import { requireAuth, requireRole } from '../src/middleware/auth.middleware.js';
import { base32Decode, base32Encode, codeAt, currentStep } from '../src/services/totp.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import {
  authCookie,
  challengeCookie,
  lastCode,
  signUp,
  trustedCookie,
  validTraveller,
} from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();
const { email, password } = validTraveller;

function login(cookie) {
  const req = request(app).post('/api/auth/login').send({ email, password });
  return cookie ? req.set('Cookie', cookie) : req;
}

function verify(res, body) {
  return request(app)
    .post('/api/auth/two-step/verify')
    .set('Cookie', challengeCookie(res))
    .send(body);
}

/** Signs up, then turns two-step on in settings. Returns { session, backupCodes, secret }. */
async function withTwoStep(method, details = validTraveller) {
  const session = authCookie(await signUp(app, details));
  const setup = await request(app)
    .post('/api/auth/two-step/setup')
    .set('Cookie', session)
    .send({ method });
  const secret = method === 'totp' ? setup.body.secret.replace(/ /g, '') : undefined;
  const code = method === 'totp' ? codeAt(secret, currentStep()) : lastCode(details.email);
  const confirm = await request(app)
    .post('/api/auth/two-step/setup/confirm')
    .set('Cookie', session)
    .send({ method, code });
  expect(confirm.status).toBe(200);
  return { session, backupCodes: confirm.body.backupCodes, secret };
}

describe('verify email at sign-up', () => {
  it('signs the person in once the emailed code is entered', async () => {
    const res = await signUp(app);
    expect(res.status).toBe(200);
    expect(res.body.user.emailVerified).toBe(true);
    expect(authCookie(res)).toBeDefined();
  });

  it('says how many tries are left after a wrong code', async () => {
    const reg = await request(app).post('/api/auth/register').send(validTraveller);
    const res = await verify(reg, { code: '000000' === lastCode(email) ? '111111' : '000000' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: 'That code doesn’t match. 4 tries left.',
      attemptsLeft: 4,
    });
    expect(authCookie(res)).toBeUndefined();
  });

  it('asks again at sign-in when the email was never confirmed', async () => {
    await request(app).post('/api/auth/register').send(validTraveller);
    const res = await login();
    expect(res.body.twoStep).toMatchObject({ purpose: 'login', method: 'email' });
    expect(authCookie(res)).toBeUndefined();
  });
});

describe('code at sign-in', () => {
  it('sets the auth cookie only after the emailed code is accepted', async () => {
    await withTwoStep('email');
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.user).toBeUndefined();
    expect(res.body.twoStep).toMatchObject({
      method: 'email',
      canUseBackupCode: true,
      canTrustDevice: true,
    });
    expect(authCookie(res)).toBeUndefined();

    const ok = await verify(res, { code: lastCode(email) });
    expect(ok.status).toBe(200);
    expect(authCookie(ok)).toBeDefined();
    expect(ok.body.user.twoStep).toEqual({ enabled: true, method: 'email', required: false });
  });

  it('accepts the current code from an authenticator app', async () => {
    const { secret } = await withTwoStep('totp');
    const res = await login();
    expect(res.body.twoStep).toMatchObject({ method: 'totp', canUseApp: true });

    // The step used during setup cannot be replayed, so use the next one (allowed for clock drift).
    const ok = await verify(res, { code: codeAt(secret, currentStep() + 1), method: 'totp' });
    expect(ok.status).toBe(200);
    expect(authCookie(ok)).toBeDefined();
  });

  it('lets an app user switch to an emailed code', async () => {
    await withTwoStep('totp');
    const res = await login();
    await AuthChallenge.updateMany({}, { lastSentAt: undefined });
    const resend = await request(app)
      .post('/api/auth/two-step/resend')
      .set('Cookie', challengeCookie(res));
    expect(resend.body.twoStep.method).toBe('email');
    const ok = await verify(res, { code: lastCode(email), method: 'email' });
    expect(ok.status).toBe(200);
  });

  it('stores the app secret encrypted and never returns it', async () => {
    const { secret, session } = await withTwoStep('totp');
    const stored = await User.findOne({ email }).select('+twoStep.totpSecret').lean();
    expect(stored.twoStep.totpSecret).not.toContain(secret);
    for (const url of ['/api/auth/two-step', '/api/auth/me']) {
      const res = await request(app).get(url).set('Cookie', session);
      expect(JSON.stringify(res.body)).not.toContain(secret);
    }
  });
});

describe('backup codes', () => {
  it('signs in with a backup code, which then cannot be used again', async () => {
    const { backupCodes } = await withTwoStep('totp');
    expect(backupCodes).toHaveLength(10);
    expect(backupCodes[0]).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    const first = await login();
    const ok = await verify(first, { code: backupCodes[0].toLowerCase(), method: 'backup' });
    expect(ok.status).toBe(200);

    const second = await login();
    const reused = await verify(second, { code: backupCodes[0], method: 'backup' });
    expect(reused.status).toBe(400);

    const status = await request(app).get('/api/auth/two-step').set('Cookie', authCookie(ok));
    expect(status.body.twoStep.backupCodesLeft).toBe(9);
  });

  it('stores only hashes of backup codes', async () => {
    const { backupCodes } = await withTwoStep('email');
    const stored = await User.findOne({ email }).select('+twoStep.backupCodes').lean();
    expect(stored.twoStep.backupCodes).toHaveLength(10);
    expect(stored.twoStep.backupCodes.join()).not.toContain(backupCodes[0].replace('-', ''));
  });
});

describe('trusted device', () => {
  it('skips the code for 30 days on a trusted device', async () => {
    await withTwoStep('email');
    const first = await login();
    const ok = await verify(first, { code: lastCode(email), trustDevice: true });
    const trusted = trustedCookie(ok);
    expect(trusted).toBeDefined();
    expect([].concat(ok.headers['set-cookie']).join(';')).toMatch(/ys_trusted=.*Max-Age=2592000/);

    const again = await login(trusted);
    expect(again.body.user).toBeDefined();
    expect(authCookie(again)).toBeDefined();
  });

  it('asks again once two-step settings change', async () => {
    await withTwoStep('email');
    const first = await login();
    const ok = await verify(first, { code: lastCode(email), trustDevice: true });
    await request(app)
      .post('/api/auth/two-step/disable')
      .set('Cookie', authCookie(ok))
      .send({ password });
    await withTwoStepAgain(authCookie(ok));

    const again = await login(trustedCookie(ok));
    expect(again.body.twoStep).toBeDefined();
  });

  it('a trusted-device cookie can never be used as a session', async () => {
    await withTwoStep('email');
    const ok = await verify(await login(), { code: lastCode(email), trustDevice: true });
    const forged = trustedCookie(ok).replace('ys_trusted=', 'ys_token=');
    const res = await request(app).get('/api/auth/me').set('Cookie', forged);
    expect(res.status).toBe(401);
  });
});

async function withTwoStepAgain(session) {
  await request(app)
    .post('/api/auth/two-step/setup')
    .set('Cookie', session)
    .send({ method: 'email' });
  await request(app)
    .post('/api/auth/two-step/setup/confirm')
    .set('Cookie', session)
    .send({ method: 'email', code: lastCode(email) });
}

describe('required for hosts, guides and admins', () => {
  const hostOnly = express();
  hostOnly.use(cookieParser());
  hostOnly.get('/host-tools', requireAuth, requireRole('host'), (req, res) =>
    res.json({ ok: true }),
  );

  it('a host must set up two-step before reaching host tools', async () => {
    const session = authCookie(await signUp(app, { ...validTraveller, role: 'host' }));
    const blocked = await request(hostOnly).get('/host-tools').set('Cookie', session);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('TWO_STEP_SETUP_REQUIRED');

    await withTwoStepAgain(session);
    const allowed = await request(hostOnly).get('/host-tools').set('Cookie', session);
    expect(allowed.status).toBe(200);
  });

  it('always asks a host for a code at sign-in, and never lets them turn it off', async () => {
    const { session } = await withTwoStep('email', { ...validTraveller, role: 'host' });
    const res = await login();
    expect(res.body.twoStep).toBeDefined();

    const off = await request(app)
      .post('/api/auth/two-step/disable')
      .set('Cookie', session)
      .send({ password });
    expect(off.status).toBe(403);
  });
});

describe('attempt limit', () => {
  it('locks after 5 wrong codes, even for the right code, until a new code is sent', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await withTwoStep('email');
    const res = await login();
    const right = lastCode(email);
    const wrong = right === '123456' ? '654321' : '123456';

    for (let i = 1; i <= 4; i += 1) {
      expect((await verify(res, { code: wrong })).status).toBe(400);
    }
    const fifth = await verify(res, { code: wrong });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error).toMatch(/Wait 15 minutes/);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/two-step locked/));

    expect((await verify(res, { code: right })).status).toBe(429);

    await AuthChallenge.updateMany({}, { lastSentAt: new Date(Date.now() - 31_000) });
    await request(app).post('/api/auth/two-step/resend').set('Cookie', challengeCookie(res));
    expect((await verify(res, { code: lastCode(email) })).status).toBe(200);
    warn.mockRestore();
  });
});

describe('expired code', () => {
  it('says the code expired, and allows a new one after 30 seconds', async () => {
    await withTwoStep('email');
    const res = await login();
    await AuthChallenge.updateMany({}, { codeExpiresAt: new Date(Date.now() - 1000) });

    const expired = await verify(res, { code: lastCode(email) });
    expect(expired.status).toBe(410);
    expect(expired.body.error).toBe('That code has expired. Ask for a new one.');

    const tooSoon = await request(app)
      .post('/api/auth/two-step/resend')
      .set('Cookie', challengeCookie(res));
    expect(tooSoon.status).toBe(429);
    expect(tooSoon.body.resendInSeconds).toBeGreaterThan(0);

    await AuthChallenge.updateMany({}, { lastSentAt: new Date(Date.now() - 31_000) });
    const resent = await request(app)
      .post('/api/auth/two-step/resend')
      .set('Cookie', challengeCookie(res));
    expect(resent.status).toBe(200);
    expect((await verify(res, { code: lastCode(email) })).status).toBe(200);
  });

  it('returns 401 when there is no pending sign-in', async () => {
    const res = await request(app).post('/api/auth/two-step/verify').send({ code: '123456' });
    expect(res.status).toBe(401);
  });
});

describe('authenticator setup', () => {
  it('returns a QR code and an otpauth link for the app', async () => {
    const session = authCookie(await signUp(app));
    const res = await request(app)
      .post('/api/auth/two-step/setup')
      .set('Cookie', session)
      .send({ method: 'totp' });
    expect(res.status).toBe(200);
    expect(res.body.qrSvg).toMatch(/^<svg/);
    expect(res.body.otpauthUrl).toMatch(
      /^otpauth:\/\/totp\/Yatri%20Sathi%3Amaya%40example\.com\?secret=/,
    );
    const secret = res.body.secret.replace(/ /g, '');
    expect(base32Encode(base32Decode(secret))).toBe(secret);
  });

  it('does not turn on with a wrong code', async () => {
    const session = authCookie(await signUp(app));
    await request(app)
      .post('/api/auth/two-step/setup')
      .set('Cookie', session)
      .send({ method: 'totp' });
    const res = await request(app)
      .post('/api/auth/two-step/setup/confirm')
      .set('Cookie', session)
      .send({ method: 'totp', code: '000000' });
    expect(res.status).toBe(400);
    const status = await request(app).get('/api/auth/two-step').set('Cookie', session);
    expect(status.body.twoStep.enabled).toBe(false);
  });
});
