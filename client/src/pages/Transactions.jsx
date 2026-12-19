// US4 Add a transaction, US5 Edit or delete a transaction,
// US13 Filter transactions, US14 Export to CSV
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, apiDownload, formatMoney, queryString, todayString } from '../api.js';
import { useTransactionDraft } from '../TransactionDraftContext.jsx';
import BudgetWarningCard from '../components/BudgetWarningCard.jsx';
import CategoryBadge from '../components/CategoryBadge.jsx';
import Loading from '../components/Loading.jsx';
import { DownloadIcon, EditIcon, RepeatIcon, TagIcon, TrashIcon } from '../components/Icons.jsx';

const WARNING_POPUP_MS = 5000;
const NO_FILTERS = { from: '', to: '', categoryId: '' };

// A new transaction starts with no category, so the user always picks one
// (before, the first category alphabetically was pre-selected and easy to miss).
function emptyForm() {
  return {
    type: 'expense',
    amount: '',
    date: todayString(),
    categoryId: '',
    note: '',
  };
}

function findCategory(categories, name) {
  return categories.find((c) => c.name.toLowerCase() === name);
}

export default function Transactions() {
  const { draft, setDraft } = useTransactionDraft();
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(draft?.form ?? emptyForm());
  const [editingId, setEditingId] = useState(draft?.editingId ?? null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filterError, setFilterError] = useState('');
  const [exporting, setExporting] = useState(false);

  const filtersActive = Boolean(filters.from || filters.to || filters.categoryId);

  // Loads the history with the current filters, plus the category list.
  async function load(activeFilters = filters) {
    const [txs, cats] = await Promise.all([
      api(`/transactions${queryString(activeFilters)}`),
      api('/categories'),
    ]);
    setTransactions(txs);
    setCategories(cats);
    return cats;
  }

  async function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    if (next.from && next.to && next.from > next.to) {
      setFilterError('The "From" date must be on or before the "To" date.');
      return;
    }
    setFilterError('');
    try {
      await load(next);
    } catch (err) {
      setFilterError(err.message);
    }
  }

  async function clearFilters() {
    setFilters(NO_FILTERS);
    setFilterError('');
    try {
      await load(NO_FILTERS);
    } catch (err) {
      setFilterError(err.message);
    }
  }

  // Exports the transactions that match the current filters (all of them if none are set).
  async function handleExport() {
    setExporting(true);
    setFilterError('');
    try {
      await apiDownload(`/transactions/export${queryString(filters)}`);
    } catch (err) {
      setFilterError(err.message);
    } finally {
      setExporting(false);
    }
  }

  const totalIn = transactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalOut = transactions.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);

  useEffect(() => {
    load()
      .then((cats) => {
        if (!draft) {
          setForm(emptyForm());
        } else if (
          draft.form.categoryId !== '' &&
          !cats.some((c) => c.id === Number(draft.form.categoryId))
        ) {
          // The draft's category was removed, so move it to "Other" like saved transactions
          const other = cats.find((c) => c.name.toLowerCase() === 'other') ?? cats[0];
          setForm({ ...draft.form, categoryId: other?.id ?? '' });
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Hide the budget warning pop-up after a few seconds
  useEffect(() => {
    if (!warning) return undefined;
    const timer = setTimeout(() => setWarning(null), WARNING_POPUP_MS);
    return () => clearTimeout(timer);
  }, [warning]);

  function update(field, value) {
    const next = { ...form, [field]: value };
    // Switching to Income always picks the Income category (it can still be changed);
    // switching back to Expense clears it so an expense isn't saved as Income
    if (field === 'type') {
      const income = findCategory(categories, 'income');
      if (value === 'income' && income) next.categoryId = income.id;
      if (value === 'expense' && income && Number(next.categoryId) === income.id) next.categoryId = '';
    }
    setForm(next);
    setDraft({ form: next, editingId });
  }

  // After saving an expense, warn if its category is at 80% or more of this month's budget
  async function checkBudget({ type, date, categoryId }) {
    if (type !== 'expense') return;
    try {
      const { month, categories: budgets } = await api('/budgets');
      if (!date.startsWith(month)) return;
      setWarning(budgets.find((b) => b.categoryId === categoryId && b.warning) ?? null);
    } catch {
      // The transaction was saved, so a failed budget check isn't shown as an error
    }
  }

  function startEdit(t) {
    const next = {
      type: t.type,
      amount: String(t.amount),
      date: t.date,
      categoryId: t.categoryId,
      note: t.note || '',
    };
    setEditingId(t.id);
    setForm(next);
    setDraft({ form: next, editingId: t.id });
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setDraft(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    // Old messages stay until the result is in, so the page doesn't jump
    setWarning(null);
    const body = { ...form, amount: Number(form.amount), categoryId: Number(form.categoryId) };
    try {
      if (editingId) {
        await api(`/transactions/${editingId}`, { method: 'PUT', body });
      } else {
        await api('/transactions', { method: 'POST', body });
      }
      setEditingId(null);
      setDraft(null);
      // Keep the same type, date and category so several entries can be added quickly
      setForm((f) => ({ ...f, amount: '', note: '' }));
      await Promise.all([load(), checkBudget(body)]);
      setError('');
      setMessage(editingId ? 'Transaction updated.' : 'Transaction added.');
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }

  async function handleDelete(t) {
    const label = `${t.type} of ${formatMoney(t.amount)} on ${t.date}`;
    if (!window.confirm(`Delete this ${label}?`)) return;
    try {
      await api(`/transactions/${t.id}`, { method: 'DELETE' });
      if (editingId === t.id) cancelEdit();
      await load();
      setError('');
      setMessage('Transaction deleted.');
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }

  if (loading) return <Loading />;

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Money in and out</p>
          <h1>Transactions</h1>
        </div>
        <div className="header-links">
          <Link to="/recurring" className="btn btn-light btn-sm"><RepeatIcon size={16} /> Recurring</Link>
          <Link to="/categories" className="btn btn-light btn-sm"><TagIcon size={16} /> Categories</Link>
        </div>
      </header>

      <div className="toast-area" role="status">
        {warning && <BudgetWarningCard warning={warning} onDismiss={() => setWarning(null)} />}
      </div>

      <div className="two-col">
        <form className="panel form-panel" onSubmit={handleSubmit}>
          <h2>{editingId ? 'Edit transaction' : 'New transaction'}</h2>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {message && <p className="alert alert-success" role="status">{message}</p>}

          <fieldset className="segmented">
            <legend className="sr-only">Type</legend>
            <label className={form.type === 'expense' ? 'active expense' : ''}>
              <input
                type="radio"
                name="type"
                value="expense"
                checked={form.type === 'expense'}
                onChange={() => update('type', 'expense')}
              />
              Expense
            </label>
            <label className={form.type === 'income' ? 'active income' : ''}>
              <input
                type="radio"
                name="type"
                value="income"
                checked={form.type === 'income'}
                onChange={() => update('type', 'income')}
              />
              Income
            </label>
          </fieldset>

          <div className="field">
            <label htmlFor="amount">Amount</label>
            <div className="money-input">
              <span>$</span>
              <input
                id="amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => update('amount', e.target.value)}
                required
              />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="date">Date</label>
              <input
                id="date"
                type="date"
                value={form.date}
                onChange={(e) => update('date', e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                value={form.categoryId}
                onChange={(e) => update('categoryId', e.target.value)}
                required
              >
                <option value="" disabled>Choose a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="note">Note <span className="muted">(optional)</span></label>
            <input
              id="note"
              type="text"
              maxLength={200}
              value={form.note}
              onChange={(e) => update('note', e.target.value)}
              placeholder="e.g. Groceries at No Frills"
            />
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-primary btn-block">
              {editingId ? 'Save changes' : 'Add transaction'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-light btn-block" onClick={cancelEdit}>Cancel</button>
            )}
          </div>
        </form>

        <section className="panel">
          <div className="panel-header">
            <h2>History</h2>
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={handleExport}
              disabled={exporting || transactions.length === 0}
            >
              <DownloadIcon size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>

          <div className="filter-bar" role="search" aria-label="Filter transactions">
            <div className="field">
              <label htmlFor="filter-from">From</label>
              <input
                id="filter-from"
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => changeFilter('from', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-to">To</label>
              <input
                id="filter-to"
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => changeFilter('to', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-category">Category</label>
              <select
                id="filter-category"
                value={filters.categoryId}
                onChange={(e) => changeFilter('categoryId', e.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            {filtersActive && (
              <button type="button" className="btn btn-light btn-sm filter-clear" onClick={clearFilters}>
                Clear
              </button>
            )}
          </div>

          {filterError && <p className="alert alert-error" role="alert">{filterError}</p>}

          <p className="filter-summary small muted" aria-live="polite">
            {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'}
            {filtersActive ? ' match' : ''}
            {' · '}
            <span className="income">In {formatMoney(totalIn)}</span>
            {' · '}
            <span className="expense">Out {formatMoney(totalOut)}</span>
          </p>

          {transactions.length === 0 ? (
            <div className="empty">
              {filtersActive ? (
                <>
                  <p><strong>No transactions match these filters</strong></p>
                  <p className="muted">Try a wider date range or another category.</p>
                </>
              ) : (
                <>
                  <p><strong>Nothing here yet</strong></p>
                  <p className="muted">Transactions you add will show up here.</p>
                </>
              )}
            </div>
          ) : (
            <ul className="tx-list">
              {transactions.map((t) => (
                <li key={t.id} className={editingId === t.id ? 'editing' : ''}>
                  <CategoryBadge name={t.categoryName} color={t.categoryColor} />
                  <div className="tx-main">
                    <strong>{t.note || t.categoryName}</strong>
                    <span className="muted small">
                      {t.categoryName} · {t.date}
                      {t.recurringId && (
                        <span className="recurring-tag" title="Added automatically by a recurring transaction">
                          {' · '}<RepeatIcon size={12} /> Recurring
                        </span>
                      )}
                    </span>
                  </div>
                  <span className={`tx-amount ${t.type}`}>
                    {t.type === 'income' ? '+' : '−'}{formatMoney(t.amount)}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startEdit(t)}
                      aria-label={`Edit ${t.type} of ${formatMoney(t.amount)} on ${t.date}`}
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => handleDelete(t)}
                      aria-label={`Delete ${t.type} of ${formatMoney(t.amount)} on ${t.date}`}
                    >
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
