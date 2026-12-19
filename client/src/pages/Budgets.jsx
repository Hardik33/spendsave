// US7 Set a monthly budget, US8 Budget warning at 80%, US20 Previous months
import { useEffect, useState } from 'react';
import { api, currentMonth, formatMoney, monthLabel } from '../api.js';
import CategoryBadge from '../components/CategoryBadge.jsx';
import Loading from '../components/Loading.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

function status(c) {
  if (!c.budget) return { label: 'No budget', cls: '' };
  if (c.over) return { label: 'Over budget', cls: 'pill-danger' };
  if (c.warning) return { label: `${c.percent}% used`, cls: 'pill-warn' };
  return { label: 'On track', cls: 'pill-ok' };
}

export default function Budgets() {
  const [data, setData] = useState(null);
  const [inputs, setInputs] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [month, setMonth] = useState(currentMonth());

  async function load(m = month) {
    const result = await api(`/budgets?month=${m}`);
    // Income isn't spending, so it doesn't get a budget.
    result.categories = result.categories.filter((c) => c.categoryName.toLowerCase() !== 'income');
    setData(result);
    const values = {};
    result.categories.forEach((c) => { values[c.categoryId] = c.budget ?? ''; });
    setInputs(values);
  }

  useEffect(() => {
    setMessage('');
    load(month).catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  async function save(e, c) {
    e.preventDefault();
    // Old messages stay until the result is in, so the page doesn't jump
    try {
      await api('/budgets', {
        method: 'PUT',
        body: { categoryId: c.categoryId, amount: Number(inputs[c.categoryId]), month: data.month },
      });
      await load();
      setError('');
      setMessage(`Saved the ${c.categoryName} budget.`);
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }

  async function remove(c) {
    try {
      await api(`/budgets/${c.budgetId}`, { method: 'DELETE' });
      await load();
      setError('');
      setMessage(`Removed the ${c.categoryName} budget.`);
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }

  if (!data) {
    return error ? <p className="alert alert-error" role="alert">{error}</p> : <Loading />;
  }

  const withBudget = data.categories.filter((c) => c.budget);
  const totalBudget = withBudget.reduce((sum, c) => sum + c.budget, 0);
  const totalSpent = withBudget.reduce((sum, c) => sum + c.spent, 0);
  const totalPercent = totalBudget ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Monthly budgets</h1>
          <MonthPicker month={month} onChange={setMonth} />
        </div>
      </header>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {message && <p className="alert alert-success" role="status">{message}</p>}

      <section className="panel budget-summary">
        <div>
          <span className="muted small">
            Budgeted spending {data.month === currentMonth() ? 'this month' : `in ${monthLabel(data.month)}`}
          </span>
          <p className="summary-value">
            {formatMoney(totalSpent)} <span className="muted">of {formatMoney(totalBudget)}</span>
          </p>
        </div>
        <ProgressBar percent={totalPercent} label="Total budget used" />
        <p className="muted small">
          Budgets apply to one month, so you'll set new ones when the month changes.
        </p>
      </section>

      <div className="budget-grid">
        {data.categories.map((c) => {
          const s = status(c);
          return (
            <section key={c.categoryId} className="panel budget-card">
              <div className="budget-head">
                <CategoryBadge name={c.categoryName} color={c.categoryColor} />
                <div className="tx-main">
                  <strong>{c.categoryName}</strong>
                  <span className="muted small">
                    {c.budget
                      ? c.remaining >= 0
                        ? `${formatMoney(c.remaining)} left`
                        : `${formatMoney(-c.remaining)} over`
                      : `${formatMoney(c.spent)} spent`}
                  </span>
                </div>
                <span className={`pill ${s.cls}`}>{s.label}</span>
              </div>

              {c.budget && (
                <>
                  <ProgressBar percent={c.percent} label={`${c.categoryName} budget used`} />
                  <p className="budget-numbers small">
                    <span>{formatMoney(c.spent)}</span>
                    <span className="muted">of {formatMoney(c.budget)}</span>
                  </p>
                </>
              )}

              <form className="budget-form" onSubmit={(e) => save(e, c)}>
                <label htmlFor={`budget-${c.categoryId}`} className="sr-only">
                  Monthly budget for {c.categoryName}
                </label>
                <div className="money-input">
                  <span>$</span>
                  <input
                    id={`budget-${c.categoryId}`}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    placeholder="Set a limit"
                    value={inputs[c.categoryId] ?? ''}
                    onChange={(e) => setInputs((v) => ({ ...v, [c.categoryId]: e.target.value }))}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm">
                  {c.budget ? 'Update' : 'Set'}
                </button>
                {c.budget && (
                  <button type="button" className="btn btn-light btn-sm" onClick={() => remove(c)}>
                    Clear
                  </button>
                )}
              </form>
            </section>
          );
        })}
      </div>
    </>
  );
}
