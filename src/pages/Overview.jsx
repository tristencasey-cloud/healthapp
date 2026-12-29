import { useEffect, useState } from 'react';
import { CheckIcon } from '../components/icons';
import ProgressBar from '../components/ProgressBar';
import Sparkline from '../components/Sparkline';
import WeekCard from '../components/WeekCard';
import {
  getAllFoodLogs,
  getWorkoutLog,
  getWorkoutLogsRange,
  getAllBodyStats,
  getWaterLog,
  getAllWorkoutLogs,
} from '../db';
import { getGoals, getProfile } from '../storage';
import { localDateStr, getWeekStart, daysAgo, formatDate, formatDuration } from '../utils/helpers';
import { weekSummary } from '../utils/stats';
import { buildExerciseMap, exerciseKey, getLiftVolume, roundWeight } from '../utils/workouts';

// Consecutive training days ending today. A day tagged Rest keeps the streak
// going, but two in a row ends it. Today only counts once something is logged,
// so the streak doesn't read 0 every morning.
function calculateStreak(logs) {
  const active = new Set();
  const rest = new Set();
  logs.forEach((log) => {
    if (log.lifts?.length > 0 || log.cardio?.length > 0) active.add(log.date);
    else if (log.splitDay === 'Rest') rest.add(log.date);
  });

  const cursor = new Date();
  const today = localDateStr(cursor);
  if (!active.has(today) && !rest.has(today)) cursor.setDate(cursor.getDate() - 1);

  let count = 0;
  let restInARow = 0;
  while (true) {
    const day = localDateStr(cursor);
    if (active.has(day)) restInARow = 0;
    else if (rest.has(day) && restInARow === 0) restInARow = 1;
    else return count;
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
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

// Weight change since the last weigh-in that was between min and max days older
// than the latest one
function weightChange(entries, minDays, maxDays) {
  const latest = entries[entries.length - 1];
  if (!latest) return null;
  const age = (d) => Math.round((new Date(latest.date) - new Date(d.date)) / 86400000);
  const past = entries.filter((d) => age(d) >= minDays && age(d) <= maxDays).pop();
  return past ? Math.round((latest.value - past.value) * 10) / 10 : null;
}

export default function Overview({ onOpenHistory }) {
  const [goals, setGoals] = useState(getGoals());
  const [todayFood, setTodayFood] = useState([]);
  const [todayWorkout, setTodayWorkout] = useState(null);
  const [weekWorkouts, setWeekWorkouts] = useState(0);
  const [weightData, setWeightData] = useState([]);
  const [waterOz, setWaterOz] = useState(0);
  const [prDeltas, setPrDeltas] = useState([]);
  const [streak, setStreak] = useState(0);
  const [weekMinutes, setWeekMinutes] = useState(0);
  const [week, setWeek] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setGoals(getGoals());
    const today = localDateStr();
    const weekStart = getWeekStart();
    const [allFoods, workout, weekLogs, stats, waterLog, allLogs] = await Promise.all([
      getAllFoodLogs(),
      getWorkoutLog(today),
      getWorkoutLogsRange(weekStart, today),
      getAllBodyStats(),
      getWaterLog(today),
      getAllWorkoutLogs(),
    ]);
    setTodayFood(allFoods.filter((food) => food.date === today));
    setWeek(weekSummary(allFoods, allLogs, stats));
    setTodayWorkout(workout);
    setWaterOz(waterLog?.oz || 0);
    const activeDays = weekLogs.filter(
      (log) => (log.lifts && log.lifts.length > 0) || (log.cardio && log.cardio.length > 0)
    );
    setWeekWorkouts(activeDays.length);
    const totalMinutes = weekLogs
      .filter((log) => log.durationMinutes)
      .reduce((sum, log) => sum + log.durationMinutes, 0);
    setWeekMinutes(totalMinutes);
    const wData = stats
      .filter((s) => s.weight && s.date <= today)
      .map((s) => ({
        date: s.date,
        value: s.weight,
      }));
    setWeightData(wData);
    setStreak(calculateStreak(allLogs));
    setPrDeltas(calculateGains(allLogs, workout?.lifts || [], today));
  }

  const totalCals = todayFood.reduce((sum, f) => sum + (f.calories || 0), 0);
  const totalProtein = todayFood.reduce((sum, f) => sum + (f.protein || 0), 0);
  const totalCarbs = todayFood.reduce((sum, f) => sum + (f.carbs || 0), 0);
  const totalFat = todayFood.reduce((sum, f) => sum + (f.fat || 0), 0);
  const hasWorkout =
    todayWorkout &&
    ((todayWorkout.lifts && todayWorkout.lifts.length > 0) ||
      (todayWorkout.cardio && todayWorkout.cardio.length > 0));
  const calsOver = goals.calories > 0 && totalCals > goals.calories;
  const calsOverBy = calsOver ? Math.round(totalCals - goals.calories) : 0;
  const calsGoalMet = !calsOver && goals.calories > 0 && totalCals >= goals.calories;
  const proteinMet = goals.protein > 0 && totalProtein >= goals.protein;
  const carbsMet = goals.carbs > 0 && totalCarbs >= goals.carbs;
  const fatMet = goals.fat > 0 && totalFat >= goals.fat;
  const allMacrosMet = proteinMet && carbsMet && fatMet;
  const weekGoalMet = weekWorkouts >= goals.workoutsPerWeek && goals.workoutsPerWeek > 0;
  const todayVolume = (todayWorkout?.lifts || []).reduce(
    (sum, lift) => sum + getLiftVolume(lift),
    0
  );
  const splitLabel = todayWorkout?.splitDay || null;

  const currentWeightEntry = weightData.length > 0 ? weightData[weightData.length - 1] : null;
  const weekWeightDelta = weightChange(weightData, 7, 14);
  const monthWeightDelta = weightChange(weightData, 30, 60);
  const prevWeightDelta =
    weekWeightDelta === null && monthWeightDelta === null
      ? weightChange(weightData, 1, Infinity)
      : null;
  const startingWeight = getProfile().weight || null;
  const displayWeightValue = currentWeightEntry?.value ?? startingWeight;
  const startWeightDelta =
    startingWeight && currentWeightEntry && currentWeightEntry.value !== startingWeight
      ? Math.round((currentWeightEntry.value - startingWeight) * 10) / 10
      : null;
  const sparklineWeightData = (() => {
    const recent = weightData.filter((d) => d.date >= daysAgo(30));
    // Only lead with the starting weight while the chart still shows the first weigh-in
    if (!startingWeight || recent.length === 0 || recent.length < weightData.length) return recent;
    const d = new Date(recent[0].date + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    return [{ date: localDateStr(d), value: startingWeight }, ...recent];
  })();

  return (
    <div className="page overview-page">
      <h1 className="page-title">Today</h1>
      <p className="page-subtitle">{formatDate(localDateStr())}</p>
      <div
        className={`card-hero ${calsGoalMet ? 'goal-met' : ''} ${calsOver ? 'danger-state' : ''}`}
        style={{
          '--i': 0,
        }}
      >
        <span className="card-label">Calories</span>
        <div className="display-number">{Math.round(totalCals).toLocaleString()}</div>
        <div className="display-sub">of {goals.calories.toLocaleString()} cal goal</div>
        <div className="hide-progress-label">
          <ProgressBar
            label=""
            current={totalCals}
            goal={goals.calories}
            unit="cal"
            color="var(--accent)"
          />
        </div>
        {calsGoalMet && (
          <div className="goal-badge">
            <CheckIcon size={12} /> Goal hit
          </div>
        )}
        {calsOver && <div className="danger-badge">Over by {calsOverBy} cal</div>}
      </div>
      <div
        className={`card-stat ${allMacrosMet ? 'goal-met' : ''}`}
        style={{
          '--i': 1,
          '--stat-color': 'var(--accent)',
        }}
      >
        <span className="card-label">Macros</span>
        <ProgressBar
          label="Protein"
          current={totalProtein}
          goal={goals.protein}
          color="var(--protein)"
        />
        <ProgressBar label="Carbs" current={totalCarbs} goal={goals.carbs} color="var(--carbs)" />
        <ProgressBar label="Fat" current={totalFat} goal={goals.fat} color="var(--fat)" />
        {allMacrosMet && (
          <div className="goal-badge">
            <CheckIcon size={12} /> All macros hit
          </div>
        )}
        <div className="card-divider" />
        <span className="card-label">Hydration</span>
        <ProgressBar
          label="Water"
          current={waterOz}
          goal={goals.waterGoal}
          unit="oz"
          color="#4ab8d8"
          clampAtGoal
        />
        {waterOz >= goals.waterGoal && goals.waterGoal > 0 && (
          <div className="goal-badge">
            <CheckIcon size={12} /> Hydration goal hit
          </div>
        )}
      </div>
      <div
        className={`card ${weekGoalMet ? 'goal-met' : ''}`}
        style={{
          '--i': 2,
        }}
      >
        <span className="card-label">Consistency</span>
        <div className="consistency-row">
          <div className="consistency-stat">
            <div className="streak-number">{streak}</div>
            <div className="display-sub">workout streak</div>
          </div>
          <div className="consistency-divider" />
          <div className="consistency-stat consistency-stat-right">
            <div className="week-fraction">
              <span className="week-fraction-current">{weekWorkouts}</span>
              <span className="week-fraction-sep">/</span>
              <span className="week-fraction-goal">{goals.workoutsPerWeek}</span>
            </div>
            <div className="display-sub">this week</div>
          </div>
        </div>
        {goals.workoutsPerWeek > 0 && (
          <ProgressBar
            label=""
            current={weekWorkouts}
            goal={goals.workoutsPerWeek}
            unit=""
            color="var(--accent)"
          />
        )}
        {weekMinutes > 0 && (
          <p className="week-total-time">{formatDuration(weekMinutes)} training</p>
        )}
        {weekGoalMet && (
          <div className="goal-badge">
            <CheckIcon size={12} /> Week complete!
          </div>
        )}
      </div>
      {week && <WeekCard week={week} index={3} onOpen={onOpenHistory} />}
      {(() => {
        const hasLifts = todayWorkout?.lifts?.length > 0;
        const hasCardio = todayWorkout?.cardio?.length > 0;
        return (
          <div
            className="card"
            style={{
              '--i': 4,
            }}
          >
            <div className="card-header-row">
              <span className="card-label">Workout</span>
              {splitLabel && <span className="split-tag">{splitLabel}</span>}
            </div>
            {hasWorkout ? (
              <>
                {hasLifts && (
                  <div className="workout-stats-row">
                    <div className="workout-stat">
                      <div
                        className="display-number"
                        style={{
                          color: 'var(--accent)',
                        }}
                      >
                        {Math.round(todayVolume).toLocaleString()}
                      </div>
                      <div className="display-sub">lbs volume</div>
                    </div>
                    {todayWorkout?.durationMinutes && (
                      <div className="workout-stat">
                        <div
                          className="display-number"
                          style={{
                            color: 'var(--accent)',
                          }}
                        >
                          {formatDuration(todayWorkout.durationMinutes)}
                        </div>
                        <div className="display-sub">session time</div>
                      </div>
                    )}
                  </div>
                )}
                {!hasLifts && todayWorkout?.durationMinutes && (
                  <div className="workout-stats-row">
                    <div className="workout-stat">
                      <div
                        className="display-number"
                        style={{
                          color: 'var(--accent)',
                        }}
                      >
                        {formatDuration(todayWorkout.durationMinutes)}
                      </div>
                      <div className="display-sub">session time</div>
                    </div>
                  </div>
                )}
                {hasCardio && (
                  <>
                    {hasLifts && <div className="card-divider" />}
                    <div className="cardio-summary-list">
                      {todayWorkout.cardio.map((c, i) => (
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
                {hasLifts && prDeltas.length > 0 && (
                  <>
                    <div className="card-divider" />
                    <div className="delta-list">
                      {prDeltas.slice(0, 3).map((d, i) => (
                        <div key={i} className="delta-item">
                          <span className="delta-name">{d.exercise}</span>
                          <span className="delta-value">
                            <span className="arrow-icon">↑</span> +{d.delta} lbs
                          </span>
                        </div>
                      ))}
                      {prDeltas.length > 3 && (
                        <span className="summary-line">+{prDeltas.length - 3} more</span>
                      )}
                    </div>
                  </>
                )}
                {hasLifts && prDeltas.length === 0 && (
                  <p
                    className="summary-line"
                    style={{
                      marginTop: 10,
                    }}
                  >
                    No weight increases from last session
                  </p>
                )}
              </>
            ) : (
              <div className="empty-state">
                <span>Rest day?</span>
                <span className="empty-state-hint">Tap Fitness to log a workout</span>
              </div>
            )}
          </div>
        );
      })()}
      <div
        className="card"
        style={{
          '--i': 5,
        }}
      >
        <div className="card-header-row">
          <span className="card-label">Weight Trend</span>
          <span
            className="display-sub"
            style={{
              marginBottom: 0,
            }}
          >
            30 days
          </span>
        </div>
        {displayWeightValue && (
          <>
            <div className="weight-display-row">
              <span className="weight-display">{displayWeightValue}</span>
              <span
                className="display-sub"
                style={{
                  marginBottom: 0,
                }}
              >
                lbs
              </span>
            </div>
            {(startWeightDelta !== null ||
              monthWeightDelta !== null ||
              weekWeightDelta !== null ||
              prevWeightDelta !== null) && (
              <div className="weight-deltas">
                {startWeightDelta !== null && startWeightDelta !== 0 && (
                  <span className="weight-delta">
                    <span className="arrow-icon">{startWeightDelta > 0 ? '↑' : '↓'}</span>
                    {` ${startWeightDelta > 0 ? '+' : ''}${startWeightDelta} lb from start`}
                  </span>
                )}
                {monthWeightDelta !== null && monthWeightDelta !== 0 && (
                  <span className="weight-delta">
                    <span className="arrow-icon">{monthWeightDelta > 0 ? '↑' : '↓'}</span>
                    {` ${monthWeightDelta > 0 ? '+' : ''}${monthWeightDelta} lb last month`}
                  </span>
                )}
                {weekWeightDelta !== null && weekWeightDelta !== 0 && (
                  <span className="weight-delta">
                    <span className="arrow-icon">{weekWeightDelta > 0 ? '↑' : '↓'}</span>
                    {` ${weekWeightDelta > 0 ? '+' : ''}${weekWeightDelta} lb this week`}
                  </span>
                )}
                {prevWeightDelta !== null && prevWeightDelta !== 0 && (
                  <span className="weight-delta">
                    <span className="arrow-icon">{prevWeightDelta > 0 ? '↑' : '↓'}</span>
                    {` ${prevWeightDelta > 0 ? '+' : ''}${prevWeightDelta} lb last entry`}
                  </span>
                )}
              </div>
            )}
          </>
        )}
        <Sparkline data={sparklineWeightData} width={300} height={70} color="var(--accent)" />
      </div>
    </div>
  );
}
