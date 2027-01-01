/**
 * The eclipse. Distraction covers the light; focus uncovers it.
 * `light` runs from 0 (covered) to 1 (clear), and always stands for something the person really did.
 */
const SUN = [['0', '#ffffff'], ['0.42', '#fff4d8'], ['0.74', '#ffcf85'], ['0.93', '#ff9d4d'], ['1', '#f4732c']];
const LIT_SIDE = { x: 0.83, y: 0.56 }; // The direction the light comes back from: lower right.

export function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

let drawings = 0; // Gradients are found by id, and one page can hold many drawings.

const stops = (list) => list.map(([offset, colour, opacity = 1]) => svg('stop', { offset, 'stop-color': colour, 'stop-opacity': opacity }));

/** One disc at a given phase, centred on 0,0. Small ones skip the glow. */
function disc(radius, light, { glow = true, burst = false } = {}) {
  drawings += 1;
  const id = (name) => `${name}-${drawings}`;
  const url = (name) => `url(#${id(name)})`;
  const [dx, dy] = [LIT_SIDE.x * radius, LIT_SIDE.y * radius];
  const slide = light * 2.05;

  const group = svg('g', { class: 'eclipse' }, svg('defs', {},
    svg('radialGradient', { id: id('sun'), cx: 0.5 + LIT_SIDE.x * 0.16, cy: 0.5 + LIT_SIDE.y * 0.16, r: 0.62 }, ...stops(SUN)),
    svg('radialGradient', { id: id('halo') }, ...stops([['0.2', '#ffc07a', 0.5], ['0.36', '#ff9c4a', 0.2], ['0.62', '#ff7a30', 0.06], ['1', '#ff7a30', 0]])),
    svg('linearGradient', { id: id('rim'), x1: 0.1, y1: 0.2, x2: 0.92, y2: 0.8 }, ...stops([['0', '#9db7ff', 0.16], ['0.5', '#ffffff', 0.14], ['1', '#fff3da', 0.95]])),
    svg('clipPath', { id: id('clip') }, svg('circle', { r: radius })),
    svg('filter', { id: id('soft'), x: '-20%', y: '-20%', width: '140%', height: '140%' }, svg('feGaussianBlur', { stdDeviation: radius * 0.035 }))));

  if (glow) {
    const reach = 1 - light;
    group.append(svg('circle', { class: 'halo', cx: dx * 0.5 * reach, cy: dy * 0.5 * reach, r: radius * 3.2, fill: url('halo'), opacity: 0.35 + light * 0.65 }));
  }
  group.append(svg('g', { 'clip-path': url('clip') },
    svg('circle', { r: radius, fill: url('sun') }),
    svg('circle', { cx: -dx * slide, cy: -dy * slide, r: radius * 1.01, fill: '#07080b', filter: url('soft') })));
  group.append(svg('circle', { r: radius, fill: 'none', stroke: url('rim'), 'stroke-width': Math.max(0.75, radius * 0.014) }));
  if (burst) group.append(flare(dx, dy, radius, id('flare')));
  return group;
}

/** The flash as the light breaks through, like the last second of a real eclipse. */
function flare(x, y, radius, id) {
  return svg('g', { class: 'flare', transform: `translate(${x} ${y})` },
    svg('defs', {}, svg('radialGradient', { id }, ...stops([['0', '#ffffff'], ['0.16', '#fff1cf', 0.85], ['0.5', '#ffb765', 0.22], ['1', '#ff8a3c', 0]]))),
    svg('ellipse', { rx: radius * 3.4, ry: radius * 0.035, fill: `url(#${id})` }),
    svg('circle', { r: radius * 0.62, fill: `url(#${id})` }));
}

export function eclipse({ width = 372, height = 190, x = 0.5, y = 0.5, radius = 58, light = 0, burst = false, label }) {
  return svg('svg', { class: 'scene', viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': label ?? `${Math.round(light * 100)} percent of the light is back.` },
    svg('g', { transform: `translate(${width * x} ${height * y})` }, disc(radius, Math.min(1, Math.max(0, light)), { burst })));
}

/** A small disc for one day in the calendar. */
export const dayDisc = (light) => svg('svg', { viewBox: '-22 -22 44 44', 'aria-hidden': 'true' }, disc(19, light, { glow: false }));

/** First light over the edge of a world, seen from above. Brighter on days with more focus. */
export function horizon({ width = 1400, height = 800, light = 0 }) {
  const radius = width * 1.15;
  const top = height * 0.66;
  const strength = 0.45 + light * 0.55;
  return svg('svg', { class: 'scene', viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
    svg('defs', {},
      svg('radialGradient', { id: 'dawn' }, ...stops([['0', '#fff0cf', 0.9], ['0.16', '#ffc37a', 0.5], ['0.42', '#ff8b3d', 0.16], ['1', '#ff6a1f', 0]])),
      svg('linearGradient', { id: 'edge' }, ...stops([['0.08', '#8fb0ff', 0], ['0.3', '#9fbcff', 0.5], ['0.46', '#fff6e2'], ['0.54', '#fff6e2'], ['0.7', '#9fbcff', 0.5], ['0.92', '#8fb0ff', 0]])),
      svg('linearGradient', { id: 'ground', x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops([['0', '#15120f'], ['0.05', '#0a0b0e'], ['0.2', '#07080b']]))),
    svg('ellipse', { class: 'halo', cx: width / 2, cy: top, rx: width * 0.46, ry: height * 0.44, fill: 'url(#dawn)', opacity: strength }),
    svg('circle', { cx: width / 2, cy: top + radius, r: radius, fill: 'url(#ground)' }),
    svg('circle', { cx: width / 2, cy: top + radius, r: radius, fill: 'none', stroke: 'url(#edge)', 'stroke-width': 2.5, opacity: strength }),
    svg('ellipse', { cx: width / 2, cy: top + 1, rx: width * 0.2, ry: 5, fill: 'url(#dawn)' }));
}
