# interface-details

[中文](README.md)

interface-details is an agent skill of interaction rules for iOS (SwiftUI, UIKit) and web UI.

Coding agents get the details wrong: a submenu collapses as the pointer moves diagonally toward it; focus doesn't return to the button that opened a dialog; the Enter that picks a Pinyin candidate sends half a message; Back lands at the top of the list; a streaming answer pushes away the paragraph being read. interface-details holds rules for these cases. The agent reads the relevant rules before writing a component, checks its work with the rules' own checks, and cites rule ids when it reviews code.

## What it covers

76 rules in five areas:

| Area | Examples |
|---|---|
| Input precision | Hover intent and the safe triangle for submenus; how far a press moves before it is a drag; overlays that don't scroll the page behind; larger hit areas for small controls |
| State continuity | Focus returns to the dialog's opener; focus lands on a neighbor after a delete; Back restores the scroll position; filters live in the URL |
| Chinese typography | Spacing between Chinese and Latin or digits; full-width punctuation; line-start and line-end prohibitions; Enter during IME composition picks a candidate and never sends; counting characters as the user sees them |
| Resizing windows and Mac touch | iPhone Duo keeps the list where it was when it opens or closes; the layout follows the window's width, not the device type; text and controls stay off the fold when half open; iOS 27 resizes apps that set `UIRequiresFullScreen`; controls that appear on hover on the Mac also appear on a tap |
| AI interaction | Six visible request states; no button that looks ready and does nothing; Stop cancels the server request; streaming doesn't move what the user reads; confirmation by the cost of a mistake |

## Every rule is checkable

Each rule has four fields: what to do (Do), how it fails (Fails), how to check it (Check), and its source with the date it was last checked (Source):

```text
### `ime-enter` Enter during composition confirms, never sends

- Do: Web: ignore the keydown when `event.isComposing` is true or `event.keyCode === 229`. ...
- Fails: Typing nihao and pressing Enter to pick 你好 sends "nihao", or sends the message before the user finished it.
- Check: With a Pinyin IME in Safari and Chrome, type a word and press Enter to confirm the candidate: nothing is sent. ...
- Source: UI Events `KeyboardEvent.isComposing`; MDN browser-compat-data `api.KeyboardEvent.isComposing` (WebKit bugs 165004 and 317127). Checked 2026-12-10.
```

Every browser-version claim (for example, `text-autospace` is supported from Chrome 140, Firefox 145 and Safari 18.4) is recorded in `claims/web-bcd.json`. CI checks them against MDN browser-compat-data on every push, and against its latest release every Monday; a mismatch opens an issue.

The iPhone Duo and Mac touch rules rest on Apple's developer documentation and Human Interface Guidelines; the 12 pages they cite are listed in `claims/apple-pages.json`, and a Monday CI run opens an issue naming the rules to recheck when one changes. Where the docs are silent, such as the window size after the device opens or where the fold sits when half open, the rules report what we observed on the iPhone Duo simulator in Xcode 27.2, marked "observed". The probe app used for that is in `demo/ios/ResizeProbe`.

## Checker

The skill ships a checker with no dependencies; it runs on Node 18 or later:

```bash
npx github:LemonCANDY42/interface-details check .
```

It covers 11 rules: Enter during IME composition, `lang` on `<html>`, `word-break: keep-all`, letter-spacing on Chinese, half-width punctuation, Chinese–Latin spacing, scroll chaining from overlays, small SwiftUI tap targets, focus after a dialog closes, layout chosen by screen size or device type, and `UIRequiresFullScreen`. Findings are "certain" (the code breaks the rule) or "possible" (needs a look). It exits 1 on a certain finding, so it can run in CI. An agent with the skill installed runs it after changing UI code.

Use `--json` for machine-readable output. A comment containing `interface-details-ignore <rule-id>` on the line or the line above silences a finding.

## Eval results

Six ordinary web tasks, such as "make Enter send the message" or "add a delete button to each address". Claude Code (Sonnet) and Codex (gpt-6.2-sol) ran each one 3 times with the skill and 3 times without: 72 runs, graded by Playwright, not by a model. The requested feature worked in all 72. 39 checks covered details the prompts didn't mention:

| | Without the skill | With the skill |
|---|---|---|
| Claude Code | 36/39 | 39/39 |
| Codex | 32/39 | 39/39 |

The difference comes from two checks:
- After a click-opened dialog closes in WebKit (Safari's engine), focus should return to the button that opened it. Without the skill, both agents relied on the browser to do it, which Safari doesn't, and failed 6 of 6; with it, 6 of 6 passed.
- Without the skill, Codex's submenus collapsed when the pointer moved diagonally toward them (3 of 3); with it, none did.

The other 11 checks were missed once in 36 runs without the skill. The skill costs time: the median run went from 24 to 33 seconds for Claude Code and from 52 to 80 seconds for Codex. Tasks, graders and every run's record are in [evals/](evals/).

## Install

```bash
npx skills add LemonCANDY42/interface-details
```

The skills CLI installs it for Claude Code, Codex, Cursor and other agents.

## Use it with other skills

interface-details covers interaction behavior, not visual style. The agent hands the rest to whichever of these skills is installed:

| Topic | Skill | Install |
|---|---|---|
| Drag, swipe, sheets, springs, interruptible animation | emilkowalski/skills | `npx skills add emilkowalski/skills` |
| Visual design and polish | pbakaus/impeccable | `npx skills add pbakaus/impeccable` |
| Loading states, optimistic UI, undo vs confirm, layout shift | dualface/craft-skills | `npx skills add dualface/craft-skills` |
| Apple platform design | dickwu/apple-design-skill | `npx skills add dickwu/apple-design-skill` |
| SwiftUI code | AvdLee/SwiftUI-Agent-Skill | `npx skills add AvdLee/SwiftUI-Agent-Skill` |
| Rewriting `UIScreen.main`, device-type and orientation code for resizable windows | Xcode 27's app-resizability | `xcrun agent skills export --output-dir <skills folder>` |
| Interface copy; Chinese copy | content-designer/ux-writing-skill; wwtlitee/natural-chinese-copy-core | `npx skills add content-designer/ux-writing-skill`; `npx skills add wwtlitee/natural-chinese-copy-core` |

interface-details works on its own as well.

## Not included

- Visual style, color and motion curves: see the table above.
- Text from Apple's Human Interface Guidelines. The repository contains no Apple text or artwork and is not affiliated with Apple.

## Changing a rule

- Keep the four fields, and end Source with the date you checked it.
- When a rule's browser versions change, update `claims/web-bcd.json` in the same commit.
- Run `npm test` before committing: it checks the rule format, SKILL.md's length and links, the browser claims, and the checker's tests.

Versions are dated, for example `2026.12.0`.

## License

MIT; see [LICENSE](LICENSE) and [NOTICE](NOTICE). Browser support data comes from [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) (CC0 1.0).
