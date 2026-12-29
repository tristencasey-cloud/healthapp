import { formatDate } from '../utils/helpers';

// Difference from the week before, or nothing if there's no week to compare with
function change(now, before, digits = 0) {
  if (now === null || before === null) return null;
  const diff = Number((now - before).toFixed(digits));
  if (diff === 0) return 'same as before';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString()} vs before`;
}

const whole = (n) => (n === null ? null : Math.round(n).toLocaleString());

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

export default function WeekCard({ week, showDiet, showFitness, showProtein, onOpen }) {
  const { current: now, previous: before } = week;
  const trainedBefore = before.workouts > 0 || (showDiet && before.daysLogged > 0);

  return (
    <button className="card week-card" onClick={onOpen}>
      <span className="card-header-row">
        <span className="card-label">Last 7 days</span>
        <span className="week-card-link">Progress ›</span>
      </span>
      <span className="week-stats">
        {showDiet && (
          <Stat
            label="Avg calories"
            value={whole(now.calories)}
            delta={change(now.calories, before.calories)}
          />
        )}
        {showDiet && showProtein && (
          <Stat
            label="Avg protein"
            value={whole(now.protein)}
            unit="g"
            delta={change(now.protein, before.protein)}
          />
        )}
        {showFitness && (
          <Stat
            label="Workouts"
            value={now.workouts}
            delta={trainedBefore ? change(now.workouts, before.workouts) : null}
          />
        )}
        {!showDiet && (
          <Stat
            label="Sets"
            value={now.sets}
            delta={trainedBefore ? change(now.sets, before.sets) : null}
          />
        )}
        <Stat
          label="Avg weight"
          value={now.weight === null ? null : now.weight.toFixed(1)}
          unit="lbs"
          delta={change(now.weight, before.weight, 1)}
        />
      </span>
      <span className="week-card-note">
        {formatDate(week.from)} to {formatDate(week.to)}
        {showDiet && ` · food logged ${now.daysLogged} of 7 days`}
      </span>
    </button>
  );
}
