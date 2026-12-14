import { GOAL_STATUS } from '../goals.js';
import { PiggyBankIcon } from './Icons.jsx';

// Green rounded square with a piggy bank, the goal version of a category badge
export function GoalBadge({ size = 40 }) {
  return (
    <span className="cat-badge goal-badge" style={{ width: size, height: size }} aria-hidden="true">
      <PiggyBankIcon size={Math.round(size * 0.5)} />
    </span>
  );
}

export function GoalStatusPill({ status }) {
  const { label, cls } = GOAL_STATUS[status] ?? GOAL_STATUS['on-track'];
  return <span className={`pill ${cls}`}>{label}</span>;
}

// Always green: saving more is never a warning (unlike the budget bar)
export function GoalProgressBar({ percent, label }) {
  const value = Math.max(0, percent || 0);
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="progress-fill ok" style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}
