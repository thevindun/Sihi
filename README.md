<img src="store/tile-440x280.png" width="440" alt="Sihi: light coming back from behind an eclipse">

# Sihi

**Less feed, more focus.**

A free Chrome extension and phone app for a less distracting web. Instead of a feed, you get one question: what did you come for? When it's time to work, start a session. Distracting sites are blocked, the light comes back as you go, and every minute is credited to something you said matters.

Sihi is from *sihiya*, the Sinhala word for mindful attention. No account, no ads, no server. [Everything stays on your computer](PRIVACY.md).

## Status

Finished, January 2027. Built as a personal tool and not in active development. There are no plans for the Chrome Web Store: free tools such as Intention and StillTabs already serve most people well. You're welcome to use it, learn from it or fork it.

## Try it

1. Download this repository and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder.
4. Pin Sihi from the puzzle icon.

## What it does

- **Feeds:** asks first on 14 sites, from YouTube and Instagram to LinkedIn. Only the feed is covered, so the site's own menu, search and messages still work.
- **Five minutes of browsing** when you want it, up to 5 times a day.
- **Sessions:** 5 to 240 minutes. Block a list, or allow only a list.
- **Difficulty:** Easy ends any time, Steady takes a one minute wait, Locked can't be ended early.
- **Daily limits, schedules and parked thoughts.**
- **What matters:** name up to three things you want more time for. They're one click away whenever a feed is about to start, and you see how much time each one really got.
- **Block a whole kind** of site in one click: social, video, games, news, sports or shopping.
- **Good days:** 20 minutes of focus makes a good day, and two rest days in a row don't break the count. Nothing is ever taken away.
- **Focus score:** the share of today's browsing that wasn't on a blocked site. Needs site timing, which is off until you agree.

## On your phone

See [mobile/README.md](mobile/README.md). It opens 13 of the same sites without their feeds.

## Instagram and Facebook

Their owner, Meta, has banned people over tools that change its feeds. Sihi only changes what you see and never touches your account, but the risk isn't zero. Switch them off under Feeds for any account you can't afford to lose.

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
| `extension/content/sites.js` | Every supported site: its feed pages, search and links. Add sites here, then run `npm run manifest`. |
| `extension/content/feeds.js` | Covers a feed page with the question. |
| `extension/lib/bond.js` | Good days, daily light and milestones. |
| `extension/ui/` | Welcome page, popup, question, dashboard, blocked page, and `art.js` for the drawings. |
| `mobile/` | The phone app, built with Expo. Its rules are in `src/rules.js`. |
| `store/` | Store listing, images and the hand-check list. |

See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md) and the [CHANGELOG](CHANGELOG.md).

## Known limits

- The browser tests use stand-in pages. Check the real sites by hand with [this list](store/try-it.md) after each change.
- A site can run up to 30 seconds past its daily limit.
- Anyone can turn an extension off in `chrome://extensions`, so even Locked is a strong nudge, not a wall.
- The extension covers Chrome on a computer, not other browsers or other apps.
- Incognito needs "Allow in Incognito". Blocked pages turn blank there, and nothing is recorded.

## Licence

[MIT](LICENSE). The Geist font is under the [SIL Open Font License](extension/fonts/OFL.txt). Sihi is not affiliated with any of the sites it works on.
