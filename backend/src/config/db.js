const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'agrodb',
  user: process.env.DB_USER || 'agrouser',
  password: process.env.DB_PASSWORD || 'agropass',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('PostgreSQL pool error:', err);
});

// Auto-migrate: add columns that may be missing in existing installations
pool.query(`
  ALTER TABLE users ADD COLUMN IF NOT EXISTS show_phone BOOLEAN DEFAULT TRUE;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS show_email BOOLEAN DEFAULT FALSE;
  ALTER TABLE listings ADD COLUMN IF NOT EXISTS video_filename TEXT;
  ALTER TABLE transactions ALTER COLUMN listing_id DROP NOT NULL;
`).catch(() => {}); // ignore if already exists or table not ready yet

module.exports = pool;
