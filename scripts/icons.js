/** Renders the icons from the drawing in art.js, so the icon and the character are always the same. */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const folder = new URL('../extension/icons/', import.meta.url).pathname;
const art = readFileSync(new URL('../extension/ui/art.js', import.meta.url), 'utf8');
const STORE_PADDING = 16; // The store wants a 96 px drawing centred in the 128 px icon.

/** Small sizes zoom in on the eyes, which are what people recognise. */
const LARGE = '-4 2 208 208';
const SMALL = '16 22 168 168';

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
const draw = (viewBox) => page.evaluate(async ([source, box]) => {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const { svg, lorisFace, COLOURS } = await import(url);
  const [x, y, size] = box.split(' ').map(Number);
  const icon = svg('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: box },
    svg('defs', {}, svg('clipPath', { id: 'tile' }, svg('rect', { x, y, width: size, height: size, rx: size * 0.25 }))),
    svg('g', { 'clip-path': 'url(#tile)' },
      svg('rect', { x, y, width: size, height: size, fill: COLOURS.amber }),
      svg('g', { transform: 'translate(0 8)' }, lorisFace('watching'))));
  return icon.outerHTML;
}, [art, viewBox]);

const large = await draw(LARGE);
const small = await draw(SMALL);
await browser.close();

const render = (source, size) => sharp(Buffer.from(source), { density: 600 }).resize(size, size);
writeFileSync(`${folder}icon.svg`, `${large}\n`);
await Promise.all([16, 32].map((size) => render(small, size).png().toFile(`${folder}${size}.png`)));
await render(large, 48).png().toFile(`${folder}48.png`);
await render(large, 96)
  .extend({ top: STORE_PADDING, bottom: STORE_PADDING, left: STORE_PADDING, right: STORE_PADDING, background: '#0000' })
  .png().toFile(`${folder}128.png`);
