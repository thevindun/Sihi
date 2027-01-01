import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STATE, DEFAULT_SETTINGS } from '../../extension/lib/defaults.js';
import {
  activeSessions, checkCanEnd, checkCanPass, checkSettingsChange, cleanSettings, createSession, decide,
  checkCanBrowse, endReadyAt, nextBoundary, scheduleWindow, siteModes,
} from '../../extension/lib/engine.js';
import { ensureDay } from '../../extension/lib/history.js';

const MINUTE = 60_000;
const NOON = new Date(2027, 0, 4, 12).getTime(); // A Monday.
const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).getTime();

function makeState({ session, settings, ...rest } = {}) {
  const state = { ...structuredClone(DEFAULT_STATE), ...rest };
  Object.assign(state.settings, settings);
  if (session) state.session = createSession({ intention: 'Write', minutes: 30, difficulty: 'easy', scope: 'block', ...session }, state, NOON);
  return state;
}
const schedule = (fields) => ({
  id: 's1', name: 'Morning', days: [1], start: '09:00', end: '11:00', difficulty: 'easy', scope: 'block', ...fields,
});

test('a session blocks listed sites and their subdomains, and nothing else', () => {
  const state = makeState({ session: {} });
  assert.equal(decide('https://www.reddit.com/r/all', state, NOON).reason, 'session');
  assert.equal(decide('https://old.reddit.com/', state, NOON).reason, 'session');
  assert.equal(decide('https://notreddit.com/', state, NOON), null);
  assert.equal(decide('chrome://extensions', state, NOON), null);
  assert.equal(decide('https://www.reddit.com/', state, NOON + 30 * MINUTE), null);
});

test('an allow-only session blocks everything except the allow list', () => {
  const state = makeState({ session: { scope: 'allow' }, settings: { allowList: ['github.com'] } });
  assert.equal(decide('https://gist.github.com/', state, NOON), null);
  assert.equal(decide('https://example.com/', state, NOON).reason, 'session');
});

test('sessions reject lengths outside 5 to 240 minutes and a second session', () => {
  for (const minutes of [4, 241, 10.5, NaN]) {
    assert.throws(() => makeState({ session: { minutes } }), /Choose between/);
  }
  const state = makeState({ session: {} });
  assert.throws(() => createSession({ minutes: 25, difficulty: 'easy', scope: 'block' }, state, NOON), /already running/);
});

test('allow-only sessions need at least one allowed site', () => {
  assert.throws(() => makeState({ session: { scope: 'allow' } }), /at least one allowed site/);
  const settings = { ...structuredClone(DEFAULT_SETTINGS), schedules: [schedule({ scope: 'allow' })] };
  assert.throws(() => cleanSettings(settings), /at least one allowed site/);
});

test('schedules cover their window only on their days', () => {
  assert.deepEqual(scheduleWindow(schedule(), at(4, 9)), { start: at(4, 9), end: at(4, 11) });
  assert.equal(scheduleWindow(schedule(), at(4, 11)), null);
  assert.equal(scheduleWindow(schedule(), at(5, 10)), null);
});

test('an overnight schedule carries into the next morning', () => {
  const night = schedule({ start: '22:00', end: '06:00' });
  const window = { start: at(4, 22), end: at(5, 6) };
  assert.deepEqual(scheduleWindow(night, at(4, 23)), window);
  assert.deepEqual(scheduleWindow(night, at(5, 5)), window);
  assert.equal(scheduleWindow(night, at(4, 5)), null);
});

test('a skipped schedule stays off for that window and returns the next week', () => {
  const state = makeState({ settings: { schedules: [schedule()] }, skips: { s1: at(4, 11) } });
  assert.equal(activeSessions(state, at(4, 10)).length, 0);
  assert.equal(activeSessions(state, at(11, 10)).length, 1);
});

test('the strictest overlapping session decides', () => {
  const state = makeState({
    session: { difficulty: 'easy' },
    settings: { schedules: [schedule({ start: '11:00', end: '13:00', difficulty: 'locked' })] },
  });
  const block = decide('https://x.com/home', state, NOON);
  assert.equal(block.session.difficulty, 'locked');
  assert.equal(block.canPass, false);
});

test('easy ends at once, steady needs its wait, locked never ends early', () => {
  const state = makeState();
  const end = (difficulty, now = NOON) => () => checkCanEnd({ id: 'a', difficulty, end: NOON + MINUTE }, state, now);
  assert.doesNotThrow(end('easy'));
  assert.throws(end('locked'), /locked until/);
  assert.throws(end('steady'), /Ask to end/);
  state.endRequests.a = endReadyAt(NOON);
  assert.throws(end('steady', NOON + 59_000), /not over yet/);
  assert.doesNotThrow(end('steady', NOON + 61_000));
  assert.throws(end('steady', NOON + 10 * MINUTE), /Ask to end/);
});

