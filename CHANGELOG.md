# Changelog

## 2026.12.1

- Checker `scripts/check.mjs` inside the skill: 9 rules, "certain" and "possible" findings, no dependencies; also `npx github:LemonCANDY42/interface-details check`.
- SKILL.md tells agents to run the checker after UI changes.
- Evals in `evals/`: 6 web tasks, Claude Code and Codex, with and without the skill, 72 runs graded by Playwright. With the skill both agents passed all 39 detail checks (36/39 and 32/39 without).

## 2026.12.0

- First public version: 66 rules in four references (input precision, state continuity, Chinese typography, AI interaction), each with Do, Fails, Check and a dated Source.
- Browser-version claims in `claims/web-bcd.json`, checked against MDN browser-compat-data 8.1.12 and weekly against its latest release.
