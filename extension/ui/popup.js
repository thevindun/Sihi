import { MODES, MIN_SESSION_MINUTES, MAX_SESSION_MINUTES } from '../lib/defaults.js';
import { activeSessions, clockTime, freezingSession } from '../lib/engine.js';
import { focusScore, getDay, sum } from '../lib/history.js';
import { findMatch, hostOf } from '../lib/sites.js';
import {
  DIFFICULTY_TEXT, MODE_TEXT, SITE_NAMES, attempt, choices, countdown, difficultyOptions, formatDuration, h,
  region, scopeOptions, sessionScene, thoughtForm, watchState,
} from './shared.js';
import { scene } from './art.js';
import '../content/rules.js';

const LENGTHS = [25, 50, 90];
const $ = (id) => document.getElementById(id);

$('dashboard').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('thought').append(thoughtForm());

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = hostOf(tab?.url ?? '');
const feedSite = host && globalThis.DrystoneRules.siteForHost(host);

// Start a session ---------------------------------------------------------------

function startForm() {
  const draft = { minutes: LENGTHS[0], difficulty: 'easy', scope: 'block' };
  const output = h('p', { class: 'error', role: 'alert' });
  const hint = h('p', { class: 'soft' }, DIFFICULTY_TEXT.easy.hint);
  const intention = h('input', { maxLength: 120, autofocus: true, placeholder: 'What are you working on?', 'aria-label': 'What are you working on?' });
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

  return h('form', {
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
  h('button', { class: 'primary' }, 'Start session'));
}

// A running session ---------------------------------------------------------------

function runningSession({ session, readyAt }) {
  return [
    h('p', { class: 'intention' }, session.intention),
    h('p', { class: 'timer' }, countdown(session.end)),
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

// The site in the current tab -------------------------------------------------------

function siteControls({ settings, frozen }) {
  if (!host) return null;
  const output = h('p', { class: 'error', role: 'alert' });
  const entry = findMatch(host, settings.blockList);
  const toggleBlock = () => attempt(output, 'updateSettings', {
    blockList: entry ? settings.blockList.filter((domain) => domain !== entry) : [...settings.blockList, host],
  });
  return [
    feedSite && h('div', { class: 'stack' },
      h('h2', {}, `${SITE_NAMES[feedSite]} feeds`),
      choices({
        name: 'mode', label: `${SITE_NAMES[feedSite]} feeds`, value: settings.feedModes[feedSite], disabled: frozen,
        options: MODES.map((value) => ({ value, ...MODE_TEXT[value] })),
        onchange: (mode) => attempt(output, 'updateSettings', { feedModes: { ...settings.feedModes, [feedSite]: mode } }),
      }),
      h('p', { class: 'soft' }, MODE_TEXT[settings.feedModes[feedSite]].hint)),
    h('button', { onclick: toggleBlock, disabled: frozen },
      entry ? `Stop blocking ${entry} in sessions` : `Block ${host} in sessions`),
    output,
  ].filter(Boolean);
}

const drawSession = region($('session'), (data) => (data ? runningSession(data) : startForm()));
const drawScene = region($('scene'), ({ session }) => {
  const size = { width: 360, height: 112 };
  return session ? sessionScene(session, size) : scene(size);
});
const drawSite = region($('site'), siteControls);
const drawToday = region($('today'), ({ score, focus }) => h('p', {},
  `${formatDuration(focus)} focused today. `,
  score === null ? '' : `Focus score ${score}.`));

await watchState((state) => {
  const now = Date.now();
  const [session] = activeSessions(state, now).sort((a, b) => b.end - a.end);
  drawSession(session ? { session, readyAt: state.endRequests[session.id] ?? null } : null);
  // The minute makes the wall redraw as stones are laid.
  drawScene({ session, minute: Math.floor(now / 60_000) });
  drawSite({ settings: state.settings, frozen: Boolean(freezingSession(state, now)) });
  const day = getDay(state.days, now);
  drawToday({ score: focusScore(day), focus: sum(day.focus) });
});
