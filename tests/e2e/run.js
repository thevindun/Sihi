/**
 * Loads the real extension in Chromium and walks through it.
 * The social sites are small stand-ins, so this checks our behaviour, not their current markup.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const extension = new URL('../../extension', import.meta.url).pathname;
const shots = new URL('../../test-output/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'breakwater-'));

const PAGES = {
  'www.youtube.com': `<ytd-browse page-subtype="home"><p id="feed">Home feed</p>
    <ytd-rich-shelf-renderer is-shorts><p id="shorts">Shorts</p></ytd-rich-shelf-renderer></ytd-browse>`,
};

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 1200, height: 860 },
  colorScheme: process.env.SCHEME ?? 'light',
});
await context.route(/^https:/, (route) => route.fulfill({
  contentType: 'text/html',
  body: `<!doctype html><title>stand-in</title>${PAGES[new URL(route.request().url()).host] ?? '<p>A page</p>'}`,
}));

const problems = [];
context.on('page', (page) => page.on('pageerror', (error) => problems.push(error.message)));
const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
worker.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
const id = new URL(worker.url()).host;
const ui = (path) => `chrome-extension://${id}/ui/${path}`;
const setStorage = (values) => worker.evaluate((items) => chrome.storage.local.set(items), values);
const getStorage = (key) => worker.evaluate(async (name) => (await chrome.storage.local.get(name))[name], key);

async function step(name, run) {
  await run();
  console.log(`ok  ${name}`);
}

async function openPopup() {
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 620 });
  await page.goto(ui('popup.html'));
  return page;
}

try {
  const dashboard = await context.newPage();
  await dashboard.goto(ui('dashboard.html'));
  const site = await context.newPage();

  await step('Calm hides Shorts and keeps the home feed', async () => {
    await site.goto('https://www.youtube.com/');
    await site.locator('#shorts').waitFor({ state: 'hidden' });
    assert.ok(await site.locator('#feed').isVisible());
  });

  await step('a Short opens in the normal player', async () => {
    await site.goto('https://www.youtube.com/shorts/abcdefghijk').catch(() => {}); // The redirect interrupts this load.
    await site.waitForURL('**/watch?v=abcdefghijk');
  });

  await step('moving to a Short without a page load is caught too', async () => {
    await site.goto('https://www.youtube.com/');
    await site.waitForFunction(() => document.documentElement.dataset.breakwater === 'calm');
    await site.evaluate(() => { history.pushState({}, '', '/shorts/zyxwvutsrqp'); }).catch(() => {});
    await site.waitForURL('**/watch?v=zyxwvutsrqp');
  });

  await step('choosing Strict updates an open page and shows the notice', async () => {
    await site.goto('https://www.youtube.com/');
    await dashboard.goto(ui('dashboard.html#feeds'));
    await dashboard.getByRole('group', { name: 'YouTube feeds' }).getByLabel('Strict').check();
    await site.locator('#feed').waitFor({ state: 'hidden' });
    assert.equal(await site.locator('breakwater-notice').count(), 1);
    await dashboard.screenshot({ path: `${shots}feeds.png` });
    await dashboard.getByRole('group', { name: 'YouTube feeds' }).getByLabel('Calm').check();
    await site.locator('#feed').waitFor({ state: 'visible' });
  });

  await step('a bad site address is refused with a clear message', async () => {
    await dashboard.goto(ui('dashboard.html#sites'));
    await dashboard.getByLabel('Add a site: Blocked in sessions').fill('redit');
    await dashboard.getByRole('button', { name: 'Add site' }).first().click();
    await dashboard.getByText('"redit" isn\'t a site address').waitFor();
  });

  await step('sites and limits can be added', async () => {
    await dashboard.getByLabel('Add a site: Blocked in sessions').fill('https://news.example.com/top');
    await dashboard.getByRole('button', { name: 'Add site' }).first().click();
    await dashboard.getByText('news.example.com').waitFor();
    await dashboard.getByLabel('Site to limit').fill('youtube.com');
    await dashboard.getByRole('button', { name: 'Set limit' }).click();
    await dashboard.getByText('30 min a day').waitFor();
    await dashboard.screenshot({ path: `${shots}sites.png`, fullPage: true });
  });

  const popup = await openPopup();
  await step('a Steady session starts from the popup and blocks tabs already open', async () => {
    await site.goto('https://www.reddit.com/');
    await popup.bringToFront();
    await popup.screenshot({ path: `${shots}popup-start.png`, fullPage: true });
    await popup.getByLabel('What are you working on?').fill('Databases assignment');
    await popup.getByLabel('Steady').check();
    await popup.getByRole('button', { name: 'Start session' }).click();
    await popup.getByRole('timer').waitFor();
    await site.waitForURL(ui('blocked.html#*'));
    await site.getByRole('heading', { name: 'Databases assignment' }).waitFor();
    assert.equal(await site.getByText('I need it for').count(), 0);
  });

  await step('blocked sites stay blocked and others open', async () => {
    await site.goto('https://x.com/home').catch(() => {});
    await site.waitForURL(ui('blocked.html#*'));
    await site.goto('https://example.com/');
    await site.waitForTimeout(500);
    assert.equal(site.url(), 'https://example.com/');
  });

  await step('settings are frozen during the session', async () => {
    await dashboard.getByText("Settings can't change until").waitFor();
    assert.ok(await dashboard.getByRole('button', { name: 'Remove reddit.com' }).isDisabled());
    const reply = await dashboard.evaluate(() => chrome.runtime.sendMessage({ action: 'updateSettings', payload: { blockList: [] } }));
    assert.equal(reply.ok, false, 'the worker refuses even when the page is bypassed');
  });

  await step('Steady makes people wait before ending', async () => {
    await popup.bringToFront();
    const session = await getStorage('session');
    const early = await popup.evaluate((sessionId) => chrome.runtime.sendMessage({ action: 'endSession', payload: { id: sessionId } }), session.id);
    assert.equal(early.ok, false);
    await popup.getByRole('button', { name: 'Ask to end session' }).click();
    await popup.getByText('You can end it in').waitFor();
    assert.ok(await popup.getByRole('button', { name: 'End session', exact: true }).isDisabled());
    await setStorage({ session: { ...session, start: Date.now() - 12 * 60_000, end: Date.now() + 13 * 60_000 } });
    await popup.locator('.stone.laid').first().waitFor();
    await popup.screenshot({ path: `${shots}popup-running.png`, fullPage: true });
    await site.goto('https://x.com/home').catch(() => {});
    await site.waitForURL(ui('blocked.html#*'));
    await site.locator('.stone.laid').first().waitFor();
    await site.screenshot({ path: `${shots}blocked.png` });
    await setStorage({ endRequests: { [session.id]: Date.now() - 1000 } });
    await popup.getByRole('button', { name: 'End session', exact: true }).and(popup.locator(':enabled')).click();
    await popup.getByRole('button', { name: 'Start session' }).waitFor();
  });

  await step('the blocked page notices that the session ended', async () => {
    await site.getByText('x.com is open again').waitFor();
    await site.getByRole('button', { name: 'Open x.com' }).click();
    await site.waitForURL('https://x.com/**');
  });

  await step('an Easy session allows a short visit with a reason', async () => {
    await popup.getByLabel('Easy').check();
    await popup.getByRole('button', { name: 'Start session' }).click();
    await site.waitForURL(ui('blocked.html#*'));
    await site.getByRole('button', { name: /I need it for/ }).click();
    await site.getByLabel('What do you need from x.com?').fill('Reply to a message');
    await site.getByRole('button', { name: 'Open for 5 minutes' }).click();
    await site.waitForURL('https://x.com/**');
    await popup.getByRole('button', { name: 'End session', exact: true }).click();
  });

  await step('the blocked page never opens anything but a web page', async () => {
    await site.goto(ui(`blocked.html#${encodeURIComponent('javascript:alert(1)')}`));
    await site.getByText('There is no page to open here.').waitFor();
  });

  await step('a schedule starts a session by itself', async () => {
    await dashboard.goto(ui('dashboard.html#schedule'));
    await dashboard.getByLabel('Name').fill('All day');
    for (const day of ['Sun', 'Sat']) await dashboard.getByLabel(day, { exact: true }).check();
    await dashboard.getByLabel('Start', { exact: true }).fill('00:00');
    await dashboard.getByLabel('End', { exact: true }).fill('23:59');
    await dashboard.getByRole('button', { name: 'Add schedule' }).click();
    await popup.getByText('All day').waitFor();
    await dashboard.screenshot({ path: `${shots}schedule.png`, fullPage: true });
    await popup.getByRole('button', { name: 'End session', exact: true }).click();
    await popup.getByRole('button', { name: 'Start session' }).waitFor();
    await dashboard.getByRole('button', { name: 'Remove All day' }).click();
  });

  await step('thoughts can be parked and cleared', async () => {
    await popup.getByLabel('Park a thought for later').fill('Look up B-trees');
    await popup.getByRole('button', { name: 'Park', exact: true }).click();
    await dashboard.goto(ui('dashboard.html#thoughts'));
    await dashboard.getByRole('button', { name: 'Done: Look up B-trees' }).click();
    await dashboard.getByText('Look up B-trees').waitFor({ state: 'detached' });
  });

  await step('time in front of a site is recorded', async () => {
    await site.goto('https://example.com/');
    await site.bringToFront();
    // Refused requests along the way must not lose any of that time.
    for (let second = 0; second < 3; second += 1) {
      await site.waitForTimeout(1000);
      const reply = await dashboard.evaluate(() => chrome.runtime.sendMessage({ action: 'endSession', payload: { id: 'none' } }));
      assert.equal(reply.ok, false);
    }
    await dashboard.bringToFront();
    await dashboard.waitForTimeout(500);
    const [day] = Object.values(await getStorage('days'));
    assert.ok(day.sites['example.com'] >= 2.9, JSON.stringify(day.sites));
  });

  await step('a finished session is logged, and a reached limit closes the site', async () => {
    const days = await getStorage('days');
    const [day] = Object.values(days);
    Object.assign(day.sites, { 'github.com': 7900, 'youtube.com': 1810, 'learn.ualberta.ca': 3300, 'reddit.com': 900 });
    [0, 0, 0, 0, 0, 0, 0, 0, 1500, 3100, 2700, 0, 0, 3000, 1200].forEach((seconds, hour) => { day.focus[hour] = seconds; });
    Object.assign(day.drift, { 11: 620, 12: 1100, 14: 280 });
    const now = Date.now();
    await setStorage({ days, session: { id: 'done', intention: 'Databases assignment', difficulty: 'easy', scope: 'block', start: now - 50 * 60_000, end: now - 1000 } });
    await site.goto('https://www.youtube.com/').catch(() => {});
    await site.getByText("That's your 30 minutes of youtube.com today.").waitFor();
    await dashboard.goto(ui('dashboard.html#today'));
    await dashboard.locator('.rows .name', { hasText: 'Databases assignment' }).last().waitFor();
    await dashboard.screenshot({ path: `${shots}today.png`, fullPage: true });
  });

  assert.deepEqual(problems, [], 'no errors in any page or in the worker');
  console.log('\nAll browser checks passed.');
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
