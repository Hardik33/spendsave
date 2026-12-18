// US10 Monthly balance, US11 Spending chart, US12 Recent transactions, US8 Budget warnings,
// US9c Savings goals, US20 Previous months
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, currentMonth, formatMoney, monthLabel } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import BudgetWarningCard from '../components/BudgetWarningCard.jsx';
import CategoryBadge from '../components/CategoryBadge.jsx';
import Loading from '../components/Loading.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import SpendingChart from '../components/SpendingChart.jsx';
import SavingsPanel from '../components/SavingsPanel.jsx';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from '../components/Icons.jsx';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(currentMonth());

  useEffect(() => {
    Promise.all([api(`/dashboard?month=${month}`), api(`/budgets?month=${month}`)])
      .then(([dash, budgetData]) => {
        setData(dash);
        setCategories(budgetData.categories);
      })
      .catch((err) => setError(err.message));
  }, [month]);

  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!data) return <Loading />;

  const name = user?.name?.split(' ')[0] || user?.email?.split('@')[0];
  // Categories with a budget, the most used first
  const budgets = categories.filter((c) => c.budget).sort((a, b) => b.percent - a.percent);
  const isCurrent = data.month === currentMonth();
  const inMonth = isCurrent ? 'this month' : `in ${monthLabel(data.month)}`;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>{greeting()}, {name}</h1>
          <MonthPicker month={month} onChange={setMonth} />
        </div>
        <Link to="/transactions" className="btn btn-primary">
          <PlusIcon size={18} /> Add transaction
        </Link>
      </header>

      <section className="hero-card" aria-label={`Balance ${inMonth}`}>
        <p className="hero-label">Balance {inMonth}</p>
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
          {data.warnings.map((w) => <BudgetWarningCard key={w.categoryId} warning={w} />)}
        </section>
      )}

      {/* Recent transactions and savings on the left, the chart and budgets on the right */}
      <div className="dash-grid">
      <div className="dash-col dash-col-main">
      <section className="panel dash-recent">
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
                <CategoryBadge name={t.categoryName} color={t.categoryColor} />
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
      <SavingsPanel />
      </div>

      <div className="dash-col dash-col-side">
      <SpendingChart categories={categories} total={data.expenses} />

      <section className="panel">
        <div className="panel-header">
          <h2>Budgets {inMonth}</h2>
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
                    <CategoryBadge name={b.categoryName} color={b.categoryColor} size={28} />
                    <span>{b.categoryName}</span>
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
      </div>
    </>
  );
}
