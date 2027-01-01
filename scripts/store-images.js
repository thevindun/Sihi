/** Makes the Chrome Web Store images from the real extension, with sample data. Output goes to store/. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('..', import.meta.url).pathname;
const extension = `${root}extension`;
const profile = mkdtempSync(join(tmpdir(), 'drystone-store-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 1180, height: 760 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
await context.route(/^https:/, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sample</title><body style="background:#fff">' }));

try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const base = `chrome-extension://${new URL(worker.url()).host}/ui/`;
  const page = await context.newPage();
  const capture = async (options) => `data:image/png;base64,${(await page.screenshot(options)).toString('base64')}`;

  await page.goto('https://www.youtube.com/');
  await page.waitForTimeout(800);
  const question = await capture({ clip: { x: 320, y: 120, width: 540, height: 270 } });

  await page.goto(`${base}dashboard.html`);
  await page.evaluate(seedSampleDay);
  await page.waitForTimeout(500);
  const today = await capture();
  await page.goto(`${base}dashboard.html#schedule`);
  await page.waitForTimeout(300);
  const schedule = await capture();
  await page.goto(`${base}blocked.html#${encodeURIComponent('https://www.reddit.com/')}`);
  await page.waitForTimeout(500);
  const blocked = await capture();
  await page.goto(`${base}dashboard.html#data`);
  await page.waitForTimeout(300);
  const data = await capture();

  const shots = [
    ['1-question', 'Your feed is now a question.', question, '#a9d3e4', 'small'],
    ['2-session', 'Every 5 minutes lays a stone.', blocked, '#f2d487'],
    ['3-today', 'See where the day went.', today, '#a9d3e4'],
    ['4-schedule', 'Set your work hours once.', schedule, '#f2d487'],
    ['5-data', 'Your data never leaves your computer.', data, '#a9d3e4'],
  ];
  const font = readFileSync(`${extension}/fonts/overpass.woff2`).toString('base64');
  const canvas = await context.newPage();
  for (const [name, title, image, colour, size] of shots) {
    await canvas.setViewportSize({ width: 1280, height: 800 });
    await canvas.setContent(`<style>
      @font-face { font-family: O; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
      * { box-sizing: border-box; margin: 0; }
      body { width: 1280px; height: 800px; overflow: hidden; background: ${colour}; color: #14242e; font-family: O; text-align: center; }
      h1 { padding-top: 52px; font-size: 62px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
      img { width: 1060px; margin-top: 44px; border: 3px solid #14242e; border-radius: 24px 14px 0 0; }
      img.small { width: 1000px; margin-top: 40px; border-radius: 30px 16px 34px 14px; }</style>
      <h1>${title}</h1><img class="${size ?? ''}" src="${image}">`);
    await canvas.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((item) => item.decode())]));
    await canvas.screenshot({ path: `${root}store/${name}.png`, scale: 'css' });
  }

  await canvas.goto(`${base}welcome.html`);
  await canvas.setViewportSize({ width: 440, height: 280 });
  await canvas.evaluate(async () => {
    const { scene } = await import('./art.js');
    document.body.style.cssText = 'display:block;position:relative;width:440px;height:280px;min-height:0;overflow:hidden';
    const title = Object.assign(document.createElement('h1'), { textContent: 'Drystone' });
    title.style.cssText = 'position:absolute;left:26px;top:24px;font-size:66px';
    const field = document.createElement('div');
    field.style.cssText = 'position:absolute;inset:80px 0 0';
    field.append(scene({ count: 26, laid: 26, width: 440, height: 200, wallHeight: 66, sheep: 0.56 }));
    document.body.replaceChildren(field, title);
  });
  await canvas.waitForTimeout(300);
  await canvas.screenshot({ path: `${root}store/tile-440x280.png`, scale: 'css' });
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}

/** Runs in the page: fills today with a believable day and a session under way. */
async function seedSampleDay() {
  const { dayKey, emptyDay } = await import('../lib/history.js');
  const { DEFAULT_SETTINGS } = await import('../lib/defaults.js');
  const now = Date.now();
  const day = emptyDay();
  Object.assign(day.sites, { 'docs.python.org': 5400, 'github.com': 7900, 'youtube.com': 1500, 'reddit.com': 900 });
  [1500, 3100, 2700, 0, 0, 3000, 1200].forEach((seconds, index) => { day.focus[index + 8] = seconds; });
  Object.assign(day.drift, { 11: 620, 12: 1100, 14: 280 });
  const schedules = [
    { id: 'a', name: 'Morning study', days: [1, 2, 3, 4, 5], start: '09:00', end: '11:00', difficulty: 'steady', scope: 'block' },
    { id: 'b', name: 'Wind down', days: [0, 1, 2, 3, 4], start: '21:00', end: '23:00', difficulty: 'easy', scope: 'block' },
  ].filter(({ start, end }) => {
    const clock = new Date().toTimeString().slice(0, 5);
    return clock < start || clock >= end; // A running schedule would change the other pictures.
  });
  await chrome.storage.local.set({
    days: { [dayKey(now)]: day },
    settings: { ...DEFAULT_SETTINGS, tracking: true, schedules },
    session: { id: 'sample', intention: 'Essay, second draft', difficulty: 'easy', scope: 'block', start: now - 41 * 60_000, end: now + 19 * 60_000 },
  });
}
