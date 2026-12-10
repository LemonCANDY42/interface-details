// Structural checks for the skill: frontmatter limits, body length, links, and the rule format
// (every rule has an id, Do, Fails, Check, and a Source with the date it was last checked).

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = join(root, 'skills');
const errors = [];
const ruleIds = new Map(); // id -> file

const MAX_DESCRIPTION = 1024; // agent skill spec limit
const MAX_BODY_WORDS = 700; // keeps the always-loaded part small
const FIELDS = ['Do', 'Fails', 'Check', 'Source'];

for (const name of readdirSync(skillsDir)) {
  const dir = join(skillsDir, name);
  const skillPath = join(dir, 'SKILL.md');
  if (!existsSync(skillPath)) continue;
  const raw = readFileSync(skillPath, 'utf8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) { errors.push(`${name}/SKILL.md: no frontmatter`); continue; }
  const [, front, body] = match;

  const nameField = front.match(/^name:\s*(.+)$/m)?.[1]?.trim();
  if (nameField !== name) errors.push(`${name}/SKILL.md: name "${nameField}" doesn't match its folder`);

  const descMatch = front.match(/^description:\s*>-?\n([\s\S]*?)(?=^\S|$(?![\s\S]))/m) ?? front.match(/^description:\s*(.+)$/m);
  const description = (descMatch?.[1] ?? '').split('\n').map(l => l.trim()).join(' ').trim();
  if (!description) errors.push(`${name}/SKILL.md: empty description`);
  if (description.length > MAX_DESCRIPTION) errors.push(`${name}/SKILL.md: description is ${description.length} chars (max ${MAX_DESCRIPTION})`);

  const words = body.split(/\s+/).filter(Boolean).length;
  if (words > MAX_BODY_WORDS) errors.push(`${name}/SKILL.md: body is ${words} words (max ${MAX_BODY_WORDS})`);

  for (const [, target] of body.matchAll(/\]\(([^)#\s]+)\)/g)) {
    if (/^[a-z]+:/.test(target)) continue;
    if (!existsSync(join(dir, target))) errors.push(`${name}/SKILL.md: broken link ${target}`);
  }

  const refDir = join(dir, 'references');
  if (!existsSync(refDir)) continue;
  for (const file of readdirSync(refDir).filter(f => f.endsWith('.md'))) {
    const rel = `${name}/references/${file}`;
    const lines = readFileSync(join(refDir, file), 'utf8').split('\n');
    let rule = null;
    const finish = () => {
      if (!rule) return;
      const missing = FIELDS.filter(f => !rule.fields.includes(f));
      if (missing.length) errors.push(`${rel}: rule \`${rule.id}\` is missing ${missing.join(', ')}`);
      const order = rule.fields.filter(f => FIELDS.includes(f));
      if (!missing.length && order.join() !== FIELDS.join()) errors.push(`${rel}: rule \`${rule.id}\` fields out of order (${order.join(', ')})`);
      if (rule.source && !/Checked \d{4}-\d{2}-\d{2}\.?$/.test(rule.source)) errors.push(`${rel}: rule \`${rule.id}\` Source has no "Checked YYYY-MM-DD"`);
    };
    for (const line of lines) {
      if (line.startsWith('#')) {
        finish();
        rule = null;
        const heading = line.match(/^### `([^`]+)` \S/);
        if (line.startsWith('### ') && !heading) errors.push(`${rel}: rule heading needs "### \`id\` Title": ${line}`);
        if (heading) {
          const id = heading[1];
          if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) errors.push(`${rel}: rule id \`${id}\` isn't kebab-case`);
          if (ruleIds.has(id)) errors.push(`${rel}: rule id \`${id}\` also used in ${ruleIds.get(id)}`);
          ruleIds.set(id, rel);
          rule = { id, fields: [], source: null };
        }
        continue;
      }
      const field = line.match(/^- (Do|Fails|Check|Source): /);
      if (rule && field) {
        rule.fields.push(field[1]);
        if (field[1] === 'Source') rule.source = line.trim();
      }
    }
    finish();
  }
}

// Claims must point at a rule that exists in the file they name.
const { claims } = JSON.parse(readFileSync(join(root, 'claims', 'web-bcd.json'), 'utf8'));
for (const claim of claims) {
  const owner = ruleIds.get(claim.rule);
  if (!owner) errors.push(`claims/web-bcd.json: unknown rule \`${claim.rule}\``);
  else if (!claim.file.endsWith(owner)) errors.push(`claims/web-bcd.json: rule \`${claim.rule}\` is in ${owner}, not ${claim.file}`);
}

if (errors.length) {
  console.error(errors.map(e => `- ${e}`).join('\n'));
  process.exit(1);
}
console.log(`Lint passed: ${ruleIds.size} rules, ${claims.length} claims.`);
