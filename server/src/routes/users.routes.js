import { Router } from 'express';
import { updateById, updateHostProfile, updateMe } from '../controllers/users.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { hostProfileRules, profileRules } from '../validators/profile.validators.js';

const router = Router();

router.use(requireAuth);

router.patch('/me', profileRules, validate, updateMe);
router.patch(
  '/me/host-profile',
  requireRole('host', 'guide'),
  hostProfileRules,
  validate,
  updateHostProfile,
);
router.patch('/:id', profileRules, validate, updateById);

export default router;
