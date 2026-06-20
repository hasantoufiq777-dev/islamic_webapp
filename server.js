const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Serve static frontend files
app.use(express.static(__dirname));

const API_KEY = process.env.TRANSLATE_API_KEY;
const JWT_SECRET = process.env.JWT_SECRET || 'islamic-secret-key-129-key-928';

// Database Initialization
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err);
  } else {
    console.log('Connected to the SQLite database.');
    initDb().catch(console.error);
  }
});

// Helper functions for promise-based queries
const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    if (err) reject(err);
    else resolve({ id: this.lastID, changes: this.changes });
  });
});

const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});

async function initDb() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      is_premium INTEGER DEFAULT 0,
      premium_expiry TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS settings (
      user_id INTEGER PRIMARY KEY,
      theme TEXT DEFAULT 'light',
      default_city TEXT DEFAULT 'dhaka',
      translation_pref TEXT DEFAULT 'bn',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      surah INTEGER NOT NULL,
      ayah INTEGER NOT NULL,
      text TEXT NOT NULL,
      note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS prayer_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      prayer TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, date, prayer)
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS tasbih_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      dhikr TEXT NOT NULL,
      count INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS zakat_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      cash REAL DEFAULT 0,
      gold REAL DEFAULT 0,
      silver REAL DEFAULT 0,
      business REAL DEFAULT 0,
      total_value REAL DEFAULT 0,
      zakat_owed REAL DEFAULT 0,
      note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS reflections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      surah INTEGER NOT NULL,
      ayah INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, surah, ayah)
    )
  `);
  console.log('Database tables verified/initialized.');
}

// Authentication Middleware
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

// --- AUTH ROUTERS ---

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Please provide name, email, and password.' });
  }

  try {
    const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = await dbRun(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), hashedPassword]
    );

    const userId = result.id;
    // Create default settings
    await dbRun('INSERT INTO settings (user_id) VALUES (?)', [userId]);

    const token = jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: '30d' });

    res.status(201).json({
      token,
      user: { id: userId, name, email, is_premium: 0, premium_expiry: null }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error occurred during registration.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Please provide email and password.' });
  }

  try {
    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const isMatch = bcrypt.compareSync(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        is_premium: user.is_premium,
        premium_expiry: user.premium_expiry
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error occurred during login.' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const user = await dbGet('SELECT id, name, email, is_premium, premium_expiry FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/auth/simulate-premium', authMiddleware, async (req, res) => {
  const { plan } = req.body;
  const days = plan === 'daily' ? 1 : plan === 'monthly' ? 30 : 365;
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + days);
  const expiryStr = expiry.toISOString();

  try {
    await dbRun('UPDATE users SET is_premium = 1, premium_expiry = ? WHERE id = ?', [expiryStr, req.user.id]);
    res.json({ is_premium: 1, premium_expiry: expiryStr });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- SETTINGS ROUTERS ---

app.get('/api/settings', authMiddleware, async (req, res) => {
  try {
    let settings = await dbGet('SELECT theme, default_city, translation_pref FROM settings WHERE user_id = ?', [req.user.id]);
    if (!settings) {
      // Create settings fallback
      await dbRun('INSERT OR IGNORE INTO settings (user_id) VALUES (?)', [req.user.id]);
      settings = { theme: 'light', default_city: 'dhaka', translation_pref: 'bn' };
    }
    res.json(settings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/settings', authMiddleware, async (req, res) => {
  const { theme, default_city, translation_pref } = req.body;
  try {
    await dbRun(
      `INSERT INTO settings (user_id, theme, default_city, translation_pref) 
       VALUES (?, ?, ?, ?) 
       ON CONFLICT(user_id) DO UPDATE SET 
       theme = coalesce(?, theme), 
       default_city = coalesce(?, default_city), 
       translation_pref = coalesce(?, translation_pref)`,
      [req.user.id, theme, default_city, translation_pref, theme, default_city, translation_pref]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- BOOKMARKS ROUTERS ---

app.get('/api/bookmarks', authMiddleware, async (req, res) => {
  try {
    const rows = await dbAll('SELECT id, surah, ayah, text, note, created_at FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/bookmarks', authMiddleware, async (req, res) => {
  const { surah, ayah, text, note } = req.body;
  if (!surah || !ayah || !text) {
    return res.status(400).json({ error: 'Missing required bookmark fields.' });
  }
  try {
    // Check duplication
    const dup = await dbGet('SELECT id FROM bookmarks WHERE user_id = ? AND surah = ? AND ayah = ?', [req.user.id, surah, ayah]);
    if (dup) {
      return res.status(400).json({ error: 'Bookmark already exists for this Ayah.' });
    }
    const result = await dbRun(
      'INSERT INTO bookmarks (user_id, surah, ayah, text, note) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, surah, ayah, text, note || '']
    );
    res.json({ success: true, id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.delete('/api/bookmarks/:surah/:ayah', authMiddleware, async (req, res) => {
  const { surah, ayah } = req.params;
  try {
    await dbRun('DELETE FROM bookmarks WHERE user_id = ? AND surah = ? AND ayah = ?', [req.user.id, surah, ayah]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- PRAYER LOGS ROUTERS ---

app.get('/api/prayer-logs', authMiddleware, async (req, res) => {
  const { startDate, endDate } = req.query;
  if (!startDate || !endDate) {
    return res.status(400).json({ error: 'Please provide startDate and endDate (YYYY-MM-DD).' });
  }
  try {
    const rows = await dbAll(
      'SELECT date, prayer, status FROM prayer_logs WHERE user_id = ? AND date BETWEEN ? AND ?',
      [req.user.id, startDate, endDate]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/prayer-logs', authMiddleware, async (req, res) => {
  const { date, prayer, status } = req.body;
  if (!date || !prayer || !status) {
    return res.status(400).json({ error: 'Missing date, prayer, or status.' });
  }
  try {
    await dbRun(
      `INSERT INTO prayer_logs (user_id, date, prayer, status) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, date, prayer) DO UPDATE SET status = ?`,
      [req.user.id, date, prayer, status, status]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- TASBIH LOGS ROUTERS ---

app.get('/api/tasbih', authMiddleware, async (req, res) => {
  try {
    const rows = await dbAll(
      `SELECT date, dhikr, sum(count) as count 
       FROM tasbih_logs 
       WHERE user_id = ? 
       GROUP BY date, dhikr 
       ORDER BY date DESC LIMIT 100`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/tasbih', authMiddleware, async (req, res) => {
  const { date, dhikr, count } = req.body;
  if (!date || !dhikr || !count) {
    return res.status(400).json({ error: 'Missing date, dhikr, or count.' });
  }
  try {
    await dbRun(
      'INSERT INTO tasbih_logs (user_id, date, dhikr, count) VALUES (?, ?, ?, ?)',
      [req.user.id, date, dhikr, count]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- ZAKAT LOGS ROUTERS ---

app.get('/api/zakat', authMiddleware, async (req, res) => {
  try {
    const rows = await dbAll('SELECT * FROM zakat_logs WHERE user_id = ? ORDER BY date DESC, created_at DESC', [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/zakat', authMiddleware, async (req, res) => {
  const { date, cash, gold, silver, business, total_value, zakat_owed, note } = req.body;
  if (!date || total_value === undefined || zakat_owed === undefined) {
    return res.status(400).json({ error: 'Missing required zakat metrics.' });
  }
  try {
    const result = await dbRun(
      `INSERT INTO zakat_logs (user_id, date, cash, gold, silver, business, total_value, zakat_owed, note) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, date, cash || 0, gold || 0, silver || 0, business || 0, total_value, zakat_owed, note || '']
    );
    res.json({ success: true, id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.delete('/api/zakat/:id', authMiddleware, async (req, res) => {
  try {
    await dbRun('DELETE FROM zakat_logs WHERE user_id = ? AND id = ?', [req.user.id, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- REFLECTIONS ROUTERS ---

app.get('/api/reflections', authMiddleware, async (req, res) => {
  try {
    const rows = await dbAll('SELECT id, surah, ayah, text, created_at FROM reflections WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.post('/api/reflections', authMiddleware, async (req, res) => {
  const { surah, ayah, text } = req.body;
  if (!surah || !ayah || text === undefined) {
    return res.status(400).json({ error: 'Missing surah, ayah, or text.' });
  }
  try {
    await dbRun(
      `INSERT INTO reflections (user_id, surah, ayah, text) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, surah, ayah) DO UPDATE SET text = ?`,
      [req.user.id, surah, ayah, text, text]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

app.delete('/api/reflections/:surah/:ayah', authMiddleware, async (req, res) => {
  try {
    await dbRun('DELETE FROM reflections WHERE user_id = ? AND surah = ? AND ayah = ?', [req.user.id, req.params.surah, req.params.ayah]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// --- TRANSLATE PROXY ---

app.get('/translate/ping', (req, res) => {
  res.json({ ok: !!API_KEY });
});

app.post('/translate', async (req, res) => {
  if (!API_KEY) return res.status(500).json({ error: 'Server missing TRANSLATE_API_KEY' });

  const { q, source = 'ar', target = 'bn', format = 'text' } = req.body;
  if (!q || !Array.isArray(q)) return res.status(400).json({ error: 'Invalid q; expected array of strings' });

  try {
    const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(API_KEY)}`;
    const body = { q, source, target, format };

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'Google API error', details: data });

    return res.json(data);
  } catch (err) {
    console.error('Translate proxy error', err);
    return res.status(500).json({ error: 'Translate proxy failure' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Translate proxy and full API listening on http://localhost:${PORT}`));
