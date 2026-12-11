// Budget progress bar. Turns orange at 80% and red when over budget.
export default function ProgressBar({ percent, label }) {
  const value = Math.max(0, percent || 0);
  let level = 'ok';
  if (value > 100) level = 'over';
  else if (value >= 80) level = 'warn';

  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`progress-fill ${level}`} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}
