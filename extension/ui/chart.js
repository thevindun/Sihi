/** The day by hour: focus as stacked stones, time on distracting sites as water beside them. */
import { STONE_MINUTES, formatDuration } from './shared.js';

const WIDTH = 760;
const TOP = 10;
const BASE = 190;
const LEFT = 44;
const HOUR_WIDTH = (WIDTH - LEFT) / 24;
const MINUTE_HEIGHT = (BASE - TOP) / 60;
const BAR_WIDTH = HOUR_WIDTH / 2 - 2;

function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Whole stones laid in an hour. The dashboard totals these, so its count matches the drawing. */
export const stonesIn = (seconds) => Math.floor(seconds / 60 / STONE_MINUTES);

const hourLabel = (hour) => new Date(2000, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric' });

export function hourChart({ focus, drift }) {
  return svg('svg', { class: 'chart', viewBox: `0 0 ${WIDTH} ${BASE + 26}`, role: 'img', 'aria-label': describe(focus, drift) },
    ...[30, 60].flatMap((minutes) => {
      const y = BASE - minutes * MINUTE_HEIGHT;
      return [
        svg('line', { class: 'grid', x1: LEFT, x2: WIDTH, y1: y, y2: y }),
        svg('text', { x: 0, y: y + 4 }, `${minutes} min`),
      ];
    }),
    ...focus.map((seconds, hour) => hourGroup(hour, seconds, drift[hour])),
    svg('line', { class: 'base', x1: LEFT, x2: WIDTH, y1: BASE, y2: BASE }),
    ...[0, 6, 12, 18].map((hour) => svg('text', { x: LEFT + hour * HOUR_WIDTH, y: BASE + 20 }, hourLabel(hour))));
}

function hourGroup(hour, focusSeconds, driftSeconds) {
  const x = LEFT + hour * HOUR_WIDTH + 1;
  const stones = stonesIn(focusSeconds);
  const stoneHeight = STONE_MINUTES * MINUTE_HEIGHT;
  const waterHeight = Math.min(60, driftSeconds / 60) * MINUTE_HEIGHT;
  return svg('g', {},
    svg('title', {}, `${hourLabel(hour)}: ${formatDuration(focusSeconds)} focused, ${formatDuration(driftSeconds)} distracted`),
    // An invisible full-height target, so short bars are still easy to hover.
    svg('rect', { x, y: TOP, width: HOUR_WIDTH, height: BASE - TOP, fill: 'transparent' }),
    ...Array.from({ length: stones }, (_, index) => svg('rect', {
      class: 'stone-mark', x, y: BASE - (index + 1) * stoneHeight + 1, width: BAR_WIDTH, height: stoneHeight - 2, rx: 3,
    })),
    ...(waterHeight >= 1 ? [svg('rect', {
      class: 'drift', x: x + BAR_WIDTH + 2, y: BASE - waterHeight, width: BAR_WIDTH, height: waterHeight,
    })] : []));
}

function describe(focus, drift) {
  const hours = focus
    .map((seconds, hour) => ({ hour, seconds, lost: drift[hour] }))
    .filter(({ seconds, lost }) => seconds >= 60 || lost >= 60)
    .map(({ hour, seconds, lost }) => `${hourLabel(hour)} ${formatDuration(seconds)} focused, ${formatDuration(lost)} distracted`);
  return hours.length ? `Your day by hour. ${hours.join('; ')}` : 'Your day by hour. Nothing recorded yet.';
}
