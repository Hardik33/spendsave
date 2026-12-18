// US6 Manage categories
const express = require('express');
const { pool } = require('../db');
const { OTHER_CATEGORY, OTHER_COLOR, HttpError, parseName, parseColor, parseId } = require('../utils');

const router = express.Router();

function isOther(name) {
  return name.toLowerCase() === OTHER_CATEGORY.toLowerCase();
}

async function findCategory(db, userId, id) {
  const { rows } = await db.query(
    'SELECT id, name FROM categories WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw new HttpError(404, 'Category not found.');
  return rows[0];
}

// GET /api/categories
router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.name, c.color, COUNT(t.id)::int AS "transactionCount"
       FROM categories c
       LEFT JOIN transactions t ON t.category_id = c.id
      WHERE c.user_id = $1
      GROUP BY c.id
      ORDER BY lower(c.name)`,
    [req.userId]
  );
  res.json(rows);
});

// POST /api/categories  { name, color }
router.post('/', async (req, res) => {
  const name = parseName(req.body?.name);
  const color = parseColor(req.body?.color);
  try {
    const { rows } = await pool.query(
      'INSERT INTO categories (user_id, name, color) VALUES ($1, $2, $3) RETURNING id, name, color',
      [req.userId, name, color]
    );
    res.status(201).json({ ...rows[0], transactionCount: 0 });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'You already have a category with that name.');
    throw err;
  }
});

// PUT /api/categories/:id  { name, color }
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const name = parseName(req.body?.name);
  const color = parseColor(req.body?.color);
  const category = await findCategory(pool, req.userId, id);
  if (isOther(category.name)) throw new HttpError(400, 'The "Other" category can\'t be changed.');

  try {
    const { rows } = await pool.query(
      'UPDATE categories SET name = $1, color = $2 WHERE id = $3 AND user_id = $4 RETURNING id, name, color',
      [name, color, id, req.userId]
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'You already have a category with that name.');
    throw err;
  }
});

// DELETE /api/categories/:id
// Transactions in the removed category move to "Other".
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const category = await findCategory(client, req.userId, id);
    if (isOther(category.name)) throw new HttpError(400, 'The "Other" category can\'t be removed.');

    // Find the user's "Other" category, or create it if it is missing.
    let other = await client.query(
      'SELECT id FROM categories WHERE user_id = $1 AND lower(name) = lower($2)',
      [req.userId, OTHER_CATEGORY]
    );
    if (!other.rows[0]) {
      other = await client.query(
        'INSERT INTO categories (user_id, name, color) VALUES ($1, $2, $3) RETURNING id',
        [req.userId, OTHER_CATEGORY, OTHER_COLOR]
      );
    }
    const otherId = other.rows[0].id;

    const moved = await client.query(
      'UPDATE transactions SET category_id = $1 WHERE category_id = $2 AND user_id = $3',
      [otherId, id, req.userId]
    );
    // Recurring payments in this category keep running, now under "Other"
    await client.query(
      'UPDATE recurring_transactions SET category_id = $1 WHERE category_id = $2 AND user_id = $3',
      [otherId, id, req.userId]
    );
    await client.query('DELETE FROM categories WHERE id = $1 AND user_id = $2', [id, req.userId]);
    await client.query('COMMIT');
    res.json({ deleted: id, movedTransactions: moved.rowCount });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

module.exports = router;
