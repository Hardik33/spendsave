// Colours a user can pick for a category, in the order they are shown
export const CATEGORY_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];

// solid is for the colour picker, soft and text are for the category badge
const SHADES = {
  red: { solid: '#e58a8a', soft: '#fee2e2', text: '#b91c1c' },
  orange: { solid: '#eba672', soft: '#ffedd5', text: '#c2410c' },
  yellow: { solid: '#e3cb66', soft: '#fef9c3', text: '#854d0e' },
  green: { solid: '#7cc49a', soft: '#dcfce7', text: '#15803d' },
  blue: { solid: '#86aee8', soft: '#dbeafe', text: '#1d4ed8' },
  purple: { solid: '#c88ad6', soft: '#f8e3fc', text: '#86198f' },
  grey: { solid: '#94a3b8', soft: '#e2e8f0', text: '#334155' },
};

export function categoryShades(color) {
  return SHADES[color] ?? SHADES.grey;
}

// Suggests the colour used the least so far for a new category
export function leastUsedColor(categories) {
  const count = (color) => categories.filter((c) => c.color === color).length;
  return CATEGORY_COLORS.reduce((best, color) => (count(color) < count(best) ? color : best));
}
