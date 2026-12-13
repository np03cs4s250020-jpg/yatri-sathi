import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getMine, submitId } from '../controllers/verification.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { idDocuments } from '../middleware/upload.middleware.js';

const router = Router();

// Only hosts and guides are verified.
router.use(requireAuth, requireRole('host', 'guide'));

router.get('/me', getMine);

// Document uploads are large: 10 an hour per account.
const documentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.DOCUMENT_RATE_LIMIT) || 10,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many uploads. Please try again later.' },
});
router.post('/id', documentLimiter, idDocuments, submitId);

export default router;
