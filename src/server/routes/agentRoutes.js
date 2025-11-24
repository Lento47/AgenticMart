import { Router } from 'express';
import { getAgents, getAgentBySlug, createAgent, getMyAgents } from '../controllers/agentController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { upload } from '../config/multerConfig.js';

const router = Router();

router.get('/', getAgents);
router.get('/me/all', authenticateToken, getMyAgents);
router.get('/:slug', getAgentBySlug);
router.post('/', authenticateToken, upload.single('file'), createAgent);

export default router;
