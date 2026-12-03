import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, register } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { loginRules, registerRules } from '../validators/auth.validators.js';

// A new router (and new rate-limit counters) per app instance keeps tests independent.
export function createAuthRouter() {
  const router = Router();

  const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: Number(process.env.SIGNUP_RATE_LIMIT) || 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many sign-up attempts. Please try again later.' },
  });

  // Failed logins only: 10 per 15 minutes per IP address, to slow down password guessing.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
  });

  router.post('/register', signupLimiter, registerRules, validate, register);
  router.post('/login', loginLimiter, loginRules, validate, login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);

  return router;
}
