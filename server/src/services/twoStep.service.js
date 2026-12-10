import AuthChallenge from '../models/AuthChallenge.js';
import User from '../models/User.js';
import { sendCodeEmail } from './email.service.js';
import {
  backupCode,
  decrypt,
  hashSecret,
  normaliseBackupCode,
  sameHash,
  sixDigitCode,
} from './secrets.service.js';
import { verifyTotp } from './totp.service.js';

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 30;
export const MAX_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
export const BACKUP_CODE_COUNT = 10;

/** Thrown for anything the person can fix; the controller turns it into { error } JSON. */
export class TwoStepError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** "emma@example.com" -> "e••••@example.com" */
export function maskEmail(email) {
  const [name, domain] = email.split('@');
  return `${name[0]}••••@${domain}`;
}

const SECRET_FIELDS =
  '+twoStep.totpSecret +twoStep.pendingTotpSecret +twoStep.lastTotpStep +twoStep.backupCodes';

export function loadUserWithSecrets(id) {
  return User.findById(id).select(SECRET_FIELDS);
}

/**
 * Whether signing in needs a second step:
 * always for hosts, guides and admins, when the person turned it on, and until the email is confirmed.
 */
export function needsSecondStep(user) {
  return !user.emailVerified || user.twoStep?.enabled || user.twoStepRequired();
}

/** What the two-step page needs to know. Never includes the code. */
export function challengeInfo(challenge, user) {
  const enabled = Boolean(user.twoStep?.enabled);
  const waited = challenge.lastSentAt
    ? (Date.now() - challenge.lastSentAt.getTime()) / 1000
    : Infinity;
  return {
    purpose: challenge.purpose,
    method: challenge.method,
    email: maskEmail(user.email),
    name: user.name,
    canUseApp: enabled && user.twoStep.method === 'totp',
    canUseBackupCode: enabled,
    canTrustDevice: challenge.purpose === 'login',
    codeMinutes: CODE_MINUTES,
    resendInSeconds: Math.max(0, Math.ceil(RESEND_SECONDS - waited)),
    locked: Boolean(challenge.lockedUntil && challenge.lockedUntil > new Date()),
  };
}

/** Emails a fresh 6-digit code for the challenge. Resets the attempt counter and any lock. */
export async function sendEmailCode(challenge, user, { userAgent } = {}) {
  const code = sixDigitCode();
  challenge.method = 'email';
  challenge.codeHash = hashSecret(code, challenge.id);
  challenge.codeExpiresAt = new Date(Date.now() + CODE_MINUTES * 60 * 1000);
  challenge.lastSentAt = new Date();
  challenge.attempts = 0;
  challenge.lockedUntil = undefined;
  await challenge.save();
  await sendCodeEmail({
    to: user.email,
    name: user.name,
    code,
    purpose: challenge.purpose,
    minutes: CODE_MINUTES,
    role: user.role,
    userAgent,
  });
}

/** Starts a second step after sign-up or a correct password, or for two-step setup. */
export async function startChallenge(user, purpose, { method, userAgent } = {}) {
  // One pending challenge per person and purpose.
  await AuthChallenge.deleteMany({ user: user._id, purpose });
  const useApp = method
    ? method === 'totp'
    : user.twoStep?.enabled && user.twoStep.method === 'totp';
  const challenge = new AuthChallenge({
    user: user._id,
    purpose,
    method: useApp ? 'totp' : 'email',
  });
  if (useApp) await challenge.save();
  else await sendEmailCode(challenge, user, { userAgent });
  return challenge;
}

/** Sends a new email code, at most once every 30 seconds. Also how someone switches to email. */
export async function resendEmailCode(challenge, user, { userAgent } = {}) {
  const waited = challenge.lastSentAt
    ? (Date.now() - challenge.lastSentAt.getTime()) / 1000
    : Infinity;
  if (waited < RESEND_SECONDS) {
    const wait = Math.ceil(RESEND_SECONDS - waited);
    throw new TwoStepError(429, `Please wait ${wait} seconds before asking for a new code.`, {
      resendInSeconds: wait,
    });
  }
  await sendEmailCode(challenge, user, { userAgent });
}

