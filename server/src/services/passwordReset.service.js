import crypto from 'node:crypto';
import PasswordReset, { RESET_MINUTES } from '../models/PasswordReset.js';
import User from '../models/User.js';
import { sendResetEmail } from './email.service.js';
import { hashSecret } from './secrets.service.js';

// At most one new link per person every 30 seconds ("Send again" is fine, a flood is not).
export const RESEND_SECONDS = 30;

const hashToken = (token) => hashSecret(token, 'password-reset');

/**
 * Emails a reset link when the address belongs to an active account. Says nothing either way:
 * the caller shows the same message for every address, so nobody can find out who has an account.
 */
export async function requestReset(email) {
  const user = await User.findOne({ email });
  if (!user || user.isSuspended) return;

  const recent = await PasswordReset.exists({
    user: user._id,
    usedAt: null,
    createdAt: { $gt: new Date(Date.now() - RESEND_SECONDS * 1000) },
  });
  if (recent) return;

  // Only the newest link works.
  await PasswordReset.deleteMany({ user: user._id });
  const token = crypto.randomBytes(32).toString('base64url');
  await PasswordReset.create({ user: user._id, tokenHash: hashToken(token) });
  await sendResetEmail({ to: user.email, token, minutes: RESET_MINUTES });
}

/** The user a link belongs to, or null when it is unknown, used or expired. */
export async function findValidReset(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const reset = await PasswordReset.findOne({
    tokenHash: hashToken(token),
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!reset) return null;
  const user = await User.findById(reset.user).select('+passwordHash');
  if (!user || user.isSuspended) return null;
  return { reset, user };
}

/**
 * Marks the link as used, in one step, so two requests with the same link can't both succeed.
 * Returns false when another request used it first.
 */
export async function useReset(reset) {
  const used = await PasswordReset.findOneAndUpdate(
    { _id: reset._id, usedAt: null, expiresAt: { $gt: new Date() } },
    { usedAt: new Date() },
  );
  if (!used) return false;
  await PasswordReset.deleteMany({ user: reset.user, _id: { $ne: reset._id } });
  return true;
}
