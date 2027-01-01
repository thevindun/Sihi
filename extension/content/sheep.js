/**
 * The sheep: it wants in, the wall keeps it out. Sheep feed, after all.
 * A classic script because both the content script and the extension's pages draw it.
 */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const WOOL = [[34, 44, 17], [52, 33, 18], [74, 30, 18], [94, 38, 17], [102, 54, 15], [88, 64, 17], [66, 66, 18], [44, 62, 17], [68, 48, 24]];

  function shape(tag, attributes) {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  /** Returns an SVG group, 120 by 110, looking straight at you with its head on the left. */
  function drawSheep({ wool = '#ffffff', ink = '#14242e' } = {}) {
    const sheep = shape('g', { class: 'sheep' });
    for (const x of [50, 62, 82, 94]) sheep.append(shape('rect', { x, y: 74, width: 6, height: 32, rx: 2.5, fill: ink }));
    for (const [cx, cy, r] of WOOL) sheep.append(shape('circle', { cx, cy, r, fill: wool }));
    const head = shape('g', { class: 'sheep-head' });
    head.append(
      shape('path', { d: 'M18 31C8 27 1 30 0 35c6 6 14 6 20 2z', fill: ink }),
      shape('path', { d: 'M46 31c10-4 17-1 18 4-6 6-14 6-20 2z', fill: ink }),
      shape('path', { d: 'M18 30c0-10 28-10 28 0 1 14-3 32-14 32S17 44 18 30z', fill: ink }),
      shape('circle', { cx: 24, cy: 23, r: 7, fill: wool }),
      shape('circle', { cx: 33, cy: 19, r: 8, fill: wool }),
      shape('circle', { cx: 42, cy: 23, r: 6, fill: wool }),
    );
    const eyes = shape('g', { class: 'sheep-eyes' });
    eyes.append(
      shape('circle', { cx: 26, cy: 37, r: 3.4, fill: '#ffffff' }), shape('circle', { cx: 38, cy: 37, r: 3.4, fill: '#ffffff' }),
      shape('circle', { cx: 27, cy: 37.6, r: 1.6, fill: ink }), shape('circle', { cx: 39, cy: 37.6, r: 1.6, fill: ink }),
    );
    head.append(eyes, shape('path', { d: 'M29 54q3 2.4 6 0', fill: 'none', stroke: '#ffffff', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    sheep.append(head);
    return sheep;
  }

  globalThis.DrystoneSheep = { drawSheep };
})();
