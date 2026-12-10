---
name: interface-details
description: >-
  Interaction-detail rules for iOS (SwiftUI/UIKit) and web UI that the other UI
  skills leave out: hover menus and submenus (hover intent, safe triangle), tap
  vs drag thresholds, axis lock, scroll containment, hit-area expansion, focus
  management (dialogs, after delete, route change), roving tabindex, scroll
  restoration and anchoring, state restoration and URL state, Chinese/CJK
  typography (Chinese–Latin spacing, punctuation, line breaking, IME input),
  and AI interaction (streaming, stop, regenerate, diff review, ghost text,
  context chips, confirmation by risk), windows that change size (iPhone Duo
  folding, the fold region, iOS 27 resizing) and touch on the Mac.
  Style-agnostic. Use when building or auditing these, or when a UI loses the
  user's place, collapses a submenu, sends while the user is typing pinyin,
  jumps while streaming, or resets when the device folds.
  Triggers: 悬停菜单, 子菜单收起, 焦点归还, 滚动位置恢复, 滚动穿透, 中文排版,
  中英文间距, 标点挤压, 避头尾, 输入法回车, 流式输出, 停止生成, AI 交互, 差异审阅,
  折叠屏, iPhone Duo, Mac 触控.
---

# Interface Details

These are behavior rules, not a visual style. They hold for any look; for art direction use a design skill. This skill decides how the UI behaves at its edges: when a press becomes a drag, where focus goes, whether the user keeps their place, how Chinese text breaks, and how an AI feature shows what it is doing.

## How to use

1. Read the project's own guidance first. Its rules win over this skill: if the project defers accessibility work, prefers native controls, or has a copy guide, report conflicting items as "deferred by project" or follow the project, and don't fail an audit on them. Then identify the platform (iOS, web, or both). Skip rules for components the product doesn't have.
2. Read only the reference for the area at hand:
   - Menus, pointer and touch thresholds, scroll containment, hit areas, haptics: [references/input-precision.md](references/input-precision.md)
   - Focus, scroll position, restoration, URL state, keyboard navigation inside widgets: [references/state-continuity.md](references/state-continuity.md)
   - Chinese text, mixed Chinese–Latin, punctuation, line breaks, IME: [references/cjk-typography.md](references/cjk-typography.md)
   - Chat, streaming, agents, completions, AI-proposed edits: [references/ai-interaction.md](references/ai-interaction.md)
   - Windows that change size (iPhone Duo, iPad, Mac), the fold, touch on the Mac: [references/windows-and-touch.md](references/windows-and-touch.md)
3. Every rule has an id (`ime-enter`), what to do, how it fails, how to check it, and a dated source. Cite the id in findings.
4. **Build mode:** apply the relevant rules before writing the component, then run their checks.
   **Audit mode (default when reviewing):** report, don't edit unless asked. For each finding give the location (`file:line`), the rule id, how it fails (input or state → result), the fix, and whether you confirmed it in code or it needs a device or browser check.
5. **Run the checker** after changing UI code, and at the start of an audit: `node <this skill's folder>/scripts/check.mjs <project path>` (Node 18+, no install). It checks `ime-enter`, `cjk-lang`, `cjk-no-keep-all`, `cjk-no-tracking`, `cjk-fullwidth-punct`, `cjk-latin-spacing`, `overlay-scroll-containment`, `hit-area-expansion` (SwiftUI), `dialog-return-focus`, `layout-by-window` and `fullscreen-key-ignored`. Fix every "certain" finding; look at each "possible" one and fix or suppress it with an `interface-details-ignore <rule-id>` comment. The checker covers only these patterns; the other rules still need their Check steps.

## What other skills own

Don't restate their rules. If one is installed and conflicts with this skill, the more specific platform rule wins; say which you followed.

| Topic | Skill |
|---|---|
| Drag, swipe, sheets, springs, interruptible animation, Apple-style motion | `emilkowalski/skills` (`gestures`, `interrupt-ui`, `apple-design`) |
| Visual direction and polish | `pbakaus/impeccable` |
| Loading states, optimistic UI, undo vs confirm, layout shift, tokens | `dualface/craft-skills` (`craft-ui`) |
| Apple platform design guidance | `dickwu/apple-design-skill` |
| SwiftUI code | `AvdLee/SwiftUI-Agent-Skill` |
| Migrating `UIScreen.main`, idiom, orientation and app lifecycle code for resizable scenes | Xcode 27's `app-resizability` agent skill (`xcrun agent skills export`) |
| Interface copy; Chinese copy | `content-designer/ux-writing-skill`; `wwtlitee/natural-chinese-copy-core` |

## Platform baseline

| | iOS | Web |
|---|---|---|
| Minimum hit target | 44×44 pt | 24×24 CSS px (WCAG 2.2 AA, 2.5.8); 44×44 for touch-first UI (2.5.5, AAA) |
| Contrast | 4.5:1 for body text; 3:1 for large text and for control boundaries and icons (WCAG 1.4.3, 1.4.11) | same |
| Text scaling | Dynamic Type; scale spacing with `@ScaledMetric` | `rem`-based type; usable at 200% zoom (1.4.4) and reflows at 320 CSS px (1.4.10) |
| Input font size | — | ≥16 px on text inputs; below that, iOS Safari zooms the page on focus (observed behavior, not documented by Apple) |
| Reduced motion | `@Environment(\.accessibilityReduceMotion)` / `UIAccessibility.isReduceMotionEnabled` | `prefers-reduced-motion` |
| Haptics | `.sensoryFeedback` (iOS 17+) or `UIFeedbackGenerator` | no Vibration API in Safari; never the only signal |

## Keeping this current

Each rule's Source line carries the date it was last checked. Browser-version claims are recorded in `claims/web-bcd.json` in the repository and checked against MDN browser-compat-data in CI, weekly against its latest release. When the project's deployment target or a newer OS release matters, check the current docs (MDN, caniuse, Apple Developer) before relying on a version-gated API.
