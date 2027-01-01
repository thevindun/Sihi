import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_DAYS } from '../../extension/lib/defaults.js';
import { creditTime, dayKey, emptyDay, focusScore, pruneDays, secondsOn } from '../../extension/lib/history.js';
import { normalizeDomain } from '../../extension/lib/sites.js';

test('time counts as focus or drift, never both', () => {
  const day = emptyDay();
  creditTime(day, { host: 'github.com', drifting: false, focusing: true }, 300, 9);
  creditTime(day, { host: 'x.com', drifting: true, focusing: true }, 100, 9);
  creditTime(day, { host: null, drifting: false, focusing: true }, 60, 10);
  assert.equal(day.focus[9], 300);
  assert.equal(day.drift[9], 100);
  assert.equal(day.focus[10], 60, 'work outside Chrome still counts in a session');
  assert.equal(focusScore(day), 75);
});

test('there is no score until five minutes have been tracked', () => {
  const day = emptyDay();
  assert.equal(focusScore(day), null);
  day.sites['github.com'] = 299;
  assert.equal(focusScore(day), null);
  day.sites['github.com'] = 300;
  assert.equal(focusScore(day), 100);
});

test('time on a domain includes its subdomains', () => {
  const day = emptyDay();
  Object.assign(day.sites, { 'reddit.com': 10, 'old.reddit.com': 5, 'notreddit.com': 99 });
  assert.equal(secondsOn(day, 'reddit.com'), 15);
});

test('days use the local calendar and old ones are dropped', () => {
  assert.equal(dayKey(new Date(2027, 0, 1, 23, 59).getTime()), '2027-01-01');
  const days = Object.fromEntries(Array.from({ length: HISTORY_DAYS + 5 }, (_, i) => [dayKey(new Date(2027, 0, 1 + i).getTime()), {}]));
  pruneDays(days);
  assert.equal(Object.keys(days).length, HISTORY_DAYS);
  assert.ok(!days['2027-01-01']);
});

test('domains are read from whatever people paste', () => {
  assert.equal(normalizeDomain(' HTTPS://www.YouTube.com/watch?v=1 '), 'youtube.com');
  assert.equal(normalizeDomain('news.ycombinator.com/newest'), 'news.ycombinator.com');
  for (const bad of ['', 'redit', 'not a site', 'javascript:alert(1)', 'chrome://settings']) {
    assert.equal(normalizeDomain(bad), null, bad);
  }
});
