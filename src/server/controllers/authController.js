import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../../../db/schema.js';
import { OAuth2Client } from 'google-auth-library';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export const register = async (req, res) => {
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
};

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // If user has no password (google only)
        if (user.password_hash === 'GOOGLE_AUTH_NO_PASS') {
            return res.status(400).json({ error: 'Please login with Google' });
        }

        const validPassword = await bcrypt.compare(password, user.password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, username: user.username, role: user.role },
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
                twitter_handle: user.twitter_handle,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const googleLogin = async (req, res) => {
    const { token } = req.body;
    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const { sub: googleId, email, name, picture } = payload;

        // Check if user exists
        let user = db.prepare('SELECT * FROM users WHERE google_id = ? OR email = ?').get(googleId, email);

        if (user) {
            // Update google_id if missing (linked by email)
            if (!user.google_id) {
                db.prepare('UPDATE users SET google_id = ?, avatar_url = ? WHERE id = ?').run(googleId, picture, user.id);
                user.google_id = googleId;
                user.avatar_url = picture;
            }
        } else {
            // Create new user
            // Generate unique username
            let username = name.replace(/\s+/g, '').toLowerCase();
            // Check if username exists, append random if so
            const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
            if (existingUser) {
                username += Math.floor(Math.random() * 10000);
            }

            const info = db.prepare(`
                INSERT INTO users (email, password_hash, username, google_id, avatar_url, role)
                VALUES (?, ?, ?, ?, ?, 'creator')
            `).run(email, 'GOOGLE_AUTH_NO_PASS', username, googleId, picture);

            user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
        }

        const jwtToken = jwt.sign(
            { id: user.id, email: user.email, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({ success: true, token: jwtToken, user: { id: user.id, username: user.username, email: user.email, role: user.role, avatar_url: user.avatar_url } });

    } catch (error) {
        console.error('Google login error:', error);
        res.status(401).json({ error: 'Invalid Google token' });
    }
};

export const getConfig = (req, res) => {
    res.json({
        googleClientId: process.env.GOOGLE_CLIENT_ID
    });
};

export const getUserInfo = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = db.prepare('SELECT id, email, username, twitter_handle, role, google_id, password_hash FROM users WHERE id = ?').get(userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Check if user has a password (not Google-only)
        const hasPassword = user.password_hash !== 'GOOGLE_AUTH_NO_PASS';

        res.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                username: user.username,
                twitter_handle: user.twitter_handle,
                role: user.role,
                hasPassword,
                isGoogleOnly: !hasPassword && !!user.google_id
            }
        });
    } catch (error) {
        console.error('Get user info error:', error);
        res.status(500).json({ error: error.message });
    }
};

export const updatePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.id;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current password and new password are required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters long' });
        }

        // Get user from database
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Check if user has a password (not Google-only account)
        // If Google-only, allow setting password for the first time
        if (user.password_hash === 'GOOGLE_AUTH_NO_PASS') {
            // Allow Google users to set a password (no current password required)
            const hashedPassword = await bcrypt.hash(newPassword, 10);
            db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashedPassword, userId);
            
            return res.json({
                success: true,
                message: 'Password set successfully. You can now login with email and password.'
            });
        }

        // Verify current password
        const validPassword = await bcrypt.compare(currentPassword, user.password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Current password is incorrect' });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashedPassword, userId);

        res.json({
            success: true,
            message: 'Password updated successfully'
        });
    } catch (error) {
        console.error('Update password error:', error);
        res.status(500).json({ error: error.message });
    }
};

export const updateUsername = async (req, res) => {
    try {
        const { newUsername } = req.body;
        const userId = req.user.id;

        if (!newUsername) {
            return res.status(400).json({ error: 'New username is required' });
        }

        // Validate username format
        if (newUsername.length < 3) {
            return res.status(400).json({ error: 'Username must be at least 3 characters long' });
        }

        if (!/^[a-zA-Z0-9_-]+$/.test(newUsername)) {
            return res.status(400).json({ error: 'Username can only contain letters, numbers, underscores, and hyphens' });
        }

        // Check if username is already taken
        const existingUser = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(newUsername, userId);

        if (existingUser) {
            return res.status(400).json({ error: 'Username is already taken' });
        }

        // Update username
        db.prepare('UPDATE users SET username = ? WHERE id = ?').run(newUsername, userId);

        // Generate new token with updated username
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        const token = jwt.sign(
            { id: user.id, email: user.email, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            message: 'Username updated successfully',
            token,
            user: {
                id: user.id,
                email: user.email,
                username: user.username,
                twitter_handle: user.twitter_handle,
                role: user.role
            }
        });
    } catch (error) {
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Username is already taken' });
        }
        console.error('Update username error:', error);
        res.status(500).json({ error: error.message });
    }
};