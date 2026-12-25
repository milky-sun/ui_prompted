# ui_prompted — 项目记忆 / Project Memory

> 本文件是入口：概要、本项目的规则、设计决策。笔记在 `memory/`，任务在 `docs/tasks.md`（铁则：所有记忆只用本文件夹，且全部纳入 git 管理）。
> Entry point: overview, rules of this project, design decisions. Notes go to `memory/`, tasks to `docs/tasks.md` (rule: all memory lives only in this folder, and is all under git version control).

## 目标 / Overview
为 UI 建模做一个轻量草图工具（手机端 + 网页端）：快速绘制 + 写描述 → 输出可直接喂给 AI 的 Markdown。
A lightweight sketch tool for UI modeling (mobile + webpage): draw fast + add descriptions → output AI-ready Markdown.

## Rules of this project only

下面的「铁则」和「工作习惯」优先于 `.claude/rules/work.md`。与其不同之处：
"Iron rules" and "Working preferences" below win over `.claude/rules/work.md`. Where they differ from it:

- 凭据放在 `../.cres/`，不放 `.secret/`。The credential stays in `../.cres/`, not in `.secret/`.
- 禁用 `gh`：`work.md` 中关于 PR / issue 命令的说明不适用。`gh` is forbidden, so what `work.md` says about PR and issue commands does not apply.
- 不需要 PR，可直接 push 到 main（先跑测试）。No PR needed; push straight to main after the tests.
- 任务台账、提问和报告用日文；其他文档沿用中英双语。The ledger, questions and reports are in Japanese; the other documents stay CN+EN.

### 铁则 / Iron rules
- 所有记忆只保存在本文件夹内，并全部纳入 git 管理。All memory stays inside this folder and is fully tracked by git.
- **零依赖优先。Dependency policy:** 1) 能自写就自写；2) 必须用 OSS 时**贴入并固定版本**（vendoring，注明出处/版本/许可证）；3) **不运行时引用 CDN/动态加载**（破坏离线、CDN 故障、版本漂移、需 SRI）。保持"单文件·离线·永久可用"。
- Git 版本管理，使用项目独立账户（非全局）。Per-project git account (not global):
  - 账号名和邮箱不写在文件里：看本仓库的 `.git/config`（`git config --local user.name` / `user.email`）。为空时先问 user，不要提交。
    The account name and mail are not written in files: they are in this repo's `.git/config`. If they are missing, ask the user before committing.
  - **必须用该账号推送，禁止使用 `gh` CLI**（gh 会用全局/默认登录账号，会推错账号）。**commit 不签名。**
    **Always push with that account; the `gh` CLI is FORBIDDEN** (it uses the global/default login → wrong account). **Do not sign commits.**
  - Remote（HTTPS + PAT，2026-12-22 起；取代旧的 SSH 别名方式）：`git remote get-url origin`
  - PAT: `../.cres/ui-prompt.pat`（文件内容只有 PAT 本身一行，没有 `名前=`）。由本仓库 `.git/config` 的 credential helper 读取，设置方法见 `../.cres/README.md`。
    **不要把 PAT 写进 URL、命令参数、日志或 commit。**
    HTTPS + PAT since 2026-12-22 (replaces the SSH alias). The file holds only the raw token; the repo-local credential helper reads it. Never put the token in URLs, arguments, logs, or commits.
- 项目语言：代码注释可中英；但 **UI 显示一律英文（不出现中文）**。
  Project language: comments may be CN+EN, but **the UI is English-only** (decided 2026-05-30, supersedes the old "CN+EN UI" rule).

### 工作习惯 / Working preferences
- **不要自动用浏览器打开 `index.html`**，用户会自己打开/刷新。Do NOT auto-run `open index.html`; the user opens it themselves.
- **UI 文案只用英文**。新增按钮/标签/toast/prompt 等界面文字一律英文，不要再写中文。
  All NEW user-facing UI text (buttons, labels, toasts, prompts) must be English only.
- **可直接 push 到 main**（2026-12-22 起，目前只有用户一人使用；不需要 PR）。推送前先跑完测试（`node tests/run.mjs`，约 10 秒）。
  Pushing straight to main is fine (single user for now; no PR needed). Run the tests first.
- **commit message 不要写 `Co-Authored-By`**（也不要任何 AI 署名）。No `Co-Authored-By` / AI sign-off lines in commit messages.
- **记录（CLAUDE.md / commit）只写本项目，不提及任何其他项目/账号/路径。**
  Records (CLAUDE.md / commits) describe THIS project only — never reference other projects, accounts, or paths.

