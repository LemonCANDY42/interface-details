// Run the agent evals: each task × agent × condition (with or without the skill) × repetition,
// in a fresh copy of the task's starter, then grade it with Playwright and the checker.
//
//   node run.mjs --out results/2026-12-10 [--tasks a,b] [--agents claude,codex] [--conditions without,with]
//                [--reps 3] [--concurrency 3] [--dry-run]
//
// Clean agents, so the only difference between conditions is the skill:
//   Claude Code: --setting-sources project,local --strict-mcp-config (no user CLAUDE.md, skills, hooks or MCP);
//                the skill, when present, is a project skill in .claude/skills/.
//   Codex:       a private CODEX_HOME and HOME (no user AGENTS.md, skills or config), reusing the existing
//                login through a symlink to ~/.codex/auth.json; the skill, when present, is in .agents/skills/.
// Work folders live outside the repository (EVAL_WORK or the system temp folder). Results that get
// published have local paths and e-mail addresses scrubbed.

import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeTask } from './grade.mjs';
import { check } from '../skills/interface-details/scripts/check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '../skills/interface-details');
const tasksDir = join(here, 'tasks');

export const AGENTS = {
  claude: { model: 'sonnet', label: 'Claude Code (Sonnet)' },
  codex: { model: 'gpt-6.2-sol', effort: 'medium', label: 'Codex (gpt-6.2-sol, medium)' },
};
const TIMEOUT_MS = 15 * 60 * 1000;
const CLAUDE_TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Skill', 'Bash(ls:*)', 'Bash(cat:*)', 'Bash(node:*)', 'Bash(npx:*)', 'Bash(grep:*)', 'Bash(find:*)'];

function args(argv) {
  const o = { tasks: null, agents: ['claude', 'codex'], conditions: ['without', 'with'], reps: 3, concurrency: 3, out: null, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--tasks') o.tasks = next().split(',');
    else if (a === '--agents') o.agents = next().split(',');
    else if (a === '--conditions') o.conditions = next().split(',');
    else if (a === '--reps') o.reps = Number(next());
    else if (a === '--concurrency') o.concurrency = Number(next());
    else if (a === '--out') o.out = resolve(next());
    else if (a === '--dry-run') o.dryRun = true;
    else throw new Error(`Unknown argument ${a}`);
  }
  if (!o.out) throw new Error('--out is required');
  o.tasks ??= readdirSync(tasksDir).filter(t => existsSync(join(tasksDir, t, 'grade.mjs')));
  return o;
}

function git(cwd, ...a) {
  return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

function prepare(job, workRoot) {
  const app = join(workRoot, job.id, 'app');
  rmSync(dirname(app), { recursive: true, force: true });
  mkdirSync(app, { recursive: true });
  cpSync(join(tasksDir, job.task, 'starter'), app, { recursive: true });
  git(app, 'init', '-q');
  git(app, '-c', 'user.name=eval', '-c', 'user.email=eval@localhost', 'add', '-A');
  git(app, '-c', 'user.name=eval', '-c', 'user.email=eval@localhost', 'commit', '-q', '-m', 'starter');
  writeFileSync(join(app, '.git', 'info', 'exclude'), '.claude/\n.agents/\n');
  if (job.condition === 'with') {
    const target = job.agent === 'claude' ? '.claude/skills/interface-details' : '.agents/skills/interface-details';
    cpSync(skillDir, join(app, target), { recursive: true });
  }
  return app;
}

function codexEnv(workRoot) {
  const root = join(workRoot, '_codex');
  const codexHome = join(root, 'codex-home'), home = join(root, 'home');
  if (!existsSync(codexHome)) {
    mkdirSync(codexHome, { recursive: true });
    mkdirSync(home, { recursive: true });
    symlinkSync(join(homedir(), '.codex', 'auth.json'), join(codexHome, 'auth.json'));
    writeFileSync(join(codexHome, 'config.toml'), `model = "${AGENTS.codex.model}"\nmodel_reasoning_effort = "${AGENTS.codex.effort}"\n`);
  }
  return { ...process.env, CODEX_HOME: codexHome, HOME: home };
}

function command(job, app, prompt, workRoot) {
  if (job.agent === 'claude') {
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^CLAUDE_CODE_|^CLAUDECODE$/.test(k)) delete env[k];
    return {
      cmd: 'claude',
      argv: ['-p', prompt, '--setting-sources', 'project,local', '--strict-mcp-config', '--model', AGENTS.claude.model,
        '--no-session-persistence', '--permission-mode', 'acceptEdits', '--allowedTools', ...CLAUDE_TOOLS,
        '--output-format', 'stream-json', '--verbose'],
      env,
    };
  }
  return {
    cmd: 'codex',
    argv: ['exec', '--ephemeral', '--skip-git-repo-check', '-s', 'workspace-write', '-C', app, '--json', prompt],
    env: codexEnv(workRoot),
  };
}

