import { clockTime, freezingSession } from '../lib/engine.js';
import { GOOD_DAY_MINUTES, REST_DAYS, goodDays, lightOf, nextMilestone, recentDays } from '../lib/bond.js';
import { MAX_THINGS } from '../lib/defaults.js';
import { GROUPS } from '../lib/groups.js';
import { focusScore, getDay, secondsOn, sum } from '../lib/history.js';
import { PRIVACY_URL, REPORT_URL } from '../lib/links.js';
import { normalizeDomain } from '../lib/sites.js';
import {
  DIFFICULTY_TEXT, attempt, choices, difficultyOptions, formatDuration, h, modeOptions, region,
  scopeOptions, thoughtForm, watchState,
} from './shared.js';
import { dayDisc, eclipse } from './art.js';
import { hourChart } from './chart.js';

const { SITES, matchesOf } = globalThis.SihiSites;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TOP_SITES = 8;
const CALENDAR_DAYS = 28;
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
$('report').href = REPORT_URL;
addEventListener('hashchange', showSection);
showSection();

// Today -----------------------------------------------------------------------------

function today({ day, recent, limits, tracking, good, focusSeconds }) {
  const score = focusScore(day);
  const focus = sum(day.focus);
  const sites = Object.entries(day.sites)
    .filter(([, seconds]) => seconds >= 60)
    .sort(([, a], [, b]) => b - a)
    .slice(0, TOP_SITES);
  const given = Object.entries(day.given ?? {}).filter(([, seconds]) => seconds >= 60).sort(([, a], [, b]) => b - a);
  const next = nextMilestone(focusSeconds);
  return [
    h('div', { class: 'hero' }, eclipse({ width: 820, height: 300, x: 0.77, y: 0.5, radius: 88, light: lightOf(day) }),
      h('div', {},
        h('h2', {}, focus >= 60 ? `${formatDuration(focus)} for what matters` : 'Today is still yours'),
        given.length
          ? h('ul', {}, given.map(([name, seconds]) => h('li', { class: 'thing' }, h('span', {}, name), h('span', { class: 'soft' }, formatDuration(seconds)))))
          : h('p', { class: 'soft' }, 'Start a session from the Sihi button in the toolbar, and the light comes back as you go.'))),
    h('div', { class: 'facts' },
      h('div', {}, h('strong', {}, `${good} good ${good === 1 ? 'day' : 'days'}`),
        h('p', { class: 'soft' }, `A good day is ${GOOD_DAY_MINUTES} minutes. Up to ${REST_DAYS} days of rest in a row don't break the count.`)),
      h('div', {}, h('strong', {}, formatDuration(focusSeconds)),
        h('p', { class: 'soft' }, next ? `Given so far. ${formatDuration(next.left)} until hour ${next.hours}.` : 'Given so far.')),
      h('div', {}, h('strong', {}, score === null ? 'No score yet' : `${score} of 100`),
        h('p', { class: 'soft' }, tracking
          ? `Focus score: the share of today's browsing that was away from your blocked sites.${score === null ? ' It starts after 5 minutes.' : ''}`
          : ['Focus score needs site timing. ', h('a', { href: '#data' }, 'Turn it on')]))),
    h('div', { class: 'group' }, h('h3', {}, 'The last four weeks'),
      h('ul', { class: 'days' }, recent.map(({ at, light, seconds }) => {
        const text = `${new Date(at).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}: ${formatDuration(seconds)}`;
        return h('li', { title: text, 'aria-label': text }, dayDisc(light));
      }))),
    h('div', { class: 'group' },
      h('h3', {}, 'By hour'),
      hourChart(day),
      h('div', { class: 'key soft' },
        h('span', {}, h('i'), 'Focus'),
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
    h('p', { class: 'soft' }, `Sihi stopped ${day.blocked} ${day.blocked === 1 ? 'visit' : 'visits'} to blocked sites today.`),
  ];
}

// What matters -----------------------------------------------------------------------

function things({ settings, frozen, given }) {
  const output = alertLine();
  const names = settings.things ?? [];
  const totals = Object.entries(given).filter(([, seconds]) => seconds >= 60).sort(([, a], [, b]) => b - a);
  return [
    h('h2', {}, 'What matters'),
    h('p', { class: 'soft' }, 'What do you want more time for? These are one click away whenever a feed is about to start.'),
    h('form', {
      class: 'things',
      async onsubmit(event) {
        event.preventDefault();
        await attempt(output, 'updateSettings', { things: new FormData(event.target).getAll('thing') });
      },
    },
    Array.from({ length: MAX_THINGS }, (_, index) => h('input', {
      type: 'text', name: 'thing', maxLength: 40, value: names[index] ?? '', disabled: frozen, 'aria-label': `Thing ${index + 1}`,
    })),
    h('button', { class: 'primary', disabled: frozen }, 'Save'), output),
    totals.length > 0 && h('div', { class: 'group' }, h('h3', {}, 'All the time you have given'),
      h('ul', { class: 'rows' }, totals.map(([name, seconds]) => h('li', {}, h('span', { class: 'name' }, name), h('span', {}, formatDuration(seconds)))))),
  ];
}

// Feeds -----------------------------------------------------------------------------

function feeds({ settings, frozen }) {
  const output = alertLine();
  const save = (patch) => attempt(output, 'updateSettings', patch);

  /** Chrome asks the person before Sihi may run on a new site, and only a click may open that prompt. */
  async function setMode(site, mode) {
    const origins = matchesOf(site);
    if (mode !== 'off' && !site.included && !await chrome.permissions.request({ origins })) {
      drawFeeds.reset();
      return;
    }
    const saved = await save({ feedModes: { ...settings.feedModes, [site.id]: mode } });
    if (saved && mode === 'off' && !site.included) {
      // Nothing breaks if Chrome keeps the permission; Sihi no longer runs there either way.
      await chrome.permissions.remove({ origins }).catch(() => {});
    }
  }

  return [
    h('h2', {}, 'Feeds'),
    h('p', { class: 'soft' }, 'Choose where you\'re asked "What did you come for?" before the feed. Chrome will check with you the first time you add a site.'),
    h('div', {}, SITES.map((site) => h('div', { class: 'feed' },
      h('h3', {}, site.name),
      choices({
        name: `mode-${site.id}`, label: `${site.name} feed`, value: settings.feedModes[site.id], disabled: frozen,
        options: modeOptions(site), onchange: (mode) => setMode(site, mode),
      })))),
    h('p', { class: 'soft' }, 'Calm keeps the feed and removes the extras: Shorts and autoplay on YouTube, trends on X. '
      + 'Instagram and Facebook have banned people for using tools that change their feeds, so Sihi leaves them off until you decide.'),
    h('label', { class: 'check' },
      h('input', {
        type: 'checkbox', checked: settings.askInSessions, disabled: frozen,
        onchange: (event) => save({ askInSessions: event.target.checked }),
      }), 'During a session, ask on Calm sites too'),
    output,
  ];
}

// Blocked sites ------------------------------------------------------------------------

function sites({ settings, frozen }) {
  return [
    h('h2', {}, 'Blocked sites'),
    groups(settings, frozen),
    siteList({
      title: 'Blocked in sessions', key: 'blockList', domains: settings.blockList, frozen,
      empty: 'Nothing is blocked yet. Add the site that pulls you in most.',
    }),
    siteList({
      title: 'Allowed in "Allow only my list" sessions', key: 'allowList', domains: settings.allowList, frozen,
      empty: 'No sites yet. Add the ones you work with to use these sessions.',
    }),
    limitList(settings, frozen),
  ];
}

function groups({ blockList }, frozen) {
  const output = alertLine();
  return h('div', { class: 'group' }, h('h3', {}, 'Block a whole kind'),
    h('fieldset', { class: 'choices', 'aria-label': 'Groups of sites', disabled: frozen }, GROUPS.map(({ name, domains }) => h('label', { title: domains.join(', ') },
      h('input', {
        type: 'checkbox', disabled: frozen, checked: domains.every((domain) => blockList.includes(domain)),
        onchange: ({ target }) => attempt(output, 'updateSettings', {
          blockList: target.checked ? [...blockList, ...domains] : blockList.filter((domain) => !domains.includes(domain)),
        }),
      }), h('span', {}, name)))), output);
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

function limitList({ limits, tracking }, frozen) {
  const output = alertLine();
  const save = (next) => attempt(output, 'updateSettings', { limits: next });
  const site = h('input', { type: 'text', placeholder: 'youtube.com', 'aria-label': 'Site to limit', disabled: frozen });
  const minutes = h('input', { type: 'number', min: 1, max: 1440, value: '30', 'aria-label': 'Minutes a day', disabled: frozen });
  return h('div', { class: 'group' }, h('h3', {}, 'Daily limits'),
    !tracking && h('p', {}, 'Limits need site timing. ', h('a', { href: '#data' }, 'Turn it on under Your data.')),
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

// Your data --------------------------------------------------------------------------------------

function yourData({ settings, frozen }) {
  const output = alertLine();
  return [
    h('h2', {}, 'Your data'),
    h('label', { class: 'check' },
      h('input', {
        type: 'checkbox', checked: settings.tracking, disabled: frozen,
        async onchange({ target }) {
          // A refusal leaves the setting as it was, so the box must go back too.
          if (!await attempt(output, 'updateSettings', { tracking: target.checked })) target.checked = settings.tracking;
        },
      }), 'Time the sites I visit, for my focus score and daily limits'),
    h('p', {}, 'Sihi keeps the site name and the seconds, such as "reddit.com, 240". Never the page. '
      + 'It also keeps your sessions, your parked thoughts and the reasons you write for visiting blocked sites. '
      + 'All of it stays on this computer. History is dropped after 90 days of use.'),
    h('p', {}, h('a', { href: PRIVACY_URL, target: '_blank', rel: 'noreferrer' }, 'Read the privacy policy')),
    h('div', { class: 'group' }, h('h3', {}, 'Start over'),
      h('p', { class: 'soft' }, 'Deletes your history, thoughts, lists and settings.'), deleteButton(output), output),
  ];
}

function deleteButton(output) {
  let armed = false;
  const button = h('button', {
    onclick() {
      if (armed) attempt(output, 'deleteEverything');
      armed = !armed;
      button.textContent = armed ? "Delete it all? This can't be undone" : 'Delete everything';
    },
  }, 'Delete everything');
  return h('div', {}, button);
}

const drawToday = region($('today'), today);
const drawThings = region($('things'), things);
const drawFeeds = region($('feeds'), feeds);
const drawSites = region($('sites'), sites);
const drawSchedule = region($('schedule'), schedule);
const drawThoughts = region($('thoughts'), thoughts);
const drawData = region($('data'), yourData);

await watchState((state) => {
  const now = Date.now();
  const session = freezingSession(state, now);
  $('frozen').hidden = !session;
  if (session) $('frozen').textContent = `Settings can't change until "${session.intention}" ends at ${clockTime(session.end)}.`;

  const view = { settings: state.settings, frozen: Boolean(session) };
  drawToday({
    day: getDay(state.days, now), recent: recentDays(state.days, now, CALENDAR_DAYS), limits: state.settings.limits, tracking: state.settings.tracking, good: goodDays(state.days, now), focusSeconds: state.focusSeconds,
  });
  drawThings({ ...view, given: state.given });
  drawFeeds(view);
  drawSites(view);
  drawSchedule(view);
  drawThoughts(state.thoughts);
  drawData(view);
});
