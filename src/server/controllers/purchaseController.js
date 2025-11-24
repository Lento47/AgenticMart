import { db } from '../../../db/schema.js';

export const createPurchase = (req, res) => {
    try {
        const { agent_id, payment_method, transaction_id } = req.body;

        const agent = db.prepare('SELECT * FROM agents WHERE id = ?').get(agent_id);

        if (!agent) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        // Check if already purchased
        const existing = db.prepare(
            'SELECT * FROM purchases WHERE agent_id = ? AND buyer_id = ?'
        ).get(agent_id, req.user.id);

        if (existing) {
            return res.status(400).json({ error: 'Already purchased' });
        }

        const stmt = db.prepare(`
            INSERT INTO purchases (agent_id, buyer_id, amount, payment_method, transaction_id)
            VALUES (?, ?, ?, ?, ?)
        `);

        const result = stmt.run(
            agent_id,
            req.user.id,
            agent.price,
            payment_method,
            transaction_id
        );

        // Update agent stats
        db.prepare('UPDATE agents SET downloads = downloads + 1, revenue = revenue + ? WHERE id = ?')
            .run(agent.price, agent_id);

        res.json({
            success: true,
            message: 'Purchase successful',
            purchaseId: result.lastInsertRowid
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getMyPurchases = (req, res) => {
    try {
        const purchases = db.prepare(`
            SELECT p.*, a.name, a.file_path, a.description
            FROM purchases p
            JOIN agents a ON p.agent_id = a.id
            WHERE p.buyer_id = ?
            ORDER BY p.created_at DESC
        `).all(req.user.id);

        res.json({ success: true, purchases });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
