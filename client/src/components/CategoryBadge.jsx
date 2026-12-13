import { categoryShades } from '../categoryColors.js';

// Rounded square with the first letter of a category name, in the category's colour
export default function CategoryBadge({ name, color, size = 40 }) {
  const { soft, text } = categoryShades(color);
  return (
    <span
      className="cat-badge"
      style={{ background: soft, color: text, width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {name?.[0]?.toUpperCase() || '?'}
    </span>
  );
}
