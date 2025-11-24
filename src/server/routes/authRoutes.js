import { Router } from 'express';
import { register, login, googleLogin, getConfig, updatePassword, updateUsername, getUserInfo } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.get('/config', getConfig);
router.get('/me', authenticateToken, getUserInfo);
router.put('/password', authenticateToken, updatePassword);
router.put('/username', authenticateToken, updateUsername);

export default router;
