// Works out a savings goal's progress, checkpoints and on-track status (US9c).
// A goal is split into checkpoints, one per week or month, ending on the target date.
// To be on track, the amount saved must reach an even share of the target by each checkpoint.

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(n) {
  return String(n).padStart(2, '0');
}

// Today's date on the server as 'YYYY-MM-DD'
function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Dates are handled in UTC so a checkpoint never moves because of time zones or daylight saving
function toDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

// Same day of the month, or the last day if the month is shorter (Jan 31 -> Feb 28)
function addMonths(date, months) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay)));
}

function cents(value) {
  return Math.round(value * 100) / 100;
}

// One checkpoint per week or month after the start date, and the last one on the target date
function checkpointDates(start, target, schedule) {
  const step = (k) => (schedule === 'week' ? addDays(start, 7 * k) : addMonths(start, k));
  const halfPeriodDays = schedule === 'week' ? 3.5 : 15;
  const dates = [];
  for (let k = 1; step(k) < target; k++) dates.push(step(k));
  // A short last stretch joins the period before it, so there's no tiny final checkpoint
  const last = dates[dates.length - 1];
  if (last && (target - last) / DAY_MS < halfPeriodDays) dates.pop();
  dates.push(target);
  return dates;
}

// goal: { targetAmount, startDate, targetDate, schedule }, saved: total added so far
function goalProgress(goal, saved, today = todayString()) {
  const start = toDate(goal.startDate);
  const target = toDate(goal.targetDate);
  const now = toDate(today);
  const span = target - start;
  const dates = checkpointDates(start, target, goal.schedule);
  const count = dates.length;

  const checkpoints = dates.map((date, i) => ({
    number: i + 1,
    date: toDateString(date),
    expected: cents((goal.targetAmount * (i + 1)) / count),
    // Where it sits on the timeline, from 0 (start date) to 1 (target date)
    position: Math.round(((date - start) / span) * 10000) / 10000,
    // A checkpoint counts as passed the day after its date, so the user has all of that day
    passed: date < now,
  }));

  const passedCount = checkpoints.filter((c) => c.passed).length;
  const lastCheckpoint = checkpoints[passedCount - 1] ?? null;
  const nextCheckpoint = checkpoints[passedCount] ?? null;
  const expectedNow = lastCheckpoint ? lastCheckpoint.expected : 0;
  const remaining = cents(Math.max(goal.targetAmount - saved, 0));
  const periodsLeft = count - passedCount;

  let status = 'on-track';
  if (saved >= goal.targetAmount) status = 'reached';
  else if (now > target) status = 'overdue';
  else if (saved < expectedNow) status = 'behind';

  return {
    ...goal,
    saved,
    remaining,
    percent: Math.round((saved / goal.targetAmount) * 1000) / 10,
    status,
    // How much to put aside each week or month from now on to finish on time (rounded up to the cent)
    perPeriod: status === 'on-track' || status === 'behind'
      ? Math.ceil((remaining * 100) / periodsLeft) / 100
      : 0,
    periodsLeft,
    expectedNow,
    behindBy: status === 'behind' ? cents(expectedNow - saved) : 0,
    lastCheckpoint,
    nextCheckpoint,
    // How much of the time from the start date to the target date has gone by, from 0 to 1
    elapsed: Math.min(Math.max((now - start) / span, 0), 1),
    checkpoints,
  };
}

module.exports = { goalProgress, todayString, toDate, addMonths };
