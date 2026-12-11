// US10 Monthly balance, US12 Recent transactions, US8 Budget warnings
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, monthLabel } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import CategoryBadge from '../components/CategoryBadge.jsx';
import Loading from '../components/Loading.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, PlusIcon } from '../components/Icons.jsx';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/dashboard'), api('/budgets')])
      .then(([dash, budgetData]) => {
        setData(dash);
        // Categories with a budget, the most used first
        setBudgets(
          budgetData.categories
            .filter((c) => c.budget)
            .sort((a, b) => b.percent - a.percent)
        );
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!data) return <Loading />;

  const name = user?.email?.split('@')[0];

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">{monthLabel(data.month)}</p>
          <h1>{greeting()}, {name}</h1>
        </div>
        <Link to="/transactions" className="btn btn-primary">
          <PlusIcon size={18} /> Add transaction
        </Link>
      </header>

      <section className="hero-card" aria-label="This month's balance">
        <p className="hero-label">Balance this month</p>
        <p className="hero-value">{formatMoney(data.balance)}</p>
        <div className="hero-split">
          <div>
            <span className="hero-chip in"><ArrowDownIcon size={16} /></span>
            <div>
              <span className="hero-sub">Income</span>
              <strong>{formatMoney(data.income)}</strong>
            </div>
          </div>
          <div>
            <span className="hero-chip out"><ArrowUpIcon size={16} /></span>
            <div>
              <span className="hero-sub">Expenses</span>
              <strong>{formatMoney(data.expenses)}</strong>
            </div>
          </div>
        </div>
      </section>

      {data.warnings.length > 0 && (
        <section className="warning-list" aria-label="Budget warnings">
          {data.warnings.map((w) => (
            <Link to="/budgets" key={w.categoryId} className={`warning-card ${w.over ? 'over' : ''}`}>
              <AlertIcon size={20} />
              <div>
                <strong>
                  {w.over ? `Over your ${w.categoryName} budget` : `${w.percent}% of ${w.categoryName} budget used`}
                </strong>
                <span>{formatMoney(w.spent)} of {formatMoney(w.budget)}</span>
              </div>
            </Link>
          ))}
        </section>
      )}

      <div className="dash-grid">
      <section className="panel">
        <div className="panel-header">
          <h2>Recent transactions</h2>
          <Link to="/transactions" className="link">See all</Link>
        </div>
        {data.recentTransactions.length === 0 ? (
          <div className="empty">
            <p><strong>No transactions yet</strong></p>
            <p className="muted">Add your first income or expense to see it here.</p>
          </div>
        ) : (
          <ul className="tx-list">
            {data.recentTransactions.map((t) => (
              <li key={t.id}>
                <CategoryBadge name={t.categoryName} />
                <div className="tx-main">
                  <strong>{t.note || t.categoryName}</strong>
                  <span className="muted small">{t.categoryName} · {t.date}</span>
                </div>
                <span className={`tx-amount ${t.type}`}>
                  {t.type === 'income' ? '+' : '−'}{formatMoney(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Budgets this month</h2>
          <Link to="/budgets" className="link">Manage</Link>
        </div>
        {budgets.length === 0 ? (
          <div className="empty">
            <p><strong>No budgets yet</strong></p>
            <p className="muted">Set a monthly limit for a category to track it here.</p>
            <p><Link to="/budgets" className="btn btn-light btn-sm">Set a budget</Link></p>
          </div>
        ) : (
          <ul className="mini-budgets">
            {budgets.map((b) => (
              <li key={b.categoryId}>
                <div className="mini-budget-top">
                  <span className="mini-budget-name">
                    <CategoryBadge name={b.categoryName} size={28} />
                    {b.categoryName}
                  </span>
                  <span className="small muted">
                    {formatMoney(b.spent)} / {formatMoney(b.budget)}
                  </span>
                </div>
                <ProgressBar percent={b.percent} label={`${b.categoryName} budget used`} />
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>
    </>
  );
}
