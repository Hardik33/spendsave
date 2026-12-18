// US15 Recurring transactions
const express = require('express');
const { pool } = require('../db');
const { applyRecurring, firstOccurrenceFrom } = require('../recurring');
const { HttpError, parseAmount, parseDate, parseId, todayString } = require('../utils');

const router = express.Router();

const SELECT_RULE = `
  SELECT r.id, r.type, r.amount, r.note, r.frequency, r.paused, r.occurrences,
         r.start_date AS "startDate", r.next_date AS "nextDate",
         r.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor"
    FROM recurring_transactions r
    JOIN categories c ON c.id = r.category_id`;

async function getRule(userId, id) {
  const { rows } = await pool.query(`${SELECT_RULE} WHERE r.id = $1 AND r.user_id = $2`, [id, userId]);
  if (!rows[0]) throw new HttpError(404, 'Recurring transaction not found.');
  return rows[0];
}

// GET /api/recurring
router.get('/', async (req, res) => {
  await applyRecurring(req.userId);
  const { rows } = await pool.query(
    `${SELECT_RULE} WHERE r.user_id = $1 ORDER BY r.paused, r.next_date, r.id`,
    [req.userId]
  );
  res.json(rows);
});

// POST /api/recurring  { type, amount, categoryId, note, frequency, startDate }
// Payments due on or before today are added straight away.
router.post('/', async (req, res) => {
  const body = req.body || {};
  if (body.type !== 'income' && body.type !== 'expense') {
    throw new HttpError(400, 'Type must be "income" or "expense".');
  }
  if (body.frequency !== 'weekly' && body.frequency !== 'monthly') {
    throw new HttpError(400, 'Repeat must be weekly or monthly.');
  }
  const amount = parseAmount(body.amount);
  const startDate = parseDate(body.startDate);
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';
  const categoryId = Number(body.categoryId);
  const cat = Number.isInteger(categoryId)
    ? await pool.query('SELECT id FROM categories WHERE id = $1 AND user_id = $2', [categoryId, req.userId])
    : { rows: [] };
  if (!cat.rows[0]) throw new HttpError(400, 'Please choose one of your categories.');

  const { rows } = await pool.query(
    `INSERT INTO recurring_transactions
       (user_id, category_id, type, amount, note, frequency, start_date, next_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7) RETURNING id`,
    [req.userId, categoryId, body.type, amount, note || null, body.frequency, startDate]
  );
  const added = await applyRecurring(req.userId);
  res.status(201).json({ rule: await getRule(req.userId, rows[0].id), added });
});

// PUT /api/recurring/:id  { paused }
// Resuming skips the dates missed while paused, so they aren't all added at once.
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (typeof req.body?.paused !== 'boolean') throw new HttpError(400, 'Send paused: true or false.');
  const rule = await getRule(req.userId, id);
  if (req.body.paused) {
    await pool.query('UPDATE recurring_transactions SET paused = true WHERE id = $1', [id]);
  } else {
    const { n, date } = firstOccurrenceFrom(rule, todayString());
    await pool.query(
      'UPDATE recurring_transactions SET paused = false, next_date = $1, occurrences = $2 WHERE id = $3',
      [date, n, id]
    );
    await applyRecurring(req.userId);
  }
  res.json(await getRule(req.userId, id));
});

// DELETE /api/recurring/:id  Stops it. Transactions it already added are kept.
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query(
    'DELETE FROM recurring_transactions WHERE id = $1 AND user_id = $2',
    [id, req.userId]
  );
  if (result.rowCount === 0) throw new HttpError(404, 'Recurring transaction not found.');
  res.json({ deleted: id });
});

module.exports = router;
