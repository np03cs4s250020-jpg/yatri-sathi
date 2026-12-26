import { Router } from 'express';
import { getSummary } from '../controllers/admin.controller.js';
import {
  decideVerification,
  getDocumentLink,
  getVerification,
  listVerifications,
} from '../controllers/adminVerification.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { decisionRules, verificationQueueRules } from '../validators/admin.validators.js';

const router = Router();

// Every admin endpoint requires a logged-in admin.
router.use(requireAuth, requireRole('admin'));

router.get('/summary', getSummary);

router.get('/verifications', verificationQueueRules, validate, listVerifications);
router.get('/verifications/:id', getVerification);
router.patch('/verifications/:id', decisionRules, validate, decideVerification);
router.get('/verifications/:id/documents/:kind', getDocumentLink);

export default router;
