#!/usr/bin/env node
// interface-details check: fixed, low-noise checks for a few interface-details rules.
// No dependencies; Node 18+. Usage: node check.mjs [check] [paths...] [--json] [--strict] [--rules id,id]
//
// Each finding is "certain" (the code breaks the rule as written) or "possible" (likely broken; look at it).
// Exit code 1 when there is a certain finding (with --strict, any finding), else 0.
// Silence a finding with a comment containing `interface-details-ignore` (optionally followed by rule ids)
// on the same line or the line above; `interface-details-ignore-file` anywhere silences a whole file.

import { readFileSync, readdirSync, statSync, realpathSync } from 'node:fs';
import { join, relative, extname, resolve, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '2026.12.2';

const REFERENCE = {
  'ime-enter': 'cjk-typography.md',
  'cjk-lang': 'cjk-typography.md',
  'cjk-no-keep-all': 'cjk-typography.md',
  'cjk-no-tracking': 'cjk-typography.md',
  'cjk-fullwidth-punct': 'cjk-typography.md',
  'cjk-latin-spacing': 'cjk-typography.md',
  'overlay-scroll-containment': 'input-precision.md',
  'hit-area-expansion': 'input-precision.md',
  'dialog-return-focus': 'state-continuity.md',
  'layout-by-window': 'windows-and-touch.md',
  'fullscreen-key-ignored': 'windows-and-touch.md',
};

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit', '.output', 'coverage',
  'DerivedData', 'Pods', 'Carthage', 'vendor', 'target', 'venv', '__pycache__', 'site-packages',
]);
const SCRIPT_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.vue', '.svelte']);
const STYLE_EXT = new Set(['.css', '.scss', '.sass', '.less']);
const HTML_EXT = new Set(['.html', '.htm']);
const LOCALE_EXT = new Set(['.json', '.strings', '.po', '.yml', '.yaml', '.properties', '.xliff', '.xlf', '.arb']);
const MAX_BYTES = 1_000_000;
const MAX_CATALOG_BYTES = 20_000_000; // string catalogs and locale files can be large

const HAN = '\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff';
const HAN_RE = new RegExp(`[${HAN}]`);
const HAN_COUNT_RE = new RegExp(`[${HAN}]`, 'g');
const HANGUL_COUNT_RE = /[\uac00-\ud7af]/g;
const ZH_SEGMENT_RE = /^(zh|zh[-_](cn|sg|hans|hant|tw|hk|mo)(\.lproj)?|zh-hans\.lproj|zh-hant\.lproj|zh\.lproj)$/i;

// ---------- arguments ----------

function parseArgs(argv) {
  const opts = { paths: [], json: false, strict: false, rules: null, help: false };
  const args = argv[0] === 'check' ? argv.slice(1) : argv;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') opts.json = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--version') opts.version = true;
    else if (a === '--rules') opts.rules = new Set((args[++i] ?? '').split(',').map(s => s.trim()).filter(Boolean));
    else if (a.startsWith('--rules=')) opts.rules = new Set(a.slice(8).split(',').map(s => s.trim()).filter(Boolean));
    else if (a.startsWith('-')) throw new Error(`Unknown option ${a}`);
    else opts.paths.push(a);
  }
  if (opts.paths.length === 0) opts.paths.push('.');
  return opts;
}

const HELP = `interface-details check ${VERSION}

Usage: interface-details check [paths...] [--json] [--strict] [--rules id,id]

Runs fixed checks for these rules: ${Object.keys(REFERENCE).join(', ')}.
"certain" findings break the rule as written; "possible" findings need a look.
Exits 1 on a certain finding (with --strict, on any finding).
Silence one with a comment containing "interface-details-ignore [rule-id]" on that line or the line above.`;

// ---------- files ----------

function collectFiles(paths) {
  const files = [];
  const walk = (p, top = false) => {
    let st;
    try { st = statSync(p); } catch { return; }
    if (st.isDirectory()) {
      // Hidden folders (.git, .build, agent worktrees) and build output hold copies, not source.
      if (!top && (SKIP_DIRS.has(basename(p)) || basename(p).startsWith('.'))) return;
      for (const name of readdirSync(p)) walk(join(p, name));
    } else if (st.isFile() && st.size <= (/\.(xcstrings|json|strings|po|ya?ml|xliff|xlf|arb)$/i.test(p) ? MAX_CATALOG_BYTES : MAX_BYTES)) {
      files.push(p);
    }
  };
  for (const p of paths) walk(resolve(p), true);
  return files;
}

