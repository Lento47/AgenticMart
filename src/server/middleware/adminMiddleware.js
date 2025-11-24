import { authenticateToken } from './authMiddleware.js';

export const requireAdmin = (req, res, next) => {
    // First verify token
    authenticateToken(req, res, () => {
        // In production, check user role
        if (req.user.role && req.user.role === 'admin') {
            return next();
        }
        // If role not set, treat as non‑admin
        return res.status(403).json({ error: 'Admin access required' });
    });
};
