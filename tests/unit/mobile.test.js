import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  betterAddress, browse, browsesLeft, BROWSES_PER_DAY, decide, EMPTY, endSession, focusToday, formatTime, isBrowsing, linksOf,
  setThings, signInUrl, SITES, startSession,
} from '../../mobile/src/rules.js';
import { browsingScript, pageScript } from '../../mobile/src/page.js';

const NOON = new Date(2027, 0, 4, 12).getTime();
const MINUTE = 60_000;
const site = (id) => SITES.find((one) => one.id === id);

test('feeds ask on the phone addresses too', () => {
  assert.equal(decide(site('youtube'), 'https://m.youtube.com/'), 'ask');
  assert.equal(decide(site('youtube'), 'https://m.youtube.com/watch?v=1'), 'open');
  assert.equal(decide(site('facebook'), 'https://m.facebook.com/?_rdr'), 'ask');
  assert.equal(decide(site('instagram'), 'https://www.instagram.com/direct/inbox/'), 'open');
});

test('links out leave the app, and links into the real apps go nowhere', () => {
  assert.equal(decide(site('x'), 'https://example.com/story'), 'outside');
  assert.equal(decide(site('instagram'), 'https://instagram.com.evil.example/'), 'outside');
  assert.equal(decide(site('instagram'), 'instagram://feed'), 'refuse');
  assert.equal(decide(site('youtube'), 'intent://www.youtube.com/#Intent;scheme=vnd.youtube;end'), 'refuse');
  assert.equal(decide(site('x'), 'javascript:alert(1)'), 'refuse');
  assert.equal(decide(site('x'), 'nonsense'), 'refuse');
});

test('every sign-in and link stays inside its own site, and links skip the feed', () => {
  for (const one of SITES) {
    for (const [name, path] of linksOf(one)) assert.equal(decide(one, one.origin + path), 'open', `${one.name} ${name}`);
    const signIn = signInUrl(one);
    if (signIn) assert.notEqual(decide(one, signIn), 'outside', one.name);
  }
});

test('a Short opens as a normal video', () => {
  assert.equal(betterAddress(site('youtube'), 'https://m.youtube.com/shorts/abcdefghijk'), 'https://m.youtube.com/watch?v=abcdefghijk');
  assert.equal(betterAddress(site('youtube'), 'https://m.youtube.com/watch?v=1'), null);
});

test('browsing lasts five minutes, five times a day, never in a session', () => {
  let state = browse(EMPTY, 'x', NOON);
  assert.ok(isBrowsing(state, 'x', NOON + 4 * MINUTE));
  assert.ok(!isBrowsing(state, 'x', NOON + 5 * MINUTE));
  assert.ok(!isBrowsing(state, 'reddit', NOON));
  for (let time = 0; time < 9; time += 1) state = browse(state, 'x', NOON);
  assert.equal(browsesLeft(state, NOON), 0);
  assert.equal(browsesLeft(state, NOON + 24 * 60 * MINUTE), BROWSES_PER_DAY);
  const working = startSession(EMPTY, 'Aperis', 25, NOON);
  assert.equal(browse(working, 'x', NOON), working);
});

test('a session credits the time that really passed', () => {
  const started = startSession(EMPTY, 'Aperis', 25, NOON);
  const early = endSession(started, NOON + 10 * MINUTE);
  assert.deepEqual([early.given.Aperis, focusToday(early, NOON), early.session], [600, 600, null]);
  const late = endSession(started, NOON + 300 * MINUTE); // The app was closed until long after the end.
  assert.equal(late.given.Aperis, 1500);
  assert.equal(endSession(late, NOON), late);
});

test('things are trimmed, unique and at most three', () => {
  assert.deepEqual(setThings(EMPTY, [' Aperis ', '', 'Aperis', 'Gym', 'French', 'Chess']).things, ['Aperis', 'Gym', 'French']);
});

test('time reads plainly', () => {
  assert.deepEqual([0, 1500, 3600, 5400].map(formatTime), ['0 min', '25 min', '1 h', '1 h 30 min']);
});

/** Runs the real page script against a tiny stand-in for a page. */
function openPage(pathname, { browsing = false, password = false } = {}) {
  const messages = [];
  const attributes = new Set();
  const element = { append() {}, toggleAttribute: (name, on) => (on ? attributes.add(name) : attributes.delete(name)) };
  const location = { pathname, get href() { return `https://site.example${this.pathname}`; } };
  const window = { ReactNativeWebView: { postMessage: (text) => messages.push(JSON.parse(text)) } };
  window.top = window;
  const history = { pushState(path) { location.pathname = path; }, replaceState() {} };
  const document = {
    documentElement: element, head: element, getElementById: () => null, createElement: () => ({}), addEventListener() {},
    querySelectorAll: (rule) => (rule.includes('password') && password ? [{ offsetParent: {} }] : []),
  };
  const context = vm.createContext({ window, document, location, history, addEventListener() {}, setInterval() {} });
  vm.runInContext(pageScript(site('instagram'), browsing), context);
  return { messages, attributes, history, run: (code) => vm.runInContext(code, context) };
}

test('the page hides its feed by itself and says so', () => {
  const page = openPage('/');
  assert.ok(page.attributes.has('data-sihi-feed'));
  assert.equal(page.messages.at(-1).ask, true);
  page.history.pushState('/direct/inbox/');
  assert.ok(!page.attributes.has('data-sihi-feed'));
  assert.equal(page.messages.at(-1).ask, false);
  page.history.pushState('/reels/AAA/');
  assert.equal(page.messages.at(-1).ask, true);
});

test('a sign-in form and a browse are never covered, and the cover returns when the browse ends', () => {
  assert.equal(openPage('/', { password: true }).messages.at(-1).ask, false);
  const page = openPage('/', { browsing: true });
  assert.equal(page.messages.at(-1).ask, false);
  page.run(browsingScript(false));
  assert.equal(page.messages.at(-1).ask, true);
});
