import { CATEGORY_COLORS, categoryShades } from '../categoryColors.js';
import { CheckIcon } from './Icons.jsx';

// Row of colour squares, name must be unique for each picker on the page
export default function ColorPicker({ name, value, onChange }) {
  return (
    <fieldset className="color-picker">
      <legend className="sr-only">Colour</legend>
      {CATEGORY_COLORS.map((color) => {
        const { solid, text } = categoryShades(color);
        return (
          <label key={color} title={color} style={{ background: solid, color: text }}>
            <input
              type="radio"
              name={name}
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
              aria-label={color}
            />
            {value === color && <CheckIcon size={14} strokeWidth={3} />}
          </label>
        );
      })}
    </fieldset>
  );
}
