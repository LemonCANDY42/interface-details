# ResizeProbe

A small SwiftUI app for checking the `windows-and-touch.md` rules on the iPhone Duo simulator (Xcode 27.2 or later). It shows the window size, size class, safe-area insets and the fold region, and draws the fold over the screen.

```bash
cd demo/ios/ResizeProbe
xcodegen generate
open ResizeProbe.xcodeproj
```

Run the `ResizeProbe` scheme on the iPhone Duo simulator, then fold and open it from Device Hub:

- Scroll the list, select a note, type in the field, then open and close the device: everything stays (`resize-keeps-place`). Turn off the scroll-position switch and do it again: the list jumps back to the top when the layout changes.
- Open the device flat and turn on the device-type switch: the layout drops to one column on the large screen (`layout-by-window`).
- Open it about halfway: the red band is the active fold region, and the text runs across it (`fold-clear`).

The `ResizeProbeFullScreen` scheme is the same app with `UIRequiresFullScreen` set; on iOS 27 it still fills the inner screen (`fullscreen-key-ignored`).
