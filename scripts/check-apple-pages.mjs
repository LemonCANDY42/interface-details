// Detects changes to the Apple pages listed in claims/apple-pages.json.
// Each page is fetched from Apple's JSON endpoint and hashed over its own content (title, abstract,
// body sections), not over metadata or linked pages, so only an edit to the page itself counts.
// Exit 1 when a page changed or can't be read. `--update` records the current hashes after a review.

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = new URL('../claims/apple-pages.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const update = process.argv.includes('--update');

// Rules must name ids that exist, so a renamed rule can't leave a stale watch entry.
const ruleIds = new Set(
  [...readFileSync(new URL('../skills/interface-details/references/windows-and-touch.md', import.meta.url), 'utf8')
    .matchAll(/^### `([^`]+)`/gm)].map(m => m[1]),
);

function contentHash(doc) {
  const content = {
    title: doc.metadata?.title ?? null,
    abstract: doc.abstract ?? null,
    primaryContentSections: doc.primaryContentSections ?? null,
    sections: doc.sections ?? null,
  };
  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

async function fetchJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

const problems = [];
for (const page of data.pages) {
  for (const id of page.rules) if (!ruleIds.has(id)) problems.push(`${page.title}: unknown rule id \`${id}\``);
  let hash;
  try {
    hash = contentHash(await fetchJson(page.json));
  } catch (err) {
    problems.push(`${page.title}: can't read ${page.json} (${err.message})`);
    continue;
  }
  if (update) {
    if (page.sha256 !== hash) console.log(`updated: ${page.title}`);
    page.sha256 = hash;
  } else if (page.sha256 !== hash) {
    problems.push(`${page.title} changed: ${page.url}\n  reread it and recheck ${page.rules.map(r => `\`${r}\``).join(', ')}`);
  }
}

if (update) {
  data.checked = new Date().toISOString().slice(0, 10);
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`${data.pages.length} Apple pages ${update ? 'recorded' : 'unchanged'}.`);
}
