// Bars for a half-width card. No axis, just the shape. values: numbers or null.
export default function MiniBars({ values, goal = 0, color = 'var(--accent)' }) {
  const top = Math.max(goal, ...values.map((v) => v || 0)) || 1;
  return (
    <div className="mini-bars" aria-hidden="true">
      {values.map((value, i) => (
        <span
          key={i}
          style={{ height: `${Math.max(((value || 0) / top) * 100, 3)}%`, background: color }}
          className={value ? '' : 'empty'}
        />
      ))}
      {goal > 0 && <i style={{ bottom: `${(goal / top) * 100}%` }} />}
    </div>
  );
}