function kindOf(file) {
  const ext = extname(file).toLowerCase();
  if (SCRIPT_EXT.has(ext)) return 'script';
  if (STYLE_EXT.has(ext)) return 'style';
  if (HTML_EXT.has(ext)) return 'html';
  if (ext === '.swift') return 'swift';
  if (ext === '.m' || ext === '.mm') return 'objc';
  if (ext === '.plist' || ext === '.pbxproj' || ext === '.xcconfig' || /(^|[\\/])project\.ya?ml$/i.test(file)) return 'appconfig';
  if (ext === '.xcstrings') return 'xcstrings';
  if (LOCALE_EXT.has(ext) && isZhPath(file)) return 'locale';
  return null;
}

function isZhPath(file) {
  return file.split(/[\\/]/).some(seg => ZH_SEGMENT_RE.test(seg) || ZH_SEGMENT_RE.test(seg.replace(/\.[^.]+$/, '')));
}

function isTestFile(file) {
  return /(^|[\\/])(__tests__|tests?|e2e|spec|fixtures?)([\\/])/i.test(file) || /\.(test|spec)\.[^.]+$/i.test(file);
}

// ---------- helpers ----------

function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function isCommentLine(line) {
  return /^\s*(\/\/|\/\*|\*|<!--|#)/.test(line);
}

function suppressed(lines, lineNo, rule) {
  for (const l of [lines[lineNo - 1], lines[lineNo - 2]]) {
    if (!l) continue;
    const m = l.match(/interface-details-ignore(?!-file)\s*:?\s*([\w\-, ]*)/);
    if (!m) continue;
    const ids = m[1].split(/[\s,]+/).filter(id => REFERENCE[id]);
    if (ids.length === 0 || ids.includes(rule)) return true;
  }
  return false;
}

// Chinese text segments a user would read: string literals, JSX/HTML text, locale values.
function zhSegments(file, kind, text, lines) {
  const out = [];
  const push = (line, value) => { if (HAN_RE.test(value)) out.push({ line, value }); };
  if (kind === 'xcstrings') {
    let data;
    try { data = JSON.parse(text); } catch { return out; }
    for (const entry of Object.values(data.strings ?? {})) {
      for (const [lang, loc] of Object.entries(entry.localizations ?? {})) {
        if (!/^zh/i.test(lang)) continue;
        const values = [];
        const walk = (node) => {
          if (!node || typeof node !== 'object') return;
          if (typeof node.stringUnit?.value === 'string') values.push(node.stringUnit.value);
          for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
        };
        walk(loc);
        for (const v of values) {
          const at = text.indexOf(JSON.stringify(v).slice(1, -1));
          push(at >= 0 ? lineAt(text, at) : 1, v);
        }
      }
    }
    return out;
  }
  lines.forEach((l, i) => {
    if (isCommentLine(l)) return;
    if (kind === 'locale' && /\.ya?ml$/i.test(file)) {
      const m = l.match(/^\s*[^:#]+:\s*(.+)$/);
      if (m) push(i + 1, m[1].replace(/^['"]|['"]$/g, ''));
      return;
    }
    for (const m of l.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)) push(i + 1, m[2]);
    if (kind === 'html' || kind === 'script') {
      for (const m of l.matchAll(/>([^<>{}]+)</g)) push(i + 1, m[1]);
      const tail = l.match(/^\s*([^<>{}"'`=;()]+)\s*$/);
      if (tail && kind === 'html') push(i + 1, tail[1]);
    }
  });
  return out;
}

// Numeric format specifiers render digits; other placeholders (%@, ${name}, {name}) may hold Chinese, so they
// count as neither Chinese nor Latin.
const NUMERIC_PLACEHOLDER_RE = /%(\d+\$)?[-+ #0]*\d*(\.\d+)?(ll|l|h|z|j|q)?[dDiuUxXoOfFeEgG]/g;
const OTHER_PLACEHOLDER_RE = /%(\d+\$)?[@sScCp]|\$\{[^}]*\}|\{\{?\s*[\w.]+\s*\}?\}/g;
// Dates and times are written without spaces in Chinese: 10月22日, 3点.
const DATE_UNITS = '年月日号时分秒点周';
const isDatePair = (pair) => (/\d/.test(pair[0]) && DATE_UNITS.includes(pair[1])) || (DATE_UNITS.includes(pair[0]) && /\d/.test(pair[1]));
const KEYWORD_LIST_RE = /^[^\s，。,]+(,[^\s，。,]+){2,}$/;
const UNSPACED_G = new RegExp(`[${HAN}][A-Za-z0-9]|[A-Za-z0-9][${HAN}]`, 'g');
const SPACED_G = new RegExp(`[${HAN}] [A-Za-z0-9]|[A-Za-z0-9] [${HAN}]`, 'g');
const HALFWIDTH_PUNCT_RE = new RegExp(`[${HAN}][,;:?!](?![=\\w/])`);

// ---------- project traits ----------

function projectTraits(items, read) {
  let han = 0, hangul = 0, zhLang = false, zhPaths = false, autospace = false, autospaceAt = null;
  for (const it of items) {
    const text = read(it);
    if (text === null) continue;
    const e = { ...it, text };
    if (e.kind === 'locale' || isZhPath(e.file)) zhPaths = true;
    if (e.kind === 'xcstrings' && /"zh-Han[st]"/.test(e.text)) zhPaths = true;
    if (/<html\b[^>]*\blang\s*=\s*["']?zh/i.test(e.text)) zhLang = true;
    // Test data (sample sentences in other languages) says nothing about the product's own language.
    if (!isTestFile(e.file)) {
      hangul += (e.text.match(HANGUL_COUNT_RE) ?? []).length;
      if (e.kind !== 'locale') han += (e.text.match(HAN_COUNT_RE) ?? []).length;
    }
    const m = e.text.match(/text-autospace\s*:\s*(normal|auto|ideograph-alpha|ideograph-numeric)/);
    if (m && !autospace) { autospace = true; autospaceAt = e.file; }
  }
  return { chinese: zhLang || zhPaths || han >= 20, korean: hangul >= 20, autospace, autospaceAt };
}

// ---------- checks ----------

const ENTER_RE = /\.key\s*===?\s*['"]Enter['"]|['"]Enter['"]\s*===?\s*[\w$.]+\.key\b|\b(keyCode|which)\s*===?\s*13\b|\b13\s*===?\s*[\w$.]+\.(keyCode|which)\b|case\s+['"]Enter['"]\s*:/;
const VUE_ENTER_RE = /(@|v-on:)key(down|press|up)\.enter\b/;
const GUARD_RE = /isComposing|\b229\b|composition(start|end|update)|onComposition|compositionEnd/i;
const SENDS_RE = /preventDefault\s*\(|\b(send|submit|post|onSend|onSubmit|handleSend|handleSubmit|sendMessage|submitForm|requestSubmit)\w*\s*\(/i;

function checkImeEnter(ctx) {
  const { lines, file, text, add } = ctx;
  if (isTestFile(file)) return;
  const textInput = /textarea|<input|contenteditable|type=["']text|TextField|\binput\b/i.test(text);
  let last = -100;
  lines.forEach((l, i) => {
    if (isCommentLine(l)) return;
    const vue = VUE_ENTER_RE.test(l);
    if (!vue && !ENTER_RE.test(l)) return;
    if (i - last < 10) return;
    last = i;
    const window = lines.slice(Math.max(0, i - 15), i + 16).join('\n');
    const guard = window.match(GUARD_RE);
    if (guard) {
      if (/isComposing/.test(window) && !/\b229\b|composition(end|start)|onComposition|compositionEnd/i.test(window)) {
        add('ime-enter', 'possible', i + 1,
          'Enter handler checks isComposing but not keyCode 229; Safari can deliver the Enter that confirms a candidate with isComposing already false.',
          'Also ignore the keydown when event.keyCode === 229.');
      }
      return;
    }
    if (vue) {
      add('ime-enter', 'possible', i + 1,
        "Vue's .enter modifier doesn't skip input-method composition, so the Enter that picks a Chinese candidate also fires this handler.",
        'Handle keydown in a method that returns early when event.isComposing || event.keyCode === 229.');
      return;
    }
    const certain = textInput && SENDS_RE.test(window);
    add('ime-enter', certain ? 'certain' : 'possible', i + 1,
      'Enter handler acts without checking input-method composition, so the Enter that picks a Chinese candidate sends or submits.',
      'Return early when event.isComposing || event.keyCode === 229 (React: e.nativeEvent.isComposing).');
  });
}

function checkLang(ctx) {
  const { kind, text, add, traits } = ctx;
  if (kind !== 'html' && kind !== 'script') return;
  for (const m of text.matchAll(/<html\b([^>]*)>/gi)) {
    const at = lineAt(text, m.index);
    const attrs = m[1];
    if (!/\blang\s*=/.test(attrs)) {
      add('cjk-lang', 'certain', at, '<html> has no lang attribute, so browsers guess the language for glyphs and line breaking.',
        traits.chinese ? 'Add lang="zh-Hans" (or the page language).' : 'Add lang with the page language.');
    } else if (traits.chinese && kind === 'html' && /\blang\s*=\s*["']?en/i.test(attrs)) {
      const body = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ');
      if ((body.match(HAN_COUNT_RE) ?? []).length >= 10) {
        add('cjk-lang', 'possible', at, '<html lang> is English but the page text is Chinese.', 'Set lang="zh-Hans", and lang="en" only on English parts.');
      }
    }
  }
}

function checkKeepAllAndTracking(ctx) {
  const { lines, kind, add, traits } = ctx;
  if (!traits.chinese || !['style', 'script', 'html', 'swift'].includes(kind)) return;
  const tracked = [];
  lines.forEach((l, i) => {
    if (isCommentLine(l)) return;
    if (/word-break\s*:\s*keep-all|wordBreak\s*:\s*['"]keep-all['"]|(^|[\s"'`])break-keep([\s"'`]|$)/.test(l)) {
      add('cjk-no-keep-all', traits.korean ? 'possible' : 'certain', i + 1,
        traits.korean ? 'word-break: keep-all suits Korean but stops Chinese text from wrapping; make sure it never applies to Chinese.'
          : 'word-break: keep-all stops Chinese text from wrapping, so long lines overflow.',
        'Remove it for Chinese text; use overflow-wrap: anywhere for long URLs or IDs.');
    }
    let tracking = null;
    const css = l.match(/letter-spacing\s*:\s*([^;}"']+)/);
    if (css && !/^\s*(0|0?\.?0*(px|em|rem)?|normal|inherit|initial|unset|var\([^)]*\))\s*(!important)?\s*$/.test(css[1])) tracking = `letter-spacing: ${css[1].trim()}`;
    const js = l.match(/letterSpacing\s*:\s*['"]?(-?[\d.]+)/);
    if (js && Number(js[1]) !== 0) tracking = `letterSpacing: ${js[1]}`;
    const tw = l.match(/(^|[\s"'`])(tracking-(tighter|tight|wide|wider|widest|\[[^\]]+\]))(?=[\s"'`]|$)/);
    if (tw) tracking = tw[2];
    const sw = l.match(/\.(tracking|kerning)\(\s*(-?[\d.]+)/);
    if (sw && Number(sw[2]) !== 0) tracking = `.${sw[1]}(${sw[2]})`;
    if (tracking && !suppressed(lines, i + 1, 'cjk-no-tracking')) tracked.push({ line: i + 1, tracking });
  });
  // One finding per file: whether a value reaches Chinese text needs a look, and a list of every value is noise.
  if (tracked.length) {
    const more = tracked.length > 1 ? ` and ${tracked.length - 1} more in this file` : '';
    add('cjk-no-tracking', 'possible', tracked[0].line, `${tracked[0].tracking}${more}, in a Chinese project; tracking tuned for Latin text makes Chinese look crushed or gappy.`,
      'Keep letter-spacing at 0 wherever these styles can reach Chinese text.');
  }
}

function checkChineseStrings(ctx, stats) {
  const { file, kind, text, lines, add } = ctx;
  if (isTestFile(file)) return;
  if (!['script', 'html', 'swift', 'locale', 'xcstrings'].includes(kind)) return;
  for (const seg of zhSegments(file, kind, text, lines)) {
    if (/^(https?:|\/|\.\/|[\w-]+\.[\w-]+$)/.test(seg.value)) continue;
    const punct = KEYWORD_LIST_RE.test(seg.value) ? null : seg.value.match(HALFWIDTH_PUNCT_RE);
    if (punct) {
      add('cjk-fullwidth-punct', 'certain', seg.line, `Half-width "${punct[0].slice(-1)}" after Chinese text: "${seg.value.slice(0, 40)}".`,
        'Use full-width punctuation (，；：？！) in Chinese sentences.');
    }
    // Markup and licence numbers (粤ICP备…号, 公网安备…号, a fixed legal format) are not prose.
    const normalized = seg.value.replace(/<\/?[a-zA-Z][^>]*>/g, '\u0000').replace(/\S{0,4}(ICP[备证]|公网安备)\s*[\w-]+号/g, '\u0000')
      .replace(OTHER_PLACEHOLDER_RE, '\u0000').replace(NUMERIC_PLACEHOLDER_RE, '0');
    const unspaced = (normalized.match(UNSPACED_G) ?? []).filter(pair => !isDatePair(pair));
    stats.spaced += (normalized.match(SPACED_G) ?? []).length;
    stats.unspaced += unspaced.length;
    if (unspaced.length) stats.samples.push({ file, line: seg.line, value: seg.value, skip: suppressed(lines, seg.line, 'cjk-latin-spacing') });
  }
}

function finishSpacing(stats, traits, addAt) {
  stats.samples = stats.samples.filter(s => !s.skip);
  if (traits.autospace || stats.samples.length === 0) return;
  const total = stats.spaced + stats.unspaced;
  if (stats.spaced >= 3 && stats.spaced / total >= 0.7) {
    for (const s of stats.samples) {
      addAt(s.file, null, 'cjk-latin-spacing', 'certain', s.line,
        `No space between Chinese and Latin or digits in "${s.value.slice(0, 40)}", while this project spaces them elsewhere (${stats.spaced} of ${total}).`,
        'Add a space between Chinese and Latin words or numbers, as in 共 3 项.');
    }
    return;
  }
  const first = stats.samples[0];
  addAt(first.file, null, 'cjk-latin-spacing', 'possible', first.line,
    `${stats.samples.length} Chinese strings put Latin words or digits right next to Chinese (${stats.unspaced} places, ${stats.spaced} spaced), e.g. "${first.value.slice(0, 40)}".`,
    'Add the spaces in the strings, or set text-autospace: normal on the web; pick one and keep it consistent.');
}

const OVERLAY_SELECTOR_RE = /(modal|dialog|drawer|sheet|popover|overlay|lightbox|offcanvas|side-?panel|dropdown|menu)/i;

function checkOverlayScroll(ctx) {
  const { kind, text, lines, add } = ctx;
  if (kind === 'style' || kind === 'html' || kind === 'script') {
    const css = kind === 'style' ? text : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|css`([\s\S]*?)`/gi)].map(m => m[0]).join('\n');
    const offset = kind === 'style' ? 0 : null;
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
    for (const m of stripped.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      const selector = m[1].trim();
      if (!OVERLAY_SELECTOR_RE.test(selector) || selector.startsWith('@')) continue;
      if (!/overflow(-y)?\s*:\s*(auto|scroll)/.test(m[2]) || /overscroll-behavior/.test(m[2])) continue;
      const at = offset === 0 ? lineAt(stripped, m.index + m[0].indexOf(selector)) : lineAt(text, text.indexOf(selector));
      add('overlay-scroll-containment', 'possible', at, `"${selector.slice(0, 50)}" scrolls but has no overscroll-behavior, so scrolling past its end scrolls the page behind.`,
        'Add overscroll-behavior: contain, and lock the page scroll while it is open.');
    }
  }
  if (kind === 'script' || kind === 'html') {
    lines.forEach((l, i) => {
      if (!/class(Name)?\s*=/.test(l)) return;
      if (/(^|[\s"'`])overflow(-y)?-(auto|scroll)(?=[\s"'`]|$)/.test(l) && /(^|[\s"'`])(fixed|inset-0)(?=[\s"'`]|$)/.test(l)
        && !/(^|[\s"'`])overscroll-(y-)?(contain|none)(?=[\s"'`]|$)/.test(l)) {
        add('overlay-scroll-containment', 'possible', i + 1, 'A fixed, scrollable layer has no overscroll-contain, so scrolling past its end scrolls the page behind.',
          'Add overscroll-contain (overscroll-behavior: contain), and lock the page scroll while it is open.');
      }
    });
  }
}

function checkSwiftHitArea(ctx) {
  const { kind, lines, add } = ctx;
  if (kind !== 'swift') return;
  lines.forEach((l, i) => {
    const m = l.match(/\.frame\(\s*width:\s*(\d+(?:\.\d+)?)\s*,\s*height:\s*(\d+(?:\.\d+)?)\s*\)/);
    if (!m || (Number(m[1]) >= 44 && Number(m[2]) >= 44)) return;
    const before = lines.slice(Math.max(0, i - 6), i).join('\n');
    const after = lines.slice(i + 1, i + 11).join('\n');
    if (!/\bButton\b|onTapGesture|\.onLongPressGesture/.test(before + '\n' + l + '\n' + after)) return;
    if (/contentShape|\.padding|minWidth:\s*(4[4-9]|[5-9]\d)|minHeight:\s*(4[4-9]|[5-9]\d)|frame\(\s*width:\s*(4[4-9]|[5-9]\d)/.test(after)) return;
    add('hit-area-expansion', 'possible', i + 1, `A tappable view is framed at ${m[1]}×${m[2]} pt with no larger hit area; iOS targets need 44×44 pt.`,
      'Add .padding(…) then .contentShape(Rectangle()), or a 44×44 frame around the visual.');
  });
}

// Layout read from the screen or the device type, not the window (iPhone Duo, iPad Split View).
const SCREEN_BOUNDS_RE = /\bUIScreen\.main\.(bounds|nativeBounds)\b|\[\s*UIScreen\s+mainScreen\s*\]\s*\.?\s*(bounds|nativeBounds)\b|\[\[\s*UIScreen\s+mainScreen\s*\]\s*(bounds|nativeBounds)\s*\]/;
const IDIOM_RE = /userInterfaceIdiom\s*[!=]=\s*\.?(pad|phone)\b|\.(pad|phone)\s*[!=]=\s*[\w.]*userInterfaceIdiom\b|UI_USER_INTERFACE_IDIOM\s*\(\s*\)|case\s+\.(pad|phone)\s*:/;

function checkLayoutByWindow(ctx) {
  const { kind, lines, add } = ctx;
  if (kind !== 'swift' && kind !== 'objc') return;
  lines.forEach((l, i) => {
    if (isCommentLine(l)) return;
    if (SCREEN_BOUNDS_RE.test(l)) {
      add('layout-by-window', 'certain', i + 1, 'Layout reads the screen size; the window is smaller than the screen in iPad Split View and on iPhone Duo, and the screen changes when the device folds.',
        "Use the view's or window scene's bounds, GeometryReader, or the size class.");
    } else if (IDIOM_RE.test(l) && !/case\s+\.(pad|phone)\s*:/.test(l) || (/case\s+\.(pad|phone)\s*:/.test(l) && /userInterfaceIdiom/.test(lines.slice(Math.max(0, i - 4), i).join('\n')))) {
      add('layout-by-window', 'possible', i + 1, "Code branches on the device type; if this chooses a layout, iPhone Duo's inner screen gets the phone layout at tablet width.",
        'Choose the layout from horizontalSizeClass or the container width; keep the idiom check only for behavior that really depends on the device.');
    }
  });
}

const FULLSCREEN_KEY_RE = /<key>\s*UIRequiresFullScreen\s*<\/key>\s*<true\s*\/>|\bINFOPLIST_KEY_UIRequiresFullScreen\s*[=:]\s*"?(YES|true)\b|\bUIRequiresFullScreen\s*:\s*(YES|true)\b/i;

function checkFullScreenKey(ctx) {
  const { kind, text, add } = ctx;
  if (kind !== 'appconfig' || !text.includes('UIRequiresFullScreen')) return;
  if (text.includes('UIRequiresFullScreenIgnoredStartingWithVersion')) return;
  const m = text.match(FULLSCREEN_KEY_RE);
  if (!m) return;
  add('fullscreen-key-ignored', 'possible', lineAt(text, m.index),
    'UIRequiresFullScreen is set; built with the iOS 27 SDK the app is resized anyway (iPad, iPhone Duo), so layouts that assume one size will break.',
    'Make the layouts handle resizing and check them, then remove the key (TN3192).');
}

function checkDialogFocus(ctx) {
  const { kind, text, add } = ctx;
  if (kind !== 'script' && kind !== 'html') return;
  const m = text.match(/\.showModal\s*\(/);
  if (!m || /\.focus\s*\(/.test(text)) return;
  add('dialog-return-focus', 'possible', lineAt(text, m.index),
    'A modal dialog opens here, but nothing in this file returns focus to its opener on close; Safari loses focus when the dialog was opened by click.',
    "Store the opener and call opener.focus() in the dialog's close handler.");
}

// ---------- run ----------

export function check(paths, { rules = null } = {}) {
  const files = collectFiles(paths);
  // Paths are judged relative to the scanned folder, so a parent folder named "test" or "zh" doesn't count.
  const first = resolve(paths[0]);
  const base = paths.length === 1 ? (statSync(first).isDirectory() ? first : dirname(first)) : process.cwd();
  const items = [];
  for (const abs of files) {
    const file = relative(base, abs) || basename(abs);
    const kind = kindOf(file);
    if (kind) items.push({ abs, file, kind });
  }
  // Two passes, one file in memory at a time: project traits first, then the checks.
  const read = (it) => {
    try {
      const text = readFileSync(it.abs, 'utf8');
      return text.includes('interface-details-ignore-file') ? null : text;
    } catch { return null; }
  };
  const traits = projectTraits(items, read);
  const findings = [];
  const addAt = (file, lines, rule, tier, line, message, fix) => {
    if (rules && !rules.has(rule)) return;
    if (lines && suppressed(lines, line, rule)) return;
    findings.push({ rule, tier, file, line, message, fix, reference: `references/${REFERENCE[rule]}` });
  };
  const stats = { spaced: 0, unspaced: 0, samples: [] };
  let scanned = 0;
  for (const it of items) {
    const text = read(it);
    if (text === null) continue;
    scanned++;
    const e = { ...it, text, lines: text.split('\n') };
    const ctx = { ...e, traits, add: (rule, tier, line, message, fix) => addAt(e.file, e.lines, rule, tier, line, message, fix) };
    if (e.kind === 'script' || e.kind === 'html') checkImeEnter(ctx);
    checkLang(ctx);
    checkKeepAllAndTracking(ctx);
    if (traits.chinese) checkChineseStrings(ctx, stats);
    checkOverlayScroll(ctx);
    checkSwiftHitArea(ctx);
    checkLayoutByWindow(ctx);
    checkFullScreenKey(ctx);
    checkDialogFocus(ctx);
  }
  if (traits.chinese) finishSpacing(stats, traits, addAt);
  const order = { certain: 0, possible: 1 };
  findings.sort((a, b) => order[a.tier] - order[b.tier] || a.file.localeCompare(b.file) || a.line - b.line);
  return { version: VERSION, files: scanned, chinese: traits.chinese, findings };
}

function format(result) {
  const certain = result.findings.filter(f => f.tier === 'certain').length;
  const possible = result.findings.length - certain;
  const out = [`interface-details check: ${certain} certain, ${possible} possible in ${result.files} files`];
  for (const f of result.findings) {
    out.push(`${f.tier.padEnd(8)} ${f.file}:${f.line}  ${f.rule}`);
    out.push(`         ${f.message}`);
    out.push(`         fix: ${f.fix} (${f.reference}, rule \`${f.rule}\`)`);
  }
  return out.join('\n');
}

let isMain = false;
try { isMain = realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch {}
if (isMain) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); console.error(HELP); process.exit(2); }
  if (opts.help) { console.log(HELP); process.exit(0); }
  if (opts.version) { console.log(VERSION); process.exit(0); }
  if (opts.rules) for (const r of opts.rules) if (!REFERENCE[r]) { console.error(`Unknown rule ${r}`); process.exit(2); }
  const result = check(opts.paths, { rules: opts.rules });
  console.log(opts.json ? JSON.stringify(result, null, 2) : format(result));
  const failing = result.findings.some(f => f.tier === 'certain' || opts.strict);
  // exitCode, not exit(): exit() can cut off a large --json output still being written to a pipe.
  process.exitCode = failing ? 1 : 0;
}
