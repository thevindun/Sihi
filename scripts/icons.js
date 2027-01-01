/** Renders the icons from the drawing in art.js, so the icon always matches the app. */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const folder = new URL('../extension/icons/', import.meta.url).pathname;
const art = readFileSync(new URL('../extension/ui/art.js', import.meta.url), 'utf8');
const STORE_PADDING = 16; // The store wants a 96 px drawing centred in the 128 px icon.

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();

/** Small sizes get a bigger disc, so the crescent stays clear at 16 px. */
const draw = (radius) => page.evaluate(async ([source, size]) => {
  const { svg, eclipse } = await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
  const drawing = eclipse({ width: 200, height: 200, radius: size, light: 0.2 });
  return svg('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 200 200' },
    svg('defs', {}, svg('clipPath', { id: 'tile' }, svg('rect', { width: 200, height: 200, rx: 46 }))),
    svg('g', { 'clip-path': 'url(#tile)' }, svg('rect', { width: 200, height: 200, fill: '#07080b' }), ...drawing.childNodes),
    svg('rect', { x: 1, y: 1, width: 198, height: 198, rx: 45, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.14, 'stroke-width': 2 })).outerHTML;
}, [art, radius]);

const large = await draw(66, false);
const small = await draw(78);
await browser.close();

const render = (source, size) => sharp(Buffer.from(source), { density: 600 }).resize(size, size);
writeFileSync(`${folder}icon.svg`, `${large}\n`);
await Promise.all([16, 32].map((size) => render(small, size).png().toFile(`${folder}${size}.png`)));
await render(large, 48).png().toFile(`${folder}48.png`);
await render(large, 96)
  .extend({ top: STORE_PADDING, bottom: STORE_PADDING, left: STORE_PADDING, right: STORE_PADDING, background: '#0000' })
  .png().toFile(`${folder}128.png`);

// The phone app. Phones cut their own corners, so these have none.
const phone = new URL('../mobile/assets/', import.meta.url).pathname;
const square = large.replace(/rx="\d+"/g, 'rx="0"').replace('stroke-opacity="0.14"', 'stroke-opacity="0"');
await render(square, 1024).flatten({ background: '#07080b' }).png().toFile(`${phone}icon.png`);
await render(square, 720).extend({ top: 152, bottom: 152, left: 152, right: 152, background: '#07080b' }).png().toFile(`${phone}icon-foreground.png`);
