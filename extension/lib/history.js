import { matchesDomain } from './sites.js';
import { HISTORY_DAYS } from './defaults.js';

const MIN_SECONDS_FOR_SCORE = 300;

/** Local calendar day, because limits reset at the person's midnight, not at UTC's. */
export function dayKey(now) {
  const date = new Date(now);
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function emptyDay() {
  return {
    sites: {}, // host -> seconds in front of the person
    focus: Array(24).fill(0), // seconds in a session, by hour
    drift: Array(24).fill(0), // seconds on block-list sites, by hour
    blocked: 0,
    given: {}, // what it was for -> seconds of focus
    passes: [],
    browses: 0,
    sessions: [],
  };
}

export function getDay(days, now) {
  return days[dayKey(now)] ?? emptyDay();
}

/** Returns the stored day so callers can change it in place, creating it when needed. */
export function ensureDay(days, now) {
  return (days[dayKey(now)] ??= emptyDay());
}

/** Time on a distracting site counts as drift even during a session, never as both. Returns the focus seconds. */
export function creditTime(day, { host, drifting, focusing }, seconds, hour) {
  if (host) day.sites[host] = (day.sites[host] ?? 0) + seconds;
  if (host && drifting) day.drift[hour] += seconds;
  else if (focusing) {
    day.focus[hour] += seconds;
    return seconds;
  }
  return 0;
}

export function secondsOn(day, domain) {
  return Object.entries(day.sites)
    .filter(([host]) => matchesDomain(host, domain))
    .reduce((total, [, seconds]) => total + seconds, 0);
}

export const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/** Share of browsing time spent off block-list sites, 0 to 100, or null when it's too early to say. */
export function focusScore(day) {
  const total = sum(Object.values(day.sites));
  if (total < MIN_SECONDS_FOR_SCORE) return null;
  return Math.round(100 * (1 - Math.min(1, sum(day.drift) / total)));
}

export function pruneDays(days) {
  const expired = Object.keys(days).sort().slice(0, -HISTORY_DAYS);
  for (const key of expired) delete days[key];
}
