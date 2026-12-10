# Windows that change size, and touch on the Mac

A window can change size while the app runs: iPhone Duo moves the app between its outer and inner screens when it folds or opens, iPad and Mac resize windows, and since iOS 27 the system resizes apps that used to opt out. And a Mac can now take touch. Rewriting `UIScreen.main`, idiom and orientation code belongs to Xcode's `app-resizability` agent skill (see SKILL.md); these rules cover what the user sees.

Each rule has an id, what to do, how it fails, how to check it, and its source with the date it was last checked. "Observed" means seen on the iPhone Duo simulator in Xcode 27.2 (iOS 27.2).

## Windows that change size

### `resize-keeps-place` Folding and unfolding keep the user's place

- Do: Keep the selection, scroll position, drafts, focus and open sheets in state that lives above any layout switch, so a one-column to two-column change rebuilds views but not state. In SwiftUI, hold them in `@State` or `@SceneStorage` on the parent and bind scroll views with `.scrollPosition(id:)`; in UIKit, keep them in the model and apply them again after the trait change.
- Fails: Observed: the list is scrolled to item 11, the user opens the device, the layout gains a second column, the list view is rebuilt, and it starts again at item 1. The text draft in the same screen survives because it was held above the switch.
- Check: On the Duo simulator, scroll a list, select a row and type a draft with the keyboard up, then close and open the device twice. Everything is where it was, and the keyboard is still up.
- Source: Apple Human Interface Guidelines, Designing for iPhone Duo ("Create a consistent experience across displays"); observed. Checked 2026-12-10.

### `layout-by-window` Choose the layout from the window, not the device

- Do: Pick the layout from the horizontal size class or the container's width. Never from `userInterfaceIdiom`, `UIScreen.main.bounds` or interface orientation. On iPhone Duo the outer screen is compact width and the inner screen is regular width, while the idiom stays phone.
- Fails: Observed: a layout that shows two columns only when the idiom is `.pad` keeps one 867-pt-wide column on the inner screen. Screen size isn't window size in iPad Split View either.
- Check: Open the Duo simulator flat, then use iPad Split View at each width: the layout follows the width.
- Source: Apple, Preparing your app for iPhone Duo; Designing for iPhone Duo; observed. Checked 2026-12-10.

### `safe-area-any-edge` Insets can be on any edge

- Do: Lay out against the safe area on all four edges, and let the layout update when the insets change. Don't hard-code a status bar height at the top, and don't assume the left and right insets are equal.
- Fails: Observed: on both Duo screens the status bar is a column on the right edge (top inset 0, right inset 84 pt), so a header padded by a fixed top inset wastes space, and a control pinned to the right edge sits under the status bar and camera.
- Check: On the Duo simulator, closed and open: no content or control under the status column or the camera.
- Source: Apple, Preparing your app for iPhone Duo; observed. Checked 2026-12-10.

### `fold-clear` Nothing to read or tap on an active fold

- Do: When the device is partly folded, read the fold as a reserved region of kind `.division` (SwiftUI `GeometryProxy.reservedRegions(kind:)`, UIKit `reservedRegions(ofKind:)`, iOS 27.1). While it is active, put a column boundary on it and keep buttons, text fields and lines of text off it. The `.occlusion` kind covers the cameras the same way. System sheets, alerts, menus and the keyboard already move clear of the fold; your own views and scroll views don't.
- Fails: Observed: at a 100° hinge angle the fold is a 40-pt band in the middle of the screen; the detail text and the input field run straight across it while the system keyboard splits around it. Flat, the region is reported but inactive.
- Check: On the Duo simulator, open to about 100° and draw the active division regions over the screen: no control or line of text crosses them.
- Source: Apple developer documentation, `UIView.ReservedRegion` and SwiftUI `ReservedRegion`; Designing for iPhone Duo; observed. Checked 2026-12-10.

### `hinge-for-input` Hinge state is input, not layout

- Do: `UIHingeInteraction` and SwiftUI `onHingeChange` report the hinge angle and whether it is closed, partly open or fully open. Use them for features that respond to the angle itself, such as a control driven by folding. Lay out with size classes and reserved regions instead, and offer every feature in every pose.
- Fails: An app shows its two-column layout only when the hinge reports fully open, so someone holding the device half open gets the phone layout on the large screen. Or a feature exists only when folded and vanishes when the device opens.
- Check: Search for hinge APIs in layout code. Try the main flows closed, half open and flat.
- Source: Apple developer documentation, `UIHingeInteraction`; Designing for iPhone Duo ("Keep controls consistent across device poses"). Checked 2026-12-10.

