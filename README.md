# interface-details

[English](README.en.md)

interface-details 是一个给 AI 编程助手用的界面交互规则库，覆盖 iOS（SwiftUI、UIKit）和网页。

Claude Code、Codex 这类 agent 写界面常在细节上出错：子菜单在鼠标斜着移过去时收起；弹窗关掉后焦点没回到原来的按钮；拼音选词时按的回车把半截消息发了出去；从详情页返回后列表回到了顶部；流式回答把正在读的段落顶走。interface-details 收录了这些情况的规则。agent 写组件前读相关规则，写完按规则里的方法检查，审查代码时按规则编号报问题。

## 覆盖的内容

五个部分，共 76 条规则：

| 部分 | 规则举例 |
|---|---|
| 输入精度 | 悬停菜单的停留延迟和安全三角区；按下多远才算拖动；弹层滚到底时背后的页面不跟着滚；给小按钮扩大点击区域 |
| 状态延续 | 关闭弹窗后焦点回到打开它的按钮；删除一项后焦点落到相邻项；返回时停在原来的滚动位置；筛选条件写进 URL |
| 中文排版 | 中文和英文、数字之间留空格；全角标点；避头尾；拼音输入时回车只选词、不发送；按用户看到的字数计数 |
| 窗口尺寸和 Mac 触控 | iPhone Duo 展开或合上后，列表还停在原来的位置；按窗口宽度选布局，不看设备类型；半开时文字和按钮避开折叠处；设了 `UIRequiresFullScreen` 的应用在 iOS 27 上照样会被缩放；Mac 上悬停才出现的按钮，用手指点一下也要出现 |
| AI 交互 | 请求的六种状态分别显示；等待期间按钮要么能停止，要么显示为不可点；点停止会取消服务端请求；流式输出不顶走正在读的内容；按出错代价决定要不要先确认 |

## 每条规则都能核对

每条规则写四项：怎么做（Do）、怎么出错（Fails）、怎么检查（Check）、出处和核对日期（Source）。例如：

```text
### `ime-enter` Enter during composition confirms, never sends

- Do: Web: ignore the keydown when `event.isComposing` is true or `event.keyCode === 229`. ...
- Fails: Typing nihao and pressing Enter to pick 你好 sends "nihao", or sends the message before the user finished it.
- Check: With a Pinyin IME in Safari and Chrome, type a word and press Enter to confirm the candidate: nothing is sent. ...
- Source: UI Events `KeyboardEvent.isComposing`; MDN browser-compat-data `api.KeyboardEvent.isComposing` (WebKit bugs 165004 and 317127). Checked 2026-12-10.
```

规则里提到的浏览器版本都记在 `claims/web-bcd.json`，例如 `text-autospace` 从 Chrome 140、Firefox 145、Safari 18.4 开始支持。CI 在每次提交时拿这些说法和 MDN browser-compat-data 对一遍，每周一再和最新版数据对一遍，对不上就自动开 issue。

iPhone Duo 和 Mac 触控的规则依据 Apple 的开发者文档和人机界面指南，引用的 12 个页面记在 `claims/apple-pages.json`。CI 每周一检查这些页面有没有改动，有改动就自动开 issue，列出需要重新核对的规则。文档没写清楚的地方，比如展开后应用窗口的实际尺寸、半开时折叠区域的位置，我们在 Xcode 27.2 的 iPhone Duo 模拟器上实测过，规则里标为“observed”。实测用的小应用在 `demo/ios/ResizeProbe`。

规则正文用英文写，各家 agent 都能读；skill 的描述里带着中文触发词，中文提问同样能触发它。

## 检查器

skill 里带着一个检查器，不需要安装依赖，Node 18 以上就能运行：

```bash
npx github:LemonCANDY42/interface-details check .
```

