/** Turns what a person types ("https://www.Reddit.com/r/all") into a domain ("reddit.com"), or null. */
export function normalizeDomain(input) {
  const text = String(input ?? '').trim().toLowerCase();
  if (!text) return null;
  const host = hostOf(/^[a-z][a-z\d+.-]*:\/\//.test(text) ? text : `https://${text}`);
  // Require a dot so a typo like "redit" can't silently become a rule that never matches.
  return host && /^[a-z\d-]+(\.[a-z\d-]+)+$/.test(host) ? host : null;
}

/** Host of a web page without "www.", or null for anything that isn't http(s). */
export function hostOf(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    return hostname.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

/** True for the domain itself and its subdomains, but not for lookalikes ("notreddit.com"). */
export function matchesDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

export function findMatch(host, domains) {
  return domains.find((domain) => matchesDomain(host, domain)) ?? null;
}
