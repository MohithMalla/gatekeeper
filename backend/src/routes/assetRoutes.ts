import { Router } from 'express';
import { listAssets, getAssetById } from '../controllers/assetController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/', listAssets);
router.get('/:id', getAssetById);

export default router;
