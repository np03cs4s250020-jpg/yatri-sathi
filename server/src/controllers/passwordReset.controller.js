import { publicUser } from './auth.controller.js';
import { sendPasswordChangedEmail } from '../services/email.service.js';
import { findValidReset, requestReset, useReset } from '../services/passwordReset.service.js';
import {
  clearChallengeCookie,
  setAuthCookie,
  setChallengeCookie,
} from '../services/token.service.js';
import { challengeInfo, needsSecondStep, startChallenge } from '../services/twoStep.service.js';

export const SENT_MESSAGE =
  'If there’s an account for this email, a reset link is on its way. It works for 30 minutes.';
const INVALID = {
  error: 'This link has expired or was already used. Ask for a new one.',
  code: 'RESET_INVALID',
};

/**
 * POST /api/auth/forgot-password { email }
 * Always the same answer, sent before any work is done, so neither the message nor the time
 * it takes shows whether an account exists.
 */
export async function forgotPassword(req, res) {
  res.json({ message: SENT_MESSAGE });
  try {
    await requestReset(req.body.email);
  } catch (err) {
    console.error('Password reset email failed:', err.message);
  }
}

/** POST /api/auth/reset-password/check { token } — is the link still good, and for whom? */
export async function checkReset(req, res, next) {
  try {
    const found = await findValidReset(req.body.token);
    if (!found) return res.status(400).json(INVALID);
    return res.json({ email: found.user.email });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/reset-password { token, password }
 * Sets the new password, signs the account out everywhere else, then signs in here
 * (through the second step for accounts that use two-step sign-in).
 */
export async function resetPassword(req, res, next) {
  try {
    const found = await findValidReset(req.body.token);
    if (!found) return res.status(400).json(INVALID);
    const { reset, user } = found;

    if (await user.checkPassword(req.body.password)) {
      const message = 'That’s your current password. Choose a new one.';
      return res.status(400).json({ error: message, fields: { password: message } });
    }
    if (!(await useReset(reset))) return res.status(400).json(INVALID);

    user.password = req.body.password;
    user.emailVerified = true; // the link proves they can read this inbox
    user.sessionVersion = (user.sessionVersion ?? 0) + 1;
    user.twoStep.trustVersion = (user.twoStep.trustVersion ?? 0) + 1;
    await user.save();
    console.info(`[security] password reset: user ${user.id}`);

    sendPasswordChangedEmail({ to: user.email, userAgent: req.get('user-agent') }).catch((err) =>
      console.error('Password changed email failed:', err.message),
    );

    if (needsSecondStep(user)) {
      // A reset link proves access to the inbox, not to the authenticator app.
      const challenge = await startChallenge(user, 'login', { userAgent: req.get('user-agent') });
      setChallengeCookie(res, challenge);
      return res.json({ twoStep: challengeInfo(challenge, user) });
    }
    clearChallengeCookie(res);
    setAuthCookie(res, user);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}
