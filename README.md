<img src="store/tile-440x280.png" width="440" alt="Drystone: a sheep looking over a dry stone wall">

# Drystone

**Keep the feeds out. Get the work in.**

A free Chrome extension that swaps the home feed on YouTube, X and Reddit for one question: what did you come for? When it's time to work, start a session. Distracting sites are blocked, and every 5 minutes lays a stone in your wall.

No account, no ads, no server. [Everything stays on your computer](PRIVACY.md).

## Try it

1. Download this repository and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder.
4. Pin Drystone from the puzzle icon.

## What it does

- **Feeds:** Off, Calm, Strict or Essentials for each site. Strict shows the question.
- **Sessions:** 5 to 240 minutes. Block a list, or allow only a list.
- **Difficulty:** Easy ends any time, Steady takes a one minute wait, Locked can't be ended early.
- **Daily limits, schedules and parked thoughts.**
- **Focus score:** the share of today's browsing that wasn't on a blocked site. Needs site timing, which is off until you agree.

## Develop

```sh
npm install
npx playwright install chromium   # once, for the browser tests
npm run check                     # lint, unit tests, browser tests
npm run package                   # zip for the Chrome Web Store
npm run store-images              # store pictures, from the real screens
```

There is no build step: `extension/` is what Chrome runs.

| Where | What |
| --- | --- |
| `extension/lib/engine.js` | Every rule, as pure functions of state and time. Start here. |
| `extension/background.js` | Connects the rules to Chrome. The only code that writes storage. |
| `extension/content/rules.js` | Which addresses on each site are feeds. |
| `extension/content/feeds.css` | What gets hidden. Update this when a site changes its layout. |
| `extension/ui/art.js` | Draws the wall, the field and the sheep. |
| `extension/ui/` | Welcome page, popup, dashboard and blocked page. |
| `store/` | Store listing, images and the hand-check list. |

See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md) and the [CHANGELOG](CHANGELOG.md).

## Known limits

- The browser tests use stand-in pages. Check the real sites by hand with [this list](store/try-it.md) after each change.
- A site can run up to 30 seconds past its daily limit.
- Anyone can turn an extension off in `chrome://extensions`, so even Locked is a strong nudge, not a wall.
- It covers Chrome on a computer: not your phone, other browsers or other apps.
- Incognito needs "Allow in Incognito". Blocked pages turn blank there, and nothing is recorded.

## Licence

[MIT](LICENSE). The Overpass font is under the [SIL Open Font License](extension/fonts/OFL.txt). Drystone is not affiliated with YouTube, X or Reddit.
