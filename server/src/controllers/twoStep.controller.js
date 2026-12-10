import QRCode from 'qrcode';
import AuthChallenge from '../models/AuthChallenge.js';
import User from '../models/User.js';
import { decrypt, encrypt } from '../services/secrets.service.js';
import {
  clearChallengeCookie,
  readChallengeId,
  setAuthCookie,
  setTrustedCookie,
} from '../services/token.service.js';
import { generateSecret, groupSecret, otpauthUrl } from '../services/totp.service.js';
import {
  TwoStepError,
  challengeInfo,
  checkChallengeCode,
  loadUserWithSecrets,
  maskEmail,
  newBackupCodes,
  resendEmailCode,
  startChallenge,
  twoStepStatus,
} from '../services/twoStep.service.js';
import { publicUser } from './auth.controller.js';

const EXPIRED = 'Your sign-in has timed out. Please sign in again.';

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof TwoStepError) {
        return res.status(err.status).json({ error: err.message, ...err.extra });
      }
      return next(err);
    }
  };
}

/** The pending sign-up/sign-in challenge from the cookie, with its user. 401 when there is none. */
async function pendingChallenge(req) {
  const id = readChallengeId(req);
  const challenge = id && (await AuthChallenge.findById(id));
  if (!challenge || challenge.purpose === 'setup' || challenge.expiresAt < new Date()) {
    throw new TwoStepError(401, EXPIRED);
  }
  const user = await loadUserWithSecrets(challenge.user);
  if (!user) throw new TwoStepError(401, EXPIRED);
  if (user.isSuspended) {
    throw new TwoStepError(403, 'Your account has been suspended. Please contact support.');
  }
  return { challenge, user };
}

// ---------- the second step at sign-up and sign-in (no session yet) ----------

export const getChallenge = handle(async (req, res) => {
  const { challenge, user } = await pendingChallenge(req);
  res.set('Cache-Control', 'no-store');
  res.json({ twoStep: challengeInfo(challenge, user) });
});

export const verifyChallenge = handle(async (req, res) => {
  const { challenge, user } = await pendingChallenge(req);
  const method = req.body.method || challenge.method;
  if (challenge.purpose === 'signup' && method !== 'email') {
    throw new TwoStepError(400, 'Enter the code we emailed you.');
  }
  await checkChallengeCode(challenge, user, { code: req.body.code, method });

  if (method === 'email') user.emailVerified = true; // the emailed code proves the address
  await user.save();
  await challenge.deleteOne();
  clearChallengeCookie(res);
  if (req.body.trustDevice === true && challenge.purpose === 'login') setTrustedCookie(res, user);
  setAuthCookie(res, user);
  res.json({ user: publicUser(user) });
});

export const resendChallenge = handle(async (req, res) => {
  const { challenge, user } = await pendingChallenge(req);
  await resendEmailCode(challenge, user, { userAgent: req.get('user-agent') });
  res.json({ twoStep: challengeInfo(challenge, user) });
});

// ---------- settings (signed in) ----------

export const getStatus = handle(async (req, res) => {
  const user = await loadUserWithSecrets(req.user.id);
  res.json({ twoStep: twoStepStatus(user), email: user.email });
});

/** Step 1 of turning two-step on: an app secret + QR code, or an emailed code. */
export const startSetup = handle(async (req, res) => {
  const user = await loadUserWithSecrets(req.user.id);
  if (req.body.method === 'totp') {
    const secret = generateSecret();
    user.twoStep.pendingTotpSecret = encrypt(secret);
    await user.save();
    await startChallenge(user, 'setup', { method: 'totp' }); // tracks wrong attempts
    const url = otpauthUrl(secret, user.email);
    const qr = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#0B1620' } });
    return res.json({ method: 'totp', secret: groupSecret(secret), otpauthUrl: url, qrSvg: qr });
  }
  const challenge = await startChallenge(user, 'setup', {
    method: 'email',
    userAgent: req.get('user-agent'),
  });
  return res.json({
    method: 'email',
    email: maskEmail(user.email),
    ...challengeInfo(challenge, user),
  });
});

/** Sends another setup code by email (30-second wait). */
export const resendSetup = handle(async (req, res) => {
  const user = await loadUserWithSecrets(req.user.id);
  const challenge = await AuthChallenge.findOne({ user: user._id, purpose: 'setup' });
  if (!challenge) throw new TwoStepError(400, 'Start again by choosing a method.');
  await resendEmailCode(challenge, user, { userAgent: req.get('user-agent') });
  res.json({ method: 'email', email: maskEmail(user.email), ...challengeInfo(challenge, user) });
});

/** Step 2: the first code proves it works; two-step turns on and backup codes are shown once. */
export const confirmSetup = handle(async (req, res) => {
  const user = await loadUserWithSecrets(req.user.id);
  const { method, code } = req.body;
  const challenge = await AuthChallenge.findOne({ user: user._id, purpose: 'setup' });
  if (!challenge || challenge.method !== method) {
    throw new TwoStepError(400, 'Start again by choosing a method.');
  }
  let secret;
  if (method === 'totp') {
    if (!user.twoStep.pendingTotpSecret)
      throw new TwoStepError(400, 'Start again by choosing a method.');
    secret = decrypt(user.twoStep.pendingTotpSecret);
  }
  await checkChallengeCode(challenge, user, { code, method, totpSecret: secret });

  user.twoStep.enabled = true;
  user.twoStep.method = method;
  if (method === 'totp') {
    user.twoStep.totpSecret = user.twoStep.pendingTotpSecret;
  } else {
    user.twoStep.totpSecret = undefined;
    user.emailVerified = true;
  }
  user.twoStep.pendingTotpSecret = undefined;
  user.twoStep.trustVersion = (user.twoStep.trustVersion ?? 0) + 1; // forget trusted devices
  const backupCodes = newBackupCodes(user);
  await user.save();
  await challenge.deleteOne();
  res.json({ twoStep: twoStepStatus(user), backupCodes, user: publicUser(user) });
});

async function checkPassword(req) {
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!(await user.checkPassword(String(req.body.password ?? '')))) {
    throw new TwoStepError(400, 'That password is not right.', {
      fields: { password: 'That password is not right.' },
    });
  }
}

export const regenerateBackupCodes = handle(async (req, res) => {
  await checkPassword(req);
  const user = await loadUserWithSecrets(req.user.id);
  if (!user.twoStep.enabled) throw new TwoStepError(400, 'Turn on two-step sign-in first.');
  const backupCodes = newBackupCodes(user);
  await user.save();
  res.json({ twoStep: twoStepStatus(user), backupCodes });
});

export const disable = handle(async (req, res) => {
  const user = await loadUserWithSecrets(req.user.id);
  if (user.twoStepRequired()) {
    throw new TwoStepError(
      403,
      'Hosts, guides and admins always use two-step sign-in. You can switch method instead.',
    );
  }
  await checkPassword(req);
  user.twoStep.enabled = false;
  user.twoStep.method = undefined;
  user.twoStep.totpSecret = undefined;
  user.twoStep.pendingTotpSecret = undefined;
  user.twoStep.backupCodes = [];
  user.twoStep.trustVersion = (user.twoStep.trustVersion ?? 0) + 1;
  await user.save();
  res.json({ twoStep: twoStepStatus(user), user: publicUser(user) });
});
