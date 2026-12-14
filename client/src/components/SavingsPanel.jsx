import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney } from '../api.js';
import { formatDate } from '../goals.js';
import { GoalBadge, GoalProgressBar, GoalStatusPill } from './GoalParts.jsx';

// Most goals listed on the dashboard, the ones due soonest first
const MAX_GOALS = 5;

// US9c "Your savings" on the dashboard: each goal's progress and status, not tied to one month
export default function SavingsPanel() {
  const [goals, setGoals] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/goals')
      .then((data) => setGoals(data.goals))
      .catch((err) => setError(err.message));
  }, []);

  if (!goals && !error) return null;

  return (
    <section className="panel dash-savings">
      <div className="panel-header">
        <h2>Your savings</h2>
        <Link to="/goals" className="link">Manage</Link>
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {goals?.length === 0 && (
        <div className="empty">
          <p><strong>No savings goals yet</strong></p>
          <p className="muted">Set a goal for something you're saving toward to track it here.</p>
          <p><Link to="/goals" className="btn btn-light btn-sm">Create a goal</Link></p>
        </div>
      )}
      {goals?.length > 0 && (
        <ul className="mini-budgets">
          {goals.slice(0, MAX_GOALS).map((g) => (
            <li key={g.id}>
              <div className="mini-budget-top">
                <span className="mini-budget-name">
                  <GoalBadge size={28} />
                  <span>{g.name}</span>
                </span>
                <GoalStatusPill status={g.status} />
              </div>
              <GoalProgressBar percent={g.percent} label={`${g.name}: ${g.percent}% saved`} />
              <div className="goal-mini-bottom small">
                <span>Saved {formatMoney(g.saved)} <span className="muted">of {formatMoney(g.targetAmount)}</span></span>
                <span className="muted">{formatDate(g.targetDate)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
