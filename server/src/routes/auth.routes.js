import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { register } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import { registerRules } from '../validators/auth.validators.js';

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

  router.post('/register', signupLimiter, registerRules, validate, register);

  return router;
}
