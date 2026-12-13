// US10 Monthly balance, US12 Recent transactions, plus US8 warnings on the dashboard
const express = require('express');
const { pool } = require('../db');
const { getBudgetStatus } = require('../budgetStatus');
const { monthStart } = require('../utils');

const router = express.Router();

// GET /api/dashboard?month=YYYY-MM  (defaults to the current month)
router.get('/', async (req, res) => {
  const month = monthStart(req.query.month);

  const totals = await pool.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::numeric(12, 2) AS income,
            COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::numeric(12, 2) AS expenses
       FROM transactions
      WHERE user_id = $1
        AND date >= $2::date
        AND date < ($2::date + INTERVAL '1 month')`,
    [req.userId, month]
  );
  const { income, expenses } = totals.rows[0];

  const recent = await pool.query(
    `SELECT t.id, t.type, t.amount, t.date, t.note,
            c.name AS "categoryName", c.color AS "categoryColor"
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
      WHERE t.user_id = $1
      ORDER BY t.date DESC, t.id DESC
      LIMIT 5`,
    [req.userId]
  );

  const budgets = await getBudgetStatus(req.userId, month);

  res.json({
    month: month.slice(0, 7),
    income,
    expenses,
    balance: Math.round((income - expenses) * 100) / 100,
    recentTransactions: recent.rows,
    warnings: budgets.filter((b) => b.warning),
  });
});

module.exports = router;
