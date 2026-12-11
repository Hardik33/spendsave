// Coloured circle with the first letter of a category name.
// The same name always gets the same colour.
const COLORS = [
  ['#e0f2f1', '#0f766e'],
  ['#fef3c7', '#b45309'],
  ['#ede9fe', '#6d28d9'],
  ['#fce7f3', '#be185d'],
  ['#dbeafe', '#1d4ed8'],
  ['#dcfce7', '#15803d'],
  ['#ffedd5', '#c2410c'],
  ['#e2e8f0', '#334155'],
];

export function categoryColor(name = '') {
  let hash = 0;
  for (const ch of name.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export default function CategoryBadge({ name, size = 40 }) {
  const [bg, fg] = categoryColor(name);
  return (
    <span
      className="cat-badge"
      style={{ background: bg, color: fg, width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {name?.[0]?.toUpperCase() || '?'}
    </span>
  );
}
