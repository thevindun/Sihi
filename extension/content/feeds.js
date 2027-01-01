/** Applies the current mode to a feed site: redirects, hidden feeds, autoplay off. */
(() => {
  const { route, siteForHost } = globalThis.BreakwaterRules;
  const site = siteForHost(location.hostname);
  if (!site) return;

  const NAMES = { youtube: 'YouTube', instagram: 'Instagram', x: 'X', facebook: 'Facebook', reddit: 'Reddit' };
  const MAX_REDIRECTS = 3;
  const REDIRECT_WINDOW_MS = 10_000;
  const root = document.documentElement;

  let mode = 'off';
  let path = null;
  let previousPath = null;
  let pageHandled = false;

  async function loadMode() {
    const { effectiveModes } = await chrome.storage.local.get('effectiveModes');
    setMode(effectiveModes?.[site] ?? 'calm');
  }

  function setMode(next) {
    mode = next;
    if (mode === 'off') delete root.dataset.breakwater;
    else root.dataset.breakwater = mode;
    applyRoute();
  }

  function checkPath() {
    if (location.pathname === path) return;
    previousPath = path;
    path = location.pathname;
    pageHandled = false;
    applyRoute();
  }

  function applyRoute() {
    const { redirect, hideFeed } = route(site, mode, location.pathname, previousPath);
    if (redirect && mayRedirect()) {
      location.replace(redirect);
      return;
    }
    root.toggleAttribute('data-breakwater-feed-hidden', Boolean(hideFeed));
    showNotice(Boolean(hideFeed));
  }

  /** Stops a tug of war if a site ever sends people straight back to the page we left. */
  function mayRedirect() {
    const key = 'breakwater-redirects';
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

  let notice = null;

  function showNotice(visible) {
    if (!visible) {
      notice?.remove();
      return;
    }
    notice ??= createNotice();
    if (!notice.isConnected) root.append(notice);
  }

  function createNotice() {
    const host = document.createElement('breakwater-notice');
    // A shadow root keeps the site's styles out of the notice and ours out of the site.
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; position: fixed; inset: auto 0 12vh; z-index: 2147483000; display: flex;
        justify-content: center; pointer-events: none; }
      p { margin: 0 16px; padding: 12px 18px; max-width: 42ch; background: #f2d487; color: #14242e;
        border-radius: 14px 9px 16px 8px; font: 500 15px/1.4 system-ui, sans-serif; text-align: center; }`;
    const text = document.createElement('p');
    text.setAttribute('role', 'status');
    text.textContent = `This ${NAMES[site]} feed is hidden. Search for what you came for.`;
    shadow.append(style, text);
    return host;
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

  root.dataset.breakwaterSite = site;
  path = location.pathname;
  loadMode();
})();
