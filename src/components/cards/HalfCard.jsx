import Card from '../Card';

// The small version of a card: one number, one line, and a chart if there's room
export default function HalfCard({ title, value, unit, note, children }) {
  return (
    <Card title={title} className="half-card">
      <div className="half-value">
        {value}
        {unit && <span className="week-stat-unit"> {unit}</span>}
      </div>
      <div className="readout-note">{note}</div>
      {children && <div className="half-chart">{children}</div>}
    </Card>
  );
}
