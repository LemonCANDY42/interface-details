// Summarize a results folder written by run.mjs into summary.json and summary.md.
//   node summarize.mjs results/2026-12-10

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AGENTS, inspect } from './run.mjs';

const dir = resolve(process.argv[2] ?? '');
const runs = [];
for (const task of readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
  for (const run of readdirSync(join(dir, task))) {
    const metaPath = join(dir, task, run, 'meta.json');
    if (!existsSync(metaPath)) continue;
    const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    const grade = JSON.parse(readFileSync(join(dir, task, run, 'grade.json'), 'utf8'));
    // Recompute from the transcript, so a better inspect() applies to old results too.
    const seen = inspect(meta.agent, readFileSync(join(dir, task, run, 'transcript.jsonl'), 'utf8'));
    runs.push({ ...meta, ...seen, grade });
  }
}

const tasks = [...new Set(runs.map(r => r.task))].sort();
const agents = Object.keys(AGENTS).filter(a => runs.some(r => r.agent === a));
const conditions = ['without', 'with'].filter(c => runs.some(r => r.condition === c));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');

function group(agent, condition, task = null) {
  const rs = runs.filter(r => r.agent === agent && r.condition === condition && (!task || r.task === task));
  const details = rs.flatMap(r => r.grade.details);
  return {
    runs: rs.length,
    featureDone: rs.filter(r => r.functionalTotal > 0 && r.functionalPassed === r.functionalTotal).length,
    detailsPassed: details.filter(c => c.pass).length,
    detailsTotal: details.length,
    skillLoaded: rs.filter(r => r.skillLoaded).length,
    checkerRun: rs.filter(r => r.checkerRun).length,
    medianSeconds: median(rs.map(r => r.seconds)),
    medianToolCalls: median(rs.map(r => r.toolCalls)),
    medianOutputTokens: median(rs.map(r => r.usage?.output ?? r.usage?.output_tokens ?? 0)),
    totalCostUsd: rs.some(r => r.usage?.costUsd != null) ? Math.round(rs.reduce((t, r) => t + (r.usage?.costUsd ?? 0), 0) * 100) / 100 : null,
    timeouts: rs.filter(r => r.timedOut).length,
  };
}

const summary = { results: dir.split('/').pop(), agents: Object.fromEntries(agents.map(a => [a, AGENTS[a].label])), overall: {}, byTask: {}, byCheck: {} };
for (const a of agents) for (const c of conditions) summary.overall[`${a}/${c}`] = group(a, c);
for (const t of tasks) {
  summary.byTask[t] = {};
  for (const a of agents) for (const c of conditions) summary.byTask[t][`${a}/${c}`] = group(a, c, t);
  for (const r of runs.filter(r => r.task === t)) {
    for (const check of r.grade.details) {
      const key = `${t} / ${check.id}`;
      summary.byCheck[key] ??= {};
      const cell = (summary.byCheck[key][`${r.agent}/${r.condition}`] ??= { passed: 0, runs: 0 });
      cell.runs++; if (check.pass) cell.passed++;
    }
  }
}
writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary, null, 2));

const cols = agents.flatMap(a => conditions.map(c => `${a}/${c}`));
const head = (first) => `| ${first} | ${cols.map(k => { const [a, c] = k.split('/'); return `${a === 'claude' ? 'Claude' : 'Codex'} ${c === 'with' ? 'with skill' : 'without'}`; }).join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|`;
const lines = [`# Eval results: ${summary.results}`, '', `Agents: ${agents.map(a => AGENTS[a].label).join('; ')}.`, ''];
lines.push('## Overall', '', head('Measure'));
const row = (label, f) => lines.push(`| ${label} | ${cols.map(k => f(summary.overall[k])).join(' | ')} |`);
row('Runs', g => g.runs);
row('Feature works (all functional checks pass)', g => `${g.featureDone}/${g.runs}`);
row('Detail checks passed', g => `${g.detailsPassed}/${g.detailsTotal} (${pct(g.detailsPassed, g.detailsTotal)})`);
row('Skill loaded', g => `${g.skillLoaded}/${g.runs}`);
row('Checker run by the agent', g => `${g.checkerRun}/${g.runs}`);
row('Median seconds', g => g.medianSeconds ?? '–');
row('Median tool calls', g => g.medianToolCalls ?? '–');
row('Median output tokens', g => g.medianOutputTokens ?? '–');
row('Total API-equivalent cost (USD, Claude only)', g => g.totalCostUsd ?? '–');
row('Timeouts', g => g.timeouts);
lines.push('', '## Detail checks, passed / runs', '', head('Task / check'));
for (const [key, cells] of Object.entries(summary.byCheck)) {
  lines.push(`| ${key} | ${cols.map(k => (cells[k] ? `${cells[k].passed}/${cells[k].runs}` : '–')).join(' | ')} |`);
}
lines.push('', '## Feature works, by task', '', head('Task'));
for (const t of tasks) lines.push(`| ${t} | ${cols.map(k => `${summary.byTask[t][k].featureDone}/${summary.byTask[t][k].runs}`).join(' | ')} |`);
writeFileSync(join(dir, 'summary.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