function runAgent(job, app, prompt, workRoot) {
  const { cmd, argv, env } = command(job, app, prompt, workRoot);
  return new Promise((resolvePromise) => {
    const started = Date.now();
    const child = spawn(cmd, argv, { cwd: app, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGTERM'); } catch {} }, TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise({ code, timedOut, ms: Date.now() - started, stdout, stderr });
    });
  });
}

// What the agent actually did, from its tool calls only (skill text quoted in a tool result doesn't count).
export function inspect(agent, transcript) {
  const actions = [];
  let usage = null;
  for (const line of transcript.split('\n')) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (agent === 'claude') {
      if (e.type === 'assistant') for (const c of e.message?.content ?? []) if (c.type === 'tool_use') actions.push({ tool: c.name, text: JSON.stringify(c.input) });
      if (e.type === 'result') usage = { input: e.usage?.input_tokens, cacheRead: e.usage?.cache_read_input_tokens, cacheWrite: e.usage?.cache_creation_input_tokens, output: e.usage?.output_tokens, costUsd: e.total_cost_usd, turns: e.num_turns };
    } else {
      if (e.type === 'item.completed' && e.item?.type === 'command_execution') actions.push({ tool: 'shell', text: String(e.item.command) });
      if (e.type === 'turn.completed') usage = e.usage ?? usage;
    }
  }
  const skillLoaded = actions.some(a => (a.tool === 'Skill' && /"interface-details"/.test(a.text)) || /interface-details\/SKILL\.md/.test(a.text));
  const referencesRead = [...new Set(actions.flatMap(a => [...a.text.matchAll(/references\/([a-z-]+\.md)/g)].map(m => m[1])))];
  const checkerRun = actions.some(a => (a.tool === 'Bash' || a.tool === 'shell') && /check\.mjs/.test(a.text));
  return { skillLoaded, referencesRead, checkerRun, usage, toolCalls: actions.length };
}

// Published transcripts keep the agent's commands, messages and edits but not raw tool output:
// agents list folders like /Applications or /tmp, whose contents describe the machine. diff.patch has the change.
export function publishable(agent, transcript) {
  return transcript.split('\n').map((line) => {
    let e; try { e = JSON.parse(line); } catch { return line; }
    if (agent === 'claude' && e.type === 'user') {
      delete e.tool_use_result;
      for (const c of e.message?.content ?? []) if (c.type === 'tool_result') c.content = '<tool output omitted>';
    }
    if (agent === 'codex' && e.item && 'aggregated_output' in e.item) e.item.aggregated_output = '<output omitted>';
    return JSON.stringify(e);
  }).join('\n');
}