## 设计决策 / Decisions
- **形态（2026-06-12 起）**: 无构建，浏览器直接打开；多页 + 共享引擎（仍零依赖、离线、本地文件引用，无 CDN）。
  No build, open in browser; multi-page + shared engine (still zero-dep, offline, local file refs only, no CDN).
  - `index.html` = 入口选择页（Mobile / Webpage 两卡片，自包含，不依赖共享文件）
  - `mobile_design.html` = 原单页工具（手机端，git mv 自 index.html，功能不变）
  - `webpage_design.html` = 网页端工具（HTML 元素词汇 + Import HTML）
  - `sketcher.js` / `sketcher.css` = 共享引擎与样式；`html_import.js` = 网页导入（仅 webpage 页加载）
  - **file:// 下不能用 ES modules**（CORS）→ 一律 classic `<script src>` + 全局作用域；script 标签保持在 body 末尾（引擎顶层直接查 DOM）。
- **配置驱动 APP_CONFIG**: 每个 design 页在 sketcher.js **之前**内联定义 `window.APP_CONFIG`：
  存储键（storeKey/prefsKey + legacy）、targets/defaultTarget、canvasPresets/defaultCanvas、
  mdFilename/jsonFilename/notePlaceholder、palette（工具栏分组，由 `buildPalette()` 生成进 `#paletteGroups`）、
  `types{}`（每类型：label/w/h/text/color?/textPos?/posPicker?/`draw(g,el)`/`place(el,W,H,x,y)?` 自动吸附）。
  引擎合并为 `TYPES`（include 内置引擎：要访问 project 并递归 drawShapes）；未知类型画灰框 `? type` 兜底（跨页粘贴 md 不崩）。
- **画布外框**: `#phone` 改为 `#frame` + `.frame-phone`（圆角手机壳）/ `.frame-browser`（浏览器窗，`::before` 三圆点）。JS 不引用该 id。
- **存储分离**: mobile 用原键 `ui_prompted-project-v1`（兼容老数据）；web 用 `ui_prompted-web-project-v1` / `ui_prompted-web-prefs-v1`（legacy=null）。**file:// 的 localStorage 各页共享同一 origin，键不分离会互相覆盖**。
- **Import HTML（webpage 页）**: `html_import.js` 把现有网站**拍平**成草图元素（与 flattenInclude 同思想：一次性转换、转完即普通元素）。
  - **永远去脚本**（动态部分只取静态标记）；**图片只留框**（去掉 src，保留尺寸属性）；CSS 内联进文档用于布局测量（@import 一层）。
  - 测量：隐藏 iframe（`sandbox="allow-same-origin"`，宽=目标画布宽 → 座标 1:1）+ **同步 `document.write`**。
    **教训**：重复 srcdoc 导航的 onload 在 headless/后台不可靠；rAF 也可能不触发 → `nextFrame()` 带 setTimeout 兜底（`getBoundingClientRect` 本身强制同步回流，安全）。
  - 映射：广度优先（截断保浅层），上限 300 元素、深度 12；表单控件/媒体/hr/table 为叶；nav/fixed-top→`navbar`、footer→`footer`（在文本叶规则**之前**判，否则纯内联链接的 nav 会被当成一行文本）；有底色/边框的文本叶 → rect+text（保框）；区块级容器发 groupKey（宿主重映射成真 groupId）。
  - **iframe → 页面分离**：主页面放 rect 占位 + `linkTo` 指向子页 `<名>_iframe`（多个 `_iframe_2`…）；srcdoc / 选中文件内的 src 可解析则递归导入（仅一层，更深只留框）；外部 URL 留空页 + note。
  - 宿主胶水 `applyHtmlImport()`（webpage 页内联）：一次 `snapshot()` → 建页（页名沿用短 hash 唯一化）→ 配真实 id → 按页名接 linkTo → toast 提示 ⌘Z 可撤销。
