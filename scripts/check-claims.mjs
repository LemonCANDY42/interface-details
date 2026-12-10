// Checks every browser-version claim in claims/web-bcd.json against MDN browser-compat-data,
// and that the claim's text still appears in the reference it describes.
// Exit 1 on any mismatch, so CI (and the weekly run against the latest data) fails loudly.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bcd = require('@mdn/browser-compat-data');
const bcdVersion = bcd.__meta?.version ?? 'unknown';
const { claims } = JSON.parse(readFileSync(new URL('../claims/web-bcd.json', import.meta.url)));

const compare = (a, b) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
};

// First release with support. "any" counts partial implementations, "full" doesn't.
// Flagged, prefixed and renamed implementations never count; ranged versions ("≤18") keep their number.
function firstSupport(statements, mode) {
  const list = (Array.isArray(statements) ? statements : [statements]).filter(Boolean);
  const versions = list
    .filter(s => !s.flags && !s.prefix && !s.alternative_name)
    .filter(s => mode === 'any' || !s.partial_implementation)
    .map(s => s.version_added)
    .filter(v => typeof v === 'string' && v !== 'preview')
    .map(v => v.replace(/^≤/, ''));
  if (versions.length === 0) return false;
  return versions.sort(compare)[0];
}

const failures = [];
for (const claim of claims) {
  const where = `${claim.rule} (${claim.key})`;
  const text = readFileSync(new URL(`../${claim.file}`, import.meta.url), 'utf8');
  if (!text.includes(claim.text)) failures.push(`${where}: text not found in ${claim.file}: "${claim.text}"`);

  const feature = claim.key.split('.').reduce((node, part) => node?.[part], bcd);
  if (!feature?.__compat) { failures.push(`${where}: key not in browser-compat-data ${bcdVersion}`); continue; }

  for (const [browser, expected] of Object.entries(claim.expect)) {
    const actual = firstSupport(feature.__compat.support[browser], claim.mode ?? 'any');
    if (actual !== expected) {
      failures.push(`${where}: ${browser} expected ${JSON.stringify(expected)}, data says ${JSON.stringify(actual)} (mode ${claim.mode ?? 'any'})`);
    }
  }
}

if (failures.length) {
  console.error(`Browser claims out of date against @mdn/browser-compat-data ${bcdVersion}:`);
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}
console.log(`${claims.length} browser claims match @mdn/browser-compat-data ${bcdVersion}.`);
