/** Sits in a frame over a site's feed page. The address says which site: question.html#youtube */
import { BROWSE_MINUTES, BROWSES_PER_DAY } from '../lib/defaults.js';
import { activeSessions, clockTime } from '../lib/engine.js';
import { homeSoFar } from '../lib/bond.js';
import { getDay } from '../lib/history.js';
import { forest } from './art.js';
import { attempt, h, region, sessionForest, watchState } from './shared.js';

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
const drawStatus = region($('status'), (session) => session && `You're on "${session.intention}" until ${clockTime(session.end)}.`);
const drawScene = region($('scene'), ({ session, home }) => {
  const size = { width: 1400, height: 800, size: 0.5, home };
  return session ? sessionForest(session, { ...size, mood: 'watching' }) : forest({ ...size, mood: 'curious' });
});

await watchState((state) => {
  const now = Date.now();
  const [session] = activeSessions(state, now);
  drawLinks({ working: Boolean(session), browsesLeft: BROWSES_PER_DAY - (getDay(state.days, now).browses ?? 0) });
  drawStatus(session ?? null);
  drawScene({ session, home: homeSoFar(state.focusSeconds), minute: Math.floor(now / 60_000) });
});
