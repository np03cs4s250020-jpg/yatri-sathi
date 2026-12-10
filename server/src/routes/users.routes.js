import { Router } from 'express';
import { updateById, updateMe } from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { profileRules } from '../validators/profile.validators.js';

const router = Router();

router.use(requireAuth);

router.patch('/me', profileRules, validate, updateMe);
router.patch('/:id', profileRules, validate, updateById);

export default router;
