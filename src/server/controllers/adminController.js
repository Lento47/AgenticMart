import { db } from '../../../db/schema.js';

export const getAdminStats = (req, res) => {
    try {
        const stats = {
            revenue: db.prepare('SELECT SUM(amount) * 0.1 as total FROM purchases').get().total || 0,
            totalAgents: db.prepare('SELECT COUNT(*) as count FROM agents').get().count,
            pendingAgents: db.prepare("SELECT COUNT(*) as count FROM agents WHERE status = 'pending'").get().count,
            totalUsers: db.prepare('SELECT COUNT(*) as count FROM users').get().count,
        };

        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getPendingAgents = (req, res) => {
    try {
        const agents = db.prepare(`
            SELECT 
                a.*,
                u.username as creator_username,
                u.twitter_handle
            FROM agents a
            JOIN users u ON a.creator_id = u.id
            WHERE a.status = 'pending'
            ORDER BY a.created_at ASC
        `).all();

        res.json({ success: true, agents });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getAllAgents = (req, res) => {
    try {
        const agents = db.prepare(`
            SELECT 
                a.*,
                u.username as creator_username,
                u.twitter_handle
            FROM agents a
            JOIN users u ON a.creator_id = u.id
            ORDER BY a.created_at DESC
        `).all();

        res.json({ success: true, agents });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getAllUsers = (req, res) => {
    try {
        const users = db.prepare(`
            SELECT 
                u.id,
                u.username,
                u.email,
                u.twitter_handle,
                u.role,
                u.created_at,
                COUNT(a.id) as agent_count
            FROM users u
            LEFT JOIN agents a ON u.id = a.creator_id
            GROUP BY u.id
            ORDER BY u.created_at DESC
        `).all();

        res.json({ success: true, users });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const approveAgent = (req, res) => {
    try {
        const { id } = req.params;

        const stmt = db.prepare('UPDATE agents SET status = ? WHERE id = ?');
        const result = stmt.run('approved', id);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        res.json({ success: true, message: 'Agent approved' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const rejectAgent = (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const stmt = db.prepare('UPDATE agents SET status = ? WHERE id = ?');
        const result = stmt.run('rejected', id);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        res.json({ success: true, message: 'Agent rejected', reason });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const updateUserRole = (req, res) => {
    try {
        const { userId } = req.params;
        const { role } = req.body;

        if (!role || !['admin', 'creator', 'user'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role. Must be admin, creator, or user' });
        }

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);

        res.json({ 
            success: true, 
            message: `User role updated to ${role}`,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: role
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};