// US16 Semester planner: split an OSAP payment or other lump sum across the semester
// US17 Compare the plan with what was actually spent each month
import { useEffect, useState } from 'react';
import { api, formatMoney, monthLabel } from '../api.js';
import Loading from '../components/Loading.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { PlusIcon, TrashIcon } from '../components/Icons.jsx';

const EMPTY_FORM = { name: '', amount: '', startDate: '', endDate: '' };

function prettyDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}

function monthStatus(m) {
  if (m.status === 'upcoming') return { label: 'Upcoming', cls: '' };
  if (m.spent > m.planned) return { label: `Over by ${formatMoney(-m.difference)}`, cls: 'pill-danger' };
  if (m.status === 'current') return { label: 'This month', cls: 'pill-warn' };
  return { label: `Under by ${formatMoney(m.difference)}`, cls: 'pill-ok' };
}

export default function Planner() {
  const [plans, setPlans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [plan, setPlan] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadPlans(selectId) {
    const list = await api('/planner');
    setPlans(list);
    const id = selectId ?? list[0]?.id ?? null;
    setSelectedId(id);
    setShowForm(list.length === 0);
    setPlan(id ? await api(`/planner/${id}`) : null);
  }

  useEffect(() => {
    loadPlans().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  async function choose(id) {
    setError('');
    setSelectedId(id);
    try {
      setPlan(await api(`/planner/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const created = await api('/planner', { method: 'POST', body: { ...form, amount: Number(form.amount) } });
      setForm(EMPTY_FORM);
      await loadPlans(created.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete the plan "${plan.name}"? Your transactions are not affected.`)) return;
    setError('');
    try {
      await api(`/planner/${plan.id}`, { method: 'DELETE' });
      await loadPlans();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Loading />;

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Make your OSAP last</p>
          <h1>Semester planner</h1>
        </div>
        {plans.length > 0 && !showForm && (
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
            <PlusIcon size={18} /> New plan
          </button>
        )}
      </header>

      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {showForm && (
        <form className="panel planner-form" onSubmit={handleCreate}>
          <h2>Plan a semester</h2>
          <p className="muted small form-intro">
            Enter the OSAP payment or other lump sum you received and the dates it has to last.
            SpendSave splits it evenly across the months, then tracks what you actually spend.
          </p>
          <div className="planner-form-grid">
            <div className="field">
              <label htmlFor="plan-name">Plan name</label>
              <input id="plan-name" type="text" maxLength={60} placeholder="e.g. Winter 2027"
                value={form.name} onChange={(e) => update('name', e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="plan-amount">Lump sum</label>
              <div className="money-input">
                <span>$</span>
                <input id="plan-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00"
                  value={form.amount} onChange={(e) => update('amount', e.target.value)} required />
              </div>
            </div>
            <div className="field">
              <label htmlFor="plan-start">Semester starts</label>
              <input id="plan-start" type="date" value={form.startDate}
                onChange={(e) => update('startDate', e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="plan-end">Semester ends</label>
              <input id="plan-end" type="date" min={form.startDate || undefined} value={form.endDate}
                onChange={(e) => update('endDate', e.target.value)} required />
            </div>
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create plan'}
            </button>
            {plans.length > 0 && (
              <button type="button" className="btn btn-light" onClick={() => setShowForm(false)}>Cancel</button>
            )}
          </div>
        </form>
      )}

      {plan && (
        <>
          <section className="panel planner-summary">
            <div className="planner-title">
              <div>
                {plans.length > 1 ? (
                  <>
                    <label htmlFor="plan-select" className="sr-only">Choose a plan</label>
                    <select id="plan-select" className="plan-select" value={selectedId ?? ''}
                      onChange={(e) => choose(Number(e.target.value))}>
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </>
                ) : (
                  <h2>{plan.name}</h2>
                )}
                <p className="muted small">
                  {prettyDate(plan.startDate)} – {prettyDate(plan.endDate)} · {plan.monthCount}{' '}
                  {plan.monthCount === 1 ? 'month' : 'months'}
                </p>
              </div>
              <button type="button" className="icon-btn danger" onClick={handleDelete} aria-label={`Delete ${plan.name}`}>
                <TrashIcon size={16} />
              </button>
            </div>

            <div className="planner-stats">
              <div><span className="muted small">Lump sum</span><strong>{formatMoney(plan.amount)}</strong></div>
              <div><span className="muted small">Plan per month</span><strong>{formatMoney(plan.perMonth)}</strong></div>
              <div><span className="muted small">Spent so far</span><strong>{formatMoney(plan.spent)}</strong></div>
              <div>
                <span className="muted small">Left</span>
                <strong className={plan.remaining < 0 ? 'text-danger' : 'text-ok'}>{formatMoney(plan.remaining)}</strong>
              </div>
            </div>
            <ProgressBar percent={(plan.spent / plan.amount) * 100} label="Share of the lump sum spent" />

            <PlannerAdvice plan={plan} />
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Planned vs. actual</h2>
              <span className="muted small">Expenses between the semester dates</span>
            </div>
            <ul className="planner-months">
              {plan.months.map((m) => {
                const s = monthStatus(m);
                return (
                  <li key={m.month} className={`is-${m.status}`}>
                    <div className="planner-month-top">
                      <strong>{monthLabel(m.month)}</strong>
                      <span className={`pill ${s.cls}`}>{s.label}</span>
                    </div>
                    <ProgressBar percent={m.percent} label={`${monthLabel(m.month)} spending against the plan`} />
                    <p className="small planner-month-numbers">
                      <span>{formatMoney(m.spent)} spent</span>
                      <span className="muted">of {formatMoney(m.planned)} planned</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

// The one-line takeaway under the summary
function PlannerAdvice({ plan }) {
  if (plan.finished) {
    return (
      <p className={`planner-advice ${plan.remaining < 0 ? 'bad' : 'good'}`}>
        This semester is over. You spent {formatMoney(plan.spent)} of {formatMoney(plan.amount)}
        {plan.remaining >= 0 ? `, with ${formatMoney(plan.remaining)} to spare.` : `, ${formatMoney(-plan.remaining)} more than planned.`}
      </p>
    );
  }
  if (plan.leftThisMonth === null) {
    return (
      <p className="planner-advice">
        Starts {monthLabel(plan.months[0].month)}. Plan to spend about {formatMoney(plan.perMonth)} a month.
      </p>
    );
  }
  const changed = Math.abs(plan.adjustedPerMonth - plan.perMonth) >= 0.01;
  return (
    <p className={`planner-advice ${plan.leftThisMonth < 0 ? 'bad' : 'good'}`}>
      {plan.leftThisMonth >= 0
        ? <>You can spend <strong>{formatMoney(plan.leftThisMonth)}</strong> more this month.</>
        : <>You're <strong>{formatMoney(-plan.leftThisMonth)}</strong> over for this month.</>}
      {changed && (
        <> To make the money last, aim for {formatMoney(plan.adjustedPerMonth)} a month for the
          {plan.monthsLeft === 1 ? ' rest of the semester' : ` ${plan.monthsLeft} months left`}.</>
      )}
    </p>
  );
}
