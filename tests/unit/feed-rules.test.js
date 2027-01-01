import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/content/rules.js';

const { route, siteForHost } = globalThis.BreakwaterRules;
const HIDE = { hideFeed: true };

const CASES = [
  // site, mode, path, expected, previous path
  ['youtube', 'off', '/shorts/abcdefghijk', {}],
  ['youtube', 'calm', '/shorts/abcdefghijk', { redirect: '/watch?v=abcdefghijk' }],
  ['youtube', 'calm', '/', {}],
  ['youtube', 'strict', '/', HIDE],
  ['youtube', 'strict', '/results', {}],
  ['youtube', 'strict', '/feed/subscriptions', {}],
  ['youtube', 'essentials', '/feed/subscriptions', HIDE],
  ['instagram', 'calm', '/reels/', { redirect: '/' }],
  ['instagram', 'calm', '/reel/AAA/', {}],
  ['instagram', 'calm', '/reels/BBB/', { redirect: '/' }, '/reels/AAA/'],
  ['instagram', 'strict', '/', HIDE],
  ['instagram', 'essentials', '/', { redirect: '/direct/inbox/' }],
  ['instagram', 'essentials', '/direct/inbox/', {}],
  ['x', 'calm', '/home', {}],
  ['x', 'calm', '/explore', HIDE],
  ['x', 'strict', '/home', HIDE],
  ['x', 'essentials', '/home', { redirect: '/messages' }],
  ['x', 'essentials', '/search', {}],
  ['facebook', 'calm', '/watch/', { redirect: '/' }],
  ['facebook', 'strict', '/', HIDE],
  ['facebook', 'strict', '/groups/123', {}],
  ['reddit', 'calm', '/r/popular/', { redirect: '/' }],
  ['reddit', 'strict', '/r/uAlberta/', {}],
  ['reddit', 'essentials', '/r/uAlberta/', HIDE],
  ['reddit', 'essentials', '/r/uAlberta/comments/1a/title/', {}],
];

for (const [site, mode, path, expected, previous] of CASES) {
  test(`${site} ${mode} ${previous ? `${previous} then ` : ''}${path}`, () => {
    assert.deepEqual(route(site, mode, path, previous), expected);
  });
}

test('only known hosts are treated as feed sites', () => {
  assert.equal(siteForHost('old.reddit.com'), 'reddit');
  assert.equal(siteForHost('www.youtube.com'), 'youtube');
  assert.equal(siteForHost('example.com'), null);
});
