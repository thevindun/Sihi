/** Makes the Chrome Web Store images from the real extension, with sample data. Output goes to store/. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('..', import.meta.url).pathname;
const extension = `${root}extension`;
const profile = mkdtempSync(join(tmpdir(), 'sihi-store-'));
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
  await page.waitForTimeout(1200);
  const question = await capture();

  await page.goto(`${base}dashboard.html`);
  await page.evaluate(seedSampleDay);
  await page.waitForTimeout(500);
  const today = await capture();
  await page.goto(`${base}dashboard.html#feeds`);
  await page.waitForTimeout(300);
  const feeds = await capture();
  await page.goto(`${base}blocked.html#${encodeURIComponent('https://www.reddit.com/')}`);
  await page.waitForTimeout(500);
  const blocked = await capture();
  await page.goto(`${base}dashboard.html#data`);
  await page.waitForTimeout(300);
  const data = await capture();

  const shots = [
    ['1-question', 'Less feed. More of what you came for.', question],
    ['2-session', "Focus, and Sihi sits with you.", blocked],
    ['3-today', 'Every 5 minutes lights a firefly.', today],
    ['4-feeds', 'You choose the sites.', feeds],
    ['5-data', 'Your data stays on your computer.', data],
  ];
  const font = readFileSync(`${extension}/fonts/baloo2.woff2`).toString('base64');
  const canvas = await context.newPage();
  for (const [name, title, image] of shots) {
    await canvas.setViewportSize({ width: 1280, height: 800 });
    await canvas.setContent(`<style>
      @font-face { font-family: O; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
      * { box-sizing: border-box; margin: 0; }
      body { width: 1280px; height: 800px; overflow: hidden; background: #ffb21f; color: #0d3b34; font-family: O; text-align: center; }
      h1 { padding-top: 48px; font-size: 68px; font-weight: 800; letter-spacing: -0.01em; line-height: 1; }
      img { width: 1080px; margin-top: 36px; border-radius: 28px 28px 0 0; box-shadow: 0 0 0 6px #0d3b34; }</style>
      <h1>${title}</h1><img src="${image}">`);
    await canvas.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((item) => item.decode())]));
    await canvas.screenshot({ path: `${root}store/${name}.png`, scale: 'css' });
  }

  await canvas.goto(`${base}welcome.html`);
  await canvas.setViewportSize({ width: 440, height: 280 });
  await canvas.evaluate(async () => {
    const { forest } = await import('./art.js');
    const title = Object.assign(document.createElement('h1'), { textContent: 'Sihi' });
    title.style.cssText = 'position:absolute;left:34px;top:84px;margin:0;color:#fff;font-size:112px';
    const field = document.createElement('div');
    field.style.cssText = 'position:absolute;inset:0';
    field.append(forest({ width: 440, height: 280, at: 0.72, size: 0.86, count: 6, lit: 6, lightsFrom: 0.02, mood: 'watching' }));
    document.body.style.cssText = 'min-height:0;height:280px;overflow:hidden';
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
  await chrome.storage.local.set({
    focusSeconds: 950 * 60,
    days: { [dayKey(now)]: day },
    settings: { ...DEFAULT_SETTINGS, tracking: true },
    session: { id: 'sample', intention: 'Essay, second draft', difficulty: 'easy', scope: 'block', start: now - 41 * 60_000, end: now + 19 * 60_000 },
  });
}
