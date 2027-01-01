/** Writes the site addresses from sites.js into the manifest, so the two can't drift apart. */
import { readFileSync, writeFileSync } from 'node:fs';
import '../extension/content/sites.js';

const { SITES, matchesOf } = globalThis.SihiSites;
const file = new URL('../extension/manifest.json', import.meta.url);
const manifest = JSON.parse(readFileSync(file, 'utf8'));

manifest.host_permissions = SITES.filter(({ included }) => included).flatMap(matchesOf);
manifest.optional_host_permissions = SITES.filter(({ included }) => !included).flatMap(matchesOf);
manifest.web_accessible_resources = [{ resources: ['ui/question.html'], matches: SITES.flatMap(matchesOf) }];
writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
