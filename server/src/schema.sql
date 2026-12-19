-- SpendSave database schema (PostgreSQL)
-- Run automatically when the server starts. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Display name, set on the profile page (added after the first version of this table)
ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;

CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A user can't have two categories with the same name (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS categories_user_name_idx
  ON categories (user_id, lower(name));

-- Category colours, added after the first version of this table
ALTER TABLE categories ADD COLUMN IF NOT EXISTS color TEXT;

-- Give categories made before colours existed a starting colour
UPDATE categories
   SET color = CASE lower(name)
         WHEN 'food' THEN 'orange'
         WHEN 'transportation' THEN 'blue'
         WHEN 'entertainment' THEN 'purple'
         WHEN 'tuition' THEN 'red'
         WHEN 'income' THEN 'green'
         WHEN 'other' THEN 'grey'
         ELSE (ARRAY['red', 'orange', 'yellow', 'green', 'blue', 'purple'])[1 + id % 6]
       END
 WHERE color IS NULL;

CREATE TABLE IF NOT EXISTS transactions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  date        DATE NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transactions_user_date_idx
  ON transactions (user_id, date DESC);

-- US9 Savings goals. Money added to a goal is kept apart from income and expenses.
-- "schedule" is how often the user plans to save: every week or every month.
CREATE TABLE IF NOT EXISTS goals (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  target_amount NUMERIC(12, 2) NOT NULL CHECK (target_amount > 0),
  start_date    DATE NOT NULL,
  target_date   DATE NOT NULL CHECK (target_date > start_date),
  schedule      TEXT NOT NULL CHECK (schedule IN ('week', 'month')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each time money is added to a goal
CREATE TABLE IF NOT EXISTS goal_contributions (
  id         SERIAL PRIMARY KEY,
  goal_id    INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  amount     NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  date       DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS goal_contributions_goal_idx
  ON goal_contributions (goal_id);

-- One budget per category per month. "month" is always the first day of the month,
-- so budgets reset naturally when a new month starts.
CREATE TABLE IF NOT EXISTS budgets (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  month       DATE NOT NULL,
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  UNIQUE (user_id, category_id, month)
);

-- US3 Password reset links. Only a hash of the link's token is stored.
-- A link expires after one hour and can be used once.
CREATE TABLE IF NOT EXISTS password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- US15 Recurring transactions (rent, phone bill, paycheque...).
-- next_date is the next day a transaction is due; occurrences counts how many were added,
-- so monthly dates are always worked out from start_date (Jan 31 -> Feb 28 -> Mar 31).
CREATE TABLE IF NOT EXISTS recurring_transactions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  note        TEXT,
  frequency   TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  start_date  DATE NOT NULL,
  next_date   DATE NOT NULL,
  occurrences INTEGER NOT NULL DEFAULT 0,
  paused      BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Transactions created by a recurring rule remember it (kept if the rule is deleted)
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recurring_id INTEGER
  REFERENCES recurring_transactions(id) ON DELETE SET NULL;

-- US16, US17 Semester planner: spread a lump sum (like an OSAP payment) across the
-- months of a semester, then compare the plan with what was actually spent.
CREATE TABLE IF NOT EXISTS semester_plans (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  amount     NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  start_date DATE NOT NULL,
  end_date   DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
