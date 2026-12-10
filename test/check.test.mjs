// Each case writes a small project to a temp folder, runs the checker on it,
// and compares the findings (rule + tier) with what the case expects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { check } from '../skills/interface-details/scripts/check.mjs';

function run(files, opts) {
  const dir = mkdtempSync(join(tmpdir(), 'idcheck-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), content);
    }
    return check([dir], opts).findings.map(f => `${f.rule}:${f.tier}`).sort();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const zhPage = '<!doctype html><html lang="zh-Hans"><body><h1>设置中心</h1><p>在这里修改你的偏好和通知方式，保存后立即生效。</p></body></html>';

const cases = [
  ['ime-enter: React textarea sends on Enter with no composition check', {
    'src/Composer.tsx': `export function Composer({ send }) {
  return <textarea onKeyDown={(e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }} />;
}`,
  }, ['ime-enter:certain']],
  ['ime-enter: guarded with isComposing and 229', {
    'src/Composer.tsx': `export function Composer({ send }) {
  return <textarea onKeyDown={(e) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }} />;
}`,
  }, []],
  ['ime-enter: isComposing without 229 is possible', {
    'src/chat.js': `const input = document.querySelector('textarea');
input.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'Enter') { event.preventDefault(); sendMessage(input.value); }
});`,
  }, ['ime-enter:possible']],
  ['ime-enter: Vue .enter modifier is possible', {
    'src/Chat.vue': `<template><input v-model="text" @keydown.enter="send" /></template>`,
  }, ['ime-enter:possible']],
  ['ime-enter: Enter for list navigation without a text field is possible, not certain', {
    'src/list.js': `list.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); openItem(current); }
});`,
  }, ['ime-enter:possible']],
  ['ime-enter: test files are skipped', {
    'src/Composer.test.tsx': `fireEvent.keyDown(box, { key: 'Enter' }); if (e.key === 'Enter') send();`,
  }, []],
  ['cjk-lang: <html> without lang', {
    'index.html': '<!doctype html><html><body><p>Hello</p></body></html>',
  }, ['cjk-lang:certain']],
  ['cjk-lang: English lang on a Chinese page', {
    'index.html': zhPage.replace('lang="zh-Hans"', 'lang="en"'),
    'locales/zh-CN.json': '{"title": "设置"}',
  }, ['cjk-lang:possible']],
  ['cjk-no-keep-all and cjk-no-tracking in a Chinese project', {
    'index.html': zhPage,
    'src/app.css': `p { word-break: keep-all; }
h1 { letter-spacing: 0.05em; }
h3 { letter-spacing: -0.02em; }
h2 { letter-spacing: 0; }
.label { letter-spacing: normal; }`,
  }, ['cjk-no-keep-all:certain', 'cjk-no-tracking:possible']],
  ['keep-all is fine in a project without Chinese', {
    'index.html': '<!doctype html><html lang="en"><body><p>Hello</p></body></html>',
    'src/app.css': 'p { word-break: keep-all; letter-spacing: 0.1em; }',
  }, []],
  ['Korean sample text in tests does not hide a Chinese project; keep-all is possible when Korean is real', {
    'index.html': zhPage,
    'tests/lang.test.js': 'const ko = "안녕하세요 반갑습니다 오늘 날씨가 정말 좋네요 산책하러 갈까요";',
    'src/app.css': 'p { word-break: keep-all; }',
  }, ['cjk-no-keep-all:certain']],
  ['keep-all in a project with real Korean and Chinese text is possible', {
    'index.html': zhPage,
    'src/ko.js': 'export const greeting = "안녕하세요 반갑습니다 오늘 날씨가 정말 좋네요 산책하러 갈까요";',
    'src/app.css': 'p { word-break: keep-all; }',
  }, ['cjk-no-keep-all:possible']],
  ['cjk-fullwidth-punct: half-width comma in a zh locale file', {
    'locales/zh-CN.json': '{"greet": "你好,世界", "ok": "好的，马上开始"}',
  }, ['cjk-fullwidth-punct:certain']],
  ['cjk-latin-spacing: project spaces Chinese and Latin, one string does not', {
    'locales/zh-CN.json': `{
  "a": "共 3 项",
  "b": "在 iPhone 上打开",
  "c": "第 2 页",
  "d": "已同步到 iCloud",
  "e": "共%d项"
}`,
  }, ['cjk-latin-spacing:certain']],
  ['cjk-latin-spacing: name placeholders are not Latin; numeric ones are', {
    'locales/zh-CN.json': `{
  "a": "共 3 项",
  "b": "在 iPhone 上打开",
  "c": "第 2 页",
  "d": "正在打开与%@的对话",
  "e": "用\${appName}继续",
  "f": "还剩%ld次",
  "g": "12月10日 3点",
  "h": "<b>语法</b>说明",
  "i": "粤ICP备2026072365号"
}`,
  }, ['cjk-latin-spacing:certain']],
  ['cjk-fullwidth-punct: comma-separated keyword lists are skipped', {
    'locales/zh-CN.json': '{"keywords": "英语,口语,对话,外语,AI"}',
  }, []],
  ['cjk-latin-spacing: project never spaces; one summary finding', {
    'locales/zh-CN.json': '{"a": "共3项", "b": "在iPhone上打开", "c": "第2页"}',
  }, ['cjk-latin-spacing:possible']],
  ['cjk-latin-spacing: text-autospace handles it', {
    'locales/zh-CN.json': '{"a": "共3项", "b": "在iPhone上打开"}',
    'src/app.css': ':root { text-autospace: normal; }',
  }, []],
  ['cjk-latin-spacing: Swift string catalog', {
    'App/Localizable.xcstrings': JSON.stringify({ sourceLanguage: 'en', strings: {
      'Open on iPhone': { localizations: { 'zh-Hans': { stringUnit: { state: 'translated', value: '在iPhone上打开' } } } },
    } }, null, 2),
  }, ['cjk-latin-spacing:possible']],
  ['overlay-scroll-containment: CSS modal body scrolls without containment', {
    'src/modal.css': `.modal-body { max-height: 60vh; overflow-y: auto; }
.drawer-list { overflow-y: auto; overscroll-behavior: contain; }
.article { overflow-y: auto; }`,
  }, ['overlay-scroll-containment:possible']],
  ['overlay-scroll-containment: Tailwind fixed scrolling layer', {
    'src/Sheet.tsx': `export const Sheet = () => <div className="fixed inset-0 overflow-y-auto bg-white">…</div>;
export const Ok = () => <div className="fixed inset-0 overflow-y-auto overscroll-contain">…</div>;`,
  }, ['overlay-scroll-containment:possible']],
  ['layout-by-window: SwiftUI layout from the screen width', {
    'App/Grid.swift': `struct Grid: View {
  var body: some View {
    let columns = UIScreen.main.bounds.width > 700 ? 3 : 1
    return Text("\\(columns)")
  }
}`,
  }, ['layout-by-window:certain']],
  ['layout-by-window: Objective-C screen bounds', {
    'App/Layout.m': `CGFloat width = [UIScreen mainScreen].bounds.size.width;`,
  }, ['layout-by-window:certain']],
  ['layout-by-window: idiom check is only possible', {
    'App/Split.swift': `let wide = UIDevice.current.userInterfaceIdiom == .pad`,
  }, ['layout-by-window:possible']],
  ['layout-by-window: switch on the idiom', {
    'App/Split.swift': `switch traitCollection.userInterfaceIdiom {
case .pad: return 2
default: return 1
}`,
  }, ['layout-by-window:possible']],
  ['layout-by-window: size class and screen scale are fine', {
    'App/Split.swift': `@Environment(\\.horizontalSizeClass) var sizeClass
let wide = sizeClass == .regular
let scale = traitCollection.displayScale`,
  }, []],
  ['layout-by-window: suppressed idiom check', {
    'App/Split.swift': `// interface-details-ignore layout-by-window: haptics differ by device
let pad = UIDevice.current.userInterfaceIdiom == .pad`,
  }, []],
  ['fullscreen-key-ignored: Info.plist opts out of resizing', {
    'App/Info.plist': `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>UIRequiresFullScreen</key>
  <true/>
</dict></plist>`,
  }, ['fullscreen-key-ignored:possible']],
  ['fullscreen-key-ignored: build setting in the project file', {
    'App.xcodeproj/project.pbxproj': `\t\t\t\tINFOPLIST_KEY_UIRequiresFullScreen = YES;`,
  }, ['fullscreen-key-ignored:possible']],
  ['fullscreen-key-ignored: XcodeGen project.yml', {
    'project.yml': `targets:
  App:
    settings:
      base:
        INFOPLIST_KEY_UIRequiresFullScreen: YES`,
  }, ['fullscreen-key-ignored:possible']],
  ['fullscreen-key-ignored: key false, or migration key set', {
    'A/Info.plist': `<key>UIRequiresFullScreen</key>\n<false/>`,
    'B/Info.plist': `<key>UIRequiresFullScreen</key>\n<true/>\n<key>UIRequiresFullScreenIgnoredStartingWithVersion</key>\n<string>28</string>`,
  }, []],
  ['hit-area-expansion: small SwiftUI button without contentShape', {
    'App/Toolbar.swift': `Button(action: close) {
    Image(systemName: "xmark")
        .frame(width: 20, height: 20)
}
Button(action: share) {
    Image(systemName: "square.and.arrow.up")
        .frame(width: 20, height: 20)
        .padding(12)
        .contentShape(Rectangle())
}
Image(systemName: "star").frame(width: 16, height: 16)`,
  }, ['hit-area-expansion:possible']],
  ['dialog-return-focus: showModal without focus handling', {
    'src/dialog.js': `openButton.addEventListener('click', () => dialog.showModal());`,
    'src/dialog-ok.js': `openButton.addEventListener('click', () => { opener = openButton; dialog.showModal(); });
dialog.addEventListener('close', () => opener.focus());`,
  }, ['dialog-return-focus:possible']],
  ['suppression comment silences a finding', {
    'src/list.js': `// interface-details-ignore ime-enter
list.addEventListener('keydown', (event) => { if (event.key === 'Enter') openItem(); });`,
  }, []],
  ['--rules limits the run', {
    'index.html': '<!doctype html><html><body></body></html>',
    'src/dialog.js': 'dialog.showModal();',
  }, ['dialog-return-focus:possible'], { rules: new Set(['dialog-return-focus']) }],
];

for (const [name, files, expected, opts] of cases) {
  test(name, () => assert.deepEqual(run(files, opts), [...expected].sort()));
}
