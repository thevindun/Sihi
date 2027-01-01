# Contributing

The most useful help is a [broken feed report](https://github.com/thevindun/breakwater/issues/new?template=broken-feed.yml). Sites change often.

To change the code:

1. Open an issue first for anything bigger than a fix.
2. Branch from `main`, and keep each pull request to one change.
3. Put new rules in `extension/lib/engine.js` or `extension/content/rules.js`, with a test.
4. Run `npm run check`. It must pass.
5. Update the readme, privacy policy and changelog in the same pull request.

Changes that add a server, analytics, ads, outside code or a new permission won't be accepted without a discussion first.
