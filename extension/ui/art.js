/** Sihi the loris, the night forest, and the fireflies. Everything is drawn here, so there are no image files to load. */

export const COLOURS = {
  night: '#0d3b34', canopy: '#155549', shade: '#082822', leaf: '#1f7a62', bark: '#6a3d2a', barkLight: '#855038',
  fur: '#d9854a', furDark: '#b9662f', cream: '#fff1d6', patch: '#57291d', amber: '#ffb21f', pupil: '#1c0f0b',
  nose: '#ff8f86', glow: '#ffe37a', moon: '#ffedb8', orchid: '#ff8fb4',
};
const C = COLOURS;

export function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Repeatable randomness, so the forest looks the same every time it is redrawn. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// The loris -----------------------------------------------------------------------

const EYES = [[66, 102], [134, 102]];

/** Open eyes look at you, or wherever `look` points, from -1 to 1 each way. */
function openEyes([dx, dy], wide) {
  const iris = wide ? 30 : 27;
  return svg('g', { class: 'loris-eyes' }, ...EYES.flatMap(([x, y]) => [
    svg('circle', { cx: x, cy: y, r: iris, fill: C.amber }),
    svg('circle', { cx: x + dx * 7, cy: y + dy * 7, r: wide ? 21 : 18, fill: C.pupil }),
    svg('circle', { cx: x + dx * 7 - 7, cy: y + dy * 7 - 8, r: 7, fill: '#fff' }),
    svg('circle', { cx: x + dx * 7 + 7, cy: y + dy * 7 + 7, r: 3, fill: '#fff' }),
  ]));
}

const closedEyes = (curve) => svg('g', {}, ...EYES.map(([x, y]) => svg('path', {
  d: `M${x - 19} ${y}q19 ${curve} 38 0`, fill: 'none', stroke: C.cream, 'stroke-width': 7, 'stroke-linecap': 'round',
})));

const sleepyLids = () => svg('g', {}, ...EYES.map(([x, y]) => svg('path', {
  d: `M${x - 31} ${y + 3}a31 31 0 0 1 62 0z`, fill: C.patch,
})));

/** Each mood is a face: how the eyes are, and the shape of the mouth. */
const MOODS = {
  watching: { eyes: () => [openEyes([0, 0])], mouth: 'M90 149q10 8 20 0' },
  curious: { eyes: () => [openEyes([0, 0], true)], mouth: 'M95 149q5 5 10 0' },
  aside: { eyes: () => [openEyes([1, 0.2])], mouth: 'M92 149q8 6 16 0' },
  sleepy: { eyes: () => [openEyes([0, 0.5]), sleepyLids()], mouth: 'M94 150h12' },
  asleep: { eyes: () => [closedEyes(13)], mouth: 'M94 150q6 4 12 0' },
  happy: { eyes: () => [closedEyes(-26)], mouth: 'M86 147q14 17 28 0' },
};

