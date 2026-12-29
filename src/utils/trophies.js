import { usesArea, showsSection } from './features';
import { exerciseKey, getLiftVolume } from './workouts';
import { dailyTotals, isWorkout, onCalorieTarget } from './stats';
import { findRecords } from './strength';
import { dayNumber } from './ranges';

// Longest run of days in a row
function longestRun(dates) {
  let best = 0;
  let run = 0;
  let last = null;
  [...new Set(dates)].sort().forEach((date) => {
    run = last !== null && dayNumber(date) - last === 1 ? run + 1 : 1;
    last = dayNumber(date);
    best = Math.max(best, run);
  });
  return best;
}

// Longest run of weeks (Sunday to Saturday) with a workout in each
function longestWeekRun(dates) {
  // Day 3 was a Sunday
  const weeks = [...new Set(dates.map((d) => Math.floor((dayNumber(d) - 3) / 7)))].sort(
    (a, b) => a - b
  );
  let best = 0;
  let run = 0;
  weeks.forEach((week, i) => {
    run = i > 0 && week - weeks[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

// The barbell version only, so "Incline Dumbbell Bench" doesn't earn a bench trophy
const OTHER_VERSIONS =
  /incline|decline|dumbbell|\bdb\b|machine|smith|split|hack|goblet|front|bulgarian|romanian|rdl|stiff|single|trap|hex|close|cable|dip|row|belt|sissy/;

function heaviest(exercises, pattern) {
  const matches = exercises.filter(
    (e) => pattern.test(exerciseKey(e.name)) && !OTHER_VERSIONS.test(exerciseKey(e.name))
  );
  return Math.max(0, ...matches.flatMap((e) => e.sessions.map((s) => s.topWeight)));
}

function fitnessTracks({ workouts }, exercises) {
  const done = workouts.filter(isWorkout);
  const lifts = done.flatMap((log) => log.lifts || []);
  const hours = done.reduce((sum, log) => sum + (log.durationMinutes || 0), 0) / 60;
  const lift = (id, label, pattern, tiers) => ({
    id,
    label,
    unit: 'lbs',
    tiers,
    value: heaviest(exercises, pattern),
    hideEmpty: true,
  });
  return [
    { id: 'workouts', label: 'Workouts', tiers: [10, 25, 50, 100, 250, 500], value: done.length },
    {
      id: 'weeks',
      label: 'Weeks in a row',
      tiers: [4, 8, 12, 26, 52, 104],
      value: longestWeekRun(done.map((log) => log.date)),
    },
    lift('bench', 'Bench press', /\bbench/, [95, 135, 185, 225, 275, 315, 405]),
    lift('squat', 'Squat', /\bsquat/, [135, 185, 225, 275, 315, 405, 495]),
    lift('deadlift', 'Deadlift', /\bdead ?lift/, [135, 225, 275, 315, 405, 495, 585]),
    lift(
      'press',
      'Overhead press',
      /overhead press|\bohp\b|military/,
      [65, 95, 115, 135, 185, 225]
    ),
    {
      id: 'volume',
      label: 'Total lifted',
      unit: 'lbs',
      tiers: [10e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2.5e6, 5e6],
      value: lifts.reduce((sum, l) => sum + getLiftVolume(l), 0),
    },
    {
      id: 'records',
      label: 'PRs',
      tiers: [5, 10, 25, 50, 100, 250],
      value: exercises.reduce((sum, e) => sum + findRecords(e).length, 0),
    },
    {
      id: 'hours',
      label: 'Hours trained',
      tiers: [10, 25, 50, 100, 250, 500],
      value: Math.floor(hours),
      hideEmpty: true,
    },
  ];
}

function dietTracks({ foods, bodyStats, water }, goals, settings) {
  const totals = dailyTotals(foods);
  const days = Object.keys(totals);
  const count = (test) => days.filter((d) => test(totals[d])).length;
  const tiers = [7, 30, 60, 100, 200, 365, 730];
  return [
    { id: 'logged', label: 'Days logged', tiers, value: days.length },
    {
      id: 'streak',
      label: 'Longest streak',
      unit: 'days',
      tiers: [3, 7, 14, 30, 60, 100, 200, 365],
      value: longestRun(days),
    },
    {
      id: 'calories',
      label: 'Days on calories',
      tiers,
      value: count((day) => onCalorieTarget(day, goals)),
    },
    !settings.hiddenNutrients.includes('protein') && {
      id: 'protein',
      label: 'Protein goal days',
      tiers,
      value: goals.protein > 0 ? count((day) => day.protein >= goals.protein) : 0,
    },
    showsSection(settings, 'water') && {
      id: 'water',
      label: 'Water goal days',
      tiers,
      value: goals.waterGoal > 0 ? water.filter((w) => w.oz >= goals.waterGoal).length : 0,
    },
    {
      id: 'weigh-ins',
      label: 'Weigh-ins',
      tiers: [5, 25, 50, 100, 250, 500],
      value: bodyStats.filter((s) => s.weight).length,
    },
  ].filter(Boolean);
}

// [{ id, label, unit, value, level, levels, earned, next, progress }]
// earned and next are tier values, null when there isn't one
export function trophies(area, history, exercises, goals, settings) {
  if (!usesArea(settings, area)) return [];
  const tracks =
    area === 'fitness' ? fitnessTracks(history, exercises) : dietTracks(history, goals, settings);
  return tracks
    .filter((track) => !(track.hideEmpty && !track.value))
    .map(({ tiers, ...track }) => {
      const level = tiers.filter((tier) => track.value >= tier).length;
      const next = tiers[level] ?? null;
      return {
        ...track,
        level,
        levels: tiers.length,
        earned: tiers[level - 1] ?? null,
        next,
        progress: next ? track.value / next : 1,
      };
    });
}
