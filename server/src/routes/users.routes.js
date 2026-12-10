import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  removeAvatar,
  updateById,
  updateHostProfile,
  updateMe,
  uploadAvatar,
} from '../controllers/users.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { singlePhoto } from '../middleware/upload.middleware.js';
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
// Photo uploads are heavier than other requests: 30 an hour per IP address.
const photoLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.PHOTO_RATE_LIMIT) || 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many photo uploads. Please try again later.' },
});
router.put('/me/avatar', photoLimiter, singlePhoto, uploadAvatar);
router.delete('/me/avatar', removeAvatar);

router.patch('/:id', profileRules, validate, updateById);

export default router;
