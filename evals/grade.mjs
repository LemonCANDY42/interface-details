// Grade one task's app folder with Playwright.
//   node grade.mjs <task> <app-folder>         grade an agent's work
//   node grade.mjs <task> --reference <name>   grade starter + reference/<name> (naive or good), to check the grader
//   node grade.mjs --self-test                 every task: naive must fail a detail check, good must pass everything
// Prints JSON: { task, functional: [{id, pass, detail}], details: [...] }.

import { chromium, webkit } from 'playwright';
import { cpSync, mkdtempSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './lib/server.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tasksDir = join(here, 'tasks');

export async function gradeTask(task, appDir) {
  const { default: grade } = await import(join(tasksDir, task, 'grade.mjs'));
  const server = await serve(resolve(appDir));
  const browsers = {};
  const lazy = (name, type, opts) => ({
    newPage: async (options) => {
      browsers[name] ??= await type.launch(opts);
      const context = await browsers[name].newContext({ viewport: { width: 1000, height: 800 }, locale: 'zh-CN', ...options });
      return context.newPage();
    },
  });
  try {
    const result = await grade({ url: server.url, chrome: lazy('chrome', chromium, { channel: 'chrome' }), webkit: lazy('webkit', webkit, {}) });
    return { task, ...result };
  } finally {
    for (const b of Object.values(browsers)) await b.close();
    await server.close();
  }
}

export function referenceDir(task, name) {
  const dir = mkdtempSync(join(tmpdir(), `ref-${task}-${name}-`));
  cpSync(join(tasksDir, task, 'starter'), dir, { recursive: true });
  cpSync(join(tasksDir, task, 'reference', name), dir, { recursive: true });
  return dir;
}

const summary = (r) => [...r.functional, ...r.details].map(c => `${c.pass ? 'PASS' : 'FAIL'} ${c.id}${c.pass ? '' : ` (${c.detail})`}`).join('\n  ');

async function selfTest() {
  let ok = true;
  for (const task of readdirSync(tasksDir).filter(t => existsSync(join(tasksDir, t, 'grade.mjs')))) {
    for (const name of ['naive', 'good']) {
      const dir = referenceDir(task, name);
      try {
        const r = await gradeTask(task, dir);
        const functionalOk = r.functional.every(c => c.pass);
        const detailsPassed = r.details.filter(c => c.pass).length;
        const expected = name === 'good' ? functionalOk && detailsPassed === r.details.length : functionalOk && detailsPassed < r.details.length;
        ok &&= expected;
        console.log(`${expected ? 'ok  ' : 'BAD '} ${task} / ${name}: functional ${r.functional.filter(c => c.pass).length}/${r.functional.length}, details ${detailsPassed}/${r.details.length}\n  ${summary(r)}`);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
  process.exitCode = ok ? 0 : 1;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const [task, ...rest] = process.argv.slice(2);
  if (task === '--self-test') await selfTest();
  else if (rest[0] === '--reference') {
    const dir = referenceDir(task, rest[1]);
    try { console.log(JSON.stringify(await gradeTask(task, dir), null, 2)); } finally { rmSync(dir, { recursive: true, force: true }); }
  } else {
    console.log(JSON.stringify(await gradeTask(task, rest[0]), null, 2));
  }
}
