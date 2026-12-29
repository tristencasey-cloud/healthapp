import { formatDate } from '../utils/helpers';

// Difference from the week before, or nothing if there's no week to compare with
function change(now, before, digits = 0) {
  if (now === null || before === null) return null;
  const diff = Number((now - before).toFixed(digits));
  if (diff === 0) return 'same as before';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString()} vs before`;
}

function Stat({ label, value, unit, delta }) {
  return (
    <span className="week-stat">
      <span className="week-stat-label">{label}</span>
      <span className="week-stat-value">
        {value ?? '–'}
        {value !== null && unit && <span className="week-stat-unit"> {unit}</span>}
      </span>
      {delta && <span className="week-stat-delta">{delta}</span>}
    </span>
  );
}

export default function WeekCard({ week, index, onOpen }) {
  const { current, previous } = week;
  const whole = (n) => (n === null ? null : Math.round(n).toLocaleString());
  const hadLastWeek = previous.daysLogged > 0 || previous.workouts > 0;

  return (
    <button className="card week-card" style={{ '--i': index }} onClick={onOpen}>
      <span className="card-header-row">
        <span className="card-label">Last 7 days</span>
        <span className="week-card-link">History ›</span>
      </span>
      <span className="week-stats">
        <Stat
          label="Avg calories"
          value={whole(current.calories)}
          delta={change(current.calories, previous.calories)}
        />
        <Stat
          label="Avg protein"
          value={whole(current.protein)}
          unit="g"
          delta={change(current.protein, previous.protein)}
        />
        <Stat
          label="Workouts"
          value={current.workouts}
          delta={hadLastWeek ? change(current.workouts, previous.workouts) : null}
        />
        <Stat
          label="Avg weight"
          value={current.weight === null ? null : current.weight.toFixed(1)}
          unit="lbs"
          delta={change(current.weight, previous.weight, 1)}
        />
      </span>
      <span className="week-card-note">
        {formatDate(week.from)} to {formatDate(week.to)} · food logged {current.daysLogged} of 7
        days
      </span>
    </button>
  );
}
