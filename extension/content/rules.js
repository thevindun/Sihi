/**
 * Which pages of each site are feeds, as pure functions. Loaded as a classic script
 * before feeds.js, because content scripts can't be ES modules.
 *
 * Rules use addresses where possible: sites rename their CSS classes all the time,
 * but "/shorts/" rarely changes.
 */
(() => {
  const SITES = {
    'youtube.com': 'youtube',
    'instagram.com': 'instagram',
    'x.com': 'x',
    'twitter.com': 'x',
    'facebook.com': 'facebook',
    'reddit.com': 'reddit',
  };

  const siteForHost = (host) => SITES[host.replace(/^(www|old)\./, '')] ?? null;

  const goTo = (redirect) => ({ redirect });
  const HIDE = { hideFeed: true };
  const SHOW = {};

  /** In a swipeable player, the one that was opened is fine; the next one is the feed. */
  function isNextInSeries(path, previousPath, pattern) {
    const current = path.match(pattern)?.[1];
    const previous = previousPath?.match(pattern)?.[1];
    return Boolean(current && previous && current !== previous);
  }

  const RULES = {
    youtube({ path, strict, essentials }) {
      const short = path.match(/^\/shorts\/([\w-]{5,20})/)?.[1];
      if (short) return goTo(`/watch?v=${short}`);
      if (/^\/(shorts|feed\/(explore|trending))\/?$/.test(path)) return goTo('/');
      if (path === '/' && strict) return HIDE;
      if (path.startsWith('/feed/subscriptions') && essentials) return HIDE;
      return SHOW;
    },

    instagram({ path, previousPath, strict, essentials }) {
      if (/^\/(reels|explore)\/?$/.test(path)) return goTo('/');
      if (isNextInSeries(path, previousPath, /^\/reels?\/([\w-]+)/)) return goTo('/');
      if (path === '/' && essentials) return goTo('/direct/inbox/');
      if (path === '/' && strict) return HIDE;
      return SHOW;
    },

    x({ path, strict, essentials }) {
      if (path === '/home' && essentials) return goTo('/messages');
      if (path === '/home' && strict) return HIDE;
      if (/^\/explore(\/|$)/.test(path)) return HIDE;
      return SHOW;
    },

    facebook({ path, previousPath, strict, essentials }) {
      if (/^\/(reel|watch)\/?$/.test(path)) return goTo('/');
      if (isNextInSeries(path, previousPath, /^\/reel\/(\d+)/)) return goTo('/');
      const home = path === '/' || path === '/home.php';
      if (home && essentials) return goTo('/messages/');
      if (home && strict) return HIDE;
      return SHOW;
    },

    reddit({ path, strict, essentials }) {
      if (/^\/(r\/(popular|all)|explore)(\/|$)/.test(path)) return goTo('/');
      if (/^\/((best|hot|new|top|rising)\/?)?$/.test(path) && strict) return HIDE;
      const community = /^\/r\/[^/]+(\/(best|hot|new|top|rising))?\/?$/.test(path);
      if (community && essentials) return HIDE;
      return SHOW;
    },
  };

  /** What to do on a page: `{ redirect }`, `{ hideFeed: true }`, or `{}` to leave it alone. */
  function route(site, mode, path, previousPath = null) {
    if (mode === 'off') return SHOW;
    const essentials = mode === 'essentials';
    const result = RULES[site]({ path, previousPath, essentials, strict: essentials || mode === 'strict' });
    return result.redirect === path ? SHOW : result;
  }

  globalThis.BreakwaterRules = { siteForHost, route };
})();
