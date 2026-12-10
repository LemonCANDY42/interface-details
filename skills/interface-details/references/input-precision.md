# Input precision

What happens between "the pointer or finger did something" and "the UI decided what it meant". Drag tracking, springs and sheets belong to the gesture skills (see SKILL.md).

Each rule has an id, what to do, how it fails, how to check it, and its source with the date it was last checked.

## Hover menus and submenus (web; iPadOS and macOS with a pointer)

### `hover-capable-only` Hover behavior only where the device hovers

- Do: Gate hover-triggered behavior with `@media (hover: hover) and (pointer: fine)`. Touch opens the same menu by tap. Never put essential information only in a tooltip.
- Fails: On a phone, a menu that opens on hover needs a first tap to "hover" and a second tap to act, or can't be opened at all.
- Check: Open the page in a touch emulator (or on a phone) and reach every hover menu and tooltip's content by tap.
- Source: Media Queries Level 4, `hover` and `pointer` features. Checked 2026-12-10.

### `hover-intent` Open on rest, close after a grace period

- Do: Open a hover menu only after the pointer rests about 100 ms (Floating UI `useHover({ restMs })` or `delay`). Close after a grace period of about 100–300 ms. Tooltips: show after a longer delay, then skip it while the pointer moves between neighboring tooltips (Radix defaults: 700 ms show, 300 ms skip window).
- Fails: Moving the pointer across a toolbar opens every menu it passes; a pointer that slips a few pixels off the menu collapses it.
- Check: Sweep the pointer quickly across all triggers: nothing opens. Open a menu and nudge the pointer 5 px outside it: it stays open.
- Source: Floating UI `useHover` docs; Radix Tooltip API reference. Checked 2026-12-10.

### `safe-triangle` Submenus survive a diagonal move

- Do: While a submenu is open, keep it open while the pointer travels inside the triangle between the pointer and the submenu's near edge. Use a library: Floating UI's `safePolygon()` (a `useHover` close handler that keeps a hover popup open while the pointer travels to it), or a menu component that builds the grace area in, such as Radix's submenus.
- Fails: Moving diagonally from a parent item toward its submenu crosses the item below, which opens its own submenu and closes the one the user wanted.
- Check: From a parent item, move diagonally across the item below it toward the submenu. The submenu stays open.
- Source: Floating UI `useHover` docs, `safePolygon` section. Checked 2026-12-10.

### `one-menu-trigger` One trigger per menu

- Do: A menu opens on hover or on click, not both, unless one is defined as the winner.
- Fails: The click that follows a hover toggles the menu that hover just opened, so it opens and closes in one gesture.
- Check: Hover the trigger, then click it. The menu is open afterwards.
- Source: Interaction pattern; no external source. Checked 2026-12-10.

## Tap or drag

### `drag-slop` A press becomes a drag only past a threshold

- Do: Treat a press as a tap candidate until it moves past a small distance: 8 dp on Android (`config_viewConfigurationTouchSlop`, which device makers can override), about 8–10 px on iOS and the web. After that, cancel the tap and its pressed state. System pan gestures and scroll views already apply one.
- Fails: A custom draggable row starts dragging on a 2 px finger wobble, so taps never register as taps.
- Check: Tap the element with a slight wobble: it acts as a tap. Drag it 20 px: it drags and the tap doesn't fire.
- Source: AOSP `config.xml` and `ViewConfiguration`; Apple doesn't publish its recognizers' threshold. Checked 2026-12-10.

### `act-on-release` Commit on release, not on press

- Do: Show the pressed state on down; commit on up inside the control; cancel when released outside. Native buttons and `UIControl` `.touchUpInside` already work this way.
- Fails: A custom web control acts on `pointerdown`, so a user who presses, notices the mistake and slides off can't back out.
- Check: Press the control, slide off it, release. Nothing happens. Acting on press passes only if the action can be undone, is reversed on release, or is essential (a piano key).
- Source: WCAG 2.2 SC 2.5.2 Pointer Cancellation (A). Checked 2026-12-10.

### `long-press` Long press uses the platform duration

- Do: Use 0.5 s, the iOS default (`minimumPressDuration`, SwiftUI `minimumDuration`). Show progress when a long press does something destructive.
- Fails: A custom 1.5 s long press feels broken; a 0.2 s one fires during ordinary taps and scrolls.
- Check: A normal tap never triggers the long-press action; holding for about half a second does.
- Source: `UILongPressGestureRecognizer.minimumPressDuration` documentation. Checked 2026-12-10.

### `touch-action-manipulation` No double-tap zoom on controls

- Do: Put `touch-action: manipulation` on tappable controls that may be tapped quickly in a row (steppers, keypads). Pages with `width=device-width` no longer have the old 300 ms tap delay.
- Fails: Tapping a "+" button twice quickly zooms the page instead of adding two.
- Check: On a phone, double-tap the control: it acts twice and the page doesn't zoom.
- Source: CSS `touch-action` (MDN). Checked 2026-12-10.

## Axis lock

### `axis-lock` Decide the axis once

- Do: Right after the slop threshold, pick the axis from the dominant direction (|dx| vs |dy|) and keep it for the rest of the gesture. Web: let the browser own the other axis with `touch-action: pan-y` or `pan-x`. iOS: `UIScrollView.isDirectionalLockEnabled` for 2D scroll views; nested horizontal-in-vertical `ScrollView`s already lock; in a custom `DragGesture`, decide in the first `onChanged` after `minimumDistance` and ignore the other component.
- Fails: A diagonal swipe on a list row both scrolls the list and swipes the row.
- Check: Swipe a list row diagonally. Either the list scrolls or the row swipes, never both.
- Source: CSS `touch-action`; `UIScrollView.isDirectionalLockEnabled`. Checked 2026-12-10.

