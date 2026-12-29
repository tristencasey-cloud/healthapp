import { useEffect, useState } from 'react';
import { getAllBodyStats, getAllFoodLogs, getAllWaterLogs, getAllWorkoutLogs } from './db';

// Everything that's been logged, for the pages that look back over it.
// Null until it has loaded.
export function useHistory() {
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
  }, []);

  return history;
}
