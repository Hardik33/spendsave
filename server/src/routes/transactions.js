// US4 Add a transaction, US5 Edit or delete a transaction,
// US13 Filter transactions, US14 Export to CSV
const express = require('express');
const { pool } = require('../db');
const { HttpError, parseAmount, parseDate, parseId } = require('../utils');

const router = express.Router();

const SELECT_TRANSACTION = `
  SELECT t.id, t.type, t.amount, t.date, t.note,
         t.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor",
         t.recurring_id AS "recurringId"
    FROM transactions t
    JOIN categories c ON c.id = t.category_id`;

// Checks the request body and that the category belongs to this user.
async function parseTransaction(userId, body) {
  const type = body?.type;
  if (type !== 'income' && type !== 'expense') {
    throw new HttpError(400, 'Type must be "income" or "expense".');
  }
  const amount = parseAmount(body?.amount);
  const date = parseDate(body?.date);
  const categoryId = Number(body?.categoryId);
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 200) : '';

  const { rows } = Number.isInteger(categoryId)
    ? await pool.query('SELECT id FROM categories WHERE id = $1 AND user_id = $2', [categoryId, userId])
    : { rows: [] };
  if (!rows[0]) {
    throw new HttpError(400, 'Please choose one of your categories.');
  }
  return { type, amount, date, categoryId, note: note || null };
}

async function getTransaction(userId, id) {
  const { rows } = await pool.query(
    `${SELECT_TRANSACTION} WHERE t.id = $1 AND t.user_id = $2`,
    [id, userId]
  );
  return rows[0];
}

// Builds the WHERE clause for the list and the export from the query string:
// ?from=YYYY-MM-DD&to=YYYY-MM-DD&categoryId=3  (all optional, inclusive dates)
function parseFilters(userId, query) {
  const where = ['t.user_id = $1'];
  const params = [userId];

  const from = query.from ? parseDate(query.from) : null;
  const to = query.to ? parseDate(query.to) : null;
  if (from && to && from > to) {
    throw new HttpError(400, 'The "from" date must be on or before the "to" date.');
  }
  if (from) {
    params.push(from);
    where.push(`t.date >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    where.push(`t.date <= $${params.length}`);
  }
  if (query.categoryId) {
    const categoryId = Number(query.categoryId);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw new HttpError(400, 'Please choose one of your categories.');
    }
    params.push(categoryId);
    where.push(`t.category_id = $${params.length}`);
  }
  return { where: where.join(' AND '), params, from, to };
}

// GET /api/transactions?from=&to=&categoryId=&limit=
router.get('/', async (req, res) => {
  const { where, params } = parseFilters(req.userId, req.query);
  const limit = Math.min(Math.max(Number(req.query.limit) || 1000, 1), 1000);
  const { rows } = await pool.query(
    `${SELECT_TRANSACTION}
      WHERE ${where}
      ORDER BY t.date DESC, t.id DESC
      LIMIT $${params.length + 1}`,
    [...params, limit]
  );
  res.json(rows);
});

// One CSV cell. Quotes values with commas, quotes or line breaks, and stops
// spreadsheet apps from running a note that starts with =, +, - or @ as a formula.
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

// GET /api/transactions/export?from=&to=&categoryId=
// Downloads every matching transaction (no 1,000 limit) as a CSV file.
router.get('/export', async (req, res) => {
  const { where, params, from, to } = parseFilters(req.userId, req.query);
  const { rows } = await pool.query(
    `${SELECT_TRANSACTION}
      WHERE ${where}
      ORDER BY t.date DESC, t.id DESC`,
    params
  );

  const lines = [['Date', 'Type', 'Category', 'Amount (CAD)', 'Note'].join(',')];
  for (const t of rows) {
    lines.push(
      [t.date, t.type === 'income' ? 'Income' : 'Expense', t.categoryName, t.amount.toFixed(2), t.note]
        .map(csvCell)
        .join(',')
    );
  }

  const range = from || to ? `-${from || 'start'}-to-${to || 'today'}` : '';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="spendsave-transactions${range}.csv"`);
  // The byte-order mark makes Excel open accented characters correctly.
  res.send(`﻿${lines.join('\r\n')}\r\n`);
});

// POST /api/transactions  { type, amount, date, categoryId, note }
router.post('/', async (req, res) => {
  const t = await parseTransaction(req.userId, req.body);
  const { rows } = await pool.query(
    `INSERT INTO transactions (user_id, category_id, type, amount, date, note)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [req.userId, t.categoryId, t.type, t.amount, t.date, t.note]
  );
  res.status(201).json(await getTransaction(req.userId, rows[0].id));
});

// PUT /api/transactions/:id
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const t = await parseTransaction(req.userId, req.body);
  const result = await pool.query(
    `UPDATE transactions
        SET category_id = $1, type = $2, amount = $3, date = $4, note = $5
      WHERE id = $6 AND user_id = $7`,
    [t.categoryId, t.type, t.amount, t.date, t.note, id, req.userId]
  );
  if (result.rowCount === 0) throw new HttpError(404, 'Transaction not found.');
  res.json(await getTransaction(req.userId, id));
});

// DELETE /api/transactions/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query(
    'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
    [id, req.userId]
  );
  if (result.rowCount === 0) throw new HttpError(404, 'Transaction not found.');
  res.json({ deleted: id });
});

module.exports = router;
