import { MIN_SESSION_MINUTES, MAX_SESSION_MINUTES } from '../lib/defaults.js';
import { activeSessions, clockTime, freezingSession } from '../lib/engine.js';
import { goodDays, homeSoFar } from '../lib/bond.js';
import { findMatch, hostOf } from '../lib/sites.js';
import {
  DIFFICULTY_TEXT, FIREFLY_MINUTES, attempt, choices, countdown, difficultyOptions, h, modeOptions, region, scopeOptions,
  send, sessionForest, thoughtForm, watchState,
} from './shared.js';
import { forest } from './art.js';

const LENGTHS = [25, 50, 90];
const $ = (id) => document.getElementById(id);

$('dashboard').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('thought').append(thoughtForm());

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = hostOf(tab?.url ?? '');
const feedSite = host && globalThis.SihiSites.siteFor(new URL(tab.url).origin);

// Start a session ---------------------------------------------------------------

function startForm() {
  const draft = { minutes: LENGTHS[0], difficulty: 'easy', scope: 'block' };
  const output = h('p', { class: 'error', role: 'alert' });
  const hint = h('p', { class: 'soft' }, DIFFICULTY_TEXT.easy.hint);
  const intention = h('input', { maxLength: 120, autofocus: true, placeholder: 'My essay, second draft', 'aria-label': 'What are we working on?' });
  const custom = h('input', {
    type: 'number', min: MIN_SESSION_MINUTES, max: MAX_SESSION_MINUTES, placeholder: 'Other', 'aria-label': 'Other length in minutes',
  });
  const lengths = choices({
    name: 'minutes', label: 'Length in minutes', value: LENGTHS[0],
    options: LENGTHS.map((value) => ({ value, name: `${value} min` })),
    onchange: (value) => { draft.minutes = value; custom.value = ''; },
  });
  custom.addEventListener('input', () => {
    for (const radio of lengths.querySelectorAll('input')) radio.checked = !custom.value && Number(radio.value) === draft.minutes;
  });

  return [h('h2', {}, 'What are we working on?'), h('form', {
    noValidate: true,
    onsubmit(event) {
      event.preventDefault();
      const minutes = custom.value ? Number(custom.value) : draft.minutes;
      attempt(output, 'startSession', { ...draft, minutes, intention: intention.value });
    },
  },
  intention,
  h('div', { class: 'minutes' }, lengths, custom),
  h('div', { class: 'stack' },
    choices({
      name: 'difficulty', label: 'How hard it is to end early', options: difficultyOptions, value: draft.difficulty,
      onchange: (value) => { draft.difficulty = value; hint.textContent = DIFFICULTY_TEXT[value].hint; },
    }), hint),
  choices({
    name: 'scope', label: 'Which sites are blocked', options: scopeOptions, value: draft.scope,
    onchange: (value) => { draft.scope = value; },
  }),
  output,
  h('button', { class: 'primary' }, 'Start focusing'))];
}

// A running session ---------------------------------------------------------------

function runningSession({ session, readyAt }) {
  return [
    h('p', { class: 'intention' }, session.intention),
    h('p', { class: 'timer big' }, countdown(session.end)),
    endControls(session, readyAt),
  ];
}

function endControls(session, readyAt) {
  const output = h('p', { class: 'error', role: 'alert' });
  const end = () => attempt(output, 'endSession', { id: session.id });
  if (session.difficulty === 'locked') return h('p', { class: 'soft' }, `Locked until ${clockTime(session.end)}.`);
  if (session.difficulty === 'easy') return h('div', { class: 'stack' }, h('button', { onclick: end }, 'End session'), output);

  if (!readyAt) {
    return h('div', { class: 'stack' },
      h('button', { onclick: () => attempt(output, 'requestEnd', { id: session.id }) }, 'Ask to end session'),
      h('p', { class: 'soft' }, DIFFICULTY_TEXT.steady.hint), output);
  }
  const button = h('button', { onclick: end, disabled: Date.now() < readyAt }, 'End session');
  const wait = h('p', { class: 'soft' }, 'You can end it in ', countdown(readyAt, () => {
    button.disabled = false;
    wait.textContent = 'You can end it now, or keep going.';
  }));
  return h('div', { class: 'stack' }, button, wait, output);
}

/** Shown after a session runs to its end, until the person has seen it. */
function celebration({ intention, start, end }) {
  const minutes = Math.round((end - start) / 60_000);
  const lights = Math.floor(minutes / FIREFLY_MINUTES);
  return [
    h('h2', {}, `${minutes} minutes. You did it.`),
    h('p', {}, `That was "${intention}", and ${lights} ${lights === 1 ? 'firefly is' : 'fireflies are'} out because of it.`),
    h('button', { class: 'primary', onclick: () => send('seenFinished') }, 'Thanks, Sihi'),
  ];
}

// The site in the current tab -------------------------------------------------------

function siteControls({ settings, frozen }) {
  if (!host) return null;
  const output = h('p', { class: 'error', role: 'alert' });
  const entry = findMatch(host, settings.blockList);
  const toggleBlock = () => attempt(output, 'updateSettings', {
    blockList: entry ? settings.blockList.filter((domain) => domain !== entry) : [...settings.blockList, host],
  });
  return [
    feedSite && settings.feedModes[feedSite.id] !== 'off' && h('div', { class: 'stack' },
      h('p', { class: 'intention' }, `${feedSite.name}'s feed`),
      choices({
        name: 'mode', label: `${feedSite.name}'s feed`, value: settings.feedModes[feedSite.id], disabled: frozen,
        options: modeOptions(feedSite),
        onchange: (mode) => attempt(output, 'updateSettings', { feedModes: { ...settings.feedModes, [feedSite.id]: mode } }),
      })),
    h('button', { onclick: toggleBlock, disabled: frozen },
      entry ? `Stop blocking ${entry} in sessions` : `Block ${host} in sessions`),
    output,
  ].filter(Boolean);
}

const drawSession = region($('session'), ({ session, readyAt, finished }) => {
  if (session) return runningSession({ session, readyAt });
  return finished ? celebration(finished) : startForm();
});
const drawScene = region($('scene'), ({ session, finished, home }) => {
  const size = { width: 372, height: 184, home };
  if (session) return sessionForest(session, { ...size, mood: 'watching' });
  if (finished) return sessionForest(finished, { ...size, mood: 'happy' });
  return forest({ ...size, mood: 'curious' });
});
const drawSite = region($('site'), siteControls);
const drawRhythm = region($('rhythm'), (days) => (days ? `${days} good ${days === 1 ? 'day' : 'days'}` : null));

await watchState((state) => {
  const now = Date.now();
  const [session] = activeSessions(state, now).sort((a, b) => b.end - a.end);
  drawSession({ session, finished: state.finished, readyAt: (session && state.endRequests[session.id]) ?? null });
  // The minute makes the forest redraw as fireflies light up.
  drawScene({ session, finished: state.finished, home: homeSoFar(state.focusSeconds), minute: Math.floor(now / 60_000) });
  drawSite({ settings: state.settings, frozen: Boolean(freezingSession(state, now)) });
  drawRhythm(goodDays(state.days, now));
});
