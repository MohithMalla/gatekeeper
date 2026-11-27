import { Router } from 'express';
import { getDashboardStats } from '../controllers/statsController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/', getDashboardStats);

export default router;
