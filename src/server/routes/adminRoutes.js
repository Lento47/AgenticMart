import { Router } from 'express';
import {
    getAdminStats,
    getPendingAgents,
    getAllAgents,
    getAllUsers,
    approveAgent,
    rejectAgent,
    updateUserRole
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/adminMiddleware.js';

const router = Router();

router.get('/stats', requireAdmin, getAdminStats);
router.get('/agents/pending', requireAdmin, getPendingAgents);
router.get('/agents', requireAdmin, getAllAgents);
router.get('/users', requireAdmin, getAllUsers);
router.post('/agents/:id/approve', requireAdmin, approveAgent);
router.post('/agents/:id/reject', requireAdmin, rejectAgent);
router.put('/users/:userId/role', requireAdmin, updateUserRole);

export default router;
