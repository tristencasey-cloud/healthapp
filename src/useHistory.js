import { useEffect, useMemo, useState } from 'react';
import { getAllBodyStats, getAllFoodLogs, getAllWaterLogs, getAllWorkoutLogs } from './db';
import { useSettings } from './settings';
import { buildExercises } from './utils/strength';

// Everything that's been logged, for the pages that look back over it.
// Null until it has loaded. Pass a different version to load it again.
export function useHistory(version = 0) {
  const [history, setHistory] = useState(null);

  useEffect(() => {
    let stale = false;
    Promise.all([getAllWorkoutLogs(), getAllFoodLogs(), getAllBodyStats(), getAllWaterLogs()]).then(
      ([workouts, foods, bodyStats, water]) => {
        if (!stale) setHistory({ workouts, foods, bodyStats, water });
      }
    );
    return () => {
      stale = true;
    };
  }, [version]);

  return history;
}

const built = new WeakMap();

// Every exercise with its sessions and muscles. Several cards need this at once,
// so it's worked out once per load.
export function useExercises(history) {
  const { settings } = useSettings();
  const fixes = settings.exerciseMuscles;
  return useMemo(() => {
    if (!history) return [];
    const cached = built.get(history);
    if (cached?.fixes === fixes) return cached.exercises;
    const exercises = buildExercises(history.workouts, fixes);
    built.set(history, { fixes, exercises });
    return exercises;
  }, [history, fixes]);
}
