import { daysAgo } from './helpers';
import { MUSCLES, musclesFor } from './muscles';
import { dayNumber, fromDayNumber } from './ranges';
import { countSets, exerciseKey, withSetData } from './workouts';

// Past this many reps the formula is mostly guessing
export const MAX_REPS_FOR_ESTIMATE = 12;

// Estimated one-rep max (Epley). Null when the set can't give a fair one.
export function estimateMax({ weight, reps }) {
  if (!(weight > 0) || !(reps > 0) || reps > MAX_REPS_FOR_ESTIMATE) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

// Every exercise ever logged, most recent first:
// [{ key, name, weighted, muscles, sessions: [{ date, sets, max, topWeight, topReps, volume }] }]
// sets are working sets. max is null when no set that day could give one.
export function buildExercises(logs, fixes) {
  const exercises = {};
  [...logs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((log) => {
      (log.lifts || []).forEach((lift) => {
        const key = exerciseKey(lift.exercise);
        const all = withSetData(lift).setData.filter((set) => set.reps > 0);
        const sets = all.filter((set) => !set.isWarmup);
        if (!key || sets.length === 0) return;
        exercises[key] ??= { key, sessions: [] };
        const { sessions } = exercises[key];
        exercises[key].name = lift.exercise.trim();
        // The same exercise can be on a day twice
        const last = sessions[sessions.length - 1];
        if (last?.date === log.date) last.sets.push(...sets);
        else sessions.push({ date: log.date, sets: [...sets] });
      });
    });

  return Object.values(exercises)
    .map((exercise) => {
      const sessions = exercise.sessions.map(summarizeSession);
      return {
        ...exercise,
        sessions,
        weighted: sessions.some((s) => s.topWeight > 0),
        muscles: musclesFor(exercise.name, fixes),
      };
    })
    .sort((a, b) => lastDate(b).localeCompare(lastDate(a)));
}

function summarizeSession({ date, sets }) {
  const maxes = sets.map(estimateMax).filter((max) => max !== null);
  return {
    date,
    sets,
    max: maxes.length > 0 ? Math.max(...maxes) : null,
    topWeight: Math.max(...sets.map((s) => s.weight || 0)),
    topReps: Math.max(...sets.map((s) => s.reps)),
    volume: sets.reduce((sum, s) => sum + s.reps * (s.weight || 0), 0),
  };
}

export const lastDate = (exercise) => exercise.sessions[exercise.sessions.length - 1].date;

// What progress means for this lift: estimated max, or reps if it has no weight
export function strengthPoints(exercise) {
  return exercise.sessions
    .map(({ date, max, topReps }) => ({ date, value: exercise.weighted ? max : topReps }))
    .filter((point) => point.value !== null);
}

// Sessions that beat everything before them. The first one has nothing to beat.
export function findRecords(exercise) {
  let best = null;
  return strengthPoints(exercise).flatMap(({ date, value }) => {
    const before = best;
    if (before !== null && value < before + 0.05) return [];
    best = value;
    return before === null ? [] : [{ date, value, gain: value - before }];
  });
}

const best = (points) => (points.length > 0 ? Math.max(...points.map((p) => p.value)) : null);

// Best of the last 4 weeks against the best of the 4 before, as a percentage
export function recentChange(exercise) {
  const points = strengthPoints(exercise);
  const now = best(points.filter((p) => p.date > daysAgo(28)));
  const before = best(points.filter((p) => p.date > daysAgo(56) && p.date <= daysAgo(28)));
  return now === null || before === null ? null : ((now - before) / before) * 100;
}

// Slope and intercept of the straight line that fits best, x in days
export function fitLine(points) {
  const xs = points.map((p) => dayNumber(p.date));
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = points.reduce((a, p) => a + p.value, 0) / points.length;
  const spread = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
  if (spread === 0) return null;
  const slope = points.reduce((sum, p, i) => sum + (xs[i] - meanX) * (p.value - meanY), 0) / spread;
  return { slope, at: (day) => meanY + slope * (day - meanX) };
}

// When a goal would be reached at the pace of the last 90 days:
// { reached } | { date, perWeek } | { reason } when there's no honest answer
export function projectGoal(exercise, goal) {
  const all = strengthPoints(exercise);
  if (best(all) >= goal) return { reached: true };
  const recent = all.filter((p) => p.date > daysAgo(90));
  const span =
    recent.length > 1 ? dayNumber(recent[recent.length - 1].date) - dayNumber(recent[0].date) : 0;
  if (recent.length < 4 || span < 21) return { reason: 'few' };
  const line = fitLine(recent);
  if (line.slope <= 0) return { reason: 'flat' };
  const today = dayNumber(daysAgo(0));
  // The tiny bit off keeps rounding noise from adding a day
  const days = Math.ceil((goal - line.at(today)) / line.slope - 1e-6);
  if (days > 730) return { reason: 'far' };
  return { date: fromDayNumber(today + Math.max(days, 1)), perWeek: line.slope * 7 };
}

// Heaviest weight done for at least this many reps, for each rep count that adds
// something: [{ reps, weight, date }]
export function repBests(exercise) {
  const bests = new Map();
  exercise.sessions.forEach(({ date, sets }) =>
    sets.forEach(({ reps, weight }) => {
      if (weight > 0 && weight > (bests.get(reps)?.weight || 0)) {
        bests.set(reps, { reps, weight, date });
      }
    })
  );
  const list = [...bests.values()].sort((a, b) => a.reps - b.reps);
  return list.filter((row) => !list.some((o) => o.reps > row.reps && o.weight >= row.weight));
}

// ─── Muscles ───

export const DEFAULT_SET_TARGET = 10;
export const setTarget = (settings, muscle) => settings.setTargets[muscle] ?? DEFAULT_SET_TARGET;

const HELPER_CREDIT = 0.5;

// Sets for one lift, by muscle: a full set for main muscles, half for helpers
function creditFor(muscles, sets) {
  const credit = {};
  muscles?.main.forEach((key) => (credit[key] = sets));
  muscles?.helpers.forEach((key) => (credit[key] = sets * HELPER_CREDIT));
  return credit;
}

// { muscle: sets } over dates from <= date <= to
export function muscleSets(logs, fixes, from, to = daysAgo(0)) {
  const totals = Object.fromEntries(MUSCLES.map((m) => [m.key, 0]));
  logs.forEach((log) => {
    if (log.date < from || log.date > to) return;
    (log.lifts || []).forEach((lift) => {
      const credit = creditFor(musclesFor(lift.exercise, fixes), countSets(lift));
      Object.entries(credit).forEach(([key, sets]) => (totals[key] += sets));
    });
  });
  return totals;
}

// Rule of thumb: a light session takes a day, a normal one 2, a hard one 3
const recoveryDays = (sets) => (sets < 3 ? 1 : sets < 8 ? 2 : 3);

// { muscle: { lastTrained, daysLeft } }. lastTrained only counts days it was worked
// for real, so half a set from helping doesn't count.
export function muscleRecovery(logs, fixes) {
  const today = dayNumber(daysAgo(0));
  const state = Object.fromEntries(MUSCLES.map((m) => [m.key, { lastTrained: null, daysLeft: 0 }]));
  logs.forEach((log) => {
    if (log.date > daysAgo(0)) return;
    const sets = muscleSets([log], fixes, log.date, log.date);
    const ago = today - dayNumber(log.date);
    Object.entries(sets).forEach(([key, count]) => {
      if (count < 1) return;
      const muscle = state[key];
      if (!muscle.lastTrained || log.date > muscle.lastTrained) muscle.lastTrained = log.date;
      muscle.daysLeft = Math.max(muscle.daysLeft, recoveryDays(count) - ago);
    });
  });
  return state;
}

// { muscle: average % change of the lifts that mainly train it, or null }
export function muscleTrends(exercises) {
  const changes = exercises
    .map((exercise) => ({ exercise, change: recentChange(exercise) }))
    .filter(({ change }) => change !== null);
  return Object.fromEntries(
    MUSCLES.map(({ key }) => {
      const mine = changes.filter(({ exercise }) => exercise.muscles?.main.includes(key));
      const total = mine.reduce((sum, { change }) => sum + change, 0);
      return [key, mine.length > 0 ? total / mine.length : null];
    })
  );
}