检查器覆盖 11 条规则：输入法回车、`<html>` 的 `lang`、`word-break: keep-all`、中文字距、半角标点、中英文间距、弹层滚动穿透、SwiftUI 小按钮的点击区域、弹窗关闭后的焦点、按屏幕尺寸或设备类型决定布局、`UIRequiresFullScreen` 设置。结果分两档：“确定”表示代码确实违反了规则，“可能”表示需要人看一眼。出现“确定”的结果时退出码为 1，CI 里可以用它拦下有问题的提交。装了 skill 的 agent 改完界面后会自己运行它。

用 `--json` 输出机器可读的结果。在那一行或上一行写 `interface-details-ignore <规则编号>` 注释，可以忽略一条结果。

## 评测结果

评测用了 6 个普通的网页功能任务，例如“按回车发送消息”“给地址加删除按钮”。Claude Code（Sonnet）和 Codex（gpt-6.2-sol）在装和不装 skill 两种情况下各跑 3 次，一共 72 次，由 Playwright 判分，不用模型打分。72 次都做出了要求的功能。另有 39 项检查针对任务里没提到的细节：

| | 不装 skill | 装上 skill |
|---|---|---|
| Claude Code | 36/39 | 39/39 |
| Codex | 32/39 | 39/39 |

差别集中在两项：
- 用鼠标点开的弹窗关闭后，WebKit（Safari 的内核）里的焦点要回到原来的按钮。两个 agent 不装 skill 时 6 次全错，因为它们指望浏览器自己归还焦点，Safari 不会这样做；装上后 6 次全对。
- Codex 不装 skill 时做的子菜单，鼠标斜着移过去就会收起，3 次全错；装上后 3 次全对。

其余 11 项检查，不装 skill 的 36 次运行里只错了 1 次。装 skill 也有代价：Claude Code 的用时中位数从 24 秒变成 33 秒，Codex 从 52 秒变成 80 秒。任务、判分脚本和每次运行的记录都在 [evals/](evals/)。

## 安装

```bash
npx skills add LemonCANDY42/interface-details
```

skills CLI 会把它装进 Claude Code、Codex、Cursor 等 agent 的技能目录。

## 和其他 skill 一起用

interface-details 只管交互行为，不管视觉风格。agent 会按下表把其他内容交给已经装上的 skill：

| 内容 | skill | 安装 |
|---|---|---|
| 拖动、滑动、弹出面板、弹簧动画、可打断的动画 | emilkowalski/skills | `npx skills add emilkowalski/skills` |
| 视觉设计和打磨 | pbakaus/impeccable | `npx skills add pbakaus/impeccable` |
| 加载状态、乐观更新、撤销还是确认、布局偏移 | dualface/craft-skills | `npx skills add dualface/craft-skills` |
| Apple 平台设计 | dickwu/apple-design-skill | `npx skills add dickwu/apple-design-skill` |
| SwiftUI 代码 | AvdLee/SwiftUI-Agent-Skill | `npx skills add AvdLee/SwiftUI-Agent-Skill` |
| 改写读取 `UIScreen.main`、设备类型和横竖屏的代码，让应用适应窗口缩放 | Xcode 27 自带的 app-resizability | `xcrun agent skills export --output-dir <skills 目录>` |
| 界面文案；中文文案 | content-designer/ux-writing-skill；wwtlitee/natural-chinese-copy-core | `npx skills add content-designer/ux-writing-skill`；`npx skills add wwtlitee/natural-chinese-copy-core` |

interface-details 也能单独使用，不依赖这些 skill。

## 不包括的内容

- 视觉风格、配色和动效曲线，见上表。
- Apple 人机界面指南的原文。仓库里没有 Apple 的文字和图片，项目和 Apple 公司没有关联。

## 修改规则

- 每条规则保留 Do、Fails、Check、Source 四项，Source 末尾写核对日期。
- 改了浏览器版本的规则，要同步改 `claims/web-bcd.json`。
- 提交前运行 `npm test`，检查规则格式、SKILL.md 的长度和链接，核对浏览器版本，并运行检查器的测试。

版本号按日期打，例如 `2026.12.0`。

## 许可证

MIT，见 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。浏览器支持数据来自 [MDN browser-compat-data](https://github.com/mdn/browser-compat-data)（CC0 1.0）。
