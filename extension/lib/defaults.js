export const MODES = ['off', 'calm', 'strict', 'essentials'];
export const DIFFICULTIES = ['easy', 'steady', 'locked'];
export const SCOPES = ['block', 'allow'];
export const FEED_SITES = ['youtube', 'x', 'reddit'];

export const MIN_SESSION_MINUTES = 5;
export const MAX_SESSION_MINUTES = 240;
export const STEADY_WAIT_MS = 60_000;
export const STEADY_CONFIRM_MS = 120_000;
export const PASS_MINUTES = 5;
export const PASSES_PER_DAY = 3;
export const HISTORY_DAYS = 90;

export const DEFAULT_SETTINGS = {
  tracking: false, // Off until the person says yes on the welcome page.
  feedModes: { youtube: 'strict', x: 'strict', reddit: 'strict' },
  strictInSessions: true,
  blockList: [
    'instagram.com', 'tiktok.com', 'x.com', 'twitter.com', 'facebook.com',
    'reddit.com', 'twitch.tv', 'netflix.com',
  ],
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
  effectiveModes: DEFAULT_SETTINGS.feedModes, // What the content scripts apply right now.
};
