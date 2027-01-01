/**
 * What builds over time: good days, and hours given to what matters.
 *
 * Both only ever grow or pause. Nothing is taken back and nothing is random, because Sihi is meant
 * to loosen the grip of those tricks, not to use them.
 */
import { dayKey, sum } from './history.js';

export const GOOD_DAY_MINUTES = 20;
export const REST_DAYS = 2;
export const FULL_LIGHT_MINUTES = 120; // A day's disc is completely clear at two hours of focus.

const MILESTONE_HOURS = [1, 5, 10, 25, 50, 100, 250, 500, 1000];

const isGoodDay = (day) => Boolean(day) && sum(day.focus) >= GOOD_DAY_MINUTES * 60;

/** Noon, so that a clock change can't push a date into the day before or after. */
function daysBack(now, back) {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12).getTime();
}

/** Good days in a row, where up to two days of rest don't break the row. Today never counts as missed. */
export function goodDays(days, now) {
  let count = 0;
  let missed = 0;
  for (let back = 0; missed <= REST_DAYS; back += 1) {
    if (isGoodDay(days[dayKey(daysBack(now, back))])) {
      count += 1;
      missed = 0;
    } else if (back > 0) {
      missed += 1;
    }
  }
  return count;
}

export const lightOf = (day) => (day ? Math.min(1, sum(day.focus) / (FULL_LIGHT_MINUTES * 60)) : 0);

/** The last `length` days, oldest first. */
export function recentDays(days, now, length) {
  return Array.from({ length }, (_, index) => {
    const at = daysBack(now, length - 1 - index);
    return { at, light: lightOf(days[dayKey(at)]), seconds: sum(days[dayKey(at)]?.focus ?? []) };
  });
}

/** The next round number of hours and how far away it is, or null past the last one. */
export function nextMilestone(focusSeconds) {
  const hours = MILESTONE_HOURS.find((milestone) => focusSeconds < milestone * 3600);
  return hours ? { hours, left: hours * 3600 - focusSeconds } : null;
}
