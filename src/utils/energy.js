import { dailyTotals, dateRange } from './stats';
import { fitLine } from './strength';
import { dayNumber } from './ranges';

const CALORIES_PER_POUND = 3500;

export const weighIns = (bodyStats) =>
  bodyStats
    .filter((s) => s.weight > 0)
    .map((s) => ({ date: s.date, value: s.weight }))
    .sort((a, b) => a.date.localeCompare(b.date));

// Smoothed weight. Each day keeps 90% of the old value, so one salty dinner
// barely moves it. A longer gap between weigh-ins lets the new one count for more.
export function weightTrend(entries) {
  let trend = null;
  let last = null;
  return entries.map(({ date, value }) => {
    if (trend === null) trend = value;
    else trend += (1 - 0.9 ** (dayNumber(date) - dayNumber(last))) * (value - trend);
    last = date;
    return { date, value: trend };
  });
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const WINDOW = 28;
export const NEEDED = { days: 20, weighIns: 6, span: 18 };

// Calories burned per day, from what was eaten and where the weight went:
// losing a pound a week means burning about 500 a day more than you ate.
// { burn, margin, intake, perWeek } or { needs } with what's still missing.
export function realBurn(foodLogs, bodyStats) {
  const dates = dateRange(WINDOW, 1);
  const totals = dailyTotals(foodLogs);
  const eaten = dates.filter((d) => totals[d]?.calories > 0).map((d) => totals[d].calories);
  // A day with only breakfast logged would make it look like you barely ate
  const full = eaten.filter((calories) => calories >= median(eaten) / 2);
  const entries = weighIns(bodyStats).filter((e) => e.date >= dates[0]);
  const span =
    entries.length > 1
      ? dayNumber(entries[entries.length - 1].date) - dayNumber(entries[0].date)
      : 0;

  if (full.length < NEEDED.days || entries.length < NEEDED.weighIns || span < NEEDED.span) {
    return { needs: { days: full.length, weighIns: entries.length, span } };
  }

  const intake = full.reduce((sum, c) => sum + c, 0) / full.length;
  const line = fitLine(entries);
  // How far off the slope could be, given how much the weigh-ins bounce around
  const missed = entries.reduce((sum, e) => sum + (e.value - line.at(dayNumber(e.date))) ** 2, 0);
  const meanX = entries.reduce((sum, e) => sum + dayNumber(e.date), 0) / entries.length;
  const spread = entries.reduce((sum, e) => sum + (dayNumber(e.date) - meanX) ** 2, 0);
  const error = Math.sqrt(missed / (entries.length - 2) / spread);

  return {
    burn: Math.round((intake - line.slope * CALORIES_PER_POUND) / 10) * 10,
    margin: Math.max(50, Math.round((2 * error * CALORIES_PER_POUND) / 50) * 50),
    intake,
    perWeek: line.slope * 7,
  };
}

// Pounds a week you'd expect from eating a certain amount
export const expectedChange = (calories, burn) => ((calories - burn) * 7) / CALORIES_PER_POUND;
