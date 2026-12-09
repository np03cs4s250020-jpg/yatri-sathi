import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, register } from '../controllers/auth.controller.js';
import {
  confirmSetup,
  disable,
  getChallenge,
  getStatus,
  regenerateBackupCodes,
  resendChallenge,
  resendSetup,
  startSetup,
  verifyChallenge,
} from '../controllers/twoStep.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  confirmSetupRules,
  loginRules,
  passwordRules,
  registerRules,
  setupRules,
  verifyCodeRules,
} from '../validators/auth.validators.js';

function limiter(windowMinutes, envName, fallback, message, extra = {}) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: Number(process.env[envName]) || fallback,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
    ...extra,
  });
}

// A new router (and new rate-limit counters) per app instance keeps tests independent.
export function createAuthRouter() {
  const router = Router();

  const signupLimiter = limiter(
    60,
    'SIGNUP_RATE_LIMIT',
    20,
    'Too many sign-up attempts. Please try again later.',
  );
  // Failed logins only: 10 per 15 minutes per IP address, to slow down password guessing.
  const loginLimiter = limiter(
    15,
    'LOGIN_RATE_LIMIT',
    10,
    'Too many login attempts. Please wait 15 minutes and try again.',
    {
      skipSuccessfulRequests: true,
    },
  );
  // Wrong codes per IP address, on top of the 5-tries limit per code.
  const codeLimiter = limiter(
    15,
    'CODE_RATE_LIMIT',
    30,
    'Too many codes tried. Please wait 15 minutes and try again.',
    {
      skipSuccessfulRequests: true,
    },
  );

  router.post('/register', signupLimiter, registerRules, validate, register);
  router.post('/login', loginLimiter, loginRules, validate, login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);

  // Second step after sign-up or password (uses the challenge cookie, no session yet).
  router.get('/two-step/challenge', getChallenge);
  router.post('/two-step/verify', codeLimiter, verifyCodeRules, validate, verifyChallenge);
  router.post('/two-step/resend', resendChallenge);

  // Two-step settings for the signed-in user.
  router.get('/two-step', requireAuth, getStatus);
  router.post('/two-step/setup', requireAuth, setupRules, validate, startSetup);
  router.post('/two-step/setup/resend', requireAuth, resendSetup);
  router.post(
    '/two-step/setup/confirm',
    requireAuth,
    codeLimiter,
    confirmSetupRules,
    validate,
    confirmSetup,
  );
  router.post(
    '/two-step/backup-codes',
    requireAuth,
    passwordRules,
    validate,
    regenerateBackupCodes,
  );
  router.post('/two-step/disable', requireAuth, passwordRules, validate, disable);

  return router;
}
