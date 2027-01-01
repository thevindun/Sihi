/** Every decision the phone app makes, with no React Native in it, so it can be tested in Node. */
import '../../extension/content/sites.js';

const { SITES: ALL_SITES, isFeed, searchUrl, redirectFor } = globalThis.SihiSites;

export const BROWSE_MINUTES = 5;
export const BROWSES_PER_DAY = 5;
export const MAX_THINGS = 3;
export const SESSION_MINUTES = [25, 50, 90];
const FULL_LIGHT_SECONDS = 2 * 60 * 60; // The eclipse is completely clear at two hours, as in the extension.
const KEEP_DAYS = 30;

/** Netflix only plays in its own app, so the phone leaves it out. */
export const SITES = ALL_SITES.filter(({ id }) => id !== 'netflix');

/** Where to sign in. YouTube has none, because Google doesn't allow its sign-in inside other apps. */
const SIGN_IN = {
  x: '/i/flow/login', reddit: '/login/', instagram: '/accounts/login/', facebook: '/login/', tiktok: '/login', threads: '/login',
  linkedin: '/login', pinterest: '/login/', tumblr: '/login', quora: '/', twitch: '/login',
};
const SIGN_IN_HOSTS = ['accounts.google.com', 'appleid.apple.com', 'facebook.com', 'instagram.com'];

export const signInUrl = (site) => (SIGN_IN[site.id] ? site.origin + SIGN_IN[site.id] : null);
export const linksOf = (site) => (site.id === 'youtube' ? [] : site.links);
export { searchUrl };

const isOn = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const domainsOf = (site) => [site.origin, ...(site.also ?? [])].map((origin) => new URL(origin).hostname.replace(/^(www|old|ca)\./, ''));

/**
 * What to do with an address while using a site:
 * 'ask' covers a feed, 'open' lets it load, 'outside' belongs in the phone's own browser, and 'refuse' goes nowhere.
 */
export function decide(site, address) {
  let url;
  try { url = new URL(address); } catch { return 'refuse'; }
  if (url.protocol === 'about:') return 'open';
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'refuse'; // Links that jump into the real app.
  if (domainsOf(site).some((domain) => isOn(url.hostname, domain))) return isFeed(site, url.pathname) ? 'ask' : 'open';
  return SIGN_IN_HOSTS.some((domain) => isOn(url.hostname, domain)) ? 'open' : 'outside';
}

/** A Short opens as a normal video. Returns the better address, or null. */
export function betterAddress(site, address) {
  const url = new URL(address);
  const path = redirectFor(site, url.pathname);
  return path && url.origin + path;
}

// What is kept on the phone ---------------------------------------------------

export const EMPTY = {
  things: [], // Up to three, in the person's words.
  given: {}, // thing -> seconds, for all time.
  days: {}, // "YYYY-MM-DD" -> { focus: seconds, browses: times }
  browsing: null, // { site, until } while a feed is open.
  session: null, // { name, start, end }
};

export function dayKey(now) {
  const date = new Date(now);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

const today = (state, now) => ({ focus: 0, browses: 0, ...state.days[dayKey(now)] });

function withToday(state, now, patch) {
  const days = { ...state.days, [dayKey(now)]: { ...today(state, now), ...patch } };
  const kept = Object.keys(days).sort().slice(-KEEP_DAYS);
  return { ...state, days: Object.fromEntries(kept.map((key) => [key, days[key]])) };
}

export const browsesLeft = (state, now) => Math.max(0, BROWSES_PER_DAY - today(state, now).browses);
export const isBrowsing = (state, siteId, now) => state.browsing?.site === siteId && state.browsing.until > now;
export const focusToday = (state, now) => today(state, now).focus;
export const lightToday = (state, now) => Math.min(1, focusToday(state, now) / FULL_LIGHT_SECONDS);

export function browse(state, siteId, now) {
  if (state.session || !browsesLeft(state, now)) return state;
  return {
    ...withToday(state, now, { browses: today(state, now).browses + 1 }),
    browsing: { site: siteId, until: now + BROWSE_MINUTES * 60_000 },
  };
}

export function setThings(state, names) {
  const things = [...new Set(names.map((name) => name.trim().slice(0, 40)).filter(Boolean))].slice(0, MAX_THINGS);
  return { ...state, things };
}

export function startSession(state, name, minutes, now) {
  return { ...state, browsing: null, session: { name, start: now, end: now + minutes * 60_000 } };
}

/** Ends the session and credits the time that really passed, never more than was planned. */
export function endSession(state, now) {
  if (!state.session) return state;
  const { name, start, end } = state.session;
  const at = Math.min(now, end);
  const seconds = Math.max(0, Math.round((at - start) / 1000));
  const credited = withToday(state, at, { focus: focusToday(state, at) + seconds });
  return { ...credited, session: null, given: { ...state.given, [name]: (state.given[name] ?? 0) + seconds } };
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`;
}
