import { Router } from 'express';
import {
  createRequest,
  listRequests,
  getRequestById,
  approveRequest,
  rejectRequest,
} from '../controllers/requestController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', createRequest);
router.get('/', listRequests);
router.get('/:id', getRequestById);
router.post('/:id/approve', approveRequest);
router.post('/:id/reject', rejectRequest);

export default router;
