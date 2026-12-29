import { FOCUS_OPTIONS } from '../utils/features';

export default function FocusPicker({ value, onChange }) {
  return (
    <div className="tab-row focus-picker">
      {FOCUS_OPTIONS.map(({ key, label }) => (
        <button
          key={key}
          className={`tab-btn ${value === key ? 'active' : ''}`}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
