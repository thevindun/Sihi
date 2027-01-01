/** Applies the current mode to a feed site: redirects, the question that replaces a feed, autoplay off. */
(() => {
  const { route, searchPath, siteForHost } = globalThis.DrystoneRules;
  const { drawSheep } = globalThis.DrystoneSheep;
  const site = siteForHost(location.hostname);
  if (!site) return;

  const NAMES = { youtube: 'YouTube', x: 'X', reddit: 'Reddit' };
  const MAX_REDIRECTS = 3;
  const REDIRECT_WINDOW_MS = 10_000;
  const root = document.documentElement;

  let mode = 'off';
  let path = null;
  let pageHandled = false;

  async function loadMode() {
    const { effectiveModes } = await chrome.storage.local.get('effectiveModes');
    setMode(effectiveModes?.[site] ?? 'strict');
  }

  function setMode(next) {
    mode = next;
    if (mode === 'off') delete root.dataset.drystone;
    else root.dataset.drystone = mode;
    applyRoute();
  }

  function checkPath() {
    if (location.pathname === path) return;
    path = location.pathname;
    pageHandled = false;
    applyRoute();
  }

  function applyRoute() {
    const { redirect, hideFeed } = route(site, mode, location.pathname);
    if (redirect && mayRedirect()) {
      location.replace(redirect);
      return;
    }
    root.toggleAttribute('data-drystone-feed-hidden', Boolean(hideFeed));
    showQuestion(Boolean(hideFeed));
  }

  /** Stops a tug of war if a site ever sends people straight back to the page we left. */
  function mayRedirect() {
    const key = 'drystone-redirects';
    const now = Date.now();
    try {
      const recent = JSON.parse(sessionStorage.getItem(key) ?? '[]')
        .filter((time) => now - time < REDIRECT_WINDOW_MS);
      if (recent.length >= MAX_REDIRECTS) return false;
      sessionStorage.setItem(key, JSON.stringify([...recent, now]));
    } catch {
      // Storage can be unavailable; a redirect is still the right default.
    }
    return true;
  }

  let question = null;

  function showQuestion(visible) {
    if (!visible) {
      question?.remove();
      return;
    }
    question ??= createQuestion();
    if (!question.isConnected) root.append(question);
  }

  function createQuestion() {
    const host = document.createElement('drystone-question');
    // A closed shadow root keeps the site's styles out, and keeps the site from reading what is typed.
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; position: fixed; inset: 26vh 0 auto; z-index: 2147483000; display: flex;
        justify-content: center; pointer-events: none; }
      div { position: relative; width: min(480px, 100vw - 32px); pointer-events: auto; }
      svg { position: absolute; right: 22px; top: -62px; width: 104px; height: 74px; }
      form { position: relative; box-sizing: border-box; margin: 0; padding: 26px 28px 24px; background: #f2d487; color: #14242e;
        border-radius: 22px 13px 26px 11px; font: 500 16px/1.4 system-ui, sans-serif; }
      label { display: block; margin-bottom: 14px; font-size: 27px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
      span { display: flex; gap: 8px; }
      input { flex: 1; min-width: 0; box-sizing: border-box; height: 46px; padding: 0 14px; border: 2px solid #14242e;
        border-radius: 11px 8px 12px 7px; background: #fff; color: #14242e; font: inherit; }
      button { height: 46px; padding: 0 18px; border: 0; border-radius: 8px 12px 7px 11px; background: #14242e; color: #fff;
        font: inherit; font-weight: 700; cursor: pointer; }
      :focus-visible { outline: 3px solid #a3106a; outline-offset: 2px; }`;

    const input = document.createElement('input');
    Object.assign(input, { id: 'answer', type: 'search', autocomplete: 'off', placeholder: `Search ${NAMES[site]}` });
    const label = Object.assign(document.createElement('label'), { htmlFor: 'answer', textContent: 'What did you come for?' });
    const button = Object.assign(document.createElement('button'), { textContent: 'Find it' });
    const row = document.createElement('span');
    row.append(input, button);
    const form = document.createElement('form');
    form.append(label, row);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const answer = input.value.trim();
      if (answer) location.assign(searchPath(site, answer));
      else input.focus();
    });

    const picture = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    picture.setAttribute('viewBox', '0 0 120 86');
    picture.setAttribute('aria-hidden', 'true');
    picture.append(drawSheep({ wool: '#dcecf3' }));
    const card = document.createElement('div');
    card.append(picture, form);
    shadow.append(style, card);
    return host;
  }

  // Sites treat single letters as shortcuts ("k" pauses YouTube), so typing here must not reach them.
  for (const type of ['keydown', 'keypress', 'keyup']) {
    window.addEventListener(type, (event) => {
      if (question && event.target === question) event.stopImmediatePropagation();
    }, true);
  }

  /** Small clicks the sites need once per page, tried until the button exists. */
  const PAGE_TASKS = {
    youtube() {
      const toggle = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
      toggle?.click();
      return Boolean(toggle);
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

  function runPageTask() {
    if (mode === 'off' || pageHandled) return;
    pageHandled = PAGE_TASKS[site]?.() ?? true;
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    const next = changes.effectiveModes?.newValue?.[site];
    if (area === 'local' && next && next !== mode) setMode(next);
  });

  // These sites change pages without reloading. The event is instant; the timer catches the rest.
  globalThis.navigation?.addEventListener('currententrychange', checkPath);
  setInterval(() => {
    checkPath();
    runPageTask();
  }, 1000);

  root.dataset.drystoneSite = site;
  path = location.pathname;
  loadMode();
})();
