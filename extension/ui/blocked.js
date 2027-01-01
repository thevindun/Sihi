import { PASS_MINUTES, PASSES_PER_DAY } from '../lib/defaults.js';
import { clockTime, decide } from '../lib/engine.js';
import { getDay } from '../lib/history.js';
import { hostOf } from '../lib/sites.js';
import { attempt, countdown, h, region, sessionForest, thoughtForm, watchState } from './shared.js';
import { homeSoFar } from '../lib/bond.js';
import { forest } from './art.js';

const url = decodeURIComponent(location.hash.slice(1));
// Checked because anyone can edit the address bar: only real web pages may be opened from here.
const host = hostOf(url);
const open = () => location.replace(url);

document.getElementById('park').append(thoughtForm());

function message({ block, passesLeft }) {
  if (!host) return h('h1', {}, 'There is no page to open here.');
  if (!block) {
    return [
      h('h1', {}, `${host} is open again.`),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: leave }, 'Close this tab'),
        h('button', { onclick: open }, `Open ${host}`)),
    ];
  }
  return [
    ...(block.reason === 'session' ? sessionMessage(block) : limitMessage(block)),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: leave }, 'Close this tab')),
    block.canPass && passControls(passesLeft),
  ];
}

const sessionMessage = ({ session }) => [
  h('h1', {}, session.intention),
  h('p', {}, `That's what we're here for. ${host} can wait until ${clockTime(session.end)}, `, countdown(session.end), ' from now.'),
];

const limitMessage = ({ domain, minutes }) => [
  h('h1', {}, `That's your ${minutes} minutes of ${domain}.`),
  h('p', {}, 'You chose that number on a clear head, so I kept it. It opens again at midnight.'),
];

async function leave() {
  const tab = await chrome.tabs.getCurrent();
  const tabs = await chrome.tabs.query({ windowId: tab.windowId });
  // Closing the last tab would close the window, so swap in an empty one.
  if (tabs.length === 1) await chrome.tabs.create({ windowId: tab.windowId });
  await chrome.tabs.remove(tab.id);
}

function passControls(left) {
  if (!left) return h('p', { class: 'soft' }, `You've used all ${PASSES_PER_DAY} visits for today.`);
  const output = h('p', { class: 'error', role: 'alert' });
  const reason = h('input', { id: 'reason', maxLength: 200, autocomplete: 'off' });
  const form = h('form', {
    class: 'pass',
    hidden: true,
    async onsubmit(event) {
      event.preventDefault();
      if (await attempt(output, 'usePass', { url, reason: reason.value })) open();
    },
  },
  h('label', { htmlFor: 'reason' }, `What do you need from ${host}?`), reason,
  h('button', {}, `Open for ${PASS_MINUTES} minutes`), output);
  const show = h('button', {
    class: 'text',
    onclick() {
      show.hidden = true;
      form.hidden = false;
      reason.focus();
    },
  }, `I need it for ${PASS_MINUTES} minutes (${left} ${left === 1 ? 'visit' : 'visits'} left today)`);
  return h('div', {}, show, form);
}

const drawMessage = region(document.getElementById('message'), message);
const drawScene = region(document.getElementById('scene'), ({ session, reason, home }) => {
  const size = { width: 1400, height: 800, at: 0.74, size: 0.62, lightsFrom: 0.5, home };
  if (session) return sessionForest(session, { ...size, mood: 'watching' });
  return forest({ ...size, mood: reason === 'limit' ? 'sleepy' : 'curious' });
});

let state;
function draw() {
  const now = Date.now();
  const block = host ? decide(url, state, now) : null;
  const passesLeft = Math.max(0, PASSES_PER_DAY - getDay(state.days, now).passes.length);
  drawMessage({ block, passesLeft });
  // The minute makes the forest redraw as fireflies light up.
  drawScene({ session: block?.session, reason: block?.reason, home: homeSoFar(state.focusSeconds), minute: Math.floor(now / 60_000) });
}

await watchState((next) => {
  state = next;
  draw();
});
setInterval(draw, 5000);
