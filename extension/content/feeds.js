/** Runs on the sites you chose. On a feed page it covers everything with Sihi's question. */
(() => {
  if (globalThis.sihiLoaded) return; // Sihi also adds itself to tabs that were open before you chose the site.
  globalThis.sihiLoaded = true;

  const { siteFor, isFeed, redirectFor } = globalThis.SihiSites;
  const site = siteFor(location.origin);
  if (!site) return;

  const root = document.documentElement;
  let mode = 'off';
  let path = location.pathname;
  let taskDone = false;
  let question = null;

  const isAsking = () => mode === 'ask' && isFeed(site, location.pathname);

  function apply() {
    const redirect = mode !== 'off' && redirectFor(site, location.pathname);
    if (redirect) {
      location.replace(redirect);
      return;
    }
    root.toggleAttribute('data-sihi', mode !== 'off');
    root.toggleAttribute('data-sihi-asking', isAsking());
    if (isAsking()) ask();
    else question?.remove();
  }

  /** The question is one of Sihi's own pages in a frame, so the site can't see what is typed into it. */
  function ask() {
    question ??= Object.assign(document.createElement('iframe'), {
      src: chrome.runtime.getURL(`ui/question.html#${site.id}`), title: 'What did you come for?', className: 'sihi-question',
    });
    if (!question.isConnected) root.append(question);
    for (const media of document.querySelectorAll('video, audio')) media.pause();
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
  setInterval(() => {
    if (document.hidden) return; // Costs nothing in the tabs you aren't looking at.
    checkPath();
    if (mode !== 'off' && !taskDone) taskDone = TASKS[site.id]?.() ?? true;
  }, 1000);

  function setMode(modes) {
    mode = modes?.[site.id] ?? 'off';
    apply();
  }
  chrome.storage.local.onChanged.addListener(({ siteModes }) => { if (siteModes) setMode(siteModes.newValue); });
  chrome.storage.local.get('siteModes').then(({ siteModes }) => setMode(siteModes));
})();
