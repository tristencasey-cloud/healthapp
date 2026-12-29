// A row of choices where one is active. options: [{ key, label }]
export default function Pills({ options, value, onChange, className = '' }) {
  return (
    <div className={`pills ${className}`} data-no-swipe>
      {options.map(({ key, label }) => (
        <button
          key={key}
          className={`sort-pill ${value === key ? 'active' : ''}`}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
