const jwt = require('jsonwebtoken');
const { pool } = require('../db');

// Checks the "Authorization: Bearer <token>" header and sets req.userId.
// Every route after this only reads and writes the logged-in user's own data.
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }

  // The account may have been deleted (US18) while the token is still valid
  const { rows } = await pool.query('SELECT 1 FROM users WHERE id = $1', [payload.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'This account no longer exists.' });

  req.userId = payload.userId;
  next();
}

module.exports = requireAuth;
