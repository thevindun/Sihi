/** Drystone's drawings: irregular stones, the field, and the sheep behind the wall. */
import '../content/sheep.js';

const { drawSheep } = globalThis.DrystoneSheep;
const TONES = ['#f2d487', '#e6bf66', '#f7e3ad', '#d8ac50', '#eecb79', '#f4da98'];
const MORTAR = '#a87c22'; // The shadow between stones.
const GAP = 4;
const MAX_STRETCH = 2.5; // Wider than this and a stone starts to look like a plank.

export function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Repeatable randomness, so a wall keeps its stones every time it is redrawn. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** A hand-cut block: four uneven corners, each rounded differently. */
function stonePath(x, y, width, height, random) {
  const wobble = () => (random() - 0.5) * Math.min(9, height * 0.2);
  const corners = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map(([cx, cy]) => [cx + wobble(), cy + wobble()]);
  const towards = ([ax, ay], [bx, by], distance) => {
    const length = Math.hypot(bx - ax, by - ay) || 1;
    return `${(ax + ((bx - ax) * distance) / length).toFixed(1)} ${(ay + ((by - ay) * distance) / length).toFixed(1)}`;
  };
  return `${corners.map((corner, index) => {
    const radius = Math.min(width, height) * (0.18 + random() * 0.2);
    const before = corners[(index + 3) % 4];
    const after = corners[(index + 1) % 4];
    return `${index ? 'L' : 'M'}${towards(corner, before, radius)}Q${corner.map((n) => n.toFixed(1)).join(' ')} ${towards(corner, after, radius)}`;
  }).join('')}Z`;
}

function coursesFor(count) {
  const courses = count <= 3 ? 1 : count <= 12 ? 2 : count <= 27 ? 3 : 4;
  // Lower courses take the extra stones, as in a real wall.
  return Array.from({ length: courses }, (_, index) => Math.floor(count / courses) + (index < count % courses ? 1 : 0));
}

/** Stones from the bottom up, centred on `middle`. Laid ones are solid; the rest are outlines still to fill. */
function drawWall({ count, laid, middle, y, fieldWidth, height }) {
  const random = randomFrom(count * 97 + 11);
  const courses = coursesFor(count);
  const courseHeight = height / courses.length;
  const width = Math.min(fieldWidth, courses[0] * courseHeight * MAX_STRETCH);
  const x = Math.min(Math.max(middle - width / 2, 0), fieldWidth - width);
  const wall = svg('g', { class: 'stones' });
  let placed = 0;
  courses.forEach((size, course) => {
    const weights = Array.from({ length: size }, () => 0.7 + random() * 0.8);
    const unit = width / weights.reduce((total, weight) => total + weight, 0);
    let left = x;
    for (const weight of weights) {
      const top = y + height - (course + 1) * courseHeight;
      const path = stonePath(left + GAP / 2, top + GAP / 2, weight * unit - GAP, courseHeight - GAP, random);
      const tone = TONES[Math.floor(random() * TONES.length)];
      const isLaid = placed < laid;
      if (isLaid) {
        wall.append(svg('g', { class: placed === laid - 1 ? 'stone laid newest' : 'stone laid' },
          svg('rect', { x: left + 1, y: top, width: weight * unit, height: courseHeight + 2, rx: 5, fill: MORTAR }),
          svg('path', { d: path, fill: tone })));
      } else {
        wall.append(svg('path', { d: path, class: 'stone gap' }));
      }
      left += weight * unit;
      placed += 1;
    }
  });
  return wall;
}

function heather(x, y, scale = 1) {
  const sprig = svg('g', { transform: `translate(${x} ${y}) scale(${scale})`, class: 'heather' });
  for (const [dx, tilt] of [[-7, -16], [0, 0], [7, 14]]) {
    const stem = svg('g', { transform: `translate(${dx} 0) rotate(${tilt})` }, svg('path', { d: 'M0 0V-22', class: 'stem' }));
    for (const [bx, by] of [[-2.5, -12], [2.5, -15], [-2, -19], [2, -22], [0, -26]]) stem.append(svg('circle', { cx: bx, cy: by, r: 2.6 }));
    sprig.append(stem);
  }
  return sprig;
}

/**
 * The field. With no wall the sheep stands in the open; as stones go up it has less and less to look at.
 * `count` is how many stones the wall will have and `laid` how many are in place.
 */
export function scene({ count = 0, laid = 0, width = 360, height = 150, wallHeight = height * 0.35, sheep = 0.68 } = {}) {
  const ground = height - 12;
  const sheepScale = wallHeight / 46; // Chin on the top course, so a finished wall leaves just the face showing.
  const label = count ? `A dry stone wall with ${laid} of ${count} stones laid. A sheep is watching from behind it.` : 'A sheep standing in an open field.';
  const picture = svg('svg', { class: 'scene', viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax slice', role: 'img', 'aria-label': label },
    svg('path', { class: 'hill far', d: `M0 ${height * 0.52}C${width * 0.2} ${height * 0.26} ${width * 0.38} ${height * 0.3} ${width * 0.58} ${height * 0.5}S${width * 0.9} ${height * 0.4} ${width} ${height * 0.3}V${height}H0Z` }),
    svg('path', { class: 'hill near', d: `M0 ${height * 0.74}C${width * 0.3} ${height * 0.56} ${width * 0.62} ${height * 0.62} ${width} ${height * 0.72}V${height}H0Z` }),
    svg('g', { transform: `translate(${width * sheep} ${ground - 106 * sheepScale}) scale(${sheepScale})` }, drawSheep()));
  if (count) picture.append(drawWall({
    count, laid, middle: width * sheep + 56 * sheepScale, y: ground - wallHeight, fieldWidth: width, height: wallHeight,
  }));
  picture.append(
    svg('rect', { class: 'ground', x: 0, y: ground, width, height: height - ground }),
    heather(width * 0.07, ground + 3, wallHeight / 58), heather(width * 0.95, ground + 3, wallHeight / 72),
  );
  return picture;
}
