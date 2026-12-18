// US16 Semester planner: how much can I spend each month?
// US17 Planned vs. actual spending for each month of the semester
const express = require('express');
const { pool } = require('../db');
const { HttpError, parseAmount, parseDate, parseId, todayString } = require('../utils');

const router = express.Router();

const SELECT_PLAN = `
  SELECT id, name, amount, start_date AS "startDate", end_date AS "endDate"
    FROM semester_plans`;

function parsePlan(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 60) throw new HttpError(400, 'Give the plan a name of 1 to 60 characters.');
  const amount = parseAmount(body?.amount);
  const startDate = parseDate(body?.startDate);
  const endDate = parseDate(body?.endDate);
  if (endDate < startDate) throw new HttpError(400, 'The end date must be after the start date.');
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  if ((ey - sy) * 12 + (em - sm) + 1 > 12) throw new HttpError(400, 'A plan can cover at most 12 months.');
  return { name, amount, startDate, endDate };
}

const cents = (n) => Math.round(n * 100) / 100;

// Builds the month-by-month plan: the lump sum split evenly across the months
// (the last month takes any leftover cents), with actual spending next to it.
async function buildPlan(userId, plan) {
  const { rows } = await pool.query(
    `SELECT to_char(m, 'YYYY-MM') AS month,
            COALESCE(SUM(t.amount), 0)::numeric(12, 2) AS spent
       FROM generate_series(date_trunc('month', $2::date), date_trunc('month', $3::date), INTERVAL '1 month') AS m
       LEFT JOIN transactions t
              ON t.user_id = $1
             AND t.type = 'expense'
             AND t.date >= GREATEST(m::date, $2::date)
             AND t.date <= LEAST((m + INTERVAL '1 month' - INTERVAL '1 day')::date, $3::date)
      GROUP BY m
      ORDER BY m`,
    [userId, plan.startDate, plan.endDate]
  );

  const count = rows.length;
  const perMonth = Math.floor((plan.amount / count) * 100) / 100;
  const thisMonth = todayString().slice(0, 7);

  let plannedSoFar = 0;
  const months = rows.map((row, i) => {
    const planned = i === count - 1 ? cents(plan.amount - perMonth * (count - 1)) : perMonth;
    const status = row.month < thisMonth ? 'past' : row.month === thisMonth ? 'current' : 'upcoming';
    plannedSoFar += planned;
    return {
      month: row.month,
      planned,
      spent: row.spent,
      difference: cents(planned - row.spent), // positive = under plan
      percent: planned ? Math.round((row.spent / planned) * 1000) / 10 : 0,
      status,
    };
  });

  const spent = cents(months.reduce((sum, m) => sum + m.spent, 0));
  const remaining = cents(plan.amount - spent);
  // Months still to come, counting this one
  const monthsLeft = months.filter((m) => m.status !== 'past').length;
  // Spending in months that are already over
  const spentBefore = cents(months.filter((m) => m.status === 'past').reduce((s, m) => s + m.spent, 0));
  const current = months.find((m) => m.status === 'current');
  // To make the money last: what's left at the start of this month, spread over the months left
  const leftForRest = cents(plan.amount - spentBefore);
  const adjustedPerMonth = monthsLeft > 0 ? Math.max(0, cents(leftForRest / monthsLeft)) : 0;

  return {
    ...plan,
    months,
    monthCount: count,
    perMonth,
    spent,
    remaining,
    monthsLeft,
    adjustedPerMonth,
    leftThisMonth: current ? cents(adjustedPerMonth - current.spent) : null,
    finished: monthsLeft === 0,
  };
}

// GET /api/planner  All plans, newest semester first
router.get('/', async (req, res) => {
  const { rows } = await pool.query(`${SELECT_PLAN} WHERE user_id = $1 ORDER BY start_date DESC, id DESC`, [req.userId]);
  res.json(rows);
});

// GET /api/planner/:id  One plan with its month-by-month breakdown
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await pool.query(`${SELECT_PLAN} WHERE id = $1 AND user_id = $2`, [id, req.userId]);
  if (!rows[0]) throw new HttpError(404, 'Plan not found.');
  res.json(await buildPlan(req.userId, rows[0]));
});

// POST /api/planner  { name, amount, startDate, endDate }
router.post('/', async (req, res) => {
  const p = parsePlan(req.body);
  const { rows } = await pool.query(
    `INSERT INTO semester_plans (user_id, name, amount, start_date, end_date)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, amount, start_date AS "startDate", end_date AS "endDate"`,
    [req.userId, p.name, p.amount, p.startDate, p.endDate]
  );
  res.status(201).json(await buildPlan(req.userId, rows[0]));
});

// PUT /api/planner/:id  Same body as POST
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const p = parsePlan(req.body);
  const { rows } = await pool.query(
    `UPDATE semester_plans SET name = $1, amount = $2, start_date = $3, end_date = $4
      WHERE id = $5 AND user_id = $6
      RETURNING id, name, amount, start_date AS "startDate", end_date AS "endDate"`,
    [p.name, p.amount, p.startDate, p.endDate, id, req.userId]
  );
  if (!rows[0]) throw new HttpError(404, 'Plan not found.');
  res.json(await buildPlan(req.userId, rows[0]));
});

// DELETE /api/planner/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query('DELETE FROM semester_plans WHERE id = $1 AND user_id = $2', [id, req.userId]);
  if (result.rowCount === 0) throw new HttpError(404, 'Plan not found.');
  res.json({ deleted: id });
});

module.exports = router;
