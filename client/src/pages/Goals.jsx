// US9a Create a savings goal, US9b Add money toward a goal, US9c See goal progress
import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { tomorrowString } from '../goals.js';
import GoalCard from '../components/GoalCard.jsx';
import { GoalProgressBar } from '../components/GoalParts.jsx';
import Loading from '../components/Loading.jsx';

function emptyForm() {
  return { name: '', targetAmount: '', targetDate: '', schedule: 'week' };
}

export default function Goals() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setData(await api('/goals'));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    const body = { ...form, targetAmount: Number(form.targetAmount) };
    // Old messages stay until the result is in, so the page doesn't jump
    try {
      if (editingId) {
        await api(`/goals/${editingId}`, { method: 'PUT', body });
      } else {
        await api('/goals', { method: 'POST', body });
      }
      await load();
      setError('');
      setMessage(editingId ? 'Goal updated.' : `Goal "${form.name.trim()}" created.`);
      setEditingId(null);
      setForm(emptyForm());
    } catch (err) {
      setMessage('');
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(goal) {
    setEditingId(goal.id);
    setForm({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      targetDate: goal.targetDate,
      schedule: goal.schedule,
    });
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setError('');
  }

  async function handleDelete(goal) {
    const extra = goal.saved > 0 ? ` Its savings history of ${formatMoney(goal.saved)} will be removed too.` : '';
    if (!window.confirm(`Delete the goal "${goal.name}"?${extra}`)) return;
    try {
      await api(`/goals/${goal.id}`, { method: 'DELETE' });
      if (editingId === goal.id) cancelEdit();
      await load();
      setError('');
      setMessage(`Deleted "${goal.name}".`);
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }

  // Errors from these two are shown on the goal's own card
  async function addMoney(goal, amount) {
    await api(`/goals/${goal.id}/contributions`, { method: 'POST', body: { amount } });
    await load();
  }

  async function removeMoney(goal, contribution) {
    await api(`/goals/${goal.id}/contributions/${contribution.id}`, { method: 'DELETE' });
    await load();
  }

  if (!data) {
    return error ? <p className="alert alert-error" role="alert">{error}</p> : <Loading />;
  }

  const { summary, goals } = data;
  const editingGoal = goals.find((g) => g.id === editingId);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Save toward what matters</p>
          <h1>Savings goals</h1>
        </div>
      </header>

      <section className="panel budget-summary" aria-label="All goals">
        <div>
          <span className="muted small">Saved across all goals</span>
          <p className="summary-value">
            {formatMoney(summary.saved)} <span className="muted">of {formatMoney(summary.target)}</span>
          </p>
        </div>
        <GoalProgressBar percent={summary.percent} label="Saved across all goals" />
        <p className="muted small">
          {summary.count === 0
            ? 'Your progress across all your goals will show here once you create one.'
            : `${summary.count} ${summary.count === 1 ? 'goal' : 'goals'} · ${summary.reached} reached`}
        </p>
      </section>

      <div className="two-col">
        <form className="panel form-panel" onSubmit={handleSubmit}>
          <h2>{editingId ? 'Edit goal' : 'New savings goal'}</h2>
          {!editingId && (
            <p className="muted small goal-intro">
              Save toward anything that matters to you, from a new laptop to a trip or an emergency fund.
              Set a target amount and a date, and SpendSave will show how much to set aside each week or
              month to get there on time.
            </p>
          )}
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {message && <p className="alert alert-success" role="status">{message}</p>}

          <div className="field">
            <label htmlFor="goal-name">What are you saving for?</label>
            <input
              id="goal-name"
              type="text"
              maxLength={60}
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g. New laptop"
              required
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="goal-amount">Target amount</label>
              <div className="money-input">
                <span>$</span>
                <input
                  id="goal-amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={form.targetAmount}
                  onChange={(e) => update('targetAmount', e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="goal-date">Target date</label>
              <input
                id="goal-date"
                type="date"
                // An overdue goal being edited keeps its date until the user picks a new one
                min={editingGoal?.targetDate === form.targetDate ? undefined : tomorrowString()}
                value={form.targetDate}
                onChange={(e) => update('targetDate', e.target.value)}
                required
              />
            </div>
          </div>

          <span className="label-text" aria-hidden="true">Savings plan</span>
          <fieldset className="segmented">
            <legend className="sr-only">Savings plan</legend>
            <label className={form.schedule === 'week' ? 'active income' : ''}>
              <input
                type="radio"
                name="schedule"
                value="week"
                checked={form.schedule === 'week'}
                onChange={() => update('schedule', 'week')}
              />
              Weekly
            </label>
            <label className={form.schedule === 'month' ? 'active income' : ''}>
              <input
                type="radio"
                name="schedule"
                value="month"
                checked={form.schedule === 'month'}
                onChange={() => update('schedule', 'month')}
              />
              Monthly
            </label>
          </fieldset>

          <div className="actions">
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {editingId ? 'Save changes' : 'Create goal'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-light btn-block" onClick={cancelEdit}>Cancel</button>
            )}
          </div>
        </form>

        <div className="goal-list">
          {goals.length === 0 ? (
            <section className="panel">
              <div className="empty">
                <p><strong>No goals yet</strong></p>
                <p className="muted">
                  Goals you create will show up here with a progress bar and a timeline of checkpoints.
                </p>
              </div>
            </section>
          ) : (
            goals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                editing={editingId === goal.id}
                onEdit={startEdit}
                onDelete={handleDelete}
                onAddMoney={addMoney}
                onRemoveMoney={removeMoney}
              />
            ))
          )}
        </div>
      </div>
    </>
  );
}
