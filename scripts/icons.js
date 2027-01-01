/** Renders the toolbar and store icons from icon.svg. Run after changing the drawing. */
import sharp from 'sharp';

const folder = new URL('../extension/icons/', import.meta.url).pathname;
await Promise.all([16, 32, 48, 128].map(
  (size) => sharp(`${folder}icon.svg`, { density: 300 }).resize(size).png().toFile(`${folder}${size}.png`),
));