## Scroll containment (滚动穿透)

### `overlay-scroll-containment` Overlays don't scroll the page behind

- Do: Give scrollable overlays (modals, drawers, popovers, side panels, embedded chat or log panes) `overscroll-behavior: contain`. While a modal is open, also stop the page from scrolling: `overflow: hidden` on the root scroller, plus `scrollbar-gutter: stable` so the page doesn't shift when its scrollbar disappears. `<dialog>.showModal()` makes the background inert but doesn't stop it from scrolling.
- Fails: Scrolling past the end of a modal's list scrolls the page behind it. In Safari, and in Chrome before 144 and Firefox before 150, `overscroll-behavior` has no effect when the overlay's content doesn't overflow, so a short modal chains scroll to the page even with `contain`; only the page lock stops it.
- Check: Open the modal, scroll its content to the end and keep scrolling; then try a modal whose content is too short to scroll. The page behind doesn't move in either case.
- Source: MDN browser-compat-data `css.properties.overscroll-behavior` (partial-implementation notes), `css.properties.scrollbar-gutter`; Chrome for Developers, "Prevent page scroll under a modal dialog". Checked 2026-12-10.

### `ios-bounce` Bounce only content that scrolls

- Do: System sheets already contain scrolling. For short content that shouldn't bounce, use `.scrollBounceBehavior(.basedOnSize)` (iOS 16.4+). Keep the bounce on long content; the rubber band is how the user feels the boundary.
- Fails: A one-screen settings panel rubber-bands on every touch and feels loose.
- Check: Drag the short panel: it doesn't bounce. Drag a long list to its end: it does.
- Source: SwiftUI `scrollBounceBehavior(_:axes:)` documentation. Checked 2026-12-10.

## Hit areas

### `hit-area-expansion` The touch area is bigger than the visual

- Do: Expand small controls' hit areas. Web: a `::before` with `position: absolute; inset: -8px` on a `position: relative` control. SwiftUI: `.padding(…)` then `.contentShape(Rectangle())`. UIKit: override `point(inside:with:)`. Minimums: 44×44 pt on iOS; 24×24 CSS px on the web (WCAG 2.2 AA), 44×44 for touch-first UI (AAA).
- Fails: A 20 pt close icon or a "Retry" text link takes several attempts to hit on a phone.
- Check: Measure the effective hit area (Accessibility Inspector, or outline the `::before`). It meets the minimum.
- Source: WCAG 2.2 SC 2.5.8 Target Size (Minimum) (AA) and 2.5.5 Target Size (Enhanced) (AAA). Checked 2026-12-10.

### `target-spacing` Expanded areas don't overlap

- Do: Where expanded areas would overlap neighbors, add spacing instead. A target smaller than 24×24 px passes 2.5.8 by spacing when a 24 px circle centered on it doesn't intersect another target or another undersized target's circle. The other exceptions: an equivalent control elsewhere, targets inside a sentence, unstyled browser controls, and essential presentation.
- Fails: Two adjacent icons' expanded areas overlap, so a tap on the edge of one triggers the other.
- Check: Tap the boundary between neighboring controls: each tap goes to the nearer one.
- Source: WCAG 2.2 SC 2.5.8 and its Understanding document. Checked 2026-12-10.

### `full-row-tap` Rows are tappable across their width

- Do: A tappable list row takes taps across the whole row, not only on its text.
- Fails: Tapping the empty right half of a settings row does nothing.
- Check: Tap each row's blank area: it acts like tapping the label.
- Source: Interaction pattern; no external source. Checked 2026-12-10.

### `edge-targets` On desktop, edge controls touch the edge

- Do: A control flush with a screen edge or corner on desktop extends to that edge; don't leave a gap. Not on touch, where edges belong to system gestures (home indicator, back swipe).
- Fails: A close button 4 px from the window corner: throwing the pointer into the corner misses it.
- Check: Throw the pointer into the corner and click: the control activates.
- Source: Fitts's law; no single external source. Checked 2026-12-10.

## Snapping and haptics

### `snapping` Snap to meaningful values, not while fine-tuning

- Do: Snap to meaningful values (0, 50%, 100%, the default) within a small threshold; on iOS pair the snap with a light haptic (`.sensoryFeedback(.selection, trigger:)`). Let a modifier key or a slow drag bypass the snap where precision matters.
- Fails: A slider that always snaps to 10% steps makes 47% unreachable.
- Check: Drag slowly near a snap point: the value can rest just beside it. Drag normally: it snaps and, on iOS, ticks.
- Source: Interaction pattern; SwiftUI `sensoryFeedback` documentation. Checked 2026-12-10.

### `haptics` Haptics confirm physical events and never act alone

- Do: Use haptics for a snap, a toggle, a crossed threshold, or the result of a deliberate action; not for scrolling or every tap. Fire on the same frame as the visual change (with a UIKit generator, call `prepare()` shortly before). The user can mute haptics, and the web has no Vibration API in Safari, so a haptic is never the only signal.
- Fails: A success shown only by a vibration is missed by a user with haptics off; a haptic that lands 200 ms after the toggle feels disconnected.
- Check: With haptics off, every confirmed event is still visible on screen.
- Source: SwiftUI `sensoryFeedback`; `UIFeedbackGenerator.prepare()`; MDN browser-compat-data `api.Navigator.vibrate`. Checked 2026-12-10.
