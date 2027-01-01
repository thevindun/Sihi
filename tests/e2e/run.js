/**
 * Loads the real extension in Chromium and walks through it.
 * The social sites are small stand-ins, so this checks our behaviour, not their current markup.
 */
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const source = new URL('../../extension', import.meta.url).pathname;
const shots = new URL('../../test-output/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'sihi-'));

// Chrome's own permission prompt can't be clicked by a test, so this copy has every site granted up front.
const extension = join(profile, 'extension');
cpSync(source, extension, { recursive: true });
const manifest = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions.push(...manifest.optional_host_permissions.splice(0));
writeFileSync(join(extension, 'manifest.json'), JSON.stringify(manifest));

const PAGES = {
  'www.youtube.com': `<ytd-browse page-subtype="home"><p id="feed">Home feed</p>
    <ytd-rich-shelf-renderer is-shorts><p id="shorts">Shorts</p></ytd-rich-shelf-renderer></ytd-browse>
    <script>addEventListener('keydown', () => { document.title = 'shortcut fired'; });</script>`,
};

const context = await chromium.launchPersistentContext(join(profile, 'chrome'), {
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

/** A tab that changed pages behind another one can report a size of zero, and only a real resize wakes it. */
async function bringForward(page) {
  await page.bringToFront();
  await page.setViewportSize({ width: 1201, height: 860 });
  await page.setViewportSize({ width: 1200, height: 860 });
}

async function openPopup() {
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto(ui('popup.html'));
  return page;
}

try {
  const site = await context.newPage();
  const dashboard = context.pages().find((page) => page.url() === ui('welcome.html'))
    ?? await context.waitForEvent('page', (page) => page.url() === ui('welcome.html'));
  const setMode = (mode) => dashboard.getByRole('group', { name: 'YouTube feed' }).getByLabel(mode).check();

  await step('nothing is timed before the person agrees', async () => {
    await site.goto('https://example.com/');
    await site.bringToFront();
    await site.waitForTimeout(1500);
    await dashboard.bringToFront();
    await dashboard.waitForTimeout(300);
    const days = Object.values(await getStorage('days') ?? {});
    assert.ok(days.every((day) => Object.keys(day.sites).length === 0), JSON.stringify(days));
    await dashboard.screenshot({ path: `${shots}welcome.png` });
    await dashboard.getByLabel('First thing').fill('Aperis');
    await dashboard.getByLabel('Second thing').fill('Call home');
    await dashboard.screenshot({ path: `${shots}welcome.png` });
    await dashboard.getByRole('button', { name: 'Yes, and start' }).click();
    await dashboard.waitForURL(ui('dashboard.html'));
    const settings = await getStorage('settings');
    assert.equal(settings.tracking, true);
    assert.deepEqual(settings.things, ['Aperis', 'Call home']);
  });

  const question = site.frameLocator('iframe.sihi-question');

  await step('the home feed is replaced by a question that searches the site', async () => {
    await site.goto('https://www.youtube.com/');
    await question.getByRole('heading', { name: 'What did you come for?' }).waitFor();
    assert.ok(await site.locator('#feed').isHidden());
    await site.bringToFront();
    await site.waitForTimeout(400);
    await site.screenshot({ path: `${shots}question.png` });
    await question.getByPlaceholder('Search YouTube').fill('b-trees & joins');
    await question.getByPlaceholder('Search YouTube').press('k');
    assert.equal(await site.title(), 'stand-in', 'typing must not set off the site\'s shortcuts');
    await question.getByRole('button', { name: 'Find it' }).click();
    await site.waitForURL('**/results?search_query=b-trees%20%26%20joinsk');
    assert.equal(await site.locator('iframe.sihi-question').count(), 0);
  });

  await step('links skip the feed, and browsing opens it for a while', async () => {
    await site.goto('https://www.youtube.com/');
    await question.getByRole('button', { name: 'Subscriptions' }).click();
    await site.waitForURL('**/feed/subscriptions');
    await site.goto('https://www.youtube.com/');
    await question.getByRole('button', { name: 'Just browse for 5 minutes' }).click();
    await site.locator('#feed').waitFor({ state: 'visible' });
    await setStorage({ browsing: {} });
    await dashboard.evaluate(() => chrome.runtime.sendMessage({ action: 'sync' }));
    await site.locator('#feed').waitFor({ state: 'hidden' });
  });

  await step('a feed can be traded for time on something that matters', async () => {
    await site.goto('https://www.youtube.com/');
    await question.getByRole('button', { name: 'Aperis' }).click();
    await question.getByText('Aperis has your time until').waitFor();
    const { intention, id: sessionId } = await getStorage('session');
    assert.equal(intention, 'Aperis');
    await dashboard.evaluate((value) => chrome.runtime.sendMessage({ action: 'endSession', payload: { id: value } }), sessionId);
    await question.getByText('Or give 25 minutes to').waitFor();
  });

  await step('Calm keeps the home feed but hides Shorts, on a page already open', async () => {
    await site.goto('https://www.youtube.com/');
    await dashboard.goto(ui('dashboard.html#feeds'));
    await dashboard.screenshot({ path: `${shots}feeds.png` });
    await setMode('Calm');
    await site.locator('#feed').waitFor({ state: 'visible' });
    assert.ok(await site.locator('#shorts').isHidden());
  });

  await step('every other site stays untouched until it is switched on, then asks', async () => {
    const others = await dashboard.evaluate(() => globalThis.SihiSites.SITES.filter(({ included }) => !included).map(({ id, name, origin }) => ({ id, name, origin })));
    assert.equal(others.length, 11);
    for (const { id, name, origin } of others) {
      const url = id === 'netflix' ? `${origin}/browse` : `${origin}/`;
      await site.goto(url);
      await site.waitForTimeout(150);
      assert.equal(await site.locator('iframe.sihi-question').count(), 0, `${name} before`);
      await dashboard.getByRole('group', { name: `${name} feed` }).getByLabel('Ask me').check();
      // No reload: Sihi adds itself to the tab that is already open.
      await question.getByPlaceholder(`Search ${name}`).waitFor();
      await dashboard.getByRole('group', { name: `${name} feed` }).getByLabel('Off').check();
      await site.locator('iframe.sihi-question').waitFor({ state: 'detached' });
    }
  });

  await step('a Short opens in the normal player', async () => {
    await site.goto('https://www.youtube.com/shorts/abcdefghijk').catch(() => {}); // The redirect interrupts this load.
    await site.waitForURL('**/watch?v=abcdefghijk');
  });

  await step('moving to a Short without a page load is caught too', async () => {
    await site.goto('https://www.youtube.com/');
    await site.waitForFunction(() => document.documentElement.hasAttribute('data-sihi'));
    await site.evaluate(() => { history.pushState({}, '', '/shorts/zyxwvutsrqp'); }).catch(() => {});
    await site.waitForURL('**/watch?v=zyxwvutsrqp');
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
    await dashboard.getByLabel('Games', { exact: true }).check();
    await dashboard.getByText('lichess.org', { exact: true }).waitFor();
    await dashboard.getByLabel('Games', { exact: true }).uncheck();
    await dashboard.getByText('lichess.org', { exact: true }).waitFor({ state: 'detached' });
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
    await popup.getByRole('textbox', { name: 'What gets your time?' }).fill('Databases assignment');
    await popup.getByLabel('Steady').check();
    await popup.getByRole('button', { name: 'Start focusing' }).click();
    await popup.getByRole('timer').waitFor();
    await site.waitForURL(ui('blocked.html#*'));
    await site.getByRole('heading', { name: 'Databases assignment' }).waitFor();
    assert.equal(await site.getByText('I need it for').count(), 0);
    await site.goto('https://www.youtube.com/');
    await question.getByText('Databases assignment has your time').waitFor();
    assert.equal(await question.getByRole('button', { name: /Just browse/ }).count(), 0);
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
    await popup.waitForTimeout(600);
    await popup.screenshot({ path: `${shots}popup-running.png`, fullPage: true });
    await site.goto('https://x.com/home').catch(() => {});
    await site.waitForURL(ui('blocked.html#*'));
    await bringForward(site);
    await site.waitForTimeout(600);
    await site.screenshot({ path: `${shots}blocked.png` });
    await setStorage({ endRequests: { [session.id]: Date.now() - 1000 } });
    await popup.getByRole('button', { name: 'End session', exact: true }).and(popup.locator(':enabled')).click();
    await popup.getByRole('button', { name: 'Start focusing' }).waitFor();
  });

  await step('the blocked page notices that the session ended', async () => {
    await bringForward(site);
    await site.getByText('x.com is open again').waitFor();
    await site.getByRole('button', { name: 'Open x.com' }).click();
    await site.waitForURL('https://x.com/**');
  });

  await step('an Easy session allows a short visit with a reason', async () => {
    await popup.getByLabel('Easy', { exact: true }).check();
    await popup.getByRole('button', { name: 'Start focusing' }).click();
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
    await popup.getByRole('button', { name: 'Start focusing' }).waitFor();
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

  await step('deleting everything clears history, lists and consent', async () => {
    const before = await worker.evaluate(() => chrome.storage.local.get());
    await dashboard.goto(ui('dashboard.html#data'));
    await dashboard.screenshot({ path: `${shots}data.png` });
    await dashboard.getByRole('button', { name: 'Delete everything' }).click();
    await dashboard.getByRole('button', { name: 'Delete it all?' }).click();
    await dashboard.getByLabel('Time the sites I visit').and(dashboard.locator(':not(:checked)')).waitFor();
    assert.deepEqual(await getStorage('thoughts'), []);
    assert.equal((await getStorage('settings')).tracking, false);
    await setStorage(before);
  });

  await step('a finished session is logged, and a reached limit closes the site', async () => {
    const days = await getStorage('days');
    const [day] = Object.values(days);
    Object.assign(day.sites, { 'github.com': 7900, 'youtube.com': 1810, 'learn.ualberta.ca': 3300, 'reddit.com': 900 });
    [0, 0, 0, 0, 0, 0, 0, 0, 1500, 3100, 2700, 0, 0, 3000, 1200].forEach((seconds, hour) => { day.focus[hour] = seconds; });
    Object.assign(day.given, { Aperis: 7200, 'Databases assignment': 3600, 'Call home': 700 });
    Object.assign(day.drift, { 11: 620, 12: 1100, 14: 280 });
    const now = Date.now();
    await setStorage({ days, focusSeconds: 400 * 60, session: { id: 'done', intention: 'Databases assignment', difficulty: 'easy', scope: 'block', start: now - 50 * 60_000, end: now - 1000 } });
    await site.goto('https://www.youtube.com/').catch(() => {});
    await site.getByText("That's your 30 minutes of youtube.com.").waitFor();
    await popup.bringToFront();
    await popup.getByText(/^(49|50) minutes for Databases assignment/).waitFor();
    await popup.screenshot({ path: `${shots}popup-done.png`, fullPage: true });
    await popup.getByRole('button', { name: 'Done', exact: true }).click();
    await popup.getByRole('button', { name: 'Start focusing' }).waitFor();
    await dashboard.goto(ui('dashboard.html#today'));
    await dashboard.locator('.rows .name', { hasText: 'Databases assignment' }).last().waitFor();
    await dashboard.screenshot({ path: `${shots}today.png`, fullPage: true });
  });

  await step('it stays fast with a full history', async () => {
    const [sample] = Object.values(await getStorage('days'));
    const keys = Array.from({ length: 90 }, (_, back) => new Date(Date.now() - back * 86_400_000).toLocaleDateString('en-CA'));
    for (let site_ = 0; site_ < 60; site_ += 1) sample.sites[`site-${site_}.example.com`] = 120;
    await setStorage({ days: Object.fromEntries(keys.map((key) => [key, sample])) });

    const update = await dashboard.evaluate(async () => {
      const times = [];
      for (let run = 0; run < 15; run += 1) {
        const start = performance.now();
        await chrome.runtime.sendMessage({ action: 'sync' });
        times.push(performance.now() - start);
      }
      return times.sort((a, b) => a - b)[7];
    });
    await site.bringToFront();
    const start = Date.now();
    await site.goto('https://x.com/home');
    await question.getByRole('heading', { name: 'What did you come for?' }).waitFor();
    const shown = Date.now() - start;
    const bytes = await worker.evaluate(() => chrome.storage.local.getBytesInUse());
    console.log(`    update ${update.toFixed(0)} ms, question ${shown} ms, storage ${(bytes / 1024).toFixed(0)} KB`);
    assert.ok(update < 120, `an update took ${update} ms`);
    assert.ok(shown < 1200, `the question took ${shown} ms`);
  });

  assert.deepEqual(problems, [], 'no errors in any page or in the worker');
  console.log('\nAll browser checks passed.');
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
