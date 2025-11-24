// Enhanced server with full API
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, seedDemoData, db } from './db/schema.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import fs from 'fs';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

// Only allow compressed archive files (zip, tar, gz, tgz)
const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const allowedExt = ['.zip', '.tar', '.gz', '.tgz'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedExt.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only compressed files (.zip, .tar, .gz, .tgz) are allowed'), false);
        }
    }
});

// Initialize database
initDatabase();
seedDemoData();

// Auth middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

// ============ AUTH ROUTES ============

// Register
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, username, twitter_handle } = req.body;

        if (!email || !password || !username) {
            return res.status(400).json({ error: 'Email, password, and username required' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const stmt = db.prepare(`
      INSERT INTO users (email, password_hash, username, twitter_handle)
      VALUES (?, ?, ?, ?)
    `);

        const result = stmt.run(email, hashedPassword, username, twitter_handle || null);

        const token = jwt.sign(
            { id: result.lastInsertRowid, email, username },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            token,
            user: { id: result.lastInsertRowid, email, username, twitter_handle }
        });
    } catch (error) {
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Email or username already exists' });
        }
        res.status(500).json({ error: error.message });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const validPassword = await bcrypt.compare(password, user.password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, username: user.username },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                username: user.username,
                twitter_handle: user.twitter_handle
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ AGENT ROUTES ============

// Get all agents (marketplace)
app.get('/api/agents', (req, res) => {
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
});

// Get single agent
app.get('/api/agents/:slug', (req, res) => {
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

        // Get reviews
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
});

// Create agent (protected)
app.post('/api/agents', authenticateToken, upload.single('file'), (req, res) => {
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
});

// Get user's agents
app.get('/api/my-agents', authenticateToken, (req, res) => {
    try {
        const agents = db.prepare(`
      SELECT * FROM agents WHERE creator_id = ? ORDER BY created_at DESC
    `).all(req.user.id);

        res.json({ success: true, agents });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ PURCHASE ROUTES ============

// Create purchase
app.post('/api/purchase', authenticateToken, (req, res) => {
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
});

// Get user's purchases
app.get('/api/my-purchases', authenticateToken, (req, res) => {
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
});

// ============ ADMIN ROUTES ============

// Admin middleware (TODO: Add proper role check)
const requireAdmin = (req, res, next) => {
    // For now, just require authentication
    // In production, check if req.user.role === 'admin'
    authenticateToken(req, res, next);
};

// Get admin stats
app.get('/api/admin/stats', requireAdmin, (req, res) => {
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
});

// Get pending agents
app.get('/api/admin/agents/pending', requireAdmin, (req, res) => {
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
});

// Get all agents (admin view)
app.get('/api/admin/agents', requireAdmin, (req, res) => {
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
});

// Get all users (admin view)
app.get('/api/admin/users', requireAdmin, (req, res) => {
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
});

// Approve agent
app.post('/api/admin/agents/:id/approve', requireAdmin, (req, res) => {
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
});

// Reject agent
app.post('/api/admin/agents/:id/reject', requireAdmin, (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const stmt = db.prepare('UPDATE agents SET status = ? WHERE id = ?');
        const result = stmt.run('rejected', id);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        // TODO: Send notification to creator with rejection reason

        res.json({ success: true, message: 'Agent rejected', reason });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ STATS ROUTE ============


app.get('/api/stats', (req, res) => {
    try {
        const stats = {
            totalAgents: db.prepare('SELECT COUNT(*) as count FROM agents WHERE status = "approved"').get().count,
            totalCreators: db.prepare('SELECT COUNT(*) as count FROM users WHERE role = "creator"').get().count,
            totalRevenue: db.prepare('SELECT SUM(amount) as total FROM purchases').get().total || 0,
        };

        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 AgenticMart API running on http://localhost:${PORT}`);
});
