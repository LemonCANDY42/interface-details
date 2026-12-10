# State continuity

The user never loses their place. Focus, scroll position, selection, drafts and view state survive overlays, navigation, refreshes, reloads and relaunches. Draft autosave and its limits for sensitive data belong to the UI-state skill (see SKILL.md).

Each rule has an id, what to do, how it fails, how to check it, and its source with the date it was last checked.

## Focus on the web

### `dialog-initial-focus` A modal starts focus somewhere safe

- Do: Use `<dialog>` with `showModal()`: the background becomes inert and Esc closes it. Put initial focus on the first meaningful control, or on the dialog's heading when the content is long. Never on a destructive button.
- Fails: Focus lands on "Delete", so a user who opened the dialog with Enter and presses Enter again deletes without reading.
- Check: Open the dialog by keyboard and look at where focus is; press Esc: it closes.
- Source: WAI-ARIA Authoring Practices, Dialog (Modal) pattern; HTML `dialog` element. Checked 2026-12-10.

### `dialog-return-focus` Closing returns focus to the opener

- Do: Store the opener and call `opener.focus()` when the dialog closes, for native `<dialog>` too. If the opener no longer exists (it was deleted), focus the nearest logical element.
- Fails: Safari on the Mac doesn't focus a button when it is clicked, so a dialog opened by click has no previously focused element to return to, and focus is lost when it closes (WebKit bug 236322, open). Chrome and Firefox (90+) restore focus as the HTML spec says.
- Check: Open the dialog with a mouse click, close it with Esc, press Tab: focus continues from the opener. Do this in Safari.
- Source: HTML Standard, dialog close steps; Mozilla bug 1660271; WebKit bug 236322. Checked 2026-12-10.

### `focus-after-delete` Deleting keeps focus in the list

- Do: After deleting an item, focus the next item, else the previous one, else the list or its empty state.
- Fails: Focus falls to `<body>`, and the next Tab starts again from the top of the page.
- Check: Delete an item by keyboard, then press Tab or an arrow key: focus is on a neighbor.
- Source: WCAG 2.2 SC 2.4.3 Focus Order (A). Checked 2026-12-10.

### `route-change-focus` SPA navigation moves focus to the new view

- Do: On a client-side route change, move focus to the new view's `<h1>` (with `tabindex="-1"`) or its main landmark, and update `document.title`.
- Fails: After clicking a link, focus stays on a link that no longer exists, and a screen reader announces nothing.
- Check: Navigate by keyboard; press Tab once: focus is inside the new view's content. The tab title changed.
- Source: WCAG 2.2 SC 2.4.3 Focus Order and 2.4.2 Page Titled (A). Checked 2026-12-10.

### `error-focus` Submitting with errors focuses the first one

- Do: After a failed submit, focus the first invalid field, or an error summary that links to each field.
- Fails: The form shows red text below the fold while focus stays on Submit, and the user doesn't know why nothing happened.
- Check: Submit an invalid form by keyboard: focus moves to the first error.
- Source: WCAG 2.2 SC 3.3.1 Error Identification (A). Checked 2026-12-10.

### `roving-tabindex` A composite widget is one Tab stop

- Do: Tabs, toolbars, listboxes, menus, radio groups and grids are one Tab stop; arrow keys move inside, Home and End jump to the ends. Use roving tabindex (`tabindex="0"` on the active item, `-1` on the rest) or `aria-activedescendant`, following the WAI-ARIA pattern for that widget. Prefer a headless library that implements it (Radix, React Aria, Base UI).
- Fails: A 30-item toolbar takes 30 Tab presses to cross.
- Check: Tab into the widget once, move with arrow keys, Tab once more: focus leaves it.
- Source: WAI-ARIA Authoring Practices, "Developing a Keyboard Interface". Checked 2026-12-10.

## Focus on iOS

### `ios-field-chain` Text entry moves to the next field

- Do: Use `@FocusState` to move to the next field in `.onSubmit`, with `.submitLabel(.next)` or `.done`. Dismiss the keyboard when the flow ends.
- Fails: Return does nothing in a multi-field form, so the user has to tap each field.
- Check: Fill the form with Return only.
- Source: SwiftUI `FocusState` and `submitLabel` documentation. Checked 2026-12-10.

### `voiceover-overlay-focus` Custom overlays take and return VoiceOver focus

- Do: When a custom overlay appears, move accessibility focus into it with `@AccessibilityFocusState` (iOS 15+) or `UIAccessibility.post(notification: .screenChanged, argument:)`. When it closes, focus returns to the control that opened it. System sheets and alerts already do both.
- Fails: VoiceOver keeps reading the screen behind a custom popup the user can't find.
- Check: With VoiceOver on, open and close the overlay: focus goes in, then back to the opener.
- Source: SwiftUI `AccessibilityFocusState`; `UIAccessibility.Notification.screenChanged`. Checked 2026-12-10.

### `ipad-keyboard` iPad hardware keyboard reaches primary actions

- Do: Give primary actions `.keyboardShortcut`, and make custom controls that should take keyboard focus `.focusable()` (iOS 17+).
- Fails: With a Magic Keyboard attached, the main action needs the touchscreen.
- Check: With a hardware keyboard, hold ⌘ to see the shortcut list, and Tab through custom controls.
- Source: SwiftUI `keyboardShortcut` and `focusable` documentation. Checked 2026-12-10.

