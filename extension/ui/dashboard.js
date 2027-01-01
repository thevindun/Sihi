import { FEED_SITES, MODES } from '../lib/defaults.js';
import { clockTime, freezingSession } from '../lib/engine.js';
import { focusScore, getDay, secondsOn, sum } from '../lib/history.js';
import { normalizeDomain } from '../lib/sites.js';
import {
  DIFFICULTY_TEXT, MODE_TEXT, SITE_NAMES, STONE_MINUTES, attempt, choices, difficultyOptions, formatDuration, h,
  region, scopeOptions, thoughtForm, watchState,
} from './shared.js';
import { hourChart, stonesIn } from './chart.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TOP_SITES = 8;
const $ = (id) => document.getElementById(id);
const alertLine = () => h('p', { class: 'error', role: 'alert' });

// Navigation ----------------------------------------------------------------------

const links = [...document.querySelectorAll('nav a')];

function showSection() {
  const current = links.find((link) => link.hash === location.hash) ?? links[0];
  for (const link of links) {
    if (link === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    $(link.hash.slice(1)).hidden = link !== current;
  }
}
addEventListener('hashchange', showSection);
showSection();

// Today -----------------------------------------------------------------------------

function today({ day, limits }) {
  const score = focusScore(day);
  const focus = sum(day.focus);
  const sites = Object.entries(day.sites)
    .filter(([, seconds]) => seconds >= 60)
    .sort(([, a], [, b]) => b - a)
    .slice(0, TOP_SITES);
  const stones = sum(day.focus.map(stonesIn));
  return [
    h('h2', {}, 'Today'),
    score === null
      ? h('p', {}, 'Your focus score appears after 5 minutes of browsing. Start a session from the Breakwater button in the toolbar.')
      : h('div', { class: 'score' }, h('strong', {}, String(score)),
        h('p', {}, 'Focus score: the share of your browsing today that was away from your blocked sites, out of 100.')),
    h('div', { class: 'group' },
      h('h3', {}, `${formatDuration(focus)} focused, ${stones} ${stones === 1 ? 'stone' : 'stones'} laid`),
      hourChart(day),
      h('div', { class: 'key soft' },
        h('span', {}, h('i'), `Focus, one stone per ${STONE_MINUTES} minutes`),
        h('span', { class: 'drift' }, h('i'), 'Time on distracting sites'))),
    day.sessions.length > 0 && h('div', { class: 'group' }, h('h3', {}, 'Sessions'),
      h('ul', { class: 'rows' }, day.sessions.map(({ intention, start, end, completed }) => h('li', {},
        h('span', { class: 'name' }, intention),
        h('span', { class: 'soft' }, `${clockTime(start)} to ${clockTime(end)}${completed ? '' : ', ended early'}`))))),
    sites.length > 0 && h('div', { class: 'group' }, h('h3', {}, 'Where your time went'),
      h('ul', { class: 'rows' }, sites.map(([host, seconds]) => h('li', {},
        h('span', { class: 'name' }, host), h('span', {}, formatDuration(seconds)))))),
    Object.keys(limits).length > 0 && h('div', { class: 'group' }, h('h3', {}, 'Daily limits'),
      h('ul', { class: 'rows' }, Object.entries(limits).map(([domain, minutes]) => h('li', {},
        h('span', { class: 'name' }, domain),
        h('span', {}, `${formatDuration(secondsOn(day, domain))} of ${minutes} min`))))),
    day.passes.length > 0 && h('div', { class: 'group' }, h('h3', {}, 'Visits to blocked sites'),
      h('ul', { class: 'rows' }, day.passes.map(({ host, reason, at }) => h('li', {},
        h('span', { class: 'name' }, host), h('span', {}, reason), h('span', { class: 'soft' }, clockTime(at)))))),
    h('p', { class: 'soft' }, `Breakwater stopped ${day.blocked} ${day.blocked === 1 ? 'visit' : 'visits'} to blocked sites today. `
      + 'Your history stays on this computer.'),
    clearHistory(),
  ];
}

function clearHistory() {
  const output = alertLine();
  const button = h('button', {
    onclick() {
      if (button.dataset.armed) attempt(output, 'clearHistory');
      button.dataset.armed = 'yes';
      button.textContent = "Delete everything? This can't be undone";
    },
  }, 'Delete history');
  return h('div', {}, button, output);
}

// Feeds -----------------------------------------------------------------------------

function feeds({ settings, frozen }) {
  const output = alertLine();
  const save = (patch) => attempt(output, 'updateSettings', patch);
  return [
    h('h2', {}, 'Feeds'),
    h('dl', { class: 'modes' }, MODES.map((mode) => [h('dt', {}, MODE_TEXT[mode].name), h('dd', {}, MODE_TEXT[mode].hint)])),
    h('div', { class: 'group' }, FEED_SITES.map((site) => h('div', { class: 'feed' },
      h('h3', {}, SITE_NAMES[site]),
      choices({
        name: `mode-${site}`, label: `${SITE_NAMES[site]} feeds`, value: settings.feedModes[site], disabled: frozen,
        options: MODES.map((value) => ({ value, ...MODE_TEXT[value] })),
        onchange: (mode) => save({ feedModes: { ...settings.feedModes, [site]: mode } }),
      })))),
    h('label', { class: 'check' },
      h('input', {
        type: 'checkbox', checked: settings.strictInSessions, disabled: frozen,
        onchange: (event) => save({ strictInSessions: event.target.checked }),
      }), 'Use at least Strict on every site during a session'),
    output,
  ];
}

// Blocked sites ------------------------------------------------------------------------

function sites({ settings, frozen }) {
  return [
    h('h2', {}, 'Blocked sites'),
    siteList({
      title: 'Blocked in sessions', key: 'blockList', domains: settings.blockList, frozen,
      empty: 'Nothing is blocked yet. Add the site that pulls you in most.',
    }),
    siteList({
      title: 'Allowed in "Allow only my list" sessions', key: 'allowList', domains: settings.allowList, frozen,
      empty: 'No sites yet. Add the ones you work with to use these sessions.',
    }),
    limitList(settings.limits, frozen),
  ];
}

function siteList({ title, key, domains, empty, frozen }) {
  const output = alertLine();
  const save = (next) => attempt(output, 'updateSettings', { [key]: next });
  const input = h('input', { type: 'text', placeholder: 'reddit.com', 'aria-label': `Add a site: ${title}`, disabled: frozen });
  return h('div', { class: 'group' }, h('h3', {}, title),
    domains.length
      ? h('ul', { class: 'rows' }, domains.map((domain) => h('li', {}, h('span', { class: 'name' }, domain),
        h('button', {
          disabled: frozen, 'aria-label': `Remove ${domain}`,
          onclick: () => save(domains.filter((other) => other !== domain)),
        }, 'Remove'))))
      : h('p', { class: 'soft' }, empty),
    h('form', {
      class: 'add',
      onsubmit(event) {
        event.preventDefault();
        save([...domains, input.value]);
      },
    }, input, h('button', { disabled: frozen }, 'Add site'), output));
}

function limitList(limits, frozen) {
  const output = alertLine();
  const save = (next) => attempt(output, 'updateSettings', { limits: next });
  const site = h('input', { type: 'text', placeholder: 'youtube.com', 'aria-label': 'Site to limit', disabled: frozen });
  const minutes = h('input', { type: 'number', min: 1, max: 1440, value: '30', 'aria-label': 'Minutes a day', disabled: frozen });
  return h('div', { class: 'group' }, h('h3', {}, 'Daily limits'),
    h('p', { class: 'soft' }, "Once you reach a limit, the site is blocked until midnight and the limit can't be raised that day."),
    h('ul', { class: 'rows' }, Object.entries(limits).map(([domain, value]) => h('li', {},
      h('span', { class: 'name' }, domain), h('span', {}, `${value} min a day`),
      h('button', {
        disabled: frozen, 'aria-label': `Remove the limit for ${domain}`,
        onclick: () => save(Object.fromEntries(Object.entries(limits).filter(([other]) => other !== domain))),
      }, 'Remove')))),
    h('form', {
      class: 'add',
      onsubmit(event) {
        event.preventDefault();
        // The cleaned name replaces an existing limit for the same site instead of adding a second one.
        save({ ...limits, [normalizeDomain(site.value) ?? site.value]: Number(minutes.value) });
      },
    }, site, minutes, 'minutes a day', h('button', { disabled: frozen }, 'Set limit'), output));
}

// Schedule --------------------------------------------------------------------------------

function schedule({ settings, frozen }) {
  const output = alertLine();
  const { schedules } = settings;
  return [
    h('h2', {}, 'Schedule'),
    schedules.length
      ? h('ul', { class: 'rows' }, schedules.map((item) => h('li', {},
        h('span', { class: 'name' }, item.name),
        h('span', {}, `${item.days.map((day) => WEEKDAYS[day]).join(', ')}, ${item.start} to ${item.end}`),
        h('span', { class: 'soft' }, DIFFICULTY_TEXT[item.difficulty].name),
        h('button', {
          disabled: frozen, 'aria-label': `Remove ${item.name}`,
          onclick: () => attempt(output, 'updateSettings', { schedules: schedules.filter(({ id }) => id !== item.id) }),
        }, 'Remove'))))
      : h('p', { class: 'soft' }, 'No schedules yet. Add one and the session starts by itself.'),
    scheduleForm(schedules, frozen, output),
  ];
}

function scheduleForm(schedules, frozen, output) {
  const draft = { difficulty: 'easy', scope: 'block' };
  const name = h('input', { type: 'text', maxLength: 60, placeholder: 'Deep work', 'aria-label': 'Name', disabled: frozen });
  const start = h('input', { type: 'time', value: '09:00', 'aria-label': 'Start', disabled: frozen });
  const end = h('input', { type: 'time', value: '11:00', 'aria-label': 'End', disabled: frozen });
  const days = h('fieldset', { class: 'choices', 'aria-label': 'Days', disabled: frozen }, WEEKDAYS.map((day, index) => h('label', {},
    h('input', { type: 'checkbox', value: String(index), checked: index > 0 && index < 6, disabled: frozen }), h('span', {}, day))));
  return h('form', {
    class: 'schedule-form',
    onsubmit(event) {
      event.preventDefault();
      const chosen = [...days.querySelectorAll('input:checked')].map(({ value }) => Number(value));
      attempt(output, 'updateSettings', {
        schedules: [...schedules, {
          ...draft, id: crypto.randomUUID(), name: name.value, days: chosen, start: start.value, end: end.value,
        }],
      });
    },
  },
  h('h3', {}, 'New schedule'), name, days,
  h('div', { class: 'times' }, start, 'to', end),
  choices({
    name: 'schedule-difficulty', label: 'How hard it is to end early', options: difficultyOptions, value: draft.difficulty,
    disabled: frozen, onchange: (value) => { draft.difficulty = value; },
  }),
  choices({
    name: 'schedule-scope', label: 'Which sites are blocked', options: scopeOptions, value: draft.scope,
    disabled: frozen, onchange: (value) => { draft.scope = value; },
  }),
  output,
  h('button', { class: 'primary', disabled: frozen }, 'Add schedule'));
}

// Parked thoughts ------------------------------------------------------------------------------

function thoughts(items) {
  const output = alertLine();
  return [
    h('h2', {}, 'Parked thoughts'),
    h('p', { class: 'soft' }, 'Things that came up while you were focusing. Deal with them after.'),
    items.length > 0 && h('ul', { class: 'rows' }, items.map(({ id, text }) => h('li', {},
      h('span', { class: 'name' }, text),
      h('button', { 'aria-label': `Done: ${text}`, onclick: () => attempt(output, 'removeThought', { id }) }, 'Done')))),
    thoughtForm(),
    output,
  ];
}

const drawToday = region($('today'), today);
const drawFeeds = region($('feeds'), feeds);
const drawSites = region($('sites'), sites);
const drawSchedule = region($('schedule'), schedule);
const drawThoughts = region($('thoughts'), thoughts);

await watchState((state) => {
  const now = Date.now();
  const session = freezingSession(state, now);
  $('frozen').hidden = !session;
  if (session) $('frozen').textContent = `Settings can't change until "${session.intention}" ends at ${clockTime(session.end)}.`;

  const view = { settings: state.settings, frozen: Boolean(session) };
  drawToday({ day: getDay(state.days, now), limits: state.settings.limits });
  drawFeeds(view);
  drawSites(view);
  drawSchedule(view);
  drawThoughts(state.thoughts);
});
