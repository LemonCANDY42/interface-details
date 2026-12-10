# Chinese (CJK) typography

For Simplified Chinese UI and reading text, including text mixed with Latin words and digits. Wording belongs to the copy skills (see SKILL.md). Main reference: W3C *Requirements for Chinese Text Layout* (clreq).

Each rule has an id, what to do, how it fails, how to check it, and its source with the date it was last checked.

## Setup

### `cjk-lang` Declare the language

- Do: Web: `<html lang="zh-Hans">` (or `zh-CN`), and a `lang` attribute on any element in another language. iOS: ship a `zh-Hans` localization so the system picks Simplified forms.
- Fails: Without `lang`, browsers can draw Han characters with Japanese glyph forms (直 and 骨 are the usual examples) and apply other languages' line-breaking rules.
- Check: `document.documentElement.lang` is set; compare 直 and 骨 against a known Simplified Chinese rendering.
- Source: W3C clreq; HTML `lang` attribute. Checked 2026-12-10.

### `cjk-font-stack` Chinese text gets a Chinese font

- Do: Web stack: `system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`. iOS: the system font, which resolves to PingFang SC. Test the largest Dynamic Type sizes: Chinese lines wrap sooner and fill the screen faster.
- Fails: A Latin-only web font first in the stack makes Chinese fall back to whatever the OS picks, with different weights per platform.
- Check: Inspect the rendered font for a Chinese run (browser devtools "Rendered Fonts").
- Source: Platform font documentation; W3C clreq. Checked 2026-12-10.

## Chinese next to Latin and digits

### `cjk-latin-spacing` A gap between Chinese and Latin or digits

- Do: Put a space between Chinese characters and a Latin word or an Arabic number: 共 3 项, 在 iPhone 上打开. No space next to full-width punctuation, and none between a number and a symbol unit (50%, 3°). On the web, `text-autospace: normal` adds the gap automatically (Chrome 140, Firefox 145, Safari 18.4); browsers ship it off, so set it explicitly. If the project already writes the spaces into its strings, keep doing that and don't turn on both.
- Fails: 共3项 and 在iPhone上打开 look cramped; with both typed spaces and `text-autospace`, the gap doubles.
- Check: Search the strings for a Han character directly next to `[A-Za-z0-9]`; check `text-autospace` isn't combined with typed spaces.
- Source: W3C clreq; MDN browser-compat-data `css.properties.text-autospace`. Checked 2026-12-10.

### `cjk-no-tracking` No letter-spacing on Chinese

- Do: Keep Chinese text at `letter-spacing: 0`, headings included, unless the design system says otherwise. Negative tracking for large Latin headings doesn't apply to Chinese.
- Fails: Tracking tuned for Latin headings makes Chinese headings look crushed or gappy.
- Check: Search CSS and text styles applied to Chinese content for non-zero `letter-spacing` or `kern`/`tracking`.
- Source: W3C clreq (inter-character spacing). Checked 2026-12-10.

## Punctuation

### `cjk-fullwidth-punct` Chinese sentences use full-width punctuation

- Do: Use ，。、；：？！“”‘’（）《》——…… in Chinese sentences. Latin text inside them keeps half-width punctuation. Simplified Chinese prose uses “ ” and ‘ ’; Traditional uses 「 」 and 『 』. Some Simplified Chinese products deliberately use 「 」 to name on-screen controls (点「重试」): follow the project's copy guide and flag only inconsistent mixing within one use.
- Fails: 你好,世界 with a half-width comma reads as a typo.
- Check: Search Chinese strings for `[一-鿿][,.;:?!]` and similar.
- Source: W3C clreq; GB/T 15834 punctuation usage. Checked 2026-12-10.

### `cjk-punct-glyphs` Shared punctuation renders as Chinese

- Do: Curly quotes and the ellipsis share code points with Latin. When a Latin font comes first in the stack, put the CJK font first for Chinese content, or limit the Latin `@font-face` with a `unicode-range` that leaves those characters out.
- Fails: “ ” and …… render narrow and hug the text, because the Latin font drew them.
- Check: Render a sentence with “引号” and ……; compare with the same text in PingFang SC.
- Source: CSS Fonts `unicode-range`; W3C clreq. Checked 2026-12-10.

### `cjk-punct-compression` Adjacent punctuation compresses

- Do: Adjacent punctuation such as 。」 or ）， should compress so it doesn't leave a double-width gap. Web: `text-spacing-trim` works only in Chromium (123+), and only with a font that has the `halt` or `chws` OpenType feature; elsewhere the gap stays. Hanging punctuation is optional in UI; `hanging-punctuation` works only in Safari. Check iOS text on device.
- Fails: A visible hole after 。 when it is followed by 」.
- Check: Render 他说：“好。”（完） in the target browsers and fonts.
- Source: MDN browser-compat-data `css.properties.text-spacing-trim`, `css.properties.hanging-punctuation`; W3C clreq. Checked 2026-12-10.

## Line breaking

### `cjk-kinsoku` Line-start and line-end prohibitions hold (避头尾)

- Do: A line may not start with stop or pause marks (、，；：。！？) or closing quotes, brackets and book-title marks (”’）》」』】); a line may not end with opening ones (“‘（《「『【). Stricter typesetting also keeps dashes and ellipses off the start of a line. A single —— or …… is never split across lines. Browsers and iOS text layout do this for CJK when `lang` is right; don't defeat it with `word-break: break-all`.
- Fails: A line starting with ，.
- Check: Resize the container through many widths with punctuation-dense text and look at line starts and ends; search CSS for `word-break: break-all` on Chinese content.
- Source: W3C clreq §6.1.1 (prohibition levels) and §6.1.2.1. Checked 2026-12-10.

