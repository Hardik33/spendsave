// US21 Profile: change name, email and password; US18 Delete account
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { HttpError } = require('../utils');

const router = express.Router();

const PROFILE_FIELDS = 'id, email, name, created_at AS "createdAt"';

// PUT /api/profile  { name, email }
router.put('/', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (name.length > 50) throw new HttpError(400, 'Name can be at most 50 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }

  try {
    const { rows } = await pool.query(
      `UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING ${PROFILE_FIELDS}`,
      [name || null, email, req.userId]
    );
    if (!rows[0]) throw new HttpError(401, 'Please log in.');
    res.json({ user: rows[0] });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Another account already uses this email.');
    throw err;
  }
});

// PUT /api/profile/password  { currentPassword, newPassword }
router.put('/password', async (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 8) throw new HttpError(400, 'New password must be at least 8 characters.');

  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) throw new HttpError(401, 'Please log in.');
  // Checked with 400, not 401, so a typo doesn't log the user out
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw new HttpError(400, 'Your current password is incorrect.');
  }
  if (await bcrypt.compare(newPassword, rows[0].password_hash)) {
    throw new HttpError(400, 'Your new password must be different from your current one.');
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.userId]);
  res.json({ updated: true });
});

// DELETE /api/profile  { password }
// Deletes the account and everything in it. The database removes the user's categories,
// transactions, budgets, goals and plans through ON DELETE CASCADE.
router.delete('/', async (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) throw new HttpError(401, 'Please log in.');
  // 400, not 401, so a typo doesn't log the user out
  if (!(await bcrypt.compare(password, rows[0].password_hash))) {
    throw new HttpError(400, 'Your password is incorrect.');
  }
  await pool.query('DELETE FROM users WHERE id = $1', [req.userId]);
  res.json({ deleted: true });
});

module.exports = router;