- **渲染**: SVG。元素层 `#elLayer` / 备忘层 `#memoLayer`（可折叠）/ 选中层 `#overlay`。
- **渲染**: SVG。元素层 `#elLayer` / 备忘层 `#memoLayer`（可折叠）/ 选中层 `#overlay`。
- **输出**: Markdown 容器 + XML 风结构 + Vibe Memos + Links。
- **格式分工**: **JSON = 正本**（save/load/Import/Export，无损、`JSON.parse` 即可、最稳）；**Markdown = 面向 AI 的输出**（Code 视图仍可双向编辑，靠 `## 标题`+`home="true"` 解析，不依赖控制注释）。
- **已删除控制注释**: `<!-- [PAGE:] -->`（解析器从不使用）、`<!-- [HOME:] -->`（与 `home="true"` 重复）。`target` 与入口改为**可读平文行**：`> Target: X` 和 `> Entry point (first screen shown on app launch): \`Name\``，解析器从这两行读取（兼容旧的 `[TARGET:]/[HOME:]`）。
- **入口表达 entry point**: 入口页标题为 `## Name (entry point)`，screen 保留 `home="true"`，顶部平文句明确"启动时首屏"，避免被当成"首页 tab"。
- **元素注释 element note**: 每个元素可写 `note`，导出时作为紧邻该元素上方的 XML 注释行 `<!-- … -->`（AI 易读，且与元素强绑定）。区别于画面级的 Vibe Memo。
- **产品定位 scope（Issue #1，2026-12-22）**: 面向"由 agent 实现的 UI"；品牌视觉/像素级设计稿不做。功能取舍只看是否缩短原型→实现的距离。写在 README 的 Scope。
- **语义名 name（Issue #2）**: 每个元素有**页内唯一**的 `name`（自动 `type-n`，可改）。`cleanName()` 去掉 `<>&"'` 和反引号、空白转 `-`；`uniqueName()` 冲突时加序号；`ensureNames(page)` 在 `migrate()` 里补全旧数据并去重（先出现者保留）。新增元素的途径（复制/拍平/模板/HTML 导入）都要保证唯一。
- **状态 states（Issue #2）**: 元素属性而非独立元素（避免画布膨胀）。`states[]` = 除默认外**需要实现**的状态（`STATES`: empty/loading/error/disabled），不是"当前显示的状态"。画布右下角画紫色徽标，导出 `states="loading,error"`。
- **约束 constraint（Issue #3）**: `fixed` | `flexible`（默认）。Markdown 只在 fixed 时写属性；JSON 总是写。
- **AI 导出 agent export（Issue #3）**: `agent_export.js`（两页共用，在 sketcher.js 之后加载）。zip = `ui.json`（真源，`format:"ui_prompted-agent"` + `version`）+ 每页 clean/labeled PNG，靠元素 id 互相引用。**不兼容变更时递增 `AGENT_VERSION`**；今后 MCP 复用同一格式。
  - 与项目 JSON（无损正本）不同，不能 Import。层级由 `agentTree()` 推断：编组 = 节点，其余归属"完全包含且先绘制的最小容器"（`CONTAINER_TYPES`）。
  - 截图由模型重绘（`pageSvg`），不截画布；SVG 用 `data:` URL 载入（避免 file:// 下污染 canvas）。ZIP 自写（仅存储）。
  - 元素 id 在 Code 视图 Apply 后会重新分配；跨次引用请用 页名 + `name`。
  - 测试教训：headless `--virtual-time-budget` 等不到 PNG 生成，要用 DevTools 协议等待结果。
  - `style.color` 为白色（=未指定）时不写出（Markdown 同）：部分类型会画自己的默认色（如深色 footer），写白色会与截图矛盾。浮层（`FLOATING_TYPES`）不因重叠归为子元素。
- **MCP（Issue #3）**: `mcp_server.mjs`，stdio、零依赖、默认只读：get_tree/get_changes/get_screenshot/get_annotations。读取 "For AI" 的 zip/文件夹，每次调用重新读取。浏览器内的改动要重新导出才可见（file:// 页面无法直接供数）。stdout 只能输出协议消息。升 `AGENT_VERSION` 时同步 `VERSION`。
- **增量 changes / 修改提案 edits（Issue #3）**: `agent_diff.js` 由页面（classic script）与 MCP（require）共用，不得依赖 DOM。
  - `revision` = 设计内容指纹（不含 id 与截图文件名）。元素先按 `name` 配对，剩余按 id 配对视为改名。
  - 页面基线存 `<storeKey>-agent-base`，在下载包/复制 JSON/复制变更时更新。
  - agent 不直接改设计：`--allow-edits` 时 `propose_edit` 只写 `ui-edits-<revision>.json`（带 `was`），由用户在页面应用；当前值 ≠ `was` 的字段跳过，避免覆盖人的修改。这样不需要浏览器与文件的实时同步，保持"打开即用"。
