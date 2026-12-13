import { formatMoney } from '../api.js';
import { categoryShades } from '../categoryColors.js';
import CategoryBadge from './CategoryBadge.jsx';

// Donut measurements, in SVG units
const SIZE = 200;
const CENTER = SIZE / 2;
const RADIUS = 78;
const THICKNESS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const MIN_LETTER_SHARE = 0.05;
// Tiny slices are drawn a little bigger so the dividers don't cover them
const MIN_SLICE = 0.015;

// share is the real part of the total, size is how much of the ring is drawn
function getSlices(categories, total) {
  const sizes = categories.map((c) => Math.max(c.spent / total, MIN_SLICE));
  const sum = sizes.reduce((a, b) => a + b, 0);
  let start = 0;
  return categories.map((c, i) => {
    const slice = { ...c, share: c.spent / total, size: sizes[i] / sum, start };
    start += slice.size;
    return slice;
  });
}

function percentLabel(share) {
  const percent = Math.round(share * 100);
  return percent < 1 ? '<1%' : `${percent}%`;
}

function Slice({ slice }) {
  const { solid, text } = categoryShades(slice.categoryColor);
  const length = slice.size * CIRCUMFERENCE;
  // Slices start at the top, so turn back a quarter circle
  const middle = (slice.start + slice.size / 2) * 2 * Math.PI - Math.PI / 2;
  return (
    <>
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        fill="none"
        stroke={solid}
        strokeWidth={THICKNESS}
        strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
        strokeDashoffset={-slice.start * CIRCUMFERENCE}
        transform={`rotate(-90 ${CENTER} ${CENTER})`}
      />
      {slice.share >= MIN_LETTER_SHARE && (
        <text
          className="donut-letter"
          x={CENTER + RADIUS * Math.cos(middle)}
          y={CENTER + RADIUS * Math.sin(middle)}
          fill={text}
        >
          {slice.categoryName[0].toUpperCase()}
        </text>
      )}
    </>
  );
}

// Straight line between two slices, so the gap is the same width all the way across
function Divider({ start }) {
  return (
    <line
      className="donut-divider"
      x1={CENTER}
      x2={CENTER}
      y1={CENTER - RADIUS - THICKNESS / 2 - 1}
      y2={CENTER - RADIUS + THICKNESS / 2 + 1}
      transform={`rotate(${start * 360} ${CENTER} ${CENTER})`}
    />
  );
}

// US11 Donut chart of this month's spending, with a legend underneath
export default function SpendingChart({ categories, total }) {
  const spending = categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
  const slices = getSlices(spending, total);
  const totalLabel = formatMoney(total);

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Spending by category</h2>
      </div>
      {slices.length === 0 ? (
        <div className="empty">
          <p><strong>No spending yet</strong></p>
          <p className="muted">Expenses you add this month will show up here.</p>
        </div>
      ) : (
        <>
          <svg
            className="donut"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={`${totalLabel} spent this month, split by category`}
          >
            {slices.map((s) => <Slice key={s.categoryId} slice={s} />)}
            {slices.length > 1 && slices.map((s) => <Divider key={s.categoryId} start={s.start} />)}
            {/* Longer amounts get smaller text so they fit in the hole */}
            <text className="donut-total" x={CENTER} y={CENTER - 6} fontSize={Math.min(22, 170 / totalLabel.length)}>
              {totalLabel}
            </text>
            <text className="donut-caption" x={CENTER} y={CENTER + 14}>spent</text>
          </svg>

          <ul className="donut-legend">
            {slices.map((s) => (
              <li key={s.categoryId}>
                <CategoryBadge name={s.categoryName} color={s.categoryColor} size={28} />
                <span className="donut-name">{s.categoryName}</span>
                <span>{formatMoney(s.spent)}</span>
                <span className="donut-percent muted">{percentLabel(s.share)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
