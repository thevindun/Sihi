import test from 'node:test';
import assert from 'node:assert/strict';
import { goodDays, lightOf, nextMilestone, recentDays } from '../../extension/lib/bond.js';
import { dayKey, emptyDay } from '../../extension/lib/history.js';

const NOW = new Date(2027, 2, 15, 9).getTime();

/** "xx.x" means today and yesterday were good, then a rest day, then a good day. */
function history(pattern) {
  return Object.fromEntries([...pattern].map((mark, back) => {
    const day = emptyDay();
    day.focus[9] = mark === 'x' ? 1200 : 1199;
    return [dayKey(new Date(2027, 2, 15 - back, 12).getTime()), day];
  }));
}

test('good days add up, and two rest days do not break them', () => {
  assert.equal(goodDays({}, NOW), 0);
  assert.equal(goodDays(history('xxx'), NOW), 3);
  assert.equal(goodDays(history('x..xx'), NOW), 3);
  assert.equal(goodDays(history('x...xx'), NOW), 1);
});

test('today never counts as missed', () => {
  assert.equal(goodDays(history('...xx'), NOW), 2);
  assert.equal(goodDays(history('....xx'), NOW), 0);
});

test('the count is right across a clock change', () => {
  // Clocks go forward on March 14, 2027 in much of North America.
  assert.equal(goodDays(history('xxxx'), NOW), 4);
});

test('the light of a day grows to full at two hours', () => {
  const day = emptyDay();
  assert.equal(lightOf(undefined), 0);
  day.focus[9] = 3600;
  assert.equal(lightOf(day), 0.5);
  day.focus[10] = 9000;
  assert.equal(lightOf(day), 1);
});

test('the calendar runs from the oldest day to today', () => {
  const recent = recentDays(history('x.'), NOW, 28);
  assert.equal(recent.length, 28);
  assert.equal(recent.at(-1).seconds, 1200);
  assert.equal(recent.at(-2).seconds, 1199);
  assert.equal(recent[0].seconds, 0);
});

test('the next milestone says how far away it is', () => {
  assert.deepEqual(nextMilestone(0), { hours: 1, left: 3600 });
  assert.deepEqual(nextMilestone(3600), { hours: 5, left: 14400 });
  assert.equal(nextMilestone(1e9), null);
});
