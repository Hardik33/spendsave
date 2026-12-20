// US3 Reset a forgotten password by email
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { sendPasswordResetEmail } = require('../mailer');
const { HttpError } = require('../utils');

const router = express.Router();

const LINK_VALID_FOR = '1 hour';
// Only one email per account per minute, so the form can't be used to flood someone's inbox
const RESEND_WAIT = '1 minute';
const SENT_MESSAGE = "If an account exists for that email, we've sent a link to reset your password.";
const INVALID_LINK = 'This reset link is invalid or has expired. Please ask for a new one.';

// Only a hash of the token is stored, so a leaked database can't be used to reset passwords
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// POST /api/auth/forgot-password  { email }
// The reply is the same whether or not the account exists, so this can't be used to check emails.
router.post('/forgot-password', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.email,
            EXISTS (SELECT 1 FROM password_resets r
                     WHERE r.user_id = u.id AND r.created_at > now() - $2::interval) AS "sentRecently"
       FROM users u
      WHERE u.email = $1`,
    [email, RESEND_WAIT]
  );
  const user = rows[0];

  if (user && !user.sentRecently) {
    const token = crypto.randomBytes(32).toString('hex');
    // A new link replaces any older unused ones, and old rows are cleaned up
    await pool.query(
      'DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now() - INTERVAL \'1 day\'',
      [user.id]
    );
    await pool.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + $3::interval)`,
      [user.id, hashToken(token), LINK_VALID_FOR]
    );

    const appUrl = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/+$/, '');
    // Not awaited, so the reply takes the same time whether or not the account exists
    sendPasswordResetEmail(user.email, `${appUrl}/reset-password?token=${token}`).catch((err) => {
      console.error('Could not send the password reset email. Check the SMTP settings in .env.');
      console.error(err.message);
    });
  }

  res.json({ message: SENT_MESSAGE });
});

// POST /api/auth/reset-password  { token, password }
router.post('/reset-password', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(400, INVALID_LINK);
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // FOR UPDATE stops the same link being used twice at the same moment
    const { rows } = await client.query(
      `SELECT id, user_id AS "userId" FROM password_resets
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
          FOR UPDATE`,
      [hashToken(token)]
    );
    const reset = rows[0];
    if (!reset) throw new HttpError(400, INVALID_LINK);

    const hash = await bcrypt.hash(password, 10);
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, reset.userId]);
    // The link works only once
    await client.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [reset.id]);
    await client.query('COMMIT');
    res.json({ message: 'Your password has been reset. Log in with your new password.' });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

module.exports = router;
