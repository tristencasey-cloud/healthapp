// Turns red once it's more than 10% past the goal. clampAtGoal is for goals where
// more is fine, like protein, water and workouts.
export default function ProgressBar({
  label,
  current,
  goal,
  unit = 'g',
  color = 'var(--accent)',
  clampAtGoal = false,
}) {
  const pct = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
  const over = !clampAtGoal && goal > 0 && current > goal * 1.1;
  const complete = !over && goal > 0 && current >= goal;
  const fill = over ? 'var(--danger)' : color;
  return (
    <div className="progress-bar-container">
      <div className="progress-bar-header">
        <span className="progress-label">{label}</span>
        <span className={`progress-value ${over ? 'over' : ''}`}>
          {Math.round(current)} / {goal}
          {unit !== '' ? ` ${unit}` : ''}
        </span>
      </div>
      <div className="progress-bar-track">
        <div
          className={`progress-bar-fill ${complete ? 'complete' : ''}`}
          style={{ width: `${pct}%`, '--fill': fill }}
        />
      </div>
    </div>
  );
}