### `cjk-no-keep-all` No `word-break: keep-all` on Chinese

- Do: `keep-all` is for Korean and other space-separated scripts. For long URLs or IDs inside Chinese text use `overflow-wrap: anywhere`.
- Fails: A Chinese paragraph with `keep-all` doesn't wrap at all and overflows its container.
- Check: Search CSS that applies to Chinese content for `keep-all`.
- Source: CSS Text Level 3 `word-break`; MDN browser-compat-data `css.properties.overflow-wrap.anywhere`. Checked 2026-12-10.

### `cjk-orphans` No single character alone on the last line

- Do: Web: `text-wrap: balance` for headings (Chrome 114, Firefox 121, Safari 17.5; Chromium balances only blocks of six lines or fewer, Firefox ten), `text-wrap: pretty` for paragraphs (Chrome 117, Safari 26, not Firefox). iOS: `NSParagraphStyle.lineBreakStrategy` `.pushOut` avoids an orphan word on the last line; Apple doesn't document how it treats a single Chinese character, so check on device. Reading text: about 30–40 Chinese characters per line.
- Fails: A heading ends with one character on its own line.
- Check: Resize headings through common widths and look at the last line.
- Source: MDN browser-compat-data `css.properties.text-wrap.balance`, `css.properties.text-wrap.pretty`; `NSParagraphStyle.LineBreakStrategy`. Checked 2026-12-10.

## Size, leading, weight

### `cjk-metrics` Chinese needs more leading and sturdier sizes

- Do: Web line height 1.5–1.8 for body text, 1.25–1.4 for headings. On iOS the system font's leading is tuned for Chinese; add `lineSpacing` only to long reading text, after checking for code that measures text height (custom TextKit, cell-height caches). Reading text ≥16 px on the web (iOS Body is 17 pt); dense labels no smaller than 12 px. Avoid light and thin weights at small sizes; use real weights, not synthetic bold.
- Fails: Body text at `line-height: 1.2` makes dense Chinese lines run together; 10 px Chinese labels are illegible.
- Check: Inspect computed `line-height` and `font-size` for Chinese text; look for `font-synthesis` or a missing bold face.
- Source: W3C clreq (line spacing); platform type scales. Checked 2026-12-10.

### `cjk-no-italic` No italics for Chinese

- Do: There is no Chinese italic; browsers fake an oblique. Emphasize with weight or color, or with emphasis dots (着重号): `text-emphasis: filled dot; text-emphasis-position: under right`.
- Fails: `<em>` styled as italic slants Chinese characters.
- Check: Search CSS for `font-style: italic` on Chinese content, including the browser default for `em` and `i`.
- Source: W3C clreq (emphasis); MDN browser-compat-data `css.properties.text-emphasis`. Checked 2026-12-10.

## Input (IME)

### `ime-enter` Enter during composition confirms, never sends

- Do: Web: ignore the keydown when `event.isComposing` is true or `event.keyCode === 229`. Safari can deliver the confirming Enter with `isComposing` already false, so the 229 check is required; a flag cleared on `compositionend` is not enough, because that keydown can arrive after it. If you need more than the 229 check, ignore an Enter whose `timeStamp` falls within a short window after `compositionend`. iOS UIKit: don't treat Return as Send while `textView.markedTextRange != nil`.
- Fails: Typing nihao and pressing Enter to pick 你好 sends "nihao", or sends the message before the user finished it.
- Check: With a Pinyin IME in Safari and Chrome, type a word and press Enter to confirm the candidate: nothing is sent. Press Enter again: it sends. Playwright can't show the candidate window, so test with a real IME.
- Source: UI Events `KeyboardEvent.isComposing`; MDN browser-compat-data `api.KeyboardEvent.isComposing` (WebKit bugs 165004 and 317127). Checked 2026-12-10.

### `ime-no-live-filter` Don't act on uncommitted text

- Do: Don't filter, validate or autocomplete on every keystroke during composition; wait for `compositionend` (web) or committed text (iOS).
- Fails: A search box filters on "n", "ni", "nih" while the user is still picking 你好, and the list flickers.
- Check: Type with a Pinyin IME: the result list updates only after a candidate is confirmed.
- Source: UI Events composition events. Checked 2026-12-10.

### `grapheme-count` Count characters as the user sees them

- Do: Count graphemes (`Intl.Segmenter`), not UTF-16 code units. Emoji and CJK extension characters take two code units.
- Fails: A 10-character limit rejects 𠀀 (one character) as two, or an emoji as four.
- Check: Enter 𠀀 and 👍🏽 into a limited field and compare the counter with what you see.
- Source: MDN browser-compat-data `javascript.builtins.Intl.Segmenter`; Unicode UAX #29. Checked 2026-12-10.

## Layout across languages

### `cross-language-layout` Layouts survive the other language

- Do: Test Chinese and English (and pseudo-localization) for truncation and wrapping; English is often far longer than the Chinese it translates. Prefer wrapping to truncating Chinese labels; when truncation is unavoidable, keep the meaningful part: truncate titles at the tail and file names in the middle.
- Fails: A button sized for 发送 cuts "Send message" to "Send mes…".
- Check: Switch the app language and walk the main screens at the largest text size.
- Source: Localization practice; no single external source. Checked 2026-12-10.
