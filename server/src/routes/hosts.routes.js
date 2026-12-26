import { Router } from 'express';
import { getHost } from '../controllers/hosts.controller.js';

// Public: anyone can read a host's or guide's profile without signing in.
const router = Router();

router.get('/:id', getHost);

export default router;