async function wrongCode(challenge, user) {
  challenge.attempts += 1;
  if (challenge.attempts >= MAX_ATTEMPTS) {
    // Invalidate the code and lock this challenge; a new emailed code unlocks it.
    challenge.codeHash = undefined;
    challenge.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    await challenge.save();
    console.warn(
      `[security] two-step locked after ${MAX_ATTEMPTS} wrong codes: user ${user.id}, ${challenge.purpose}`,
    );
    throw new TwoStepError(
      429,
      `Too many wrong codes. Wait ${LOCK_MINUTES} minutes, or ask for a new code by email.`,
      { locked: true, attemptsLeft: 0 },
    );
  }
  await challenge.save();
  const left = MAX_ATTEMPTS - challenge.attempts;
  throw new TwoStepError(
    400,
    `That code doesn’t match. ${left} ${left === 1 ? 'try' : 'tries'} left.`,
    {
      attemptsLeft: left,
    },
  );
}

/**
 * Checks a code for a challenge. `method` is email, totp (authenticator app) or backup.
 * `totpSecret` lets setup check the app secret that is not turned on yet.
 * Throws TwoStepError when the code is wrong, expired or the challenge is locked.
 */
export async function checkChallengeCode(challenge, user, { code, method, totpSecret }) {
  if (challenge.lockedUntil && challenge.lockedUntil > new Date()) {
    throw new TwoStepError(
      429,
      `Too many wrong codes. Wait ${LOCK_MINUTES} minutes, or ask for a new code by email.`,
      { locked: true, attemptsLeft: 0 },
    );
  }
  const value = String(code ?? '').trim();

  if (method === 'email') {
    if (!challenge.codeHash) {
      throw new TwoStepError(400, 'Ask for a code by email first.');
    }
    if (challenge.codeExpiresAt < new Date()) {
      throw new TwoStepError(410, 'That code has expired. Ask for a new one.', { expired: true });
    }
    if (!sameHash(hashSecret(value.replace(/\s/g, ''), challenge.id), challenge.codeHash)) {
      return wrongCode(challenge, user);
    }
    challenge.codeHash = undefined; // single use
    await challenge.save();
    return;
  }

  if (method === 'totp') {
    const secret = totpSecret ?? (user.twoStep?.totpSecret && decrypt(user.twoStep.totpSecret));
    if (!secret) throw new TwoStepError(400, 'Your account does not use an authenticator app.');
    const step = verifyTotp(secret, value.replace(/\s/g, ''), {
      lastStep: user.twoStep?.lastTotpStep ?? -1,
    });
    if (step === null) return wrongCode(challenge, user);
    user.twoStep.lastTotpStep = step;
    await user.save();
    return;
  }

  if (method === 'backup') {
    if (!user.twoStep?.enabled) throw new TwoStepError(400, 'Your account has no backup codes.');
    const hash = hashSecret(normaliseBackupCode(value), `backup:${user.id}`);
    const codes = user.twoStep.backupCodes ?? [];
    const index = codes.findIndex((h) => sameHash(h, hash));
    if (index === -1) return wrongCode(challenge, user);
    codes.splice(index, 1); // each backup code works once
    user.twoStep.backupCodes = codes;
    user.markModified('twoStep.backupCodes');
    await user.save();
    return;
  }

  throw new TwoStepError(400, 'Choose email, authenticator app or backup code.');
}

/** Makes 10 new backup codes; stores only their hashes and returns the plain codes once. */
export function newBackupCodes(user) {
  const codes = Array.from({ length: BACKUP_CODE_COUNT }, backupCode);
  user.twoStep.backupCodes = codes.map((c) =>
    hashSecret(normaliseBackupCode(c), `backup:${user.id}`),
  );
  user.markModified('twoStep.backupCodes');
  return codes;
}

/** Status for the settings page. */
export function twoStepStatus(user) {
  return {
    enabled: Boolean(user.twoStep?.enabled),
    method: user.twoStep?.enabled ? user.twoStep.method : null,
    required: user.twoStepRequired(),
    backupCodesLeft: user.twoStep?.backupCodes?.length ?? null,
  };
}