- **示例 examples（Issue #1）**: `examples/<name>/` = sketch.json + export/ + index.html（agent 实现）+ result.png。改导出格式后要重新生成 export/。
- **XML 转义**: `esc()` 转义 `& < > "`；解析时容忍裸 `&`（旧导出/手写）。
- **共享类型 shared types**: select/checkbox/radio/tabs/dialog/toast 定义在 `sketcher.js` 的 `TYPES`，由各页 `palette` 决定是否显示，`CFG.types` 可覆盖。
- **页面模板 templates**: `APP_CONFIG.templates[]` = `{label,name,build(W,H)→元素数组}`，坐标按画布尺寸算。`applyTemplate()`：空页填入，否则新建页。
- **新元素准入**: agent 实现时高频出现，且用语言描述容易产生歧义。
- **视图模式 view modes**: `mode = visual | code | preview`，由 `body.mode-*` class 控制可见性；废弃了原 Markdown 弹窗。
- **Code 视图**: 可编辑的 Markdown+XML，`buildMarkdown()` 生成、`parseMarkdown()` 解析回模型（双向）。"应用 Apply" 显式回写；解析失败则留在 code 模式并 toast 报错。
- **语法高亮 highlighter**: 自写 `highlightCode()`，透明 textarea 叠在高亮 `<pre>` 上。注释先用 `~~CMT{i}~~` 占位再还原。**注意**：不要用 `\x00`/控制字符当占位符——会让文件变成二进制、破坏 grep（曾踩坑）。
- **画面尺寸 canvas size**: 每页独立 `canvasW/canvasH`，预设见 `CANVAS_PRESETS`，与 `<screen width height>` 联动。
- **页面嵌套 include**: `include` 元素引用其他页面，画布上画 1 层缩放快照（`drawShapes` 的 `depth<1` 守卫，不递归）。`wouldRecurse()` 防环。
- **拍平 flatten**: `flattenInclude()` 把 include 按算好的坐标"复制粘贴"成普通元素（类似 group 粘贴）。一次性、不联动、用 visited 集防环——**绝对安全**，比实时递归嵌套稳。
- **复数选择 multi-select**: 状态 `selection = {kind, ids[]}`。Shift+点击切换、空白处拖拽框选（rubber-band，`band`）、⌘/Ctrl+A 全选。多选时拖动整体移动；缩放手柄仅单选。
- **编组 group**: 用共享 `groupId` 标记（**不做真正的嵌套树**，数组保持扁平）。点击组内任一元素即整组选中；⌘/Ctrl+G 编组、⌘/Ctrl+⇧+G 解组。导出时用 `<group>…</group>` 包裹，解析回来重新分配 groupId。对齐 `alignSelection()`。
- **保存**: localStorage 自动保存/自动加载；JSON 文件 Import/Export 用于备份迁移。`migrate()` 兼容旧数据。
- **撤销/重做 undo/redo**: `undoStack`/`redoStack` 存 `JSON.stringify(project)` 快照（上限 100）。`snapshot()` 在每个改动**之前**调用：离散动作内直接调；连续手势（拖拽/缩放）在 `pointermove` 首次移动时 `drag.snapped` 守卫调一次；属性输入用 `#props` 的 `focusin` 调一次；方向键微移 `!e.repeat` 时调。`restoreState()` 复原后 `migrate()`+健全化 activePageId+`clearSel`+`render`。
- **复制/粘贴/复制副本**: `clipboard`（元素深拷贝），`cloneInto()` 重映射 groupId 为新 ID（保留粘贴内的编组）、偏移 +14、选中新元素。`copySel/pasteSel/duplicateSel`。
- **z-order**: `reorder(front|back|forward|backward)` 直接重排 `page.elements`（数组序=绘制序）。无图层面板（用户要求），分组为主要组织手段。
- **吸附 snap**: `snapGrid`(默认开)+`GRID=8`。`smartSnap()` 把选区外框吸附到其他元素的边/中心和画布 0/中/满；命中画 `drawGuide()` 粉色参考线（`pointerup` 随 overlay 清除）；未命中则网格取整。缩放仅网格取整。工具栏 `data-act="snap"` 切换。
- **快捷键（Mac/Win 双支持，`metaKey||ctrlKey`）**: Undo `Z`／Redo `⇧Z`·`Y`／Copy `C`／Paste `V`／Duplicate `D`／全选 `A`／编组 `G`·解组 `⇧G`／层级 `]`前 `[`后（`⇧`=置顶/置底）／方向键 1px·`⇧`+方向键 10px／Delete。**仅在 visual 模式且非输入聚焦时生效**（code 模式交给浏览器原生）。
- **页面菜单 page menu**: PAGES 的 `⋯` 改用非阻塞弹出菜单 `openPopmenu()`（Rename/Duplicate/Set as Home/Delete），不再用 `prompt/confirm`。Rename 为列表内联输入（`renamingPageId`）；Delete 直接删（有 Undo，提示 ⌘/Ctrl+Z）。Duplicate 见 `duplicatePage()`（深拷贝+重映射 id/groupId）。**命名用复制时刻短 hash** `Name (xxxx)`（base36 末4位），并去掉旧的 `(hash)` 避免叠加——解决"多次复制都叫 X copy"的重名（Markdown 链接按页名解析，需唯一名）。**今后避免用 alert/prompt/confirm 打断用户**，优先弹出菜单/内联编辑。
- **右键菜单 context menu**: 画布右键元素 → `openPopmenu()`（Copy/Duplicate/Paste/置顶/置底/Delete），复用同一弹出菜单。
- **性能 perf**: 拖拽重绘用 `scheduleCanvas()`（requestAnimationFrame 每帧合并一次）；`save()` 防抖 300ms（`saveNow()` 立即落盘，`beforeunload` flush）。**保持轻量，避免大改/卡顿**。
- **界面偏好 prefs**: `snapGrid/zoom/zoomFit/memoVisible/折叠状态` 存 `PREFS_KEY="ui_prompted-prefs-v1"`（与项目 JSON 分开），`savePrefs/loadPrefs`，启动时应用。
- **空画布提示**: 无元素无 memo 时画 "Drag an element here"（overlay 文本）。
- **小窗适配 small viewport**: 工具栏可折叠（`body.tb-collapsed` → 隐藏 `#toolbar`，显示细条 `#tbMini`，含 ☰ 展开 + 视图切换）。工具栏点击监听挂在 `document` 上，使折叠后的细条按钮也生效。
- **缩放 zoom**: `zoom` + `zoomFit`（默认自动适应）。`fitZoom()` 按 `#stage` 可用区域计算（上限 100%，不放大）。`applyZoom()` 只改 SVG width/height（viewBox 不变），故拖拽/落点的 `scale = rect.width/cw()` 自动跟随缩放，无需额外换算。右下角浮动 `#zoombar`：− / % 输入 / ＋ / 适应。`window resize` 时若 fit 则重算。

