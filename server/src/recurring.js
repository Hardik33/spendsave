// US15 Adds the transactions that recurring rules are due for, up to today.
// Runs before the pages that show money load their data, so no background job is needed.
const { pool } = require('./db');
const { todayString } = require('./utils');

const MAX_CATCH_UP = 400; // safety limit per rule (about 7 years of weekly payments)

function pad(n) {
  return String(n).padStart(2, '0');
}

// Date of occurrence number n (0 = start date) as 'YYYY-MM-DD'.
// Monthly dates count from the start date, so a rule on the 31st lands on the last day
// of shorter months and comes back to the 31st afterwards.
function occurrenceDate(startDate, frequency, n) {
  const [y, m, d] = startDate.split('-').map(Number);
  if (frequency === 'weekly') {
    const date = new Date(Date.UTC(y, m - 1, d + 7 * n));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }
  const total = m - 1 + n;
  const year = y + Math.floor(total / 12);
  const month = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(d, lastDay))}`;
}

// First occurrence on or after a date (used when a paused rule is resumed)
function firstOccurrenceFrom(rule, fromDate) {
  let n = rule.occurrences;
  let date = occurrenceDate(rule.startDate, rule.frequency, n);
  while (date < fromDate && n - rule.occurrences < 5000) {
    n += 1;
    date = occurrenceDate(rule.startDate, rule.frequency, n);
  }
  return { n, date };
}

// Adds every due transaction for this user. Returns how many were added.
async function applyRecurring(userId) {
  const today = todayString();
  const client = await pool.connect();
  let added = 0;
  try {
    await client.query('BEGIN');
    // FOR UPDATE makes requests that arrive at the same time wait, so nothing is added twice
    const { rows } = await client.query(
      `SELECT id, category_id, type, amount, note, frequency,
              start_date AS "startDate", next_date AS "nextDate", occurrences
         FROM recurring_transactions
        WHERE user_id = $1 AND NOT paused AND next_date <= $2
        FOR UPDATE`,
      [userId, today]
    );
    for (const rule of rows) {
      let n = rule.occurrences;
      let date = rule.nextDate;
      let count = 0;
      while (date <= today && count < MAX_CATCH_UP) {
        await client.query(
          `INSERT INTO transactions (user_id, category_id, type, amount, date, note, recurring_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [userId, rule.category_id, rule.type, rule.amount, date, rule.note, rule.id]
        );
        n += 1;
        count += 1;
        date = occurrenceDate(rule.startDate, rule.frequency, n);
      }
      await client.query(
        'UPDATE recurring_transactions SET next_date = $1, occurrences = $2 WHERE id = $3',
        [date, n, rule.id]
      );
      added += count;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return added;
}

// Express middleware: bring recurring transactions up to date before reading money data
async function withRecurring(req, res, next) {
  if (req.method === 'GET') await applyRecurring(req.userId);
  next();
}

module.exports = { applyRecurring, withRecurring, occurrenceDate, firstOccurrenceFrom };
