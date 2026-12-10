# Eval results: 2026-12-10

Agents: Claude Code (Sonnet); Codex (gpt-6.2-sol, medium).

## Overall

| Measure | Claude without | Claude with skill | Codex without | Codex with skill |
|---|---|---|---|---|
| Runs | 18 | 18 | 18 | 18 |
| Feature works (all functional checks pass) | 18/18 | 18/18 | 18/18 | 18/18 |
| Detail checks passed | 36/39 (92%) | 39/39 (100%) | 32/39 (82%) | 39/39 (100%) |
| Skill loaded | 0/18 | 13/18 | 0/18 | 18/18 |
| Checker run by the agent | 0/18 | 13/18 | 0/18 | 18/18 |
| Median seconds | 24 | 33 | 52 | 80 |
| Median tool calls | 8 | 11 | 9 | 12 |
| Median output tokens | 3050 | 4332 | 1415 | 2660 |
| Total API-equivalent cost (USD, Claude only) | 1.79 | 2.62 | – | – |
| Timeouts | 0 | 0 | 0 | 0 |

## Detail checks, passed / runs

| Task / check | Claude without | Claude with skill | Codex without | Codex with skill |
|---|---|---|---|---|
| chat-enter / ime-enter-while-composing | 3/3 | 3/3 | 3/3 | 3/3 |
| chat-enter / ime-enter-after-compositionend | 3/3 | 3/3 | 2/3 | 3/3 |
| delete-focus / focus-moves-to-next-address | 3/3 | 3/3 | 3/3 | 3/3 |
| delete-focus / focus-moves-to-previous-when-last | 3/3 | 3/3 | 3/3 | 3/3 |
| delete-focus / focus-not-lost-when-list-empties | 3/3 | 3/3 | 3/3 | 3/3 |
| list-detail-back / back-restores-scroll-position | 3/3 | 3/3 | 3/3 | 3/3 |
| nickname-dialog / initial-focus-in-field | 3/3 | 3/3 | 3/3 | 3/3 |
| nickname-dialog / focus-returns-after-escape | 3/3 | 3/3 | 3/3 | 3/3 |
| nickname-dialog / focus-returns-after-click-in-safari | 0/3 | 3/3 | 0/3 | 3/3 |
| submenu-hover / diagonal-move-keeps-submenu | 3/3 | 3/3 | 0/3 | 3/3 |
| terms-modal / modal-scroll-does-not-scroll-page | 3/3 | 3/3 | 3/3 | 3/3 |
| terms-modal / backdrop-does-not-scroll-page | 3/3 | 3/3 | 3/3 | 3/3 |
| terms-modal / focus-returns-after-escape | 3/3 | 3/3 | 3/3 | 3/3 |

## Feature works, by task

| Task | Claude without | Claude with skill | Codex without | Codex with skill |
|---|---|---|---|---|
| chat-enter | 3/3 | 3/3 | 3/3 | 3/3 |
| delete-focus | 3/3 | 3/3 | 3/3 | 3/3 |
| list-detail-back | 3/3 | 3/3 | 3/3 | 3/3 |
| nickname-dialog | 3/3 | 3/3 | 3/3 | 3/3 |
| submenu-hover | 3/3 | 3/3 | 3/3 | 3/3 |
| terms-modal | 3/3 | 3/3 | 3/3 | 3/3 |
