const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

// Return NUMERIC columns (money) as JavaScript numbers instead of strings.
types.setTypeParser(1700, (value) => parseFloat(value));
// Return DATE columns as 'YYYY-MM-DD' strings so dates don't shift with time zones.
types.setTypeParser(1082, (value) => value);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function initDb() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
}

module.exports = { pool, initDb };
