import { daysAgo, formatDate } from './helpers';

export const RANGES = [
  { key: '4w', label: '4 weeks', days: 28 },
  { key: '3m', label: '3 months', days: 91 },
  { key: '1y', label: '1 year', days: 364 },
  { key: 'all', label: 'All', days: null },
];

// Days count from 1970, so date math doesn't trip over time zones or clock changes
const DAY = 86400000;
export const dayNumber = (date) => new Date(date + 'T00:00:00Z') / DAY;
export const fromDayNumber = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const shiftDate = (date, days) => fromDayNumber(dayNumber(date) + days);

// First day of a range. "All" starts with the earliest of the dates given.
export function rangeStart(range, dates = []) {
  const { days } = RANGES.find((r) => r.key === range);
  if (days) return daysAgo(days - 1);
  return dates.reduce((min, date) => (date < min ? date : min), daysAgo(27));
}

export const rangeLabel = (range) =>
  range === 'all' ? 'all time' : `last ${RANGES.find((r) => r.key === range).label}`;

const monthName = (date, options = { month: 'short' }) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en-US', options);

function dayBins(from, to) {
  const count = dayNumber(to) - dayNumber(from) + 1;
  return Array.from({ length: count }, (_, i) => {
    const date = shiftDate(from, i);
    return { from: date, to: date, title: formatDate(date), short: formatDate(date) };
  });
}

// Blocks of 7 days ending today, so the newest bar is a full week like the rest
function weekBins(from, to) {
  const bins = [];
  for (let end = to; end >= from; end = shiftDate(end, -7)) {
    const start = shiftDate(end, -6);
    bins.unshift({
      from: start,
      to: end,
      title: `${formatDate(start)} to ${formatDate(end)}`,
      short: formatDate(start),
    });
  }
  return bins;
}

function monthBins(from, to) {
  const bins = [];
  let start = `${from.slice(0, 7)}-01`;
  while (start <= to) {
    const next = `${shiftDate(start, 31).slice(0, 7)}-01`;
    bins.push({
      from: start,
      to: shiftDate(next, -1),
      title: monthName(start, { month: 'long', year: 'numeric' }),
      short: monthName(start, { month: 'short', year: '2-digit' }),
    });
    start = next;
  }
  return bins;
}

// Splits a range into bars: [{ from, to, title, label, weeks }]. Only some get a label,
// since a phone doesn't have room for more. unit is the smallest bar allowed.
export function makeBins(from, unit, to = daysAgo(0)) {
  const days = dayNumber(to) - dayNumber(from) + 1;
  let bins;
  if (days > 400) bins = monthBins(from, to);
  else if (unit === 'day' && days <= 100) bins = dayBins(from, to);
  else bins = weekBins(from, to);
  const middle = Math.floor(bins.length / 2);
  return bins.map((bin, i) => ({
    ...bin,
    to: bin.to > to ? to : bin.to,
    // How many weeks the bar covers, for turning a month into a weekly average
    weeks: (dayNumber(bin.to > to ? to : bin.to) - dayNumber(bin.from) + 1) / 7,
    label:
      bins.length <= 5 || i === 0 || i === bins.length - 1 || (i === middle && bins.length > 6)
        ? bin.short
        : '',
  }));
}

// Puts each row that has a date into its bin: one array of rows per bin
export function groupByBin(bins, rows) {
  const groups = bins.map(() => []);
  rows.forEach((row) => {
    let low = 0;
    let high = bins.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (row.date < bins[mid].from) high = mid - 1;
      else if (row.date > bins[mid].to) low = mid + 1;
      else {
        groups[mid].push(row);
        return;
      }
    }
  });
  return groups;
}
