// US20 Pick which month to look at. Can't go past the current month.
import { currentMonth, monthLabel, shiftMonth } from '../api.js';

export default function MonthPicker({ month, onChange }) {
  const now = currentMonth();
  const isCurrent = month >= now;
  return (
    <div className="month-picker" role="group" aria-label="Choose a month">
      <button
        type="button"
        className="icon-btn"
        onClick={() => onChange(shiftMonth(month, -1))}
        aria-label={`Show ${monthLabel(shiftMonth(month, -1))}`}
      >
        ‹
      </button>
      <span className="month-picker-label" aria-live="polite">{monthLabel(month)}</span>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onChange(shiftMonth(month, 1))}
        disabled={isCurrent}
        aria-label={`Show ${monthLabel(shiftMonth(month, 1))}`}
      >
        ›
      </button>
      {!isCurrent && (
        <button type="button" className="btn btn-light btn-sm" onClick={() => onChange(now)}>
          This month
        </button>
      )}
    </div>
  );
}
