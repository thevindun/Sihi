/** Renders the icons from icon.svg. Run after changing the drawing. */
import sharp from 'sharp';

const folder = new URL('../extension/icons/', import.meta.url).pathname;
const STORE_PADDING = 16; // The store wants a 96 px drawing centred in the 128 px icon.

const render = (size) => sharp(`${folder}icon.svg`, { density: 300 }).resize(size);
await Promise.all([16, 32, 48].map((size) => render(size).png().toFile(`${folder}${size}.png`)));
await render(96)
  .extend({ top: STORE_PADDING, bottom: STORE_PADDING, left: STORE_PADDING, right: STORE_PADDING, background: '#0000' })
  .png().toFile(`${folder}128.png`);
