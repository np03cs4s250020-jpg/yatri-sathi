import { Router } from 'express';
import { getSummary } from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

// Every admin endpoint requires a logged-in admin.
router.use(requireAuth, requireRole('admin'));

router.get('/summary', getSummary);

export default router;
