/** Sits in a frame over a site's feed page. The address says which site: question.html#youtube */
import { BROWSE_MINUTES, BROWSES_PER_DAY } from '../lib/defaults.js';
import { activeSessions, clockTime } from '../lib/engine.js';
import { lightOf } from '../lib/bond.js';
import { getDay } from '../lib/history.js';
import { horizon } from './art.js';
import { attempt, h, region, watchState } from './shared.js';

const GIVE_MINUTES = 25;

const { siteById, searchUrl } = globalThis.SihiSites;
const $ = (id) => document.getElementById(id);
const site = siteById(location.hash.slice(1));

async function go(url) {
  const tab = await chrome.tabs.getCurrent();
  await chrome.tabs.update(tab.id, { url });
}

const answer = $('answer');
answer.placeholder = `Search ${site.name}`;
answer.focus();
$('search').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = answer.value.trim();
  if (query) go(searchUrl(site, query));
  else answer.focus();
});

const drawLinks = region($('links'), ({ working, browsesLeft }) => [
  ...site.links.map(([name, path]) => h('button', { onclick: () => go(site.origin + path) }, name)),
  !working && browsesLeft > 0 && h('button', {
    title: `${browsesLeft} left today`, onclick: () => attempt($('error'), 'browse', { site: site.id }),
  }, `Just browse for ${BROWSE_MINUTES} minutes`),
]);
const drawStatus = region($('status'), (session) => session && `${session.intention} has your time until ${clockTime(session.end)}.`);

/** The way out of a feed is rarely nothing. It's something you would rather do. */
const drawGive = region($('give'), ({ things, working }) => !working && things.length > 0 && [
  h('p', { class: 'soft' }, `Or give ${GIVE_MINUTES} minutes to`),
  h('nav', { 'aria-label': `Give ${GIVE_MINUTES} minutes to` }, things.map((thing) => h('button', {
    onclick: () => attempt($('error'), 'startSession', { intention: thing, minutes: GIVE_MINUTES, difficulty: 'easy', scope: 'block' }),
  }, thing))),
]);
const drawScene = region($('scene'), (light) => horizon({ light }));

await watchState((state) => {
  const now = Date.now();
  const [session] = activeSessions(state, now);
  const day = getDay(state.days, now);
  drawLinks({ working: Boolean(session), browsesLeft: BROWSES_PER_DAY - (day.browses ?? 0) });
  drawStatus(session ?? null);
  drawGive({ things: state.settings.things ?? [], working: Boolean(session) });
  drawScene(lightOf(day));
});