## Scroll position

### `back-restores-scroll` Back returns to the exact place

- Do: Web: full-page navigations restore scroll (`history.scrollRestoration = "auto"`); in an SPA use the router's restoration (React Router `<ScrollRestoration>`, framework and data modes) and restore only once the list data is present. A list in its own scroll container needs its position saved and restored by hand; keep its data cached so it renders immediately on Back. For a virtualized list, store the first visible item's id plus its offset, not a pixel value. iOS: `NavigationStack` keeps the previous view alive, so scroll survives push and pop unless the list's identity changes (`.id(UUID())`, rebuilding items with new ids, replacing the list on reload); use stable `Identifiable` ids, and `scrollPosition(id:)` (iOS 17+) or `ScrollViewReader` to restore explicitly.
- Fails: Opening item 80 of a feed and going Back lands at the top of the feed.
- Check: Scroll deep, open an item, go Back: the same item is at the same place.
- Source: HTML `History.scrollRestoration`; React Router `ScrollRestoration` docs; SwiftUI `scrollPosition(id:)`. Checked 2026-12-10.

### `insert-above-anchoring` Content inserted above doesn't move what the user reads

- Do: Web: browsers anchor scroll automatically (`overflow-anchor: auto`; Chrome 56, Firefox 66, Safari 27); don't also compensate by hand, or the position moves twice. Compensate manually (measure `scrollHeight` before and after the insert, add the difference to `scrollTop`) only where anchoring is off: Safari before 27, or a container set to `overflow-anchor: none`. iOS: `scrollPosition(id:)` (iOS 17+) binds the position to an item; check on a device that an insert above keeps that item in place, else restore it after the insert. UIKit: add the inserted height to `contentOffset` without animation.
- Fails: Loading older chat messages or a late banner pushes the paragraph the user is reading off screen.
- Check: Scroll to the middle, trigger an insert above (load older messages): the visible text doesn't move.
- Source: MDN browser-compat-data `css.properties.overflow-anchor`; CSS Scroll Anchoring. Checked 2026-12-10.

### `bottom-anchored` Chat starts at the bottom and follows only when the user is there

- Do: Start at the bottom: `defaultScrollAnchor(.bottom)` (iOS 17+); on the web, scroll to the bottom on mount or use a `flex-direction: column-reverse` container. Follow new content only while the user is at the bottom. Once they scroll up, stop following and show a "jump to latest" control.
- Fails: Every incoming message or streamed token yanks a user who scrolled up back to the bottom.
- Check: Scroll up during a stream: the view stays put and a jump-to-latest control appears.
- Source: SwiftUI `defaultScrollAnchor(_:)`. Checked 2026-12-10.

### `tab-scroll` Each tab keeps its scroll position

- Do: Switching away from a tab and back keeps its scroll position. SwiftUI `TabView` often keeps it, but Apple doesn't guarantee it and reports differ, so where it matters keep the position in state (`scrollPosition(id:)`, `@SceneStorage`). Web tabs that unmount their content must save and restore it.
- Fails: Switching to Settings and back to the feed scrolls the feed to the top.
- Check: Scroll tab A, switch to B and back: A is where it was.
- Source: Interaction pattern; Apple Developer Forums thread 125918 (TabView scroll reset reports). Checked 2026-12-10.

## View state across reloads and relaunches

### `ios-relaunch-restore` Relaunch reopens the same screen

- Do: Use `@SceneStorage` for per-window UI state (selected tab, open item id, draft text, scroll anchor id) and `@AppStorage` for small preferences; neither is for large data. Restoration reopens the same screen with its content, not an empty copy.
- Fails: After the system kills the app in the background, the user returns to the home tab with their half-written note gone.
- Check: Open a detail screen with a draft, background the app, kill it from Xcode, relaunch.
- Source: SwiftUI `SceneStorage` and `AppStorage` documentation. Checked 2026-12-10.

### `reload-survives` A reload keeps what the user would hate to lose

- Do: Form progress, filter choices and drafts survive a page reload.
- Fails: An accidental reload clears a long form.
- Check: Fill half the form, reload: the values are back.
- Source: Interaction pattern; no external source. Checked 2026-12-10.

### `url-state` View state lives in the URL

- Do: Filters, sort, search query, active tab, page and the selected item in a master–detail view live in the URL, so reload, Back and a shared link reproduce the view. Use `replaceState` for continuous changes (typing in a filter) and `pushState` for changes the user expects Back to undo. Never put secrets or personal data in a URL. iOS: the same state is reachable by deep or universal link, and navigation can be rebuilt from a `Codable` `NavigationPath`.
- Fails: A link shared from a filtered view opens the unfiltered default; Back after typing a query steps through every keystroke.
- Check: Set filters, copy the URL into a new window: same view. Press Back once: the previous view, not the previous keystroke.
- Source: HTML History API; SwiftUI `NavigationPath.CodableRepresentation`. Checked 2026-12-10.

### `refresh-keeps-selection` Refresh and polling keep selection and expansion

- Do: Key selection and expansion state by stable id, so an expanded row stays expanded and a selected row stays selected across refreshes and polling.
- Fails: A list that polls every 10 s collapses the row the user is reading.
- Check: Expand a row and wait for a refresh: it stays expanded.
- Source: Interaction pattern; no external source. Checked 2026-12-10.
