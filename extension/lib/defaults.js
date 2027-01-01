import '../content/sites.js';
import { GROUPS } from './groups.js';

const { SITES } = globalThis.SihiSites;

export const MODES = ['off', 'calm', 'ask'];
export const DIFFICULTIES = ['easy', 'steady', 'locked'];
export const SCOPES = ['block', 'allow'];
export const FEED_SITES = SITES.map(({ id }) => id);

export const MIN_SESSION_MINUTES = 5;
export const MAX_SESSION_MINUTES = 240;
export const STEADY_WAIT_MS = 60_000;
export const STEADY_CONFIRM_MS = 120_000;
export const PASS_MINUTES = 5;
export const PASSES_PER_DAY = 3;
export const BROWSE_MINUTES = 5;
export const BROWSES_PER_DAY = 5;
export const HISTORY_DAYS = 90;
export const MAX_THINGS = 3;

export const DEFAULT_SETTINGS = {
  things: [], // What the person wants more time for, in their words.
  tracking: false, // Off until the person says yes on the welcome page.
  feedModes: Object.fromEntries(SITES.map(({ id, included }) => [id, included ? 'ask' : 'off'])),
  askInSessions: true,
  blockList: GROUPS[0].domains,
  allowList: [],
  limits: {},
  schedules: [],
};

/** Everything kept in chrome.storage.local. Only the service worker writes it. */
export const DEFAULT_STATE = {
  settings: DEFAULT_SETTINGS,
  session: null, // The session started by hand, if one is running.
  skips: {}, // scheduleId -> end of the window the person ended early.
  endRequests: {}, // sessionId -> when a Steady session may be ended.
  passes: {}, // host -> when its pass runs out.
  days: {}, // "YYYY-MM-DD" -> see emptyDay() in history.js.
  thoughts: [],
  browsing: {}, // site id -> when its five minutes of browsing run out.
  focusSeconds: 0, // All the focus time there has ever been.
  given: {}, // The same time, by what it was for.
  finished: null, // The last session that ran to its end, until the person has seen it.
  siteModes: {}, // What the content scripts apply right now. Worked out from everything above.
};
