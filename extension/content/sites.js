/**
 * Every site whose feed Sihi can replace. To add one, add an entry here and its address in the manifest.
 *
 * `feeds` are the pages that exist to keep you scrolling. Sihi covers the whole page there, so nothing
 * depends on a site's ever-changing markup. Everything else on the site is left alone.
 *
 * A classic script, because content scripts can't be modules. Modules import it for its side effect.
 */
(() => {
  const HOME = /^\/$/;

  const SITES = [
    {
      id: 'youtube', name: 'YouTube', origin: 'https://www.youtube.com', included: true, calm: 'No Shorts, autoplay or end cards',
      feeds: [HOME, /^\/(feed\/(explore|trending)|shorts)\/?$/], search: '/results?search_query={q}',
      links: [['Subscriptions', '/feed/subscriptions'], ['Playlists', '/feed/playlists']],
      redirect: (path) => path.replace(/^\/shorts\/([\w-]{5,20}).*$/, '/watch?v=$1'),
    },
    {
      id: 'x', name: 'X', origin: 'https://x.com', included: true, calm: 'Opens on Following, no trends',
      also: ['https://twitter.com'], feeds: [/^\/(home|explore(\/.*)?)?$/], search: '/search?q={q}',
      links: [['Messages', '/messages'], ['Notifications', '/notifications']],
    },
    {
      id: 'reddit', name: 'Reddit', origin: 'https://www.reddit.com', included: true,
      also: ['https://old.reddit.com'], feeds: [/^\/((best|hot|new|top|rising)\/?)?$/, /^\/(r\/(popular|all)|explore)(\/|$)/],
      search: '/search/?q={q}', links: [['Notifications', '/notifications']],
    },
    {
      id: 'instagram', name: 'Instagram', origin: 'https://www.instagram.com',
      feeds: [HOME, /^\/reels(\/|$)/, /^\/explore\/?$/], search: '/explore/search/keyword/?q={q}',
      links: [['Messages', '/direct/inbox/']],
    },
    {
      id: 'facebook', name: 'Facebook', origin: 'https://www.facebook.com',
      feeds: [/^\/(home\.php|reel\/?|watch\/?)?$/], search: '/search/top/?q={q}',
      links: [['Messages', '/messages/'], ['Events', '/events/']],
    },
    {
      id: 'tiktok', name: 'TikTok', origin: 'https://www.tiktok.com',
      feeds: [/^\/([a-z]{2}(-[A-Z]{2})?\/?)?$/, /^\/(foryou|explore|following|friends|live)(\/|$)/], search: '/search?q={q}',
      links: [['Messages', '/messages']],
    },
    {
      id: 'threads', name: 'Threads', origin: 'https://www.threads.com', also: ['https://www.threads.net'],
      feeds: [HOME, /^\/(for_you|following)\/?$/], search: '/search?q={q}', links: [['Activity', '/activity']],
    },
    {
      id: 'linkedin', name: 'LinkedIn', origin: 'https://www.linkedin.com',
      feeds: [HOME, /^\/feed\/?$/], search: '/search/results/all/?keywords={q}',
      links: [['Messages', '/messaging/'], ['Jobs', '/jobs/']],
    },
    {
      id: 'bluesky', name: 'Bluesky', origin: 'https://bsky.app',
      feeds: [HOME], search: '/search?q={q}', links: [['Notifications', '/notifications'], ['Chat', '/messages']],
    },
    {
      id: 'pinterest', name: 'Pinterest', origin: 'https://www.pinterest.com', also: ['https://ca.pinterest.com'],
      feeds: [HOME, /^\/ideas\/?$/], search: '/search/pins/?q={q}', links: [],
    },
    {
      id: 'tumblr', name: 'Tumblr', origin: 'https://www.tumblr.com',
      feeds: [HOME, /^\/(dashboard|explore)(\/|$)/], search: '/search/{q}', links: [],
    },
    {
      id: 'quora', name: 'Quora', origin: 'https://www.quora.com',
      feeds: [HOME], search: '/search?q={q}', links: [['Notifications', '/notifications']],
    },
    {
      id: 'twitch', name: 'Twitch', origin: 'https://www.twitch.tv',
      feeds: [HOME, /^\/directory(\/all)?\/?$/], search: '/search?term={q}', links: [['Following', '/directory/following']],
    },
    {
      id: 'netflix', name: 'Netflix', origin: 'https://www.netflix.com',
      feeds: [/^\/browse\/?$/, /^\/latest\/?$/], search: '/search?q={q}', links: [['My List', '/browse/my-list']],
    },
  ];

  const siteFor = (origin) => SITES.find((site) => site.origin === origin || site.also?.includes(origin)) ?? null;
  const siteById = (id) => SITES.find((site) => site.id === id) ?? null;

  /** Address patterns for Chrome's permission and script systems. */
  const matchesOf = (site) => [site.origin, ...(site.also ?? [])].map((origin) => `${origin}/*`);

  const isFeed = (site, path) => site.feeds.some((pattern) => pattern.test(path));

  const searchUrl = (site, query) => site.origin + site.search.replace('{q}', () => encodeURIComponent(query));

  /** Where a page should go instead, or null. Used for Shorts, which open in the normal player. */
  function redirectFor(site, path) {
    const target = site.redirect?.(path) ?? path;
    return target === path ? null : target;
  }

  globalThis.SihiSites = { SITES, siteFor, siteById, matchesOf, isFeed, searchUrl, redirectFor };
})();
