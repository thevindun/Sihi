# Security

Please report a security problem privately: open the repository's **Security** tab and choose **Report a vulnerability**. Don't open a public issue for it.

Only the newest version gets fixes.

What Sihi relies on, and what a report should try to break:

- It makes no network requests and loads no outside code.
- Only its own pages can change its data. The background worker checks the sender of every message.
- Text from people and sites is always inserted as text, never as HTML.
- The blocked page only opens `http` and `https` addresses.
- What is typed into the question on a site can't be read by that site until it is submitted as a search, because the question is Sihi's own page in a frame.
