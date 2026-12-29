// Shared lift math. Lifts come in two shapes: older logs store a flat
// { sets, reps, weight }, newer ones store setData: [{ reps, weight, isWarmup? }].

export function getMaxWeight(lift) {
  if (!lift.setData) return lift.weight ?? null;
  const working = lift.setData.filter((set) => !set.isWarmup);
  const counted = working.length > 0 ? working : lift.setData;
  return counted.length > 0 ? Math.max(...counted.map((set) => set.weight || 0)) : null;
}

// Warmup sets don't count toward volume, same as PRs.
export function getLiftVolume(lift) {
  if (!lift.setData) return (lift.sets || 0) * (lift.reps || 0) * (lift.weight || 0);
  return lift.setData
    .filter((set) => !set.isWarmup)
    .reduce((sum, set) => sum + (set.reps || 0) * (set.weight || 0), 0);
}

// Working sets only
export function countSets(lift) {
  if (!lift.setData) return lift.sets || 0;
  return lift.setData.filter((set) => !set.isWarmup).length;
}

// iOS autocomplete likes to add a trailing space, and capitalization drifts
// between sessions. Compare on this key so "bench press " and "Bench Press" match.
export function exerciseKey(name) {
  return (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

// Older lifts and templates have flat sets/reps/weight instead of setData
export function withSetData({ exercise, setData, sets, reps, weight }) {
  return {
    exercise,
    setData: setData ?? Array.from({ length: sets || 1 }, () => ({ reps, weight })),
  };
}

// The sets from the last time an exercise was done before a date, warmups
// included, as { date, setData }. Null if it has never been logged.
export function lastSets(logs, name, beforeDate) {
  const key = exerciseKey(name);
  let last = null;
  logs.forEach((log) => {
    if (log.date >= beforeDate || (last && log.date < last.date)) return;
    const lift = (log.lifts || []).find((l) => exerciseKey(l.exercise) === key);
    if (!lift) return;
    const { setData } = withSetData(lift);
    if (setData.length > 0) last = { date: log.date, setData };
  });
  return last;
}

export function roundWeight(n) {
  return Math.round(n * 100) / 100;
}

// { key: { name, byDate: { date: maxWeight } } } across every workout log
export function buildExerciseMap(logs) {
  const map = {};
  logs.forEach((log) => {
    (log.lifts || []).forEach((lift) => {
      const key = exerciseKey(lift.exercise);
      const max = getMaxWeight(lift);
      if (!key || max == null || isNaN(max)) return;
      if (!map[key]) map[key] = { name: lift.exercise.trim(), byDate: {} };
      const cur = map[key].byDate[log.date];
      if (cur === undefined || max > cur) map[key].byDate[log.date] = max;
    });
  });
  return map;
}

// Checked in order, so specific names come before the generic words inside them
// ("leg curl" before "curl", "lateral raise" before "lat").
const MUSCLE_GROUP_RULES = [
  ['Core', ['plank', 'crunch', 'sit-up', 'situp', 'russian twist', 'leg raise', 'ab ']],
  ['Legs', ['squat', 'lunge', 'leg ', 'calf', 'calves', 'hamstring', 'quad', 'glute']],
  ['Legs', ['hip thrust', 'rdl', 'romanian']],
  ['Shoulders', ['lateral', 'front raise', 'rear delt', 'shrug', 'arnold', 'upright row']],
  ['Arms', ['curl', 'tricep', 'bicep', 'hammer', 'pushdown', 'skull']],
  ['Shoulders', ['shoulder', 'overhead', 'delt']],
  ['Back', ['row', 'lat', 'pull-up', 'pullup', 'pull up', 'chin', 'deadlift', 'back', 'face pull']],
  ['Chest', ['bench', 'chest', 'fly', 'pec', 'push-up', 'pushup', 'push up', 'dip']],
  ['Arms', ['extension']],
];

export const MUSCLE_GROUP_ORDER = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'];

export function getMuscleGroup(name) {
  const lower = name.toLowerCase();
  const rule = MUSCLE_GROUP_RULES.find(([, words]) => words.some((w) => lower.includes(w)));
  return rule ? rule[0] : 'Other';
}
