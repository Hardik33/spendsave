// US9a Create a savings goal, US9b Add money toward a goal, US9c See goal progress
const express = require('express');
const { pool } = require('../db');
const { goalProgress, todayString, toDate, addMonths } = require('../goalStatus');
const { HttpError, parseAmount, parseDate, parseId } = require('../utils');

const router = express.Router();

const MAX_YEARS = 10;

const SELECT_GOALS = `
  SELECT g.id, g.name, g.target_amount AS "targetAmount", g.start_date AS "startDate",
         g.target_date AS "targetDate", g.schedule,
         COALESCE(SUM(c.amount), 0)::numeric(12, 2) AS "saved"
    FROM goals g
    LEFT JOIN goal_contributions c ON c.goal_id = g.id`;

// Loads the user's goals (or one goal) with their progress and the money added to each
async function loadGoals(userId, goalId = null) {
  const params = goalId ? [userId, goalId] : [userId];
  const { rows: goals } = await pool.query(
    `${SELECT_GOALS}
      WHERE g.user_id = $1 ${goalId ? 'AND g.id = $2' : ''}
      GROUP BY g.id
      ORDER BY g.target_date, g.id`,
    params
  );
  const { rows: contributions } = await pool.query(
    `SELECT c.id, c.goal_id AS "goalId", c.amount, c.date
       FROM goal_contributions c
       JOIN goals g ON g.id = c.goal_id
      WHERE g.user_id = $1 ${goalId ? 'AND g.id = $2' : ''}
      ORDER BY c.date DESC, c.id DESC`,
    params
  );

  const today = todayString();
  return goals.map(({ saved, ...goal }) => ({
    ...goalProgress(goal, saved, today),
    contributions: contributions
      .filter((c) => c.goalId === goal.id)
      .map(({ goalId, ...c }) => c),
  }));
}

async function loadGoal(userId, goalId) {
  const [goal] = await loadGoals(userId, goalId);
  if (!goal) throw new HttpError(404, 'Goal not found.');
  return goal;
}

function parseGoalName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 60) {
    throw new HttpError(400, 'Please describe what you are saving for in 60 characters or less.');
  }
  return name;
}

function parseSchedule(value) {
  if (value !== 'week' && value !== 'month') {
    throw new HttpError(400, 'Please choose to save weekly or monthly.');
  }
  return value;
}

// The target date must be after today and no more than 10 years away
function parseTargetDate(value, today) {
  const date = parseDate(value);
  if (date <= today) throw new HttpError(400, 'The target date must be after today.');
  if (toDate(date) > addMonths(toDate(today), 12 * MAX_YEARS)) {
    throw new HttpError(400, `The target date must be within ${MAX_YEARS} years.`);
  }
  return date;
}

// GET /api/goals  - every goal with its progress, plus totals for the summary
router.get('/', async (req, res) => {
  const goals = await loadGoals(req.userId);
  const saved = goals.reduce((sum, g) => sum + g.saved, 0);
  const target = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  res.json({
    summary: {
      count: goals.length,
      reached: goals.filter((g) => g.status === 'reached').length,
      saved: Math.round(saved * 100) / 100,
      target: Math.round(target * 100) / 100,
      percent: target ? Math.round((saved / target) * 1000) / 10 : 0,
    },
    goals,
  });
});

// POST /api/goals  { name, targetAmount, targetDate, schedule }
// A new goal starts today with $0 saved.
router.post('/', async (req, res) => {
  const today = todayString();
  const name = parseGoalName(req.body?.name);
  const targetAmount = parseAmount(req.body?.targetAmount);
  const targetDate = parseTargetDate(req.body?.targetDate, today);
  const schedule = parseSchedule(req.body?.schedule);

  const { rows } = await pool.query(
    `INSERT INTO goals (user_id, name, target_amount, start_date, target_date, schedule)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [req.userId, name, targetAmount, today, targetDate, schedule]
  );
  res.status(201).json(await loadGoal(req.userId, rows[0].id));
});

// PUT /api/goals/:id  { name, targetAmount, targetDate, schedule }
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const current = await loadGoal(req.userId, id);
  const name = parseGoalName(req.body?.name);
  const targetAmount = parseAmount(req.body?.targetAmount);
  const schedule = parseSchedule(req.body?.schedule);
  // An unchanged date is kept even if it has passed, so an overdue goal can still be renamed
  const targetDate = req.body?.targetDate === current.targetDate
    ? current.targetDate
    : parseTargetDate(req.body?.targetDate, todayString());

  await pool.query(
    `UPDATE goals SET name = $1, target_amount = $2, target_date = $3, schedule = $4
      WHERE id = $5 AND user_id = $6`,
    [name, targetAmount, targetDate, schedule, id, req.userId]
  );
  res.json(await loadGoal(req.userId, id));
});

// DELETE /api/goals/:id  - also removes the money history of that goal
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [id, req.userId]);
  if (result.rowCount === 0) throw new HttpError(404, 'Goal not found.');
  res.json({ deleted: id });
});

// POST /api/goals/:id/contributions  { amount }  - adds money to the goal today
router.post('/:id/contributions', async (req, res) => {
  const id = parseId(req.params.id);
  const amount = parseAmount(req.body?.amount);
  await loadGoal(req.userId, id);
  await pool.query(
    'INSERT INTO goal_contributions (goal_id, amount, date) VALUES ($1, $2, $3)',
    [id, amount, todayString()]
  );
  res.status(201).json(await loadGoal(req.userId, id));
});

// DELETE /api/goals/:id/contributions/:contributionId  - removes money added by mistake
router.delete('/:id/contributions/:contributionId', async (req, res) => {
  const id = parseId(req.params.id);
  const contributionId = parseId(req.params.contributionId);
  const result = await pool.query(
    `DELETE FROM goal_contributions c
      USING goals g
      WHERE c.id = $1 AND c.goal_id = $2 AND g.id = c.goal_id AND g.user_id = $3`,
    [contributionId, id, req.userId]
  );
  if (result.rowCount === 0) throw new HttpError(404, 'That saving was not found.');
  res.json(await loadGoal(req.userId, id));
});

module.exports = router;
