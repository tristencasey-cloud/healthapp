import { useMemo } from 'react';
import { CheckIcon } from '../icons';
import Card from '../Card';
import HalfCard from './HalfCard';
import ProgressBar from '../ProgressBar';
import Sparkline from '../charts/Sparkline';
import LogWeight from '../LogWeight';
import WeekCard from '../WeekCard';
import { DIET_CARDS, FITNESS_CARDS } from './progressCards';
import { getProfile } from '../../storage';
import { useSettings } from '../../settings';
import { shownNutrients, usesArea } from '../../utils/features';
import { daysAgo, formatDuration, getWeekStart, localDateStr } from '../../utils/helpers';
import { foodStreak, hitGoal, isWorkout, weekSummary, workoutStreak } from '../../utils/stats';
import { compact } from '../../utils/format';
import {
  buildExerciseMap,
  countSets,
  exerciseKey,
  getLiftVolume,
  roundWeight,
} from '../../utils/workouts';

function Badge({ children }) {
  return (
    <div className="goal-badge">
      <CheckIcon size={12} /> {children}
    </div>
  );
}

const sumToday = (foods, key) =>
  foods.filter((f) => f.date === localDateStr()).reduce((sum, f) => sum + (f[key] || 0), 0);

// The bar at the bottom of a half card
function HalfBar({ current, goal, color = 'var(--accent)' }) {
  const percent = goal > 0 ? Math.min(100, (current / goal) * 100) : 0;
  return (
    <div className="half-bar">
      <div style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}

function CaloriesCard({ history, goals, size }) {
  const total = sumToday(history.foods, 'calories');
  const goal = goals.calories;
  const met = hitGoal('calories', total, goal);
  const over = goal > 0 && total > goal && !met;
  const left = `${Math.round(Math.abs(goal - total)).toLocaleString()} ${total > goal ? 'over' : 'left'}`;
  if (size === 'half') {
    return (
      <HalfCard
        title="Calories"
        value={Math.round(total).toLocaleString()}
        note={goal > 0 ? left : 'today'}
      >
        <HalfBar current={total} goal={goal} color={over ? 'var(--danger)' : undefined} />
      </HalfCard>
    );
  }
  return (
    <section
      className={`card-hero calories-card ${met ? 'goal-met' : ''} ${over ? 'danger-state' : ''}`}
    >
      <h2 className="card-label">Calories</h2>
      <div className="display-number">{Math.round(total).toLocaleString()}</div>
      <div className="display-sub">
        {goal > 0
          ? `${left} ${total > goal ? 'your goal of' : 'of'} ${goal.toLocaleString()} cal`
          : 'cal today'}
      </div>
      <div className="hide-progress-label">
        <ProgressBar label="" current={total} goal={goal} unit="cal" color="var(--accent)" />
      </div>
      {met && <Badge>On target</Badge>}
    </section>
  );
}

function MacrosCard({ history, goals }) {
  const { settings } = useSettings();
  const macros = shownNutrients(settings)
    .filter(({ key }) => key !== 'calories')
    .map((n) => ({ ...n, total: sumToday(history.foods, n.key) }));
  const allMet = macros.every(({ key, total }) => hitGoal(key, total, goals[key]));
  return (
    <Card title="Macros" className={allMet ? 'goal-met' : ''}>
      {macros.map(({ key, label, color, total }) => (
        <ProgressBar
          key={key}
          label={label}
          current={total}
          goal={goals[key]}
          color={color}
          clampAtGoal={key === 'protein'}
        />
      ))}
      {allMet && <Badge>{macros.length > 1 ? 'All macros hit' : 'Goal hit'}</Badge>}
    </Card>
  );
}

function WaterCard({ history, goals, size }) {
  const oz = history.water.find((log) => log.date === localDateStr())?.oz || 0;
  if (size === 'half') {
    return (
      <HalfCard title="Water" value={oz} unit="oz" note={`of ${goals.waterGoal} today`}>
        <HalfBar current={oz} goal={goals.waterGoal} color="var(--water)" />
      </HalfCard>
    );
  }
  return (
    <Card title="Water">
      <ProgressBar
        label="Today"
        current={oz}
        goal={goals.waterGoal}
        unit="oz"
        color="var(--water)"
        clampAtGoal
      />
      {goals.waterGoal > 0 && oz >= goals.waterGoal && <Badge>Goal hit</Badge>}
    </Card>
  );
}

function ConsistencyCard({ history, goals, size }) {
  const streak = useMemo(() => workoutStreak(history.workouts), [history]);
  const weekStart = getWeekStart();
  const today = localDateStr();
  const week = history.workouts.filter((log) => log.date >= weekStart && log.date <= today);
  const workouts = week.filter(isWorkout).length;
  const minutes = week.reduce((sum, log) => sum + (log.durationMinutes || 0), 0);
  const goal = goals.workoutsPerWeek;
  const met = goal > 0 && workouts >= goal;
  if (size === 'half') {
    return (
      <HalfCard
        title="Consistency"
        value={streak}
        unit="day streak"
        note={`${workouts}${goal > 0 ? ` of ${goal}` : ''} workouts this week`}
      >
        <HalfBar current={workouts} goal={goal} />
      </HalfCard>
    );
  }
  return (
    <Card title="Consistency" className={met ? 'goal-met' : ''}>
      <div className="consistency-row">
        <div className="consistency-stat">
          <div className="streak-number">{streak}</div>
          <div className="display-sub">workout streak</div>
        </div>
        <div className="consistency-divider" />
        <div className="consistency-stat consistency-stat-right">
          <div className="week-fraction">
            <span className="week-fraction-current">{workouts}</span>
            <span className="week-fraction-sep">/</span>
            <span className="week-fraction-goal">{goal}</span>
          </div>
          <div className="display-sub">this week</div>
        </div>
      </div>
      {goal > 0 && (
        <div className="hide-progress-label">
          <ProgressBar
            label=""
            current={workouts}
            goal={goal}
            unit=""
            color="var(--accent)"
            clampAtGoal
          />
        </div>
      )}
      {minutes > 0 && <p className="week-total-time">{formatDuration(minutes)} training</p>}
      {met && <Badge>Week complete!</Badge>}
    </Card>
  );
}

function LoggingCard({ history, size }) {
  const streak = useMemo(() => foodStreak(history.foods), [history]);
  const weekStart = getWeekStart();
  const days = new Set(history.foods.filter((f) => f.date >= weekStart).map((f) => f.date)).size;
  const daysSoFar = new Date().getDay() + 1;
  if (size === 'half') {
    return (
      <HalfCard
        title="Food logging"
        value={streak}
        unit="day streak"
        note={`${days} of ${daysSoFar} days this week`}
      >
        <HalfBar current={days} goal={daysSoFar} />
      </HalfCard>
    );
  }
  return (
    <Card title="Food logging">
      <div className="consistency-row">
        <div className="consistency-stat">
          <div className="streak-number">{streak}</div>
          <div className="display-sub">day streak</div>
        </div>
        <div className="consistency-divider" />
        <div className="consistency-stat consistency-stat-right">
          <div className="week-fraction">
            <span className="week-fraction-current">{days}</span>
            <span className="week-fraction-sep">/</span>
            <span className="week-fraction-goal">{daysSoFar}</span>
          </div>
          <div className="display-sub">days this week</div>
        </div>
      </div>
    </Card>
  );
}

function LastWeekCard({ history, onGoToTab }) {
  const { settings } = useSettings();
  const week = useMemo(
    () => weekSummary(history.foods, history.workouts, history.bodyStats),
    [history]
  );
  return (
    <WeekCard
      week={week}
      showDiet={usesArea(settings, 'diet')}
      showFitness={usesArea(settings, 'fitness')}
      showProtein={!settings.hiddenNutrients.includes('protein')}
      onOpen={() => onGoToTab('progress')}
    />
  );
}

// Exercises where today's top weight beat the previous session
function calculateGains(logs, todayLifts, today) {
  const map = buildExerciseMap(logs);
  const keys = [...new Set(todayLifts.map((lift) => exerciseKey(lift.exercise)))];
  return keys.flatMap((key) => {
    const entry = map[key];
    const todayMax = entry?.byDate[today];
    if (todayMax == null) return [];
    const priorDate = Object.keys(entry.byDate)
      .filter((d) => d < today)
      .sort()
      .pop();
    if (!priorDate) return [];
    const delta = roundWeight(todayMax - entry.byDate[priorDate]);
    return delta > 0 ? [{ exercise: entry.name, delta }] : [];
  });
}

function WorkoutCard({ history, size }) {
  const today = localDateStr();
  const log = history.workouts.find((entry) => entry.date === today);
  const lifts = log?.lifts || [];
  const cardio = log?.cardio || [];
  const gains = useMemo(
    () => calculateGains(history.workouts, lifts, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lifts comes from history
    [history, today]
  );
  const volume = lifts.reduce((sum, lift) => sum + getLiftVolume(lift), 0);
  const sets = lifts.reduce((sum, lift) => sum + countSets(lift), 0);

  if (size === 'half') {
    const trained = log && isWorkout(log);
    const minutes = log?.durationMinutes || cardio.reduce((sum, c) => sum + (c.duration || 0), 0);
    return (
      <HalfCard
        title="Workout"
        value={trained ? sets || minutes : log?.splitDay === 'Rest' ? 'Rest' : '–'}
        unit={trained ? (sets ? 'sets' : 'min') : null}
        note={
          !trained
            ? log?.splitDay === 'Rest'
              ? 'Day off'
              : 'Nothing logged yet'
            : sets
              ? volume > 0
                ? `${compact(volume)} lbs lifted`
                : 'today'
              : cardio.map((c) => c.type).join(', ')
        }
      />
    );
  }

  return (
    <Card
      title="Today's workout"
      action={log?.splitDay && <span className="split-tag">{log.splitDay}</span>}
    >
      {!log || !isWorkout(log) ? (
        <div className="empty-state">
          <span>{log?.splitDay === 'Rest' ? 'Rest day' : 'Nothing logged yet'}</span>
          <span className="empty-state-hint">Tap Fitness to log a workout</span>
        </div>
      ) : (
        <>
          {(lifts.length > 0 || log.durationMinutes) && (
            <div className="workout-stats-row">
              {lifts.length > 0 && (
                <div className="workout-stat">
                  <div className="display-number accent">{sets}</div>
                  <div className="display-sub">{sets === 1 ? 'set' : 'sets'}</div>
                </div>
              )}
              {volume > 0 && (
                <div className="workout-stat">
                  <div className="display-number accent">{compact(volume)}</div>
                  <div className="display-sub">lbs lifted</div>
                </div>
              )}
              {log.durationMinutes && (
                <div className="workout-stat">
                  <div className="display-number accent">{formatDuration(log.durationMinutes)}</div>
                  <div className="display-sub">session time</div>
                </div>
              )}
            </div>
          )}
          {cardio.length > 0 && (
            <>
              {lifts.length > 0 && <div className="card-divider" />}
              <div className="cardio-summary-list">
                {cardio.map((c, i) => (
                  <div key={i} className="cardio-summary-item">
                    <span className="cardio-summary-type">{c.type}</span>
                    <span className="cardio-summary-detail">
                      {c.duration} min{c.distance ? ` · ${c.distance} mi` : ''}
                      {c.calories ? ` · ${c.calories} cal` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          {gains.length > 0 && (
            <>
              <div className="card-divider" />
              <div className="delta-list">
                {gains.slice(0, 3).map(({ exercise, delta }) => (
                  <div key={exercise} className="delta-item">
                    <span className="delta-name">{exercise}</span>
                    <span className="delta-value">
                      <span className="arrow-icon">↑</span> +{delta} lbs
                    </span>
                  </div>
                ))}
                {gains.length > 3 && <span className="summary-line">+{gains.length - 3} more</span>}
              </div>
            </>
          )}
        </>
      )}
    </Card>
  );
}

// Weight change since the last weigh-in that was between min and max days older
// than the latest one
function weightChange(entries, minDays, maxDays) {
  const latest = entries[entries.length - 1];
  if (!latest) return null;
  const age = (d) => Math.round((new Date(latest.date) - new Date(d.date)) / 86400000);
  const past = entries.filter((d) => age(d) >= minDays && age(d) <= maxDays).pop();
  return past ? Math.round((latest.value - past.value) * 10) / 10 : null;
}

function WeightCard({ history, size, onSaved }) {
  const today = localDateStr();
  const entries = history.bodyStats
    .filter((s) => s.weight && s.date <= today)
    .map((s) => ({ date: s.date, value: s.weight }));
  const start = getProfile().weight || null;
  const latest = entries[entries.length - 1]?.value;

  const week = weightChange(entries, 7, 14);
  const month = weightChange(entries, 30, 60);
  const deltas = [
    [start && latest ? Math.round((latest - start) * 10) / 10 : null, 'from start'],
    [month, 'last month'],
    [week, 'this week'],
    [week === null && month === null ? weightChange(entries, 1, Infinity) : null, 'last entry'],
  ].filter(([delta]) => delta);

  let recent = entries.filter((d) => d.date >= daysAgo(30));
  // Only lead with the starting weight while the chart still shows the first weigh-in
  if (start && recent.length > 0 && recent.length === entries.length) {
    const d = new Date(recent[0].date + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    recent = [{ date: localDateStr(d), value: start }, ...recent];
  }

  if (size === 'half') {
    const [delta, label] = deltas[deltas.length - 1] || [];
    return (
      <HalfCard
        title="Weight"
        value={latest ?? start ?? '–'}
        unit="lbs"
        note={delta ? `${delta > 0 ? '+' : '−'}${Math.abs(delta)} ${label}` : 'No change yet'}
      >
        {recent.length > 1 && (
          <Sparkline data={recent} width={150} height={50} color="var(--accent)" />
        )}
      </HalfCard>
    );
  }

  return (
    <Card title="Weight" action={<span className="card-note">30 days</span>}>
      {(latest ?? start) && (
        <>
          <div className="weight-display-row">
            <span className="weight-display">{latest ?? start}</span>
            <span className="card-note">lbs</span>
          </div>
          {deltas.length > 0 && (
            <div className="weight-deltas">
              {deltas.map(([delta, label]) => (
                <span key={label} className="weight-delta">
                  <span className="arrow-icon">{delta > 0 ? '↑' : '↓'}</span>
                  {` ${delta > 0 ? '+' : ''}${delta} lb ${label}`}
                </span>
              ))}
            </div>
          )}
        </>
      )}
      {recent.length > 1 && (
        <Sparkline data={recent} width={300} height={70} color="var(--accent)" />
      )}
      <LogWeight loggedToday={entries[entries.length - 1]?.date === today} onSaved={onSaved} />
    </Card>
  );
}

// Titles that would be mixed up with each other or with a card already here
const OVERVIEW_TITLES = {
  'fitness-trophies': 'Fitness trophies',
  'diet-trophies': 'Diet trophies',
  'water-history': 'Water history',
};

// Progress cards that also make sense here. They start out under "Add cards".
const extras = [...FITNESS_CARDS, ...DIET_CARDS]
  .filter(({ id }) => !['exercises', 'body-weight'].includes(id))
  .map((card) => ({ ...card, optional: true, title: OVERVIEW_TITLES[card.id] || card.title }));

export const OVERVIEW_CARDS = [
  {
    id: 'calories',
    title: 'Calories',
    about: 'Eaten today against your goal',
    area: 'diet',
    Component: CaloriesCard,
  },
  {
    id: 'macros',
    title: 'Macros',
    about: 'Protein, carbs and fat today',
    needsMacros: true,
    area: 'diet',
    Component: MacrosCard,
  },
  {
    id: 'water',
    title: 'Water',
    about: 'Today against your goal',
    area: 'diet',
    section: 'water',
    Component: WaterCard,
  },
  {
    id: 'consistency',
    title: 'Consistency',
    about: 'Workout streak and this week',
    area: 'fitness',
    Component: ConsistencyCard,
  },
  {
    id: 'logging',
    title: 'Food logging',
    about: 'Days in a row with food logged',
    area: 'diet',
    optionalIn: 'both',
    Component: LoggingCard,
  },
  {
    id: 'week',
    title: 'Last 7 days',
    about: 'Averages next to the week before',
    fullOnly: true,
    area: 'any',
    Component: LastWeekCard,
  },
  {
    id: 'workout',
    title: "Today's workout",
    about: 'What you trained today',
    area: 'fitness',
    Component: WorkoutCard,
  },
  {
    id: 'weight',
    title: 'Weight',
    about: 'Log your weight and see 30 days',
    area: 'any',
    opens: { type: 'settings', section: 'body' },
    Component: WeightCard,
  },
  ...extras,
];
