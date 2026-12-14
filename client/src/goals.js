// Shared text for savings goals (US9), used by the goals page and the dashboard

export const GOAL_STATUS = {
  'on-track': { label: 'On track', cls: 'pill-ok' },
  behind: { label: 'Behind', cls: 'pill-warn' },
  reached: { label: 'Reached', cls: 'pill-ok' },
  overdue: { label: 'Overdue', cls: 'pill-danger' },
};

// 'week' -> 'week' / 'weeks', 'month' -> 'month' / 'months'
export function periodName(schedule, count = 1) {
  return count === 1 ? schedule : `${schedule}s`;
}

// '2027-04-30' -> 'Apr 30, 2027' (or 'Apr 30' without the year)
export function formatDate(value, withYear = true) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

// The date input's earliest allowed value: tomorrow
export function tomorrowString() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
