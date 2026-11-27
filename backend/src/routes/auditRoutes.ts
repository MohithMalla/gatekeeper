import { Router } from 'express';
import { listAuditLogs, getAuditLogById } from '../controllers/auditController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireRole('SUPERVISOR', 'ADMIN'));

router.get('/', listAuditLogs);
router.get('/:id', getAuditLogById);

export default router;
