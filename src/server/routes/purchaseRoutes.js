import { Router } from 'express';
import { createPurchase, getMyPurchases } from '../controllers/purchaseController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', authenticateToken, createPurchase);
router.get('/my', authenticateToken, getMyPurchases); // /api/purchase/my

export default router;
