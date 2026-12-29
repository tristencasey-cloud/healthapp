// The big number above a chart. It shows whatever point is picked.
export default function Readout({ value, unit, note, children }) {
  return (
    <div className="readout" aria-live="polite">
      <div className="readout-value">
        {value}
        {unit && <span className="week-stat-unit"> {unit}</span>}
      </div>
      <div className="readout-note">{note}</div>
      {children}
    </div>
  );
}