export function scrub(text, workRoot) {
  const user = userInfo().username;
  return text
    .replace(new RegExp(`\\b${user}\\b`, 'g'), 'user')
    .split(workRoot).join('<work>')
    .split(workRoot.replace(/[/.]/g, '-')).join('<work>') // Claude Code's per-project folder name
    .split(resolve(here, '..')).join('<repo>')
    .split(homedir()).join('~')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, (m) => (m === 'eval@localhost' ? m : '<email>'))
    .replace(/\/(?:private\/)?(?:tmp|var\/folders)\/[^\s"'\\]+/g, '<tmp>');
}

async function runJob(job, opts, workRoot) {
  const out = join(opts.out, job.task, `${job.agent}-${job.condition}-${job.rep}`);
  mkdirSync(out, { recursive: true });
  const prompt = readFileSync(join(tasksDir, job.task, 'prompt.md'), 'utf8').trim();
  const app = prepare(job, workRoot);
  const run = await runAgent(job, app, prompt, workRoot);
  git(app, 'add', '-A');
  const diff = git(app, 'diff', '--cached');
  let grade, checker;
  try { grade = await gradeTask(job.task, app); } catch (e) { grade = { task: job.task, error: String(e.message ?? e), functional: [], details: [] }; }
  try { checker = check([app]); } catch (e) { checker = { error: String(e.message ?? e), findings: [] }; }
  const meta = {
    ...job, agentLabel: AGENTS[job.agent].label, exitCode: run.code, timedOut: run.timedOut, seconds: Math.round(run.ms / 1000),
    ...inspect(job.agent, run.stdout),
    functionalPassed: grade.functional.filter(c => c.pass).length, functionalTotal: grade.functional.length,
    detailsPassed: grade.details.filter(c => c.pass).length, detailsTotal: grade.details.length,
    checkerCertain: checker.findings.filter(f => f.tier === 'certain').length,
    checkerPossible: checker.findings.filter(f => f.tier === 'possible').length,
  };
  writeFileSync(join(out, 'transcript.jsonl'), scrub(publishable(job.agent, run.stdout), workRoot));
  writeFileSync(join(out, 'stderr.log'), scrub(run.stderr, workRoot).slice(-20000));
  writeFileSync(join(out, 'diff.patch'), scrub(diff, workRoot));
  writeFileSync(join(out, 'grade.json'), scrub(JSON.stringify(grade, null, 2), workRoot));
  writeFileSync(join(out, 'check.json'), scrub(JSON.stringify(checker, null, 2), workRoot));
  writeFileSync(join(out, 'meta.json'), JSON.stringify(meta, null, 2));
  return meta;
}

async function main() {
  const opts = args(process.argv.slice(2));
  const workRoot = resolve(process.env.EVAL_WORK ?? join(tmpdir(), 'interface-details-evals'));
  mkdirSync(workRoot, { recursive: true });
  // Interleave agents so concurrent jobs share the load between the two services.
  const jobs = [];
  for (let rep = 1; rep <= opts.reps; rep++)
    for (const task of opts.tasks)
      for (const condition of opts.conditions)
        for (const agent of opts.agents)
          jobs.push({ id: `${task}/${agent}-${condition}-${rep}`, task, agent, condition, rep });
  const pending = jobs.filter(j => !existsSync(join(opts.out, j.task, `${j.agent}-${j.condition}-${j.rep}`, 'meta.json')));
  console.log(`${jobs.length} jobs, ${pending.length} to run (others already have results), concurrency ${opts.concurrency}`);
  if (opts.dryRun) { for (const j of pending) console.log('  ' + j.id); return; }
  let next = 0;
  const worker = async () => {
    while (next < pending.length) {
      const job = pending[next++];
      const t0 = Date.now();
      try {
        const m = await runJob(job, opts, workRoot);
        console.log(`${new Date().toISOString().slice(11, 19)} ${job.id}: functional ${m.functionalPassed}/${m.functionalTotal}, details ${m.detailsPassed}/${m.detailsTotal}, skill ${m.skillLoaded ? 'loaded' : 'no'}, ${m.seconds}s${m.timedOut ? ' TIMEOUT' : ''}${m.exitCode ? ` exit ${m.exitCode}` : ''}`);
      } catch (e) {
        console.log(`${job.id}: runner error after ${Math.round((Date.now() - t0) / 1000)}s: ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main();
