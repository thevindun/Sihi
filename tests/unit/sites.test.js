import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../../extension/content/sites.js';

const { SITES, siteFor, siteById, matchesOf, isFeed, searchUrl, redirectFor } = globalThis.SihiSites;

/** Pages that must ask, and pages people need that must be left alone. */
const PAGES = {
  youtube: [['/', '/shorts', '/feed/trending'], ['/watch', '/results', '/feed/subscriptions', '/@veritasium']],
  x: [['/home', '/explore', '/explore/tabs/news'], ['/search', '/messages', '/notifications', '/nasa/status/1']],
  reddit: [['/', '/hot/', '/r/popular/', '/r/all'], ['/r/uAlberta/', '/r/uAlberta/comments/1a/title/', '/search/']],
  instagram: [['/', '/reels/', '/reels/AAA/', '/explore/'], ['/reel/AAA/', '/direct/inbox/', '/nasa/', '/explore/search/keyword/']],
  facebook: [['/', '/home.php', '/reel/', '/watch/'], ['/messages/', '/events/', '/groups/123', '/reel/123']],
  tiktok: [['/', '/en/', '/foryou', '/explore', '/following'], ['/search', '/messages', '/@nasa', '/@nasa/video/1']],
  threads: [['/', '/for_you'], ['/search', '/activity', '/@nasa']],
  linkedin: [['/', '/feed/'], ['/feed/update/urn:li:activity:1/', '/jobs/', '/messaging/', '/in/someone/']],
  bluesky: [['/'], ['/search', '/messages', '/profile/nasa']],
  pinterest: [['/', '/ideas/'], ['/search/pins/', '/pin/1/']],
  tumblr: [['/', '/dashboard', '/explore/trending'], ['/search/tea', '/nasa']],
  quora: [['/'], ['/search', '/What-is-attention']],
  twitch: [['/', '/directory'], ['/directory/following', '/search', '/nasa']],
  netflix: [['/browse', '/latest'], ['/browse/my-list', '/watch/1', '/search']],
};

for (const site of SITES) {
  test(`${site.name}: feeds ask, everything else is left alone`, () => {
    const [feeds, fine] = PAGES[site.id];
    for (const path of feeds) assert.equal(isFeed(site, path), true, path);
    for (const path of fine) assert.equal(isFeed(site, path), false, path);
  });

  test(`${site.name}: search and links never lead back to a feed`, () => {
    const search = new URL(searchUrl(site, 'a & b?'));
    assert.equal(search.origin, site.origin);
    assert.ok(search.href.includes('a%20%26%20b%3F'), search.href);
    assert.equal(isFeed(site, search.pathname), false);
    for (const [name, path] of site.links) assert.equal(isFeed(site, path), false, name);
  });
}

test('Shorts open in the normal player', () => {
  const youtube = siteById('youtube');
  assert.equal(redirectFor(youtube, '/shorts/abcdefghijk'), '/watch?v=abcdefghijk');
  assert.equal(redirectFor(youtube, '/watch'), null);
  assert.equal(redirectFor(siteById('x'), '/home'), null);
});

test('sites are found by exact address', () => {
  assert.equal(siteFor('https://old.reddit.com').id, 'reddit');
  assert.equal(siteFor('https://www.youtube.com.evil.example'), null);
  assert.equal(siteFor('https://music.youtube.com'), null);
});

test('the manifest lists exactly the sites in sites.js', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../extension/manifest.json', import.meta.url)));
  assert.deepEqual(manifest.host_permissions, SITES.filter(({ included }) => included).flatMap(matchesOf));
  assert.deepEqual(manifest.optional_host_permissions, SITES.filter(({ included }) => !included).flatMap(matchesOf));
});
