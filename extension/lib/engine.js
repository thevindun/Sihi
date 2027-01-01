/**
 * The rules of Sihi, as pure functions of (state, now).
 * Nothing here touches chrome.*, so every rule can be unit tested.
 */
import {
  DIFFICULTIES, FEED_SITES, MODES, SCOPES, MIN_SESSION_MINUTES, MAX_SESSION_MINUTES,
  STEADY_CONFIRM_MS, STEADY_WAIT_MS, PASSES_PER_DAY, BROWSES_PER_DAY, MAX_THINGS,
} from './defaults.js';
import { findMatch, hostOf, matchesDomain, normalizeDomain } from './sites.js';
import { getDay, secondsOn } from './history.js';

/** An error whose message is written for the person and safe to show as is. */
export class RuleError extends Error {}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function clockTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// Sessions ------------------------------------------------------------------

function atTime(date, dayOffset, time) {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(
    date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, hours, minutes,
  ).getTime();
}

/** The window of a schedule that contains `now`, including one that began yesterday evening. */
export function scheduleWindow(schedule, now) {
  const today = new Date(now);
  const overnight = schedule.end < schedule.start;
  for (const offset of [0, -1]) {
    const weekday = (today.getDay() + offset + 7) % 7;
    if (!schedule.days.includes(weekday)) continue;
    const start = atTime(today, offset, schedule.start);
    const end = atTime(today, offset + (overnight ? 1 : 0), schedule.end);
    if (now >= start && now < end) return { start, end };
  }
  return null;
}

/** Every session running at `now`: the one started by hand plus any schedule in its window. */
export function activeSessions(state, now) {
  const sessions = [];
  if (state.session && now < state.session.end) sessions.push({ ...state.session, kind: 'manual' });
  for (const schedule of state.settings.schedules) {
    const window = scheduleWindow(schedule, now);
    if (!window || state.skips[schedule.id] === window.end) continue;
    const { id, name, difficulty, scope } = schedule;
    sessions.push({ id, intention: name, difficulty, scope, ...window, kind: 'schedule' });
  }
  return sessions;
}

const byDifficulty = (a, b) => DIFFICULTIES.indexOf(b.difficulty) - DIFFICULTIES.indexOf(a.difficulty);

export function createSession({ intention, minutes, difficulty, scope }, state, now) {
  if (state.session && now < state.session.end) {
    throw new RuleError('A session is already running.');
  }
  if (scope === 'allow') requireAllowList(state.settings);
  const length = Number(minutes);
  if (!Number.isInteger(length) || length < MIN_SESSION_MINUTES || length > MAX_SESSION_MINUTES) {
    throw new RuleError(`Choose between ${MIN_SESSION_MINUTES} and ${MAX_SESSION_MINUTES} minutes.`);
  }
  return {
    id: `manual-${now}`,
    intention: cleanText(intention, 120) || 'Focus session',
    difficulty: oneOf(DIFFICULTIES, difficulty),
    scope: oneOf(SCOPES, scope),
    start: now,
    end: now + length * 60_000,
  };
}

export function checkCanEnd(session, state, now) {
  if (session.difficulty === 'locked') {
    throw new RuleError(`This session is locked until ${clockTime(session.end)}.`);
  }
  if (session.difficulty !== 'steady') return;
  const readyAt = state.endRequests[session.id];
  if (!readyAt || now > readyAt + STEADY_CONFIRM_MS) {
    throw new RuleError('Ask to end this session first, then wait one minute.');
  }
  if (now < readyAt) throw new RuleError('The one minute wait is not over yet.');
}

export const endReadyAt = (now) => now + STEADY_WAIT_MS;

// Blocking ------------------------------------------------------------------

/** Why `url` should be blocked right now, or null when it may open. */
export function decide(url, state, now) {
  const host = hostOf(url);
  if (!host) return null;
  const { blockList, allowList, limits } = state.settings;
  const hasPass = Object.entries(state.passes)
    .some(([domain, until]) => until > now && matchesDomain(host, domain));

  const [session] = activeSessions(state, now)
    .filter(({ scope }) => (scope === 'allow' ? !findMatch(host, allowList) : findMatch(host, blockList)))
    .sort(byDifficulty);
  if (session && !(hasPass && session.difficulty === 'easy')) {
    return { reason: 'session', host, session, canPass: session.difficulty === 'easy' };
  }

  const limit = findMatch(host, reachedLimits(state, now));
  if (limit && !hasPass) {
    return { reason: 'limit', host, domain: limit, minutes: limits[limit], canPass: true };
  }
  return null;
}

export function reachedLimits(state, now) {
  const day = getDay(state.days, now);
  return Object.entries(state.settings.limits)
    .filter(([domain, minutes]) => secondsOn(day, domain) >= minutes * 60)
    .map(([domain]) => domain);
}

