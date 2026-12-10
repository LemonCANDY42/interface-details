# Changelog

## 2026.12.2

- New reference `windows-and-touch.md`, 10 rules: keeping the user's place when iPhone Duo folds or opens, layout by window rather than device, insets on any edge, keeping content off the fold (`ReservedRegion`), hinge state as input, toolbar titles and symbols, `UIRequiresFullScreen` on iOS 27, and touch on the Mac (revealing hover controls, tap targets, gesture recognizers). Behavior the docs don't state was checked on the iPhone Duo simulator (Xcode 27.2) and is marked "observed".
- Checker: `layout-by-window` (screen bounds is certain, idiom checks possible) and `fullscreen-key-ignored`, now 11 rules; it also reads Objective-C, `Info.plist`, project files and `.xcconfig`.
- `claims/apple-pages.json` and `scripts/check-apple-pages.mjs`: the 12 Apple pages these rules rely on are hashed; a weekly CI job opens an issue when one changes.
- `demo/ios/ResizeProbe`: the SwiftUI app used to check the iPhone Duo behavior.

## 2026.12.1

- Checker `scripts/check.mjs` inside the skill: 9 rules, "certain" and "possible" findings, no dependencies; also `npx github:LemonCANDY42/interface-details check`.
- SKILL.md tells agents to run the checker after UI changes.
- Evals in `evals/`: 6 web tasks, Claude Code and Codex, with and without the skill, 72 runs graded by Playwright. With the skill both agents passed all 39 detail checks (36/39 and 32/39 without).

## 2026.12.0

- First public version: 66 rules in four references (input precision, state continuity, Chinese typography, AI interaction), each with Do, Fails, Check and a dated Source.
- Browser-version claims in `claims/web-bcd.json`, checked against MDN browser-compat-data 8.1.12 and weekly against its latest release.
