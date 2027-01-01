/**
 * What builds over time: the rhythm of good days, and Sihi's home.
 *
 * Both only ever grow or pause. Nothing dies, decays or is taken back, and nothing is random,
 * because Sihi is meant to loosen the grip of those tricks, not to use them.
 */
import { dayKey, sum } from './history.js';

export const GOOD_DAY_MINUTES = 20;
export const REST_DAYS = 2;

/** In the order they arrive. `minutes` is all the focus time there has ever been. */
export const HOME = [
  { id: 'moon', minutes: 60, arrives: 'the moon comes out' },
  { id: 'orchids', minutes: 300, arrives: 'the orchids bloom' },
  { id: 'friend', minutes: 900, arrives: 'a friend moves in' },
  { id: 'stars', minutes: 1800, arrives: 'the sky clears and the stars come out' },
];

const isGoodDay = (day) => Boolean(day) && sum(day.focus) >= GOOD_DAY_MINUTES * 60;

/** Good days in a row, where up to two days of rest don't break the row. Today never counts as missed. */
export function goodDays(days, now) {
  const date = new Date(now);
  let count = 0;
  let missed = 0;
  for (let back = 0; missed <= REST_DAYS; back += 1) {
    const day = days[dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12).getTime())];
    if (isGoodDay(day)) {
      count += 1;
      missed = 0;
    } else if (back > 0) {
      missed += 1;
    }
  }
  return count;
}

export function homeSoFar(focusSeconds) {
  return HOME.filter(({ minutes }) => focusSeconds >= minutes * 60).map(({ id }) => id);
}

/** The next thing to arrive and how many minutes of focus away it is, or null when all are here. */
export function nextArrival(focusSeconds) {
  const next = HOME.find(({ minutes }) => focusSeconds < minutes * 60);
  return next ? { ...next, left: Math.ceil(next.minutes - focusSeconds / 60) } : null;
}
