import { useState } from 'react';
import { formatMoney } from '../api.js';
import { formatDate } from '../goals.js';
import { GoalBadge, GoalProgressBar, GoalStatusPill } from './GoalParts.jsx';
import GoalTimeline from './GoalTimeline.jsx';
import { EditIcon, TrashIcon } from './Icons.jsx';

// One sentence telling the user where they stand and what to do next
function advice(goal) {
  const per = `${formatMoney(goal.perPeriod)} a ${goal.schedule}`;
  switch (goal.status) {
    case 'reached': {
      const extra = goal.saved - goal.targetAmount;
      return extra > 0
        ? `Goal reached! You saved ${formatMoney(goal.saved)}, ${formatMoney(extra)} more than your target.`
        : `Goal reached! You saved the full ${formatMoney(goal.targetAmount)}.`;
    }
    case 'overdue':
      return `The target date has passed with ${formatMoney(goal.remaining)} still to go. ` +
        'Edit the goal to choose a new date.';
    case 'behind':
      return `You're ${formatMoney(goal.behindBy)} behind your ${formatDate(goal.lastCheckpoint.date, false)} ` +
        `checkpoint. Put aside ${per} to catch up and reach your goal on time.`;
    default:
      return goal.periodsLeft === 1
        ? `On track. Save the last ${formatMoney(goal.remaining)} by ${formatDate(goal.targetDate)}.`
        : `On track. Put aside ${per} to reach your goal by ${formatDate(goal.targetDate)}.`;
  }
}

// US9b add money, US9c progress, timeline and status for one goal
export default function GoalCard({ goal, editing, onEdit, onDelete, onAddMoney, onRemoveMoney }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const plan = goal.schedule === 'week' ? 'Weekly' : 'Monthly';

  async function handleAdd(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onAddMoney(goal, Number(amount));
      setAmount('');
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(c) {
    if (!window.confirm(`Remove the ${formatMoney(c.amount)} you added on ${formatDate(c.date)}?`)) return;
    try {
      await onRemoveMoney(goal, c);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className={`panel goal-card ${editing ? 'editing' : ''}`} aria-label={goal.name}>
      <div className="goal-head">
        <GoalBadge size={44} />
        <div className="tx-main">
          <strong>{goal.name}</strong>
          <span className="muted small">
            {formatMoney(goal.targetAmount)} by {formatDate(goal.targetDate)} · {plan} plan
          </span>
        </div>
        <GoalStatusPill status={goal.status} />
        <div className="row-actions">
          <button type="button" className="icon-btn" onClick={() => onEdit(goal)} aria-label={`Edit ${goal.name}`}>
            <EditIcon size={16} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={() => onDelete(goal)}
            aria-label={`Delete ${goal.name}`}
          >
            <TrashIcon size={16} />
          </button>
        </div>
      </div>

      <div className="goal-amounts">
        <p className="summary-value">
          {formatMoney(goal.saved)} <span className="muted">of {formatMoney(goal.targetAmount)}</span>
        </p>
        <span className="goal-percent">{goal.percent}%</span>
      </div>
      <GoalProgressBar percent={goal.percent} label={`${goal.name}: ${goal.percent}% saved`} />

      <GoalTimeline goal={goal} />

      <p className={`goal-advice small ${goal.status}`}>{advice(goal)}</p>

      <form className="goal-add" onSubmit={handleAdd}>
        <label htmlFor={`add-${goal.id}`} className="sr-only">Amount to add to {goal.name}</label>
        <div className="money-input">
          <span>$</span>
          <input
            id={`add-${goal.id}`}
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder={goal.perPeriod > 0 ? goal.perPeriod.toFixed(2) : '0.00'}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy ? 'Adding…' : 'Add money'}
        </button>
      </form>
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {goal.contributions.length > 0 && (
        <details className="goal-history">
          <summary className="small">
            Savings history ({goal.contributions.length})
          </summary>
          <ul>
            {goal.contributions.map((c) => (
              <li key={c.id}>
                <span className="muted small">{formatDate(c.date)}</span>
                <span className="tx-amount income">+{formatMoney(c.amount)}</span>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => handleRemove(c)}
                  aria-label={`Remove ${formatMoney(c.amount)} added on ${formatDate(c.date)}`}
                >
                  <TrashIcon size={15} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
