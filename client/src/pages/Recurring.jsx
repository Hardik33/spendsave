// US15 Recurring transactions: payments like rent that repeat every week or month
import { useEffect, useState } from 'react';
import { api, formatMoney, todayString } from '../api.js';
import CategoryBadge from '../components/CategoryBadge.jsx';
import Loading from '../components/Loading.jsx';
import { PlusIcon, TrashIcon } from '../components/Icons.jsx';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function emptyForm() {
  return { type: 'expense', amount: '', categoryId: '', note: '', frequency: 'monthly', startDate: todayString() };
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// "Every month on the 1st" / "Every week on Friday"
function scheduleText(rule) {
  const [y, m, d] = rule.startDate.split('-').map(Number);
  if (rule.frequency === 'weekly') return `Every week on ${WEEKDAYS[new Date(y, m - 1, d).getDay()]}`;
  return `Every month on the ${ordinal(d)}`;
}

function prettyDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export default function Recurring() {
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [r, c] = await Promise.all([api('/recurring'), api('/categories')]);
    setRules(r);
    setCategories(c);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  function update(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      // Income usually goes in the Income category
      if (field === 'type') {
        const income = categories.find((c) => c.name.toLowerCase() === 'income');
        if (value === 'income' && income) next.categoryId = income.id;
        if (value === 'expense' && income && Number(next.categoryId) === income.id) next.categoryId = '';
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const result = await api('/recurring', {
        method: 'POST',
        body: { ...form, amount: Number(form.amount), categoryId: Number(form.categoryId) },
      });
      const added = result.added === 1 ? '1 transaction was' : `${result.added} transactions were`;
      setMessage(
        result.added > 0
          ? `Saved. ${added} added for dates up to today.`
          : `Saved. The first one will be added on ${prettyDate(result.rule.nextDate)}.`
      );
      setForm(emptyForm());
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePause(rule) {
    setError('');
    setMessage('');
    try {
      await api(`/recurring/${rule.id}`, { method: 'PUT', body: { paused: !rule.paused } });
      setMessage(rule.paused ? `Resumed "${rule.note || rule.categoryName}".` : `Paused "${rule.note || rule.categoryName}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(rule) {
    const name = rule.note || rule.categoryName;
    if (!window.confirm(`Stop "${name}"? Transactions it already added will stay in your history.`)) return;
    setError('');
    setMessage('');
    try {
      await api(`/recurring/${rule.id}`, { method: 'DELETE' });
      setMessage(`Stopped "${name}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Loading />;

  const monthlyOut = rules
    .filter((r) => !r.paused && r.type === 'expense')
    .reduce((sum, r) => sum + (r.frequency === 'weekly' ? (r.amount * 52) / 12 : r.amount), 0);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Set it and forget it</p>
          <h1>Recurring transactions</h1>
        </div>
      </header>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {message && <p className="alert alert-success" role="status">{message}</p>}

      <div className="two-col">
        <form className="panel form-panel" onSubmit={handleSubmit}>
          <h2>New recurring transaction</h2>
          <p className="muted small form-intro">
            SpendSave adds it to your transactions automatically on each due date.
          </p>

          <fieldset className="segmented">
            <legend className="sr-only">Type</legend>
            {['expense', 'income'].map((type) => (
              <label key={type} className={form.type === type ? `active ${type}` : ''}>
                <input type="radio" name="rec-type" value={type} checked={form.type === type} onChange={() => update('type', type)} />
                {type === 'expense' ? 'Expense' : 'Income'}
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="rec-amount">Amount</label>
            <div className="money-input">
              <span>$</span>
              <input id="rec-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00"
                value={form.amount} onChange={(e) => update('amount', e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="rec-category">Category</label>
            <select id="rec-category" value={form.categoryId} onChange={(e) => update('categoryId', e.target.value)} required>
              <option value="" disabled>Choose a category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-note">Name</label>
            <input id="rec-note" type="text" maxLength={200} placeholder="e.g. Rent, Phone bill, Paycheque"
              value={form.note} onChange={(e) => update('note', e.target.value)} required />
          </div>

          <fieldset className="segmented">
            <legend className="sr-only">Repeats</legend>
            {[['monthly', 'Monthly'], ['weekly', 'Weekly']].map(([value, label]) => (
              <label key={value} className={form.frequency === value ? 'active income' : ''}>
                <input type="radio" name="rec-frequency" value={value} checked={form.frequency === value} onChange={() => update('frequency', value)} />
                {label}
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="rec-start">First payment date</label>
            <input id="rec-start" type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} required />
            <p className="muted small field-hint">If this is in the past, the missed payments up to today are added too.</p>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            <PlusIcon size={18} /> {saving ? 'Saving…' : 'Add recurring transaction'}
          </button>
        </form>

        <section className="panel">
          <div className="panel-header">
            <h2>Your recurring transactions</h2>
            {monthlyOut > 0 && <span className="muted small">About {formatMoney(monthlyOut)} out per month</span>}
          </div>
          {rules.length === 0 ? (
            <div className="empty">
              <p><strong>Nothing recurring yet</strong></p>
              <p className="muted">Add rent, bills or a regular paycheque so you don't have to enter them each time.</p>
            </div>
          ) : (
            <ul className="tx-list recurring-list">
              {rules.map((r) => (
                <li key={r.id} className={r.paused ? 'is-paused' : ''}>
                  <CategoryBadge name={r.categoryName} color={r.categoryColor} />
                  <div className="tx-main">
                    <strong>{r.note || r.categoryName}</strong>
                    <span className="muted small">{scheduleText(r)} · {r.categoryName}</span>
                    <span className="small">
                      {r.paused ? <span className="pill">Paused</span> : <>Next: <strong>{prettyDate(r.nextDate)}</strong></>}
                    </span>
                  </div>
                  <span className={`tx-amount ${r.type}`}>
                    {r.type === 'income' ? '+' : '−'}{formatMoney(r.amount)}
                  </span>
                  <div className="row-actions">
                    <button type="button" className="btn btn-light btn-sm" onClick={() => togglePause(r)}>
                      {r.paused ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" className="icon-btn danger" onClick={() => remove(r)}
                      aria-label={`Stop ${r.note || r.categoryName}`}>
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
