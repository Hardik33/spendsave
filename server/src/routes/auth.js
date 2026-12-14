// US1 Create an account, US2 Log in / log out
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const requireAuth = require('../middleware/auth');
const { DEFAULT_CATEGORIES, HttpError } = require('../utils');

const router = express.Router();

function makeToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function parseCredentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return { email, password };
}

// POST /api/auth/register  { email, password }
router.post('/register', async (req, res) => {
  const { email, password } = parseCredentials(req.body);
  if (password.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    // Passwords are hashed, never stored as plain text.
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await client.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, name',
      [email, hash]
    );
    const user = rows[0];

    // Every new account starts with the default categories.
    for (const { name, color } of DEFAULT_CATEGORIES) {
      await client.query(
        'INSERT INTO categories (user_id, name, color) VALUES ($1, $2, $3)',
        [user.id, name, color]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ token: makeToken(user.id), user });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  } finally {
    client.release();
  }
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const { email, password } = parseCredentials(req.body);
  const { rows } = await pool.query(
    'SELECT id, email, name, password_hash FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.');

  res.json({ token: makeToken(user.id), user: { id: user.id, email: user.email, name: user.name } });
});

// GET /api/auth/me  - who is logged in
router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, email, name, created_at AS "createdAt" FROM users WHERE id = $1',
    [req.userId]
  );
  if (!rows[0]) throw new HttpError(401, 'Please log in.');
  res.json({ user: rows[0] });
});

// Logging out is handled by the front end, which deletes the token.

module.exports = router;
