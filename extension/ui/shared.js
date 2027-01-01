/** Small helpers shared by the popup, the dashboard and the blocked page. */
import { DEFAULT_STATE, DIFFICULTIES } from '../lib/defaults.js';
import { forest } from './art.js';
import '../content/sites.js';

export const FIREFLY_MINUTES = 5;

export const DIFFICULTY_TEXT = {
  easy: { name: 'Easy', hint: 'End it whenever you like.' },
  steady: { name: 'Steady', hint: 'Ending early takes a one minute wait.' },
  locked: { name: 'Locked', hint: "You can't end it early." },
};

export const MODE_TEXT = {
  off: { name: 'Off', hint: 'Sihi leaves the site alone.' },
  calm: { name: 'Calm', hint: 'The feed stays, without the extras.' },
  ask: { name: 'Ask me', hint: 'Sihi asks what you came for instead of showing the feed.' },
};

/** Sites with nothing extra to remove only need Off and Ask. */
export const modeOptions = (site) => Object.entries(MODE_TEXT)
  .filter(([value]) => value !== 'calm' || site.calm)
  .map(([value, { name, hint }]) => ({ value, name, hint: value === 'calm' ? site.calm : hint }));

/** Builds an element. Text always goes in as text, never as HTML. */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (name === 'class') element.className = value;
    else if (name in element && !name.startsWith('aria')) element[name] = value;
    else element.setAttribute(name, value);
  }
  element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

export const loadState = () => chrome.storage.local.get(structuredClone(DEFAULT_STATE));

/** Asks the service worker to do something. Throws with a message meant for the person. */
export async function send(action, payload) {
  const reply = await chrome.runtime.sendMessage({ action, payload });
  if (!reply?.ok) throw new Error(reply?.message ?? 'Sihi is not responding. Reload the extension.');
}

/** Runs an action and shows any refusal in `output`. Returns whether it worked. */
export async function attempt(output, action, payload) {
  output.textContent = '';
  try {
    await send(action, payload);
    return true;
  } catch (error) {
    output.textContent = error.message;
    return false;
  }
}

/** Calls `render` with the state now and after every change. */
export async function watchState(render) {
  const update = async () => render(await loadState());
  chrome.storage.local.onChanged.addListener(update);
  await update();
  await send('sync').catch(() => {});
}

/**
 * Redraws a region only when the data it shows has changed, so the regular
 * time updates never wipe out something the person is typing.
 */
export function region(element, draw) {
  let shown;
  let latest;
  function render(data) {
    const key = JSON.stringify(data) ?? '';
    if (key === shown) return;
    shown = key;
    latest = data;
    element.replaceChildren(...[draw(data)].flat().filter(Boolean));
  }
  /** Draws the same data again, to undo a choice that didn't go through. */
  render.reset = () => {
    shown = undefined;
    render(latest);
  };
  return render;
}

export function choices({ name, label, options, value, disabled, onchange }) {
  return h('fieldset', { class: 'choices', disabled, 'aria-label': label }, options.map((option) => h('label', { title: option.hint },
    h('input', {
      type: 'radio', name, value: option.value, checked: option.value === value, disabled,
      onchange: () => onchange?.(option.value),
    }),
    h('span', {}, option.name),
  )));
}

export const difficultyOptions = DIFFICULTIES.map((value) => ({ value, ...DIFFICULTY_TEXT[value] }));
export const scopeOptions = [
  { value: 'block', name: 'Block my list' },
  { value: 'allow', name: 'Allow only my list' },
];

/** The forest for a session: one firefly for every five minutes. */
export function sessionForest({ start, end }, options) {
  const step = FIREFLY_MINUTES * 60_000;
  return forest({ ...options, count: Math.ceil((end - start) / step), lit: Math.floor((Date.now() - start) / step) });
}

export function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** "24:59", or "1:24:59" past an hour. */
export function formatCountdown(milliseconds) {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const pad = (number) => String(number).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours ? `${hours}:${pad(minutes)}:${pad(total % 60)}` : `${minutes}:${pad(total % 60)}`;
}

/** Text that counts down to `end`. Stops by itself once it leaves the page. */
export function countdown(end, onDone) {
  const element = h('span', { role: 'timer' }, formatCountdown(end - Date.now()));
  const timer = setInterval(() => {
    const left = end - Date.now();
    element.textContent = formatCountdown(left);
    if (left <= 0 || !element.isConnected) clearInterval(timer);
    if (left <= 0 && element.isConnected) onDone?.();
  }, 500);
  return element;
}

export function thoughtForm() {
  const output = h('p', { class: 'error', role: 'alert' });
  const input = h('input', { name: 'thought', maxLength: 500, placeholder: 'Park a thought for later', 'aria-label': 'Park a thought for later' });
  return h('form', {
    class: 'thought',
    async onsubmit(event) {
      event.preventDefault();
      if (await attempt(output, 'addThought', { text: input.value })) {
        input.value = '';
        input.placeholder = 'Got it. I will remember.';
      }
    },
  }, input, h('button', {}, 'Park'), output);
}