/** The face alone, 200 by 200. It is also the icon. */
export function lorisFace(mood = 'watching') {
  const { eyes, mouth } = MOODS[mood];
  return svg('g', { class: `loris-head ${mood}` },
    ...[[34, 54, -1], [166, 54, 1]].flatMap(([x, y]) => [
      svg('circle', { cx: x, cy: y, r: 27, fill: C.fur }), svg('circle', { cx: x, cy: y + 2, r: 15, fill: '#ffcf86' }),
    ]),
    svg('path', { d: 'M100 24C156 24 186 62 186 104C186 152 148 180 100 180S14 152 14 104C14 62 44 24 100 24Z', fill: C.fur }),
    // A pale mask running up between the eyes, as on a real slender loris.
    svg('path', { d: 'M100 34C108 34 112 46 113 62C150 52 176 78 174 112C172 150 140 172 100 172S28 150 26 112C24 78 50 52 87 62C88 46 92 34 100 34Z', fill: C.cream }),
    svg('ellipse', { cx: 62, cy: 103, rx: 38, ry: 41, transform: 'rotate(14 62 103)', fill: C.patch }),
    svg('ellipse', { cx: 138, cy: 103, rx: 38, ry: 41, transform: 'rotate(-14 138 103)', fill: C.patch }),
    ...eyes(),
    svg('path', { d: 'M90 132Q100 126 110 132Q109 142 100 144Q91 142 90 132Z', fill: C.nose }),
    svg('path', { d: mouth, fill: mood === 'happy' ? C.patch : 'none', stroke: C.patch, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}

const hand = (x, y) => svg('g', { fill: C.cream }, ...[-11, 0, 11].map((dx) => svg('rect', { x: x + dx - 5.5, y: y - 6, width: 11, height: 25, rx: 5.5 })));

/** The whole animal sitting on a branch whose top is at y = 262. 200 wide. */
export function loris(mood) {
  const limb = (d) => svg('path', { d, fill: 'none', stroke: C.furDark, 'stroke-width': 19, 'stroke-linecap': 'round' });
  return svg('g', { class: 'loris' },
    svg('path', { d: 'M52 262C34 214 58 150 100 150S166 214 148 262Z', fill: C.fur }),
    svg('path', { d: 'M76 262C66 226 80 184 100 184S134 226 124 262Z', fill: C.cream }),
    limb('M56 196C30 214 30 240 44 262'), limb('M144 196C170 214 170 240 156 262'),
    lorisFace(mood));
}

/** Hands are drawn after the branch so the fingers wrap over it. */
const lorisHands = () => svg('g', {}, hand(44, 262), hand(156, 262));

// The forest ------------------------------------------------------------------------

function leafSpray(x, y, angle, size, fill) {
  const blades = [-50, -25, 0, 25, 50].map((tilt) => svg('path', {
    d: 'M0 0C12 -22 12 -56 0 -84C-12 -56 -12 -22 0 0Z', transform: `rotate(${tilt})`, fill,
  }));
  return svg('g', { transform: `translate(${x} ${y}) rotate(${angle}) scale(${size})` }, ...blades);
}

function orchid(x, y, size) {
  const petals = [0, 72, 144, 216, 288].map((turn) => svg('ellipse', { cx: 0, cy: -11, rx: 7.5, ry: 11, transform: `rotate(${turn})`, fill: C.orchid }));
  return svg('g', { transform: `translate(${x} ${y}) scale(${size})` }, ...petals, svg('circle', { r: 4.5, fill: C.amber }));
}

/** Lights keep clear of the face and never touch each other, so each one can be counted. */
function fireflySpots(count, width, height, avoid, from) {
  const random = randomFrom(count * 31 + 7);
  const spots = [];
  let spacing = Math.sqrt((width * (1 - from) * height * 0.5) / Math.max(count, 1)) * 0.8;
  for (let attempt = 1; spots.length < count; attempt += 1) {
    if (attempt % 200 === 0) spacing *= 0.85;
    const spot = [width * (from + 0.04 + random() * (0.92 - from)), height * (0.08 + random() * 0.6)];
    const nearFace = Math.hypot(spot[0] - avoid.x, spot[1] - avoid.y) < avoid.radius;
    if (!nearFace && spots.every(([x, y]) => Math.hypot(spot[0] - x, spot[1] - y) > spacing)) spots.push(spot);
    else if (attempt > 20_000) break;
  }
  return spots;
}

function firefly([x, y], size, lit, newest) {
  if (!lit) return svg('circle', { cx: x, cy: y, r: size * 0.28, fill: C.glow, opacity: 0.28 });
  return svg('g', { class: newest ? 'firefly newest' : 'firefly', style: `animation-delay: ${-Math.round((x * 13) % 4000)}ms` },
    svg('circle', { cx: x, cy: y, r: size * 1.7, fill: C.glow, opacity: 0.16 }),
    svg('circle', { cx: x, cy: y, r: size, fill: C.glow, opacity: 0.35 }),
    svg('circle', { cx: x, cy: y, r: size * 0.52, fill: '#fff6cf' }));
}

/**
 * Sihi's forest. `count` is how many fireflies there will be and `lit` how many are out.
 * `home` lists what has been unlocked: moon, orchids, friend, stars.
 * `at` is where Sihi sits and `lightsFrom` where the fireflies start, both from 0 (left) to 1, to leave room for words.
 */
export function forest({ width = 360, height = 200, count = 0, lit = 0, mood = 'watching', home = [], at = 0.5, size = 0.72, lightsFrom = 0 } = {}) {
  const scale = (height * size) / 262;
  const branchY = height * 0.86;
  const x = width * at - 100 * scale;
  const y = branchY - 262 * scale;
  const glowSize = Math.max(4, height * 0.02);
  const place = (...children) => svg('g', { transform: `translate(${x} ${y}) scale(${scale})` }, ...children);
  const friendX = at > 0.5 ? width * at - 300 * scale : width * at + 190 * scale;
  const friend = `translate(${friendX} ${branchY - 262 * scale * 0.55}) scale(${scale * 0.55})`;
  const random = randomFrom(5);
  const label = count ? `Sihi the loris in the forest at night, with ${lit} of ${count} fireflies lit.` : 'Sihi the loris on a branch in the forest at night.';

  return svg('svg', { class: 'forest', viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax slice', role: 'img', 'aria-label': label },
    svg('rect', { width, height, fill: C.night }),
    ...(home.includes('stars') ? Array.from({ length: 40 }, () => svg('circle', { cx: random() * width, cy: random() * height * 0.5, r: height * 0.004 + 0.4, fill: '#fff', opacity: 0.5 })) : []),
    ...(home.includes('moon') ? [svg('circle', { cx: width * (at > 0.5 ? 0.2 : 0.82), cy: height * 0.24, r: height * 0.13, fill: C.moon })] : []),
    svg('path', { fill: C.canopy, d: `M0 ${height * 0.5}C${width * 0.1} ${height * 0.34} ${width * 0.2} ${height * 0.4} ${width * 0.28} ${height * 0.52}C${width * 0.4} ${height * 0.38} ${width * 0.55} ${height * 0.42} ${width * 0.64} ${height * 0.56}C${width * 0.76} ${height * 0.36} ${width * 0.9} ${height * 0.38} ${width} ${height * 0.5}V${height}H0Z` }),
    ...fireflySpots(count, width, height, { x: x + 100 * scale, y: y + 130 * scale, radius: 140 * scale }, lightsFrom)
      .map((spot, index) => firefly(spot, glowSize, index < lit, index === lit - 1)),
    ...(home.includes('friend') ? [svg('g', { transform: friend }, loris(mood === 'happy' ? 'happy' : 'watching'))] : []),
    place(loris(mood)),
    svg('path', { d: `M${-width * 0.02} ${branchY + height * 0.03}C${width * 0.3} ${branchY - height * 0.015} ${width * 0.7} ${branchY - height * 0.015} ${width * 1.02} ${branchY + height * 0.01}V${branchY + height * 0.075}C${width * 0.7} ${branchY + height * 0.055} ${width * 0.3} ${branchY + height * 0.055} ${-width * 0.02} ${branchY + height * 0.1}Z`, fill: C.bark }),
    place(lorisHands()),
    ...(home.includes('friend') ? [svg('g', { transform: friend }, lorisHands())] : []),
    ...(home.includes('orchids') ? [orchid(width * 0.13, branchY, height * 0.0042), orchid(width * 0.18, branchY + height * 0.02, height * 0.0032), orchid(width * 0.87, branchY, height * 0.0038)] : []),
    leafSpray(0, height * 1.02, 24, height * 0.0042, C.shade), leafSpray(width, height * 1.02, -24, height * 0.0042, C.shade),
    leafSpray(width * 0.02, height * 0.0, 140, height * 0.0034, C.leaf), leafSpray(width * 0.98, height * 0.0, -140, height * 0.0034, C.leaf));
}