test('a reached limit blocks, and a pass reopens it', () => {
  const state = makeState({ settings: { limits: { 'youtube.com': 10 } } });
  const day = ensureDay(state.days, NOON);
  day.sites['youtube.com'] = 400;
  assert.equal(decide('https://www.youtube.com/', state, NOON), null);
  day.sites['m.youtube.com'] = 200;
  assert.equal(decide('https://www.youtube.com/', state, NOON).reason, 'limit');
  assert.equal(decide('https://www.youtube.com/', state, at(5, 12)), null, 'resets the next day');
  state.passes['youtube.com'] = NOON + MINUTE;
  assert.equal(decide('https://www.youtube.com/', state, NOON), null);
});

test('passes need a reason, run out, and never open a Steady session', () => {
  const easy = makeState({ session: {} });
  assert.throws(() => checkCanPass('https://x.com/', ' ', easy, NOON), /Write what you need/);
  assert.equal(checkCanPass('https://x.com/', 'reply to Sam', easy, NOON).host, 'x.com');
  ensureDay(easy.days, NOON).passes.push({}, {}, {});
  assert.throws(() => checkCanPass('https://x.com/', 'reply to Sam', easy, NOON), /all 3 visits/);

  const steady = makeState({ session: { difficulty: 'steady' }, passes: { 'x.com': NOON + MINUTE } });
  assert.equal(decide('https://x.com/', steady, NOON).canPass, false);
});

test('settings are frozen in Steady and Locked sessions but not in Easy ones', () => {
  const next = structuredClone(DEFAULT_SETTINGS);
  assert.doesNotThrow(() => checkSettingsChange(next, makeState({ session: {} }), NOON));
  for (const difficulty of ['steady', 'locked']) {
    assert.throws(() => checkSettingsChange(next, makeState({ session: { difficulty } }), NOON), /can't change/);
  }
});

test('a reached limit can be lowered but not raised or removed', () => {
  const state = makeState({ settings: { limits: { 'x.com': 1 } } });
  ensureDay(state.days, NOON).sites['x.com'] = 60;
  const change = (limits) => () => checkSettingsChange({ ...state.settings, limits }, state, NOON);
  assert.throws(change({}), /tomorrow/);
  assert.throws(change({ 'x.com': 2 }), /tomorrow/);
  assert.doesNotThrow(change({ 'x.com': 1, 'reddit.com': 5 }));
});

test('sessions ask on every site that is on, and leave the others alone', () => {
  const settings = { feedModes: { ...DEFAULT_SETTINGS.feedModes, youtube: 'calm', x: 'ask', reddit: 'off' } };
  const during = siteModes(makeState({ session: {}, settings }), NOON);
  assert.deepEqual([during.youtube, during.x, during.reddit, during.tiktok], ['ask', 'ask', 'off', 'ask']);
  assert.equal(siteModes(makeState({ settings }), NOON).youtube, 'calm');
  assert.equal(siteModes(makeState({ session: {}, settings: { ...settings, askInSessions: false } }), NOON).youtube, 'calm');
});

test('browsing opens one feed for a while, a few times a day, never in a session', () => {
  const state = makeState({ browsing: { x: NOON + MINUTE } });
  assert.equal(siteModes(state, NOON).x, 'calm');
  assert.equal(siteModes(state, NOON).youtube, 'ask');
  assert.equal(siteModes(state, NOON + MINUTE).x, 'ask');
  assert.doesNotThrow(() => checkCanBrowse('x', state, NOON));
  assert.throws(() => checkCanBrowse('nope', state, NOON), /does not know/);
  assert.throws(() => checkCanBrowse('x', makeState({ session: {} }), NOON), /when this session is over/);
  ensureDay(state.days, NOON).browses = 5;
  assert.throws(() => checkCanBrowse('x', state, NOON), /Search still works/);
});

test('settings are cleaned, deduplicated and rejected when invalid', () => {
  const clean = (patch) => cleanSettings({ ...structuredClone(DEFAULT_SETTINGS), ...patch });
  assert.deepEqual(clean({ blockList: ['https://www.Reddit.com/r/a', 'reddit.com'] }).blockList, ['reddit.com']);
  assert.deepEqual(clean({ things: [' Call  home ', '', 'Call home', 'Aperis', 'Read', 'Fourth'] }).things, ['Call home', 'Aperis', 'Read']);
  assert.throws(() => clean({ blockList: ['redit'] }), /isn't a site address/);
  assert.throws(() => clean({ tracking: true, limits: { 'x.com': 0 } }), /between 1 and 1440/);
  assert.throws(() => clean({ tracking: false, limits: { 'x.com': 5 } }), /site timing/);
  assert.throws(() => clean({ schedules: [schedule({ end: '09:00' })] }), /must be different/);
  assert.throws(() => clean({ schedules: [schedule({ days: [] })] }), /at least one day/);
  assert.throws(() => clean({ feedModes: { ...DEFAULT_SETTINGS.feedModes, youtube: 'loud' } }), /not available/);
});

test('the next boundary is whichever ends first', () => {
  const state = makeState({ session: {}, passes: { 'x.com': NOON + 5 * MINUTE } });
  assert.equal(nextBoundary(state, NOON), NOON + 5 * MINUTE);
  assert.equal(nextBoundary(makeState(), NOON), null);
});
