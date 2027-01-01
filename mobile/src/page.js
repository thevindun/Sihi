/** The script and styles added to each page inside the app. */
const HIDE = {
  youtube: [
    'ytm-reel-shelf-renderer', 'ytm-rich-section-renderer:has(a[href^="/shorts/"])', 'ytm-pivot-bar-item-renderer:has(.pivot-shorts)',
    'ytm-video-with-context-renderer:has(a[href^="/shorts/"])', 'ytm-item-section-renderer[section-identifier="related-items"]',
    '.ytp-ce-element', '.ytp-endscreen-content',
  ],
  instagram: ['a[href="/reels/"]', 'a[href="/explore/"]'],
  facebook: ['[role="tablist"] a[href*="/watch"]', '[role="tablist"] a[href*="/reel"]'],
  x: ['nav a[href="/explore"]'],
};

/**
 * Hides a feed before it can be seen, and tells the app whenever the page changes.
 * These sites change pages without loading, so the app alone would not notice.
 */
export function pageScript(site, browsing) {
  const settings = JSON.stringify({
    feeds: site.feeds.map(({ source }) => source), browsing,
    css: `html[data-sihi-feed] body { visibility: hidden !important; } ${(HIDE[site.id] ?? []).map((rule) => `${rule} { display: none !important; }`).join(' ')}`,
  });
  return `(() => {
    if (window.sihi || window.top !== window) return;
    const sihi = window.sihi = ${settings};
    const feeds = sihi.feeds.map((source) => new RegExp(source));
    const root = document.documentElement;
    const signingIn = () => [...document.querySelectorAll('input[type="password"]')].some((input) => input.offsetParent);
    const covered = () => !sihi.browsing && feeds.some((feed) => feed.test(location.pathname)) && !signingIn();
    let last = '';
    sihi.check = () => {
      if (!document.getElementById('sihi-style') && (document.head || root)) {
        (document.head || root).append(Object.assign(document.createElement('style'), { id: 'sihi-style', textContent: sihi.css }));
      }
      const ask = covered();
      document.documentElement.toggleAttribute('data-sihi-feed', ask);
      if (ask) document.querySelectorAll('video, audio').forEach((media) => media.pause());
      const message = JSON.stringify({ url: location.href, ask });
      if (message !== last) window.ReactNativeWebView.postMessage(last = message);
    };
    for (const name of ['pushState', 'replaceState']) {
      const original = history[name];
      history[name] = function (...args) { const result = original.apply(this, args); sihi.check(); return result; };
    }
    addEventListener('popstate', sihi.check);
    document.addEventListener('DOMContentLoaded', sihi.check);
    document.addEventListener('play', (event) => { if (covered()) event.target.pause(); }, true);
    setInterval(sihi.check, 1000);
    sihi.check();
  })(); true;`;
}

/** Tells a page that is already open whether its feed may show. */
export const browsingScript = (browsing) => `if (window.sihi) { window.sihi.browsing = ${Boolean(browsing)}; window.sihi.check(); } true;`;
