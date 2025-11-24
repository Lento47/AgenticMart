import { db } from '../../../db/schema.js';

export const getAgents = (req, res) => {
    try {
        const { category, search, sort = 'created_at', order = 'DESC' } = req.query;

        let query = `
            SELECT 
                a.*,
                u.username as creator_username,
                u.twitter_handle as creator_twitter,
                COALESCE(AVG(r.rating), 0) as avg_rating,
                COUNT(DISTINCT r.id) as review_count
            FROM agents a
            LEFT JOIN users u ON a.creator_id = u.id
            LEFT JOIN reviews r ON a.id = r.agent_id
            WHERE a.status = 'approved'
        `;

        const params = [];

        if (category) {
            query += ' AND a.category = ?';
            params.push(category);
        }

        if (search) {
            query += ' AND (a.name LIKE ? OR a.description LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        query += ` GROUP BY a.id ORDER BY a.${sort} ${order}`;

        const agents = db.prepare(query).all(...params);

        res.json({ success: true, agents });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getAgentBySlug = (req, res) => {
    try {
        const agent = db.prepare(`
            SELECT 
                a.*,
                u.username as creator_username,
                u.twitter_handle as creator_twitter,
                COALESCE(AVG(r.rating), 0) as avg_rating,
                COUNT(DISTINCT r.id) as review_count
            FROM agents a
            LEFT JOIN users u ON a.creator_id = u.id
            LEFT JOIN reviews r ON a.id = r.agent_id
            WHERE a.slug = ?
            GROUP BY a.id
        `).get(req.params.slug);

        if (!agent) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        const reviews = db.prepare(`
            SELECT r.*, u.username
            FROM reviews r
            JOIN users u ON r.user_id = u.id
            WHERE r.agent_id = ?
            ORDER BY r.created_at DESC
        `).all(agent.id);

        res.json({ success: true, agent, reviews });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const createAgent = (req, res) => {
    try {
        const { name, description, category, price, pricing_model, demo_video_url } = req.body;

        if (!name || !price) {
            return res.status(400).json({ error: 'Name and price are required' });
        }

        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const filePath = req.file ? `/uploads/${req.file.filename}` : null;

        const stmt = db.prepare(`
            INSERT INTO agents (creator_id, name, slug, description, category, price, pricing_model, demo_video_url, file_path, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `);

        const result = stmt.run(
            req.user.id,
            name,
            slug,
            description,
            category,
            parseFloat(price),
            pricing_model || 'one-time',
            demo_video_url,
            filePath
        );

        res.json({
            success: true,
            message: 'Agent submitted for review',
            agentId: result.lastInsertRowid
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getMyAgents = (req, res) => {
    try {
        const agents = db.prepare(`
            SELECT * FROM agents WHERE creator_id = ? ORDER BY created_at DESC
        `).all(req.user.id);

        res.json({ success: true, agents });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
