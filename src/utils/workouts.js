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

// "135 lbs × 8, 8, 6 · 145 lbs × 5", or "12, 10, 8 reps" with no weight
export function describeSets(sets) {
  const runs = [];
  sets.forEach(({ reps, weight }) => {
    const last = runs[runs.length - 1];
    if (last && last.weight === (weight || 0)) last.reps.push(reps || 0);
    else runs.push({ weight: weight || 0, reps: [reps || 0] });
  });
  return runs
    .map(({ weight, reps }) =>
      weight > 0 ? `${weight} lbs × ${reps.join(', ')}` : `${reps.join(', ')} reps`
    )
    .join(' · ');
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
