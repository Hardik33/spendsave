import { Link } from 'react-router-dom';
import { formatMoney } from '../api.js';
import { AlertIcon, CloseIcon } from './Icons.jsx';

// US8 budget warning. On the dashboard, links to the budgets page
// As a pop-up (when onDismiss is given), not a link, has a close button
export default function BudgetWarningCard({ warning: w, onDismiss }) {
  const className = `warning-card ${w.over ? 'over' : ''}`;
  const content = (
    <>
      <AlertIcon size={20} />
      <div>
        <strong>
          {w.over ? `Over your ${w.categoryName} budget` : `${w.percent}% of ${w.categoryName} budget used`}
        </strong>
        <span>{formatMoney(w.spent)} of {formatMoney(w.budget)}</span>
      </div>
    </>
  );

  if (!onDismiss) return <Link to="/budgets" className={className}>{content}</Link>;
  return (
    <div className={className}>
      {content}
      <button type="button" className="warning-close" onClick={onDismiss} aria-label="Dismiss">
        <CloseIcon size={16} />
      </button>
    </div>
  );
}