## 数据结构 / Data model
```
project = { pages:[ { id, name, isHome, canvasW, canvasH,
  elements:[ {id,type,name,states[],constraint,x,y,w,h,text,textPos,note,color,opacity,linkTo,ref,groupId} ],
  memos:[ {id,x,y,w,h,text} ] } ], activePageId, seq }
```
- 元素类型 element types（按页配置，见各页 `APP_CONFIG.types`；include 引擎内置）:
  - mobile: `text` | `rect`(Frame) | `image` | `icon` | `divider` | `button` | `textfield` | `select` | `checkbox` | `radio` | `toggle` |
    `card` | `list` | `tabs` | `topbar` | `bottombar` | `fab` | `dialog` | `sheet` | `toast` | `include`（`ref`=被嵌入页面 id）
  - web（HTML 词汇）: `heading` | `text` | `link` | `rect` | `image` | `icon` | `divider` |
    `button` | `input` | `textarea` | `select` | `checkbox` | `radio` |
    `navbar` | `header` | `footer` | `sidebar` | `section` | `tabs` | `card` | `list` | `table` | `video` | `dialog` | `toast` | `include`
- `project.target`：目标平台（mobile: Android/iOS/...；web: Web/PWA/...），导出为 `> Target: X` 行，仅作为给 AI 的上下文提示。
- 结构性元素经 `types[type].place()` 自动吸附（mobile: topbar/bottombar/divider/fab；web: navbar/footer/sidebar/divider）。`types[type].color` 可指定前景色（text/icon/fab 等）。
- Markdown 顶部不再写"实现 Android UI"那两句套话（用户要求去掉）。
- `groupId`：同值 = 同组（扁平标记，非嵌套）。
- `textPos`：文本在框内的 9 宫格位置（tl/tc/tr/ml/mc/mr/bl/bc/br），见 `textXY()` 与 `types[type].textPos`；9 宫格选择器只对 `posPicker:true` 的类型显示。双击元素可内联编辑文本（`editTextInline`）。导出属性 `textpos`。
- localStorage keys:
  - mobile: `ui_prompted-project-v1` / `ui_prompted-prefs-v1`（旧 `easy-xml-*` 仍会被读取一次以迁移）
  - web: `ui_prompted-web-project-v1` / `ui_prompted-web-prefs-v1`（无 legacy）

## 待办 / TODO

见任务台账 `docs/tasks.md`（`python3 tools/ledger.py list`）。See the task ledger.

## Rules of work

They are in [.claude/rules/work.md](.claude/rules/work.md), which Claude Code loads by itself; any other agent reads it now. That file comes from the template and is replaced when the template changes, so do not edit it. Write what differs here under "Rules of this project only": this file wins.
