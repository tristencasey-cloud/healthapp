// Labeled bars lying down, for comparing a few things. rows: [{ label, value, text }]
export default function ShareBars({ rows, color = 'var(--accent)' }) {
  const top = Math.max(...rows.map((r) => r.value)) || 1;
  return (
    <div className="share-bars">
      {rows.map(({ label, value, text }) => (
        <div key={label} className="share-row">
          <span className="share-label">{label}</span>
          <span className="share-text">{text}</span>
          <span className="share-track">
            <span style={{ width: `${(value / top) * 100}%`, background: color }} />
          </span>
        </div>
      ))}
    </div>
  );
}
