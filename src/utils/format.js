import { dayNumber } from './ranges';
import { daysAgo } from './helpers';

export const whole = (n) => Math.round(n).toLocaleString('en-US');

// One decimal, but only when there is one: 4.5, 10
export const short = (n) => (Math.round(n * 10) / 10).toLocaleString('en-US');

// 940, 12.4k, 1.2M
export function compact(n) {
  if (n < 1000) return whole(n);
  if (n < 1e6) return `${short(n / 1000)}k`;
  return `${short(n / 1e6)}M`;
}

export const plural = (n, word) => `${short(n)} ${word}${n === 1 ? '' : 's'}`;

export function relativeDay(date) {
  const ago = dayNumber(daysAgo(0)) - dayNumber(date);
  if (ago === 0) return 'today';
  if (ago === 1) return 'yesterday';
  if (ago < 14) return `${ago} days ago`;
  if (ago < 60) return `${Math.round(ago / 7)} weeks ago`;
  if (ago < 700) return `${Math.round(ago / 30.4)} months ago`;
  return `${Math.round(ago / 365)} years ago`;
}
