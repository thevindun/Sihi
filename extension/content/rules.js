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
    'x.com': 'x',
    'twitter.com': 'x',
    'reddit.com': 'reddit',
  };

  const siteForHost = (host) => SITES[host.replace(/^(www|old)\./, '')] ?? null;

  /** Where each site keeps its own search, so an answer to "What did you come for?" goes straight there. */
  const SEARCH = {
    youtube: '/results?search_query=',
    x: '/search?q=',
    reddit: '/search/?q=',
  };

  const searchPath = (site, query) => SEARCH[site] + encodeURIComponent(query);

  const goTo = (redirect) => ({ redirect });
  const HIDE = { hideFeed: true };
  const SHOW = {};

  const RULES = {
    youtube({ path, strict, essentials }) {
      const short = path.match(/^\/shorts\/([\w-]{5,20})/)?.[1];
      if (short) return goTo(`/watch?v=${short}`);
      if (/^\/(shorts|feed\/(explore|trending))\/?$/.test(path)) return goTo('/');
      if (path === '/' && strict) return HIDE;
      if (path.startsWith('/feed/subscriptions') && essentials) return HIDE;
      return SHOW;
    },

    x({ path, strict, essentials }) {
      if (path === '/home' && essentials) return goTo('/messages');
      if (path === '/home' && strict) return HIDE;
      if (/^\/explore(\/|$)/.test(path)) return HIDE;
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
  function route(site, mode, path) {
    if (mode === 'off') return SHOW;
    const essentials = mode === 'essentials';
    const result = RULES[site]({ path, essentials, strict: essentials || mode === 'strict' });
    return result.redirect === path ? SHOW : result;
  }

  globalThis.DrystoneRules = { siteForHost, route, searchPath };
})();
