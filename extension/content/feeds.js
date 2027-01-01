/** Runs on the sites you chose. On a feed page it covers the feed, and only the feed, with Sihi's question. */
(() => {
  if (globalThis.sihiLoaded) return; // Sihi also adds itself to tabs that were open before you chose the site.
  globalThis.sihiLoaded = true;

  const { siteFor, isFeed, redirectFor } = globalThis.SihiSites;
  const site = siteFor(location.origin);
  if (!site) return;

  const MAIN = ':is(main, [role="main"]):not([role="dialog"] *)';
  const root = document.documentElement;
  let mode = 'off';
  let path = location.pathname;
  let taskDone = false;
  let question = null;

  /** Some sites sign you in on the same address as their feed. Never stand in front of a password box. */
  const isSignIn = () => [...document.querySelectorAll('input[type="password"]')].some((input) => input.offsetParent);

  const isAsking = () => mode === 'ask' && isFeed(site, location.pathname) && !isSignIn();

  function apply() {
    const redirect = mode !== 'off' && redirectFor(site, location.pathname);
    if (redirect) {
      location.replace(redirect);
      return;
    }
    if (mode === 'off') root.removeAttribute('data-sihi');
    else root.setAttribute('data-sihi', site.id);
    if (isAsking()) ask();
    else if (question?.isConnected) stopAsking();
  }

  /** The question is one of Sihi's own pages in a frame, so the site can't see what is typed into it. */
  function ask() {
    question ??= Object.assign(document.createElement('iframe'), {
      src: chrome.runtime.getURL(`ui/question.html#${site.id}`), title: 'What did you come for?', className: 'sihi-question',
    });
    if (!question.isConnected) {
      root.append(question);
      scrollTo(0, 0);
      for (const media of document.querySelectorAll('video, audio')) media.pause();
    }
    place();
  }

  function stopAsking() {
    question.remove();
    root.removeAttribute('data-sihi-asking');
  }

  /** Covers everything from the feed's top left corner. Without a feed to measure, it covers the whole page. */
  function place() {
    const corner = feedCorner();
    root.setAttribute('data-sihi-asking', corner ? 'feed' : 'page');
    question.style.setProperty('--left', `${corner?.left ?? 0}px`);
    question.style.setProperty('--top', `${corner?.top ?? 0}px`);
  }

  function feedCorner() {
    const mains = [...document.querySelectorAll(MAIN)].map((element) => element.getBoundingClientRect())
      .filter(({ width, top }) => width >= 320 && top < innerHeight / 2)
      .sort((a, b) => b.width - a.width);
    if (mains.length) return inside(mains[0].left, mains[0].top);
    // No main part is marked, so keep only a tall menu down the left side.
    const menu = [...document.querySelectorAll('nav, [role="navigation"]')].map((element) => element.getBoundingClientRect())
      .find(({ left, width, height }) => left < 20 && width > 0 && width < innerWidth / 3 && height > innerHeight * 0.6);
    return menu ? inside(menu.right, 0) : null;
  }

  function inside(left, top) {
    const corner = { left: Math.max(0, Math.round(left)), top: Math.max(0, Math.round(top)) };
    return innerWidth - corner.left >= 320 ? corner : null; // Too narrow to read, so cover the page instead.
  }

  // A covered feed must not play sound behind the question.
  document.addEventListener('play', (event) => { if (isAsking()) event.target.pause(); }, true);

  /** Small clicks that Calm needs once per page, tried until the button exists. */
  const TASKS = {
    youtube() {
      const autoplay = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
      autoplay?.click();
      return Boolean(autoplay);
    },
    x() {
      if (path !== '/home') return true;
      const tabs = document.querySelectorAll('[data-testid="primaryColumn"] [role="tablist"] [role="tab"]');
      // The first tab is "For you" and the second is "Following", in every language.
      if (tabs.length < 2) return false;
      if (tabs[0].getAttribute('aria-selected') === 'true') tabs[1].click();
      return true;
    },
  };

  function checkPath() {
    if (location.pathname === path) return;
    path = location.pathname;
    taskDone = false;
    apply();
  }

  // These sites change pages without reloading. The event is instant; the timer catches the rest.
  globalThis.navigation?.addEventListener('currententrychange', checkPath);
  addEventListener('resize', () => { if (question?.isConnected) place(); });
  document.addEventListener('DOMContentLoaded', apply);

  let ticks = 0;
  setInterval(() => {
    if (document.hidden || mode === 'off') return; // Costs nothing in the tabs you aren't looking at.
    ticks += 1;
    const settling = ticks < 20; // The page is still being built for its first few seconds.
    if (!settling && ticks % 4) return;
    checkPath();
    if (isFeed(site, path)) apply();
    if (!taskDone) taskDone = TASKS[site.id]?.() ?? true;
  }, 250);

  function setMode(modes) {
    mode = modes?.[site.id] ?? 'off';
    apply();
  }
  chrome.storage.local.onChanged.addListener(({ siteModes }) => { if (siteModes) setMode(siteModes.newValue); });
  chrome.storage.local.get('siteModes').then(({ siteModes }) => setMode(siteModes));
})();
