import { Router } from 'express';
import {
  listGrants,
  getGrantById,
  revokeGrant,
  checkGrantValidity,
} from '../controllers/grantController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listGrants);
router.get('/:id', getGrantById);
router.post('/:id/revoke', revokeGrant);
router.get('/:id/validity', checkGrantValidity);

export default router;
