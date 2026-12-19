// Shared helpers for validation and month handling.

const DEFAULT_CATEGORIES = [
  { name: 'Food', color: 'orange' },
  { name: 'Transportation', color: 'blue' },
  { name: 'Entertainment', color: 'purple' },
  { name: 'Tuition', color: 'red' },
  { name: 'Income', color: 'green' },
  { name: 'Other', color: 'grey' },
];
const OTHER_CATEGORY = 'Other';

// Colours a user can pick, grey is kept for "Other"
const CATEGORY_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
const OTHER_COLOR = 'grey';

// Error with an HTTP status, caught by the error handler in index.js.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Amount must be a positive number with at most two decimal places.
function parseAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999) {
    throw new HttpError(400, 'Amount must be a number greater than 0.');
  }
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
    throw new HttpError(400, 'Amount can have at most two decimal places.');
  }
  return Math.round(amount * 100) / 100;
}

// Date must be a real calendar date in YYYY-MM-DD format.
function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, 'Date must be in YYYY-MM-DD format.');
  }
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new HttpError(400, 'Date is not a valid calendar date.');
  }
  return value;
}

// Returns the first day of a month as 'YYYY-MM-01'.
// Accepts 'YYYY-MM' from a query string, or uses the current month.
function monthStart(monthParam) {
  if (monthParam === undefined || monthParam === '') {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${mm}-01`;
  }
  if (typeof monthParam !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)) {
    throw new HttpError(400, 'Month must be in YYYY-MM format.');
  }
  return `${monthParam}-01`;
}

function parseName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 40) {
    throw new HttpError(400, 'Category name must be 1 to 40 characters.');
  }
  return name;
}

function parseColor(value) {
  if (!CATEGORY_COLORS.includes(value)) {
    throw new HttpError(400, 'Please choose one of the category colours.');
  }
  return value;
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Not found.');
  return id;
}

// Today's date as 'YYYY-MM-DD' in the server's time zone
function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

module.exports = {
  todayString,
  DEFAULT_CATEGORIES,
  OTHER_CATEGORY,
  OTHER_COLOR,
  HttpError,
  parseAmount,
  parseDate,
  monthStart,
  parseName,
  parseColor,
  parseId,
};
