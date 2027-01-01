/**
 * Service worker. It is the only writer of chrome.storage.local.
 *
 * Every event goes through transact(): load state, credit the time that passed,
 * run the change, drop what expired, enforce blocking, save. Chrome can stop this
 * worker at any moment, so nothing that matters is kept in module variables.
 */
import { BROWSE_MINUTES, DEFAULT_SETTINGS, DEFAULT_STATE, PASS_MINUTES } from './lib/defaults.js';
import {
  RuleError, activeSessions, checkCanBrowse, checkCanEnd, checkCanPass, checkSettingsChange, cleanSettings, cleanText,
  createSession, decide, endReadyAt, nextBoundary, reachedLimits, freezingSession, siteModes,
} from './lib/engine.js';
import { creditTime, ensureDay, pruneDays } from './lib/history.js';
import { findMatch, hostOf } from './lib/sites.js';
import './content/sites.js';

const { SITES, matchesOf } = globalThis.SihiSites;

const IDLE_SECONDS = 60;
const TICK_MINUTES = 0.5;
// Ticks are 30 s apart. A longer gap means the computer slept, and sleep isn't screen time.
const MAX_CREDIT_SECONDS = 90;
const MAX_THOUGHTS = 200;
const NOTIFY_WITHIN_MS = 5 * 60_000;

// State -----------------------------------------------------------------------

let queue = Promise.resolve();

/** Runs changes one at a time, so two events can't overwrite each other's state. */
function transact(change = () => {}) {
  const run = queue.then(async () => {
    const now = Date.now();
    const state = await loadState();
    await creditElapsed(state, now);
    // A refused change must not discard the time just credited, or refusals would stretch limits.
    // Changes check before they modify anything, so the state is still sound after a refusal.
    let refusal = null;
    try {
      change(state, now);
    } catch (error) {
      refusal = error;
    }
    await dropUngrantedSites(state);
    settle(state, now);
    await enforce(state, now);
    await chrome.storage.local.set(state);
    await chrome.storage.session.set({ cursor: await currentCursor(state, now) });
    await updateChrome(state, now);
    await syncScripts(state);
    if (refusal) throw refusal;
  });
  queue = run.catch((error) => {
    if (!(error instanceof RuleError)) console.error('Sihi:', error);
  });
  return run;
}

async function loadState() {
  const state = await chrome.storage.local.get(structuredClone(DEFAULT_STATE));
  // Settings saved by an older version may lack newer fields.
  state.settings = { ...structuredClone(DEFAULT_SETTINGS), ...state.settings };
  return state;
}

/** Drops whatever has expired and logs a finished session. */
function settle(state, now) {
  if (state.session && now >= state.session.end) {
    logSession(state, state.session, state.session.end, true);
    // If Chrome was closed when it ended, hours-old news helps nobody.
    if (now - state.session.end < NOTIFY_WITHIN_MS) notifyFinished(state.session);
    state.finished = state.session;
    state.session = null;
  }
  for (const timers of [state.passes, state.skips, state.browsing]) {
    for (const [key, until] of Object.entries(timers)) {
      if (until <= now) delete timers[key];
    }
  }
  const running = new Set(activeSessions(state, now).map(({ id }) => id));
  for (const id of Object.keys(state.endRequests)) {
    if (!running.has(id)) delete state.endRequests[id];
  }
  pruneDays(state.days);
  state.siteModes = siteModes(state, now);
}

function logSession(state, { intention, start }, end, completed) {
  ensureDay(state.days, end).sessions.push({ intention, start, end, completed });
}

// Time tracking ---------------------------------------------------------------

/** Credits the time since the last event to whatever was in front of the person then. */
async function creditElapsed(state, now) {
  const { cursor } = await chrome.storage.session.get('cursor');
  if (!cursor) return;
  const seconds = Math.min((now - cursor.at) / 1000, MAX_CREDIT_SECONDS);
  if (seconds <= 0) return;
  const day = ensureDay(state.days, now);
  const focused = creditTime(day, cursor, seconds, new Date(now).getHours());
  if (!focused) return;
  state.focusSeconds += focused;
  for (const totals of [day.given, state.given]) totals[cursor.intention] = (totals[cursor.intention] ?? 0) + focused;
}

