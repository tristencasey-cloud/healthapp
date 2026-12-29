import { daysAgo } from './helpers';

export const NUTRIENTS = [
  { key: 'calories', label: 'Calories', unit: 'cal', color: 'var(--accent)' },
  { key: 'protein', label: 'Protein', unit: 'g', color: 'var(--protein)' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: 'var(--carbs)' },
  { key: 'fat', label: 'Fat', unit: 'g', color: 'var(--fat)' },
];

const average = (values) =>
  values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

// { date: { calories, protein, carbs, fat } } for every day with food logged
export function dailyTotals(foodLogs) {
  const days = {};
  foodLogs.forEach((food) => {
    days[food.date] ??= { calories: 0, protein: 0, carbs: 0, fat: 0 };
    NUTRIENTS.forEach(({ key }) => {
      days[food.date][key] += food[key] || 0;
    });
  });
  return days;
}

// Average over the days that have food logged. An empty day is one you didn't
// track, so counting it as 0 would drag the number down.
export function averageOf(totals, dates, key) {
  return average(dates.filter((d) => totals[d]).map((d) => totals[d][key]));
}

// count dates in order, the last one being `end` days ago
export function dateRange(count, end = 0) {
  return Array.from({ length: count }, (_, i) => daysAgo(end + count - 1 - i));
}

function summarize(dates, totals, workoutLogs, bodyStats) {
  const inRange = new Set(dates);
  return {
    daysLogged: dates.filter((d) => totals[d]).length,
    calories: averageOf(totals, dates, 'calories'),
    protein: averageOf(totals, dates, 'protein'),
    workouts: workoutLogs.filter(
      (log) => inRange.has(log.date) && (log.lifts?.length > 0 || log.cardio?.length > 0)
    ).length,
    weight: average(bodyStats.filter((s) => s.weight && inRange.has(s.date)).map((s) => s.weight)),
  };
}

// The last 7 full days next to the 7 before them. Today isn't over, so it's left out.
export function weekSummary(foodLogs, workoutLogs, bodyStats) {
  const totals = dailyTotals(foodLogs);
  const dates = dateRange(7, 1);
  return {
    from: dates[0],
    to: dates[6],
    current: summarize(dates, totals, workoutLogs, bodyStats),
    previous: summarize(dateRange(7, 8), totals, workoutLogs, bodyStats),
  };
}
