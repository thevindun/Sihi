import test from 'node:test';
import assert from 'node:assert/strict';
import { goodDays, homeSoFar, nextArrival } from '../../extension/lib/bond.js';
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

test('home grows with focus and says what comes next', () => {
  assert.deepEqual(homeSoFar(0), []);
  assert.deepEqual(homeSoFar(300 * 60), ['moon', 'orchids']);
  assert.equal(nextArrival(0).id, 'moon');
  assert.equal(nextArrival(59.5 * 60).left, 1);
  assert.equal(nextArrival(60 * 60).id, 'orchids');
  assert.equal(nextArrival(5000 * 60), null);
});
