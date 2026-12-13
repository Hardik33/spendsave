// Calculates budget progress for one user and one month.
// Used by the budgets page (US7) and the 80% warning on the dashboard (US8).
const { pool } = require('./db');

const WARNING_LEVEL = 0.8;

async function getBudgetStatus(userId, month) {
  const { rows } = await pool.query(
    `SELECT c.id AS "categoryId",
            c.name AS "categoryName",
            c.color AS "categoryColor",
            b.id AS "budgetId",
            b.amount AS "budget",
            COALESCE(SUM(t.amount), 0)::numeric(12, 2) AS "spent"
       FROM categories c
       LEFT JOIN budgets b
              ON b.category_id = c.id AND b.user_id = c.user_id AND b.month = $2::date
       LEFT JOIN transactions t
              ON t.category_id = c.id
             AND t.user_id = c.user_id
             AND t.type = 'expense'
             AND t.date >= $2::date
             AND t.date < ($2::date + INTERVAL '1 month')
      WHERE c.user_id = $1
      GROUP BY c.id, b.id
      ORDER BY lower(c.name)`,
    [userId, month]
  );

  return rows.map((row) => {
    const budget = row.budget ?? null;
    const percent = budget ? Math.round((row.spent / budget) * 1000) / 10 : null;
    return {
      ...row,
      budget,
      remaining: budget ? Math.round((budget - row.spent) * 100) / 100 : null,
      percent,
      warning: budget ? row.spent >= budget * WARNING_LEVEL : false,
      over: budget ? row.spent > budget : false,
    };
  });
}

module.exports = { getBudgetStatus, WARNING_LEVEL };