export function checkCanPass(url, reason, state, now) {
  const block = decide(url, state, now);
  if (!block) throw new RuleError('This site is already open to you.');
  if (!block.canPass) throw new RuleError("This session doesn't allow visits to blocked sites.");
  if (cleanText(reason, 200).length < 3) throw new RuleError('Write what you need from this site.');
  if (getDay(state.days, now).passes.length >= PASSES_PER_DAY) {
    throw new RuleError(`You've used all ${PASSES_PER_DAY} visits for today.`);
  }
  return block;
}

// Feeds ---------------------------------------------------------------------

/** What each site does right now. Sessions turn Calm into Ask; five minutes of browsing does the reverse. */
export function siteModes(state, now) {
  const { feedModes, askInSessions } = state.settings;
  const working = askInSessions && activeSessions(state, now).length > 0;
  return Object.fromEntries(FEED_SITES.map((site) => {
    if (feedModes[site] === 'off') return [site, 'off'];
    if (working) return [site, 'ask'];
    return [site, state.browsing[site] > now ? 'calm' : feedModes[site]];
  }));
}

export function checkCanBrowse(site, state, now) {
  if (!FEED_SITES.includes(site)) throw new RuleError('Sihi does not know that site.');
  if (activeSessions(state, now).length) throw new RuleError('You can browse when this session is over.');
  if (getDay(state.days, now).browses >= BROWSES_PER_DAY) {
    throw new RuleError(`You've browsed ${BROWSES_PER_DAY} times today. Search still works.`);
  }
}

// Settings ------------------------------------------------------------------

/** The Steady or Locked session that keeps settings from changing, or null. */
export function freezingSession(state, now) {
  return activeSessions(state, now)
    .filter(({ difficulty }) => difficulty !== 'easy')
    .sort(byDifficulty)[0] ?? null;
}

/** Without this, every rule would be one settings click away from being undone. */
export function checkSettingsChange(next, state, now) {
  const session = freezingSession(state, now);
  if (session) {
    throw new RuleError(`Settings can't change until this session ends at ${clockTime(session.end)}.`);
  }
  for (const domain of reachedLimits(state, now)) {
    if (!(next.limits[domain] <= state.settings.limits[domain])) {
      throw new RuleError(`You've reached today's limit for ${domain}. You can raise it tomorrow.`);
    }
  }
}

/** With an empty list, an "allow only" session would block the entire web. */
function requireAllowList({ allowList }) {
  if (!allowList.length) {
    throw new RuleError('"Allow only my list" sessions need at least one allowed site. Add it in the dashboard.');
  }
}

/** Rebuilds settings from known fields only, so bad input can't reach storage. */
export function cleanSettings(raw) {
  const settings = {
    feedModes: Object.fromEntries(FEED_SITES.map((site) => [site, oneOf(MODES, raw.feedModes[site])])),
    things: [...new Set(raw.things.map((thing) => cleanText(thing, 40)).filter(Boolean))].slice(0, MAX_THINGS),
    tracking: Boolean(raw.tracking),
    askInSessions: Boolean(raw.askInSessions),
    blockList: cleanDomains(raw.blockList),
    allowList: cleanDomains(raw.allowList),
    limits: Object.fromEntries(Object.entries(raw.limits).map(([domain, minutes]) => {
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
        throw new RuleError('A daily limit must be between 1 and 1440 minutes.');
      }
      return [cleanDomain(domain), minutes];
    })),
    schedules: raw.schedules.map(cleanSchedule),
  };
  if (Object.keys(settings.limits).length && !settings.tracking) {
    throw new RuleError('Daily limits only work while site timing is on.');
  }
  if (settings.schedules.some(({ scope }) => scope === 'allow')) requireAllowList(settings);
  return settings;
}

function cleanSchedule({ id, name, days, start, end, difficulty, scope }) {
  if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) throw new RuleError('Set a start and an end time.');
  if (start === end) throw new RuleError('The start and end times must be different.');
  const weekdays = [...new Set(days)].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6).sort();
  if (!weekdays.length) throw new RuleError('Choose at least one day.');
  return {
    id: String(id),
    name: cleanText(name, 60) || 'Scheduled focus',
    days: weekdays,
    start,
    end,
    difficulty: oneOf(DIFFICULTIES, difficulty),
    scope: oneOf(SCOPES, scope),
  };
}

const cleanDomains = (list) => [...new Set(list.map(cleanDomain))];

function cleanDomain(input) {
  const domain = normalizeDomain(input);
  if (!domain) throw new RuleError(`"${input}" isn't a site address. Try something like reddit.com.`);
  return domain;
}

export const cleanText = (text, max) => String(text ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

function oneOf(options, value) {
  if (!options.includes(value)) throw new RuleError('That option is not available.');
  return value;
}

/** The next moment something expires, so the worker can wake exactly then. */
export function nextBoundary(state, now) {
  const moments = [
    ...activeSessions(state, now).map(({ end }) => end),
    ...[...Object.values(state.passes), ...Object.values(state.browsing)].filter((until) => until > now),
  ];
  return moments.length ? Math.min(...moments) : null;
}
