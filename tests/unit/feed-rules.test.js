import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/content/rules.js';

const { route, searchPath, siteForHost } = globalThis.DrystoneRules;
const HIDE = { hideFeed: true };

const CASES = [
  // site, mode, path, expected
  ['youtube', 'off', '/shorts/abcdefghijk', {}],
  ['youtube', 'calm', '/shorts/abcdefghijk', { redirect: '/watch?v=abcdefghijk' }],
  ['youtube', 'calm', '/', {}],
  ['youtube', 'strict', '/', HIDE],
  ['youtube', 'strict', '/results', {}],
  ['youtube', 'strict', '/feed/subscriptions', {}],
  ['youtube', 'essentials', '/feed/subscriptions', HIDE],
  ['x', 'calm', '/home', {}],
  ['x', 'calm', '/explore', HIDE],
  ['x', 'strict', '/home', HIDE],
  ['x', 'essentials', '/home', { redirect: '/messages' }],
  ['x', 'essentials', '/search', {}],
  ['reddit', 'calm', '/r/popular/', { redirect: '/' }],
  ['reddit', 'strict', '/r/uAlberta/', {}],
  ['reddit', 'essentials', '/r/uAlberta/', HIDE],
  ['reddit', 'essentials', '/r/uAlberta/comments/1a/title/', {}],
];

for (const [site, mode, path, expected] of CASES) {
  test(`${site} ${mode} ${path}`, () => {
    assert.deepEqual(route(site, mode, path), expected);
  });
}

test('only known hosts are treated as feed sites', () => {
  assert.equal(siteForHost('old.reddit.com'), 'reddit');
  assert.equal(siteForHost('www.youtube.com'), 'youtube');
  assert.equal(siteForHost('www.instagram.com'), null, 'left alone on purpose');
  assert.equal(siteForHost('example.com'), null);
});

test('an answer goes to the site\'s own search, safely encoded', () => {
  assert.equal(searchPath('youtube', 'b-trees & joins'), '/results?search_query=b-trees%20%26%20joins');
  assert.equal(searchPath('reddit', 'edmonton?'), '/search/?q=edmonton%3F');
});
