// Database schema and initialization
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'database.sqlite');

export const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema
export function initDatabase() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      twitter_handle TEXT,
      role TEXT DEFAULT 'creator',
      google_id TEXT UNIQUE,
      avatar_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migration for existing tables - add columns if they don't exist
  // Check if google_id column exists
  try {
    const tableInfo = db.prepare("PRAGMA table_info(users)").all();
    const hasGoogleId = tableInfo.some(col => col.name === 'google_id');
    const hasAvatarUrl = tableInfo.some(col => col.name === 'avatar_url');
    
    if (!hasGoogleId) {
      // SQLite doesn't support UNIQUE in ALTER TABLE, so add column first
      db.exec("ALTER TABLE users ADD COLUMN google_id TEXT");
      // Then create unique index
      try {
        db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id)");
      } catch (e) {
        console.warn('Could not create unique index on google_id:', e.message);
      }
    }
    
    if (!hasAvatarUrl) {
      db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT");
    }
  } catch (e) {
    console.error('Migration error:', e.message);
  }

  // Agents table
  db.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      category TEXT,
      price REAL NOT NULL,
      pricing_model TEXT DEFAULT 'one-time',
      demo_video_url TEXT,
      file_path TEXT,
      status TEXT DEFAULT 'pending',
      downloads INTEGER DEFAULT 0,
      revenue REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (creator_id) REFERENCES users(id)
    )
  `);

  // Reviews table
  db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (agent_id) REFERENCES agents(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Purchases table
  db.exec(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id INTEGER NOT NULL,
      buyer_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT,
      transaction_id TEXT,
      status TEXT DEFAULT 'completed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (agent_id) REFERENCES agents(id),
      FOREIGN KEY (buyer_id) REFERENCES users(id)
    )
  `);

  console.log('✅ Database schema initialized');
}

// Seed some demo data
export function seedDemoData() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();

  if (userCount.count === 0) {
    // Insert demo users (password: 'password123' for all)
    const hashedPassword = '$2a$10$rZ8kQJN5Z5Z5Z5Z5Z5Z5ZOqK5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5'; // bcrypt hash

    db.prepare(`
      INSERT INTO users (email, password_hash, username, twitter_handle, role)
      VALUES (?, ?, ?, ?, ?)
    `).run('creator@example.com', hashedPassword, 'cryptoagent', '@cryptoagent', 'creator');

    db.prepare(`
      INSERT INTO users (email, password_hash, username, twitter_handle, role)
      VALUES (?, ?, ?, ?, ?)
    `).run('admin@agenticmart.com', hashedPassword, 'admin', '@admin', 'admin');

    const creatorId = db.prepare('SELECT last_insert_rowid() as id').get().id;

    // Insert demo agents
    const agents = [
      {
        name: 'MarketSniper V2',
        slug: 'market-sniper-v2',
        description: 'AI-powered trading bot that analyzes market trends and executes trades automatically. Supports crypto and stocks.',
        category: 'Trading',
        price: 99,
        pricing_model: 'one-time',
        demo_video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        status: 'approved'
      },
      {
        name: 'ContentGenius Pro',
        slug: 'content-genius-pro',
        description: 'Generate viral social media content, memes, and marketing copy that actually converts.',
        category: 'Memes & Virality',
        price: 49,
        pricing_model: 'subscription',
        demo_video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        status: 'approved'
      },
      {
        name: 'ResearchBot 9000',
        slug: 'research-bot-9000',
        description: 'Deep research agent that scours the web, summarizes findings, and generates comprehensive reports.',
        category: 'Deep Research',
        price: 79,
        pricing_model: 'one-time',
        demo_video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        status: 'approved'
      },
      {
        name: 'WebScraper Elite',
        slug: 'webscraper-elite',
        description: 'Automate any web task - data extraction, form filling, monitoring, and more.',
        category: 'Web Automation',
        price: 129,
        pricing_model: 'one-time',
        demo_video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        status: 'approved'
      }
    ];

    const insertAgent = db.prepare(`
      INSERT INTO agents (creator_id, name, slug, description, category, price, pricing_model, demo_video_url, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    agents.forEach(agent => {
      insertAgent.run(
        creatorId,
        agent.name,
        agent.slug,
        agent.description,
        agent.category,
        agent.price,
        agent.pricing_model,
        agent.demo_video_url,
        agent.status
      );
    });

    console.log('✅ Demo data seeded');
  }
}

export default db;