async function currentCursor(state, now) {
  const [presence, tab] = await Promise.all([chrome.idle.queryState(IDLE_SECONDS), focusedTab()]);
  // Watching a video looks idle to Chrome, so an audible tab still counts.
  const watching = state.settings.tracking && tab && !tab.incognito && (presence === 'active' || (presence === 'idle' && tab.audible));
  const host = watching ? hostOf(tab.url) : null;
  const [session] = presence === 'locked' ? [] : activeSessions(state, now);
  return {
    at: now,
    host,
    drifting: Boolean(host && findMatch(host, state.settings.blockList)),
    focusing: Boolean(session),
    intention: session?.intention,
  };
}

async function focusedTab() {
  const window = await chrome.windows.getLastFocused({ populate: true }).catch(() => null);
  return window?.focused ? window.tabs.find(({ active }) => active) : null;
}

// Blocking --------------------------------------------------------------------

async function enforce(state, now) {
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.map(async (tab) => {
    const url = tab.pendingUrl || tab.url;
    if (!url || !decide(url, state, now)) return;
    ensureDay(state.days, now).blocked += 1;
    await sendToBlockedPage(tab, url);
  }));
}

async function sendToBlockedPage(tab, url) {
  const page = chrome.runtime.getURL(`ui/blocked.html#${encodeURIComponent(url)}`);
  // Incognito tabs can't show extension pages, and a tab may close while we work.
  await chrome.tabs.update(tab.id, { url: tab.incognito ? 'about:blank' : page }).catch(() => {});
}

// Sites -----------------------------------------------------------------------

/** Chrome lets people take a site's permission back at any time. That means Off. */
async function dropUngrantedSites(state) {
  await Promise.all(SITES.map(async (site) => {
    if (state.settings.feedModes[site.id] === 'off') return;
    const granted = await chrome.permissions.contains({ origins: matchesOf(site) });
    if (!granted) state.settings.feedModes[site.id] = 'off';
  }));
}

/** Sihi runs only on sites that are switched on. New ones are also added to tabs already open. */
async function syncScripts({ settings }) {
  const registered = new Set((await chrome.scripting.getRegisteredContentScripts()).map(({ id }) => id));
  const wanted = SITES.filter(({ id }) => settings.feedModes[id] !== 'off');
  const removed = [...registered].filter((id) => !wanted.some((site) => site.id === id));
  if (removed.length) await chrome.scripting.unregisterContentScripts({ ids: removed });

  const files = { js: ['content/sites.js', 'content/feeds.js'], css: ['content/feeds.css'] };
  const added = wanted.filter(({ id }) => !registered.has(id));
  if (!added.length) return;
  await chrome.scripting.registerContentScripts(added.map((site) => ({
    id: site.id, matches: matchesOf(site), runAt: 'document_start', ...files,
  })));
  for (const { id } of await chrome.tabs.query({ url: added.flatMap(matchesOf) })) {
    // A tab can close or still be loading; the registered script covers its next page.
    chrome.scripting.insertCSS({ target: { tabId: id }, files: files.css }).catch(() => {});
    chrome.scripting.executeScript({ target: { tabId: id }, files: files.js }).catch(() => {});
  }
}

// Chrome surfaces -------------------------------------------------------------

async function updateChrome(state, now) {
  const [session] = activeSessions(state, now).sort((a, b) => b.end - a.end);
  const minutes = session ? Math.ceil((session.end - now) / 60_000) : 0;
  await chrome.action.setBadgeBackgroundColor({ color: '#FFCF85' });
  await chrome.action.setBadgeTextColor({ color: '#1D1305' });
  await chrome.action.setBadgeText({ text: minutes ? shortMinutes(minutes) : '' });

  const boundary = nextBoundary(state, now);
  if (boundary) await chrome.alarms.create('boundary', { when: boundary });
  else await chrome.alarms.clear('boundary');
}

