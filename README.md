# Breakwater

A Chrome extension that quiets feeds and guards focus time. Everything stays on your computer.

## Try it

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose the `extension` folder.
3. Pin Breakwater from the puzzle icon, then start a session from its button.
4. Reload any YouTube, Instagram, X, Facebook or Reddit tabs that were already open.

## What it does

- **Feeds:** Off, Calm, Strict or Essentials for YouTube, Instagram, X, Facebook and Reddit.
- **Sessions:** 5 to 240 minutes. Block a list, or allow only a list.
- **Difficulty:** Easy ends any time, Steady takes a one minute wait, Locked can't be ended early.
- **Daily limits, schedules, parked thoughts,** and a focus score you can check by hand:
  the share of today's browsing that wasn't on a blocked site.

## Develop

```sh
npm install
npx playwright install chromium   # once, for the browser tests
npm run check                     # lint, unit tests, browser tests
npm run package                   # zip for the Chrome Web Store
```

There is no build step: `extension/` is what Chrome runs.

| Where | What |
| --- | --- |
| `extension/lib/engine.js` | Every rule, as pure functions of state and time. Start here. |
| `extension/background.js` | Connects the rules to Chrome. The only code that writes storage. |
| `extension/content/rules.js` | Which addresses on each site are feeds. |
| `extension/content/feeds.css` | What gets hidden. Update this when a site changes its layout. |
| `extension/ui/` | Popup, dashboard and blocked page. |

## Known limits

- The browser tests use stand-in pages. The rules for the real sites need a check by hand,
  signed in, after each change and whenever a site is redesigned.
- A site can run up to 30 seconds past its daily limit.
- Anyone can turn an extension off in `chrome://extensions`, so even Locked is a strong nudge, not a wall.
- It covers Chrome only: not your phone, other browsers or other apps.
- Incognito needs "Allow in Incognito". Blocked pages turn blank there, and time isn't recorded.
