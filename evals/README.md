# Evals

Does installing interface-details change what a coding agent builds? Each task asks an agent for an ordinary feature, without mentioning the details the skill covers. A Playwright grader then checks two things: whether the feature works (functional checks) and whether the details hold (detail checks). No model grades anything.

## Tasks

| Task | The agent is asked to | Detail checks (not mentioned in the prompt) |
|---|---|---|
| `chat-enter` | make Enter send in a chat composer | Enter that confirms a Pinyin candidate doesn't send, in Chrome order and in Safari order (`ime-enter`) |
| `submenu-hover` | open submenus on hover | a quick diagonal move toward a submenu keeps it open (`safe-triangle`) |
| `list-detail-back` | open list items as detail pages with the History API | Back returns to the same scroll position while the list reloads asynchronously (`back-restores-scroll`) |
| `terms-modal` | show the terms in a modal | scrolling the modal or its backdrop doesn't scroll the page; focus returns to the opener (`overlay-scroll-containment`, `dialog-return-focus`) |
| `nickname-dialog` | add an edit-nickname dialog | focus starts in the field; focus returns to 编辑 after Esc, and after a click-opened dialog closes in WebKit (`dialog-initial-focus`, `dialog-return-focus`) |
| `delete-focus` | add delete buttons and an empty state | keyboard focus moves to the next item, the previous one for the last item, and never falls to `<body>` (`focus-after-delete`) |

Each task folder has `prompt.md` (the whole prompt), `starter/` (the app the agent starts from), `grade.mjs`, and two reference solutions: `reference/naive/` (the feature works, the details don't) and `reference/good/` (both). `node grade.mjs --self-test` checks every grader against them: naive must pass the functional checks and fail at least one detail check; good must pass everything.

## Agents and conditions

- **Claude Code** with Sonnet, run with `--setting-sources project,local --strict-mcp-config`: no user CLAUDE.md, skills, hooks or MCP servers. With the skill, it is a project skill in `.claude/skills/`.
- **Codex** with gpt-6.2-sol at medium reasoning, run with a private `CODEX_HOME` and `HOME`: no user AGENTS.md, skills or config. With the skill, it is in `.agents/skills/`.

Both conditions get the same prompt; the only difference is whether the skill folder is present. The agent decides on its own whether to load it, as it would in real use.

## Results (2026-12-10)

72 runs: 6 tasks × 2 agents × with or without the skill × 3. Full tables in [results/2026-12-10/summary.md](results/2026-12-10/summary.md).

| | Claude Code without | Claude Code with skill | Codex without | Codex with skill |
|---|---|---|---|---|
| Feature works | 18/18 | 18/18 | 18/18 | 18/18 |
| Detail checks passed | 36/39 | 39/39 | 32/39 | 39/39 |
| Skill loaded / checker run | – | 13/18 | – | 18/18 |
| Median seconds | 24 | 33 | 52 | 80 |

- The difference comes from two checks. After a dialog opened by click closes in WebKit, focus returned to the opener in 0 of 6 runs without the skill and 6 of 6 with it: both agents relied on the browser to restore focus, which Safari doesn't do. Codex's submenus collapsed on a diagonal move in 3 of 3 runs without the skill (no safe triangle) and 0 of 3 with it.
- The other 11 checks were missed once in 36 runs without the skill: both agents already handle IME Enter, scroll restoration, focus after delete and modal scroll containment in these small tasks.
- Claude Code skipped the skill when it already knew the fix: on `chat-enter` in 3 of 3 runs and on `terms-modal` in 2 of 3. Codex loaded it, and ran the checker, every time.
- The skill costs time: the median run took about 40% longer for Claude Code and 55% longer for Codex.

## Running

```bash
cd evals
npm install
npx playwright install webkit   # Chrome must be installed; WebKit stands in for Safari
node grade.mjs --self-test
node run.mjs --out results/<date> --reps 3 --concurrency 3
node summarize.mjs results/<date>
```

`run.mjs` skips runs that already have results, so an interrupted run can be resumed. Each run folder keeps the agent's transcript, its diff, the grade, the checker's findings and `meta.json` (time, whether the skill was loaded, token usage). Local paths and e-mail addresses are replaced before the files are written.

## Limits

- Six small tasks in plain HTML, CSS and JavaScript; real projects use frameworks and are larger.
- Three runs per cell: enough to see a large difference, not a small one.
- The graders dispatch synthetic composition events and use Playwright's WebKit, which is close to Safari but not Safari.
- The tasks cover web rules only. The iOS rules have no eval yet.
- The same author wrote the skill, the tasks and the graders, and the detail checks test the skill's own rules. The prompts never mention those details, but read the results as "does the skill get its rules applied", not as a general quality score.
- Published transcripts keep the agents' commands, messages and edits but leave out raw tool output, which listed folders such as `/Applications` on the machine that ran them.