### `bar-item-title-and-symbol` Toolbar items have a title and a symbol

- Do: Give every toolbar item that isn't text-only both a title and an SF Symbol, and keep the system's bar placement. On iPhone Duo the system moves toolbars and tab bars to a vertical column on the side, and picks the symbol or the title by context; the title also appears in overflow menus.
- Fails: An item given only a symbol has no title for the system to show when it moves into the overflow menu or the bar expands, so the user sees a row they can't identify.
- Check: On the Duo simulator, closed: each bar item shows correctly in the side column, and the overflow menu names every item.
- Source: Apple Human Interface Guidelines, Designing for iPhone Duo, "Vertical controls". Checked 2026-12-10.

### `fullscreen-key-ignored` `UIRequiresFullScreen` no longer keeps a fixed size

- Do: Treat every scene as resizable. Built with the iOS 27 SDK, an app that sets `UIRequiresFullScreen` is resized anyway: on iPad discretely, when a resize ends, and on iPhone Duo to fill the inner screen. Make the layouts handle resizing, check them, and only then remove the key. `UIRequiresFullScreenIgnoredStartingWithVersion` sets the OS version from which the key is ignored.
- Fails: Observed: an app with the key set opens on the inner screen at 867 × 635 pt, not at its phone size, and any layout that assumed one size breaks there.
- Check: Search `Info.plist`, build settings and `.xcconfig` files for the key. Run the app on the Duo simulator and resize it on iPad.
- Source: Apple Technical Note TN3192, Migrating your app from the deprecated UIRequiresFullScreen key (revised 2026-10-09); observed. Checked 2026-12-10.

## Touch on the Mac

macOS 27 accepts touch from Macs with a touch display and from an iPad used as a display with Sidecar. Touch is a second input next to keyboard and pointer, for short actions.

### `mac-touch-reveal` What appears on hover also appears on tap

- Do: Controls that appear on hover, such as row actions, a tab's close button or a sidebar's disclosure, must also appear when their area is tapped. The first tap reveals them without acting and without changing the selection; a second tap acts. Put the essential ones in the context menu too, which touch-and-hold opens. Anything done with modifier-click, modifier-drag or a hover menu needs a touch path.
- Fails: A row's delete button exists only on hover, so a finger can't reach it. Or the revealing tap also selects the row and loses the user's selection.
- Check: On a touch Mac, or with Sidecar touch, tap each row and tab: hidden controls appear and nothing else happens; touch and hold opens the context menu.
- Source: Apple Human Interface Guidelines, Pointing devices, "Touch support for hidden controls", and Gestures. Checked 2026-12-10.

### `mac-touch-targets` Bigger tap targets, same controls

- Do: Keep the Mac layout, control sizes and density. Enlarge the hit area around small controls instead, since a touch often lands just outside them, and let controls expand while a finger is on them, as system sliders and steppers do. Every action stays reachable by keyboard and pointer.
- Fails: A "touch mode" enlarges every control and the window no longer fits its content. Or a thin splitter or resize grip can't be hit with a finger.
- Check: With touch, use every small control, splitter and grip in the window on the first try.
- Source: Apple Human Interface Guidelines, Gestures ("Make tap targets bigger, not the controls themselves") and Designing for macOS. Checked 2026-12-10.

### `mac-touch-gestures` Touch arrives through gesture recognizers

- Do: In AppKit, handle touch with gesture recognizers: from macOS 27, `NSGestureRecognizer.allowedTouchTypes` includes direct touch by default. Code in `mouseDown`, `mouseDragged`, `sendEvent` or an event monitor only sees emulated mouse events: a tap becomes a click, a touch that pans becomes a scroll, and a long press becomes a right-click. In SwiftUI, gestures take `inputKinds` (`GestureInputKinds`, macOS 27). Handle the input you receive; don't branch on whether the display supports touch.
- Fails: A drawing canvas tracks drags in `mouseDragged`; with a finger the stroke never draws and the view scrolls instead.
- Check: With Sidecar touch, drag, pinch and long-press on each custom view: each does what the pointer does.
- Source: Apple Technical Note TN3212, Adopting gesture recognizers for Sidecar touch support; `NSGestureRecognizer.allowedTouchTypes`; SwiftUI `GestureInputKinds`. Checked 2026-12-10.
