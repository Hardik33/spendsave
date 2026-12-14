import { formatMoney } from '../api.js';
import { formatDate, periodName } from '../goals.js';

// Most checkpoints drawn on one timeline. Longer goals show every 2nd, 3rd... checkpoint.
const MAX_DOTS = 52;
// Above this many dots, they are drawn smaller so they don't touch
const DENSE_DOTS = 26;

function dotState(index, currentIndex, checkpoint) {
  if (checkpoint.passed) return 'passed';
  return index === currentIndex ? 'current' : 'future';
}

// US9c Timeline from the start date to the target date with a dot for each weekly or monthly
// checkpoint. The green line fills up to today, so it can be compared with the progress bar above.
export default function GoalTimeline({ goal }) {
  const { checkpoints, elapsed, schedule, startDate, targetDate, periodsLeft, nextCheckpoint } = goal;
  const count = checkpoints.length;
  const currentIndex = nextCheckpoint ? nextCheckpoint.number - 1 : -1;
  const unit = schedule === 'week' ? 'Week' : 'Month';

  const step = Math.ceil(count / MAX_DOTS);
  const dots = checkpoints
    .map((c, i) => ({ ...c, state: dotState(i, currentIndex, c), index: i }))
    .filter((c) => (c.index + 1) % step === 0 || c.index === count - 1 || c.index === currentIndex);
  const dense = dots.length > DENSE_DOTS;
  // Only when it can't run into the start or end date labels
  const showNextLabel = nextCheckpoint && nextCheckpoint.position > 0.2 && nextCheckpoint.position < 0.75;

  const summary = nextCheckpoint
    ? `${unit} ${nextCheckpoint.number} of ${count}. Next checkpoint ${formatDate(nextCheckpoint.date)}: ` +
      `${formatMoney(nextCheckpoint.expected)} saved.`
    : `The target date, ${formatDate(targetDate)}, has passed.`;

  return (
    <div className="goal-timeline">
      <div className="timeline-head small">
        <span>
          <strong>Timeline</strong>
          <span className="muted">
            {' · '}
            {nextCheckpoint ? `${unit} ${nextCheckpoint.number} of ${count}` : 'Target date passed'}
          </span>
        </span>
        {nextCheckpoint && (
          <span className="muted">{periodsLeft} {periodName(schedule, periodsLeft)} left</span>
        )}
      </div>

      <div className={`timeline ${dense ? 'dense' : ''}`} role="img" aria-label={summary}>
        <div className="timeline-track">
          <div className="timeline-fill" style={{ width: `${elapsed * 100}%` }} />
        </div>
        <span className="timeline-dot passed" style={{ left: '0%' }} title={`Start · ${formatDate(startDate)}`} />
        {dots.map((c) => (
          <span
            key={c.date}
            className={`timeline-dot ${c.state}`}
            style={{ left: `${c.position * 100}%` }}
            title={
              `${c.number === count ? 'Target date' : `${unit} ${c.number}`} · ${formatDate(c.date)} · ` +
              `${formatMoney(c.expected)} saved by then`
            }
          />
        ))}
      </div>

      <div className="timeline-labels" aria-hidden="true">
        <span className="timeline-start">{formatDate(startDate, false)}</span>
        {showNextLabel && (
          <span className="timeline-next" style={{ left: `calc(9px + ${nextCheckpoint.position} * (100% - 18px))` }}>
            Next: {formatDate(nextCheckpoint.date, false)}
          </span>
        )}
        <span className="timeline-end">{formatDate(targetDate)}</span>
      </div>
    </div>
  );
}
