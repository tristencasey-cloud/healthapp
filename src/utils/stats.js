import { daysAgo } from './helpers';
import { countSets } from './workouts';

export const NUTRIENTS = [
  { key: 'calories', label: 'Calories', unit: 'cal', color: 'var(--accent)' },
  { key: 'protein', label: 'Protein', unit: 'g', color: 'var(--protein)' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: 'var(--carbs)' },
  { key: 'fat', label: 'Fat', unit: 'g', color: 'var(--fat)' },
];

const average = (values) =>
  values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

// Consecutive days ending today. Today only counts once something is logged, so
// a streak doesn't read 0 every morning. isGrace(day) marks a day that keeps the
// streak going without being active itself, but not two in a row.
function streakEndingToday(isActive, isGrace = () => false) {
  let ago = isActive(daysAgo(0)) || isGrace(daysAgo(0)) ? 0 : 1;
  let count = 0;
  let graceInARow = 0;
  for (; ; ago++) {
    const day = daysAgo(ago);
    if (isActive(day)) graceInARow = 0;
    else if (isGrace(day) && graceInARow === 0) graceInARow = 1;
    else return count;
    count++;
  }
}

export const isWorkout = (log) => log.lifts?.length > 0 || log.cardio?.length > 0;

// A day tagged Rest keeps a workout streak going
export function workoutStreak(workoutLogs) {
  const active = new Set(workoutLogs.filter(isWorkout).map((log) => log.date));
  const rest = new Set(workoutLogs.filter((log) => log.splitDay === 'Rest').map((l) => l.date));
  return streakEndingToday(
    (day) => active.has(day),
    (day) => rest.has(day)
  );
}

export function foodStreak(foodLogs) {
  const days = new Set(foodLogs.map((food) => food.date));
  return streakEndingToday((day) => days.has(day));
}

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

// "2,140 cal · P:160g C:210g F:70g", without the ones that are hidden
export function macroLine(day, { hiddenNutrients }) {
  const macros = ['protein', 'carbs', 'fat']
    .filter((key) => !hiddenNutrients.includes(key))
    .map((key) => `${key[0].toUpperCase()}:${Math.round(day[key] || 0)}g`);
  const calories = `${Math.round(day.calories || 0).toLocaleString()} cal`;
  return macros.length > 0 ? `${calories} · ${macros.join(' ')}` : calories;
}

// Within 10% of the goal, over or under. More protein than the goal always counts.
export function hitGoal(key, total, goal) {
  if (!(goal > 0)) return false;
  return key === 'protein' ? total >= goal : Math.abs(total - goal) <= goal * 0.1;
}

export const onCalorieTarget = (day, goals) => hitGoal('calories', day.calories, goals.calories);

// "Egg, Whole (2 × 1 large)" and "Egg, Whole (50g)" are the same food
const foodName = (name) => name.replace(/\s*\([^()]*\)\s*$/, '').trim() || name;

// Where a nutrient comes from: [{ name, total, share, times }], biggest first
export function topFoods(foodLogs, key) {
  const foods = {};
  let sum = 0;
  foodLogs.forEach((food) => {
    const name = foodName(food.name || '');
    const entry = (foods[name.toLowerCase()] ??= { name, total: 0, times: 0 });
    entry.total += food[key] || 0;
    entry.times += 1;
    sum += food[key] || 0;
  });
  return Object.values(foods)
    .filter((food) => food.total > 0)
    .map((food) => ({ ...food, share: food.total / sum }))
    .sort((a, b) => b.total - a.total);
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
  const workouts = workoutLogs.filter((log) => inRange.has(log.date) && isWorkout(log));
  return {
    daysLogged: dates.filter((d) => totals[d]).length,
    calories: averageOf(totals, dates, 'calories'),
    protein: averageOf(totals, dates, 'protein'),
    workouts: workouts.length,
    sets: workouts.flatMap((log) => log.lifts || []).reduce((sum, l) => sum + countSets(l), 0),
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
