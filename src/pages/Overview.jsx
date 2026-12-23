import { useEffect, useState } from 'react';
import { CheckIcon } from '../components/icons';
import ProgressBar from '../components/ProgressBar';
import Sparkline from '../components/Sparkline';
import {
  getFoodLogsByDate,
  getWorkoutLog,
  getWorkoutLogsRange,
  getBodyStatsRange,
  getWaterLog,
  getAllWorkoutLogs,
} from '../db';
import { getGoals, getProfile } from '../storage';
import { localDateStr, getWeekStart, daysAgo, formatDate } from '../utils/helpers';

export default function Overview() {
  const [goals, setGoals] = useState(getGoals());
  const [todayFood, setTodayFood] = useState([]);
  const [todayWorkout, setTodayWorkout] = useState(null);
  const [weekWorkouts, setWeekWorkouts] = useState(0);
  const [weightData, setWeightData] = useState([]);
  const [waterOz, setWaterOz] = useState(0);
  const [prDeltas, setPrDeltas] = useState([]);
  const [streak, setStreak] = useState(0);
  const [weekMinutes, setWeekMinutes] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setGoals(getGoals());
    const today = localDateStr();
    const weekStart = getWeekStart();
    const thirtyAgo = daysAgo(30);
    const [foods, workout, weekLogs, stats, waterLog, allLogs] = await Promise.all([
      getFoodLogsByDate(today),
      getWorkoutLog(today),
      getWorkoutLogsRange(weekStart, today),
      getBodyStatsRange(thirtyAgo, today),
      getWaterLog(today),
      getAllWorkoutLogs(),
    ]);
    setTodayFood(foods);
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
      .filter((s) => s.weight)
      .map((s) => ({
        date: s.date,
        value: s.weight,
      }));
    setWeightData(wData);
    const activeDates = new Set();
    const restOnlyDates = new Set();
    allLogs.forEach((log) => {
      if (log.lifts?.length > 0 || log.cardio?.length > 0) {
        activeDates.add(log.date);
      } else {
        if (log.splitDay === 'Rest') {
          restOnlyDates.add(log.date);
        }
      }
    });
    let count = 0;
    let consecutiveRest = 0;
    const cursor = new Date();
    while (true) {
      const d = localDateStr(cursor);
      if (activeDates.has(d)) {
        count++;
        consecutiveRest = 0;
      } else if (restOnlyDates.has(d)) {
        consecutiveRest++;
        if (consecutiveRest >= 2) {
          break;
        }
        count++;
      } else {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }
    setStreak(count);
    const lifts = workout?.lifts || [];
    if (lifts.length > 0) {
      const exerciseMap = {};
      allLogs.forEach((log) => {
        (log.lifts || []).forEach((lift) => {
          if (!lift.exercise) return;
          const maxWeight = lift.setData
            ? (() => {
                const workingSets = lift.setData.filter((set) => !set.isWarmup);
                const countedSets = workingSets.length > 0 ? workingSets : lift.setData;
                return countedSets.length > 0
                  ? Math.max(...countedSets.map((set) => set.weight))
                  : null;
              })()
            : lift.weight;
          if (maxWeight == null || isNaN(maxWeight)) return;
          if (!exerciseMap[lift.exercise]) {
            exerciseMap[lift.exercise] = {};
          }
          const cur = exerciseMap[lift.exercise][log.date];
          if (cur === undefined || maxWeight > cur) {
            exerciseMap[lift.exercise][log.date] = maxWeight;
          }
        });
      });
      const exerciseNames = [...new Set(lifts.map((lift) => lift.exercise))];
      const deltas = [];
      exerciseNames.forEach((name) => {
        const dateMap = exerciseMap[name];
        if (!dateMap) return;
        const todayMax = dateMap[today];
        if (todayMax == null) return;
        const priorDate = Object.keys(dateMap)
          .filter((d) => d < today)
          .sort()
          .pop();
        if (!priorDate) return;
        const delta = todayMax - dateMap[priorDate];
        if (delta > 0) {
          deltas.push({
            exercise: name,
            delta: Math.round(delta * 10) / 10,
            todayWeight: todayMax,
          });
        }
      });
      setPrDeltas(deltas);
    } else {
      setPrDeltas([]);
    }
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
    (sum, lift) =>
      lift.setData
        ? sum +
          lift.setData.reduce((setSum, set) => setSum + (set.reps || 0) * (set.weight || 0), 0)
        : sum + (lift.sets || 0) * (lift.reps || 0) * (lift.weight || 0),
    0
  );
  const splitLabel = todayWorkout?.splitDay || null;

  function formatDuration(minutes) {
    return minutes
      ? minutes >= 60
        ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
        : `${minutes}m`
      : '';
  }
  const currentWeightEntry = weightData.length > 0 ? weightData[weightData.length - 1] : null;
  const weekCutoff = daysAgo(7);
  const monthCutoff = daysAgo(30);
  const weekWeightEntry = currentWeightEntry
    ? [...weightData]
        .reverse()
        .find((d) => d.date <= weekCutoff && d.date !== currentWeightEntry.date)
    : null;
  const monthWeightEntry = currentWeightEntry
    ? [...weightData]
        .reverse()
        .find((d) => d.date <= monthCutoff && d.date !== currentWeightEntry.date)
    : null;
  const prevWeightEntry = weightData.length >= 2 ? weightData[weightData.length - 2] : null;
  const showLastWeightEntry = !weekWeightEntry && !monthWeightEntry && prevWeightEntry;
  const monthWeightDelta =
    monthWeightEntry && currentWeightEntry
      ? Math.round((currentWeightEntry.value - monthWeightEntry.value) * 10) / 10
      : null;
  const weekWeightDelta =
    weekWeightEntry && currentWeightEntry
      ? Math.round((currentWeightEntry.value - weekWeightEntry.value) * 10) / 10
      : null;
  const prevWeightDelta =
    showLastWeightEntry && currentWeightEntry
      ? Math.round((currentWeightEntry.value - prevWeightEntry.value) * 10) / 10
      : null;
  const startingWeight = getProfile().weight || null;
  const displayWeightValue = currentWeightEntry?.value ?? startingWeight;
  const startWeightDelta =
    startingWeight && currentWeightEntry && currentWeightEntry.value !== startingWeight
      ? Math.round((currentWeightEntry.value - startingWeight) * 10) / 10
      : null;
  const sparklineWeightData = (() => {
    if (!startingWeight || weightData.length === 0) return weightData;
    const d = new Date(weightData[0].date + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    return [
      {
        date: localDateStr(d),
        value: startingWeight,
      },
      ...weightData,
    ];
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
      {(() => {
        const hasLifts = todayWorkout?.lifts?.length > 0;
        const hasCardio = todayWorkout?.cardio?.length > 0;
        return (
          <div
            className="card"
            style={{
              '--i': 3,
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
                    No new PRs this session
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
          '--i': 4,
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
