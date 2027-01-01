/** The day by hour: focus as stacked fireflies, time on distracting sites beside them. */
import { FIREFLY_MINUTES, formatDuration } from './shared.js';
import { svg } from './art.js';

const WIDTH = 760;
const TOP = 10;
const BASE = 190;
const LEFT = 44;
const HOUR_WIDTH = (WIDTH - LEFT) / 24;
const MINUTE_HEIGHT = (BASE - TOP) / 60;
const BAR_WIDTH = HOUR_WIDTH / 2 - 2;

/** Whole fireflies lit in an hour. The dashboard totals these, so its count matches the drawing. */
export const lightsIn = (seconds) => Math.floor(seconds / 60 / FIREFLY_MINUTES);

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
  const lights = lightsIn(focusSeconds);
  const lightHeight = FIREFLY_MINUTES * MINUTE_HEIGHT;
  const driftHeight = Math.min(60, driftSeconds / 60) * MINUTE_HEIGHT;
  return svg('g', {},
    svg('title', {}, `${hourLabel(hour)}: ${formatDuration(focusSeconds)} focused, ${formatDuration(driftSeconds)} distracted`),
    // An invisible full-height target, so short bars are still easy to hover.
    svg('rect', { x, y: TOP, width: HOUR_WIDTH, height: BASE - TOP, fill: 'transparent' }),
    ...Array.from({ length: lights }, (_, index) => svg('circle', {
      class: 'light', cx: x + BAR_WIDTH / 2, cy: BASE - (index + 0.5) * lightHeight, r: lightHeight / 2 - 1,
    })),
    ...(driftHeight >= 1 ? [svg('rect', {
      class: 'drift', x: x + BAR_WIDTH + 2, y: BASE - driftHeight, width: BAR_WIDTH, height: driftHeight,
    })] : []));
}

function describe(focus, drift) {
  const hours = focus
    .map((seconds, hour) => ({ hour, seconds, lost: drift[hour] }))
    .filter(({ seconds, lost }) => seconds >= 60 || lost >= 60)
    .map(({ hour, seconds, lost }) => `${hourLabel(hour)} ${formatDuration(seconds)} focused, ${formatDuration(lost)} distracted`);
  return hours.length ? `Your day by hour. ${hours.join('; ')}` : 'Your day by hour. Nothing recorded yet.';
}