const shortMinutes = (minutes) => (minutes < 100 ? `${minutes}m` : `${Math.round(minutes / 60)}h`);

function notifyFinished({ intention, start, end }) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/128.png'),
    title: `${Math.round((end - start) / 60_000)} minutes for ${intention}`,
    message: 'That time was yours, and you kept it.',
  });
}

// Messages from the extension's own pages ---------------------------------------

const actions = {
  sync() {},

  seenFinished(state) {
    state.finished = null;
  },

  browse(state, now, { site }) {
    checkCanBrowse(site, state, now);
    state.browsing[site] = now + BROWSE_MINUTES * 60_000;
    ensureDay(state.days, now).browses += 1;
  },

  startSession(state, now, details) {
    state.session = createSession(details, state, now);
    state.finished = null;
  },

  requestEnd(state, now, { id }) {
    const session = findSession(state, now, id);
    if (session.difficulty === 'steady') state.endRequests[id] = endReadyAt(now);
  },

  endSession(state, now, { id }) {
    const session = findSession(state, now, id);
    checkCanEnd(session, state, now);
    if (session.kind === 'schedule') {
      state.skips[id] = session.end;
    } else {
      logSession(state, session, now, false);
      state.session = null;
    }
  },

  usePass(state, now, { url, reason }) {
    const { host } = checkCanPass(url, reason, state, now);
    state.passes[host] = now + PASS_MINUTES * 60_000;
    ensureDay(state.days, now).passes.push({ host, reason: cleanText(reason, 200), at: now });
  },

  updateSettings(state, now, patch) {
    const next = cleanSettings({ ...state.settings, ...patch });
    checkSettingsChange(next, state, now);
    state.settings = next;
  },

  addThought(state, now, { text }) {
    const thought = cleanText(text, 500);
    if (!thought) throw new RuleError('Write the thought first.');
    state.thoughts = [{ id: crypto.randomUUID(), text: thought, at: now }, ...state.thoughts].slice(0, MAX_THOUGHTS);
  },

  removeThought(state, now, { id }) {
    state.thoughts = state.thoughts.filter((thought) => thought.id !== id);
  },

  deleteEverything(state, now) {
    // Today's time is what limits are measured against, so wiping it would undo them.
    if (freezingSession(state, now) || reachedLimits(state, now).length) {
      throw new RuleError("You can't delete data during a Steady or Locked session, or after reaching a limit today.");
    }
    Object.assign(state, structuredClone(DEFAULT_STATE));
  },
};

function findSession(state, now, id) {
  const session = activeSessions(state, now).find((candidate) => candidate.id === id);
  if (!session) throw new RuleError('That session has already ended.');
  return session;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const fromOwnPage = sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL(''));
  if (!fromOwnPage || !Object.hasOwn(actions, message?.action)) return false;
  transact((state, now) => actions[message.action](state, now, message.payload ?? {})).then(
    () => respond({ ok: true }),
    (error) => respond({
      ok: false,
      message: error instanceof RuleError ? error.message : 'Something went wrong. Reload Sihi and try again.',
    }),
  );
  return true; // Keeps the channel open for the async response.
});

// Events ------------------------------------------------------------------------

/** For events: the queue has already logged any failure. */
const refresh = () => { transact().catch(() => {}); };

chrome.runtime.onInstalled.addListener(({ reason }) => {
  refresh();
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('ui/welcome.html') });
});
chrome.runtime.onStartup.addListener(refresh);
chrome.permissions.onRemoved.addListener(refresh);
chrome.alarms.onAlarm.addListener(refresh);
chrome.idle.onStateChanged.addListener(refresh);
chrome.windows.onFocusChanged.addListener(refresh);
chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url || change.audible !== undefined) refresh();
});

chrome.idle.setDetectionInterval(IDLE_SECONDS);
chrome.alarms.get('tick').then((alarm) => {
  if (!alarm) chrome.alarms.create('tick', { periodInMinutes: TICK_MINUTES });
});
