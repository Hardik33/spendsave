// US7 Set a monthly budget, US8 Budget warning at 80%
const express = require('express');
const { pool } = require('../db');
const { getBudgetStatus } = require('../budgetStatus');
const { HttpError, parseAmount, parseId, monthStart } = require('../utils');

const router = express.Router();

// GET /api/budgets?month=YYYY-MM  (defaults to the current month)
// Returns every category with its budget (if set), amount spent and warning flags.
router.get('/', async (req, res) => {
  const month = monthStart(req.query.month);
  res.json({ month: month.slice(0, 7), categories: await getBudgetStatus(req.userId, month) });
});

// PUT /api/budgets  { categoryId, amount, month? }
// Creates or updates the budget for one category for one month.
router.put('/', async (req, res) => {
  const month = monthStart(req.body?.month);
  const categoryId = Number(req.body?.categoryId);
  const amount = parseAmount(req.body?.amount);

  if (!Number.isInteger(categoryId)) throw new HttpError(400, 'Please choose a category.');
  const cat = await pool.query(
    'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
    [categoryId, req.userId]
  );
  if (!cat.rows[0]) throw new HttpError(404, 'Category not found.');

  const { rows } = await pool.query(
    `INSERT INTO budgets (user_id, category_id, month, amount)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, category_id, month) DO UPDATE SET amount = EXCLUDED.amount
     RETURNING id, category_id AS "categoryId", month, amount`,
    [req.userId, categoryId, month, amount]
  );
  res.json(rows[0]);
});

// DELETE /api/budgets/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query(
    'DELETE FROM budgets WHERE id = $1 AND user_id = $2',
    [id, req.userId]
  );
  if (result.rowCount === 0) throw new HttpError(404, 'Budget not found.');
  res.json({ deleted: id });
});

module.exports = router;
