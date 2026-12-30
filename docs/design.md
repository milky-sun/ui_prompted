# 设计 / Design

设计决策与数据结构的唯一出处。**改代码之前先读；这里的约束与 [`../CLAUDE.md`](../CLAUDE.md) 的规则同样有效。** 使用方法和输出格式的例子见 [`../README.md`](../README.md)。
The only place for design decisions and the data model. **Read it before changing code; its constraints bind like the rules in [`../CLAUDE.md`](../CLAUDE.md).** For usage and examples of the output format see [`../README.md`](../README.md).

## 产品范围 / Scope

- **产品定位 scope（Issue #1，2026-12-22）**: 面向"由 agent 实现的 UI"；品牌视觉/像素级设计稿不做。功能取舍只看是否缩短原型→实现的距离。写在 README 的 Scope。
- **新元素准入**: agent 实现时高频出现，且用语言描述容易产生歧义。
- **示例 examples（Issue #1）**: `examples/<name>/` = sketch.json + export/ + index.html（agent 实现）+ result.png。改导出格式后要重新生成 export/。

## 结构 / Structure

- **形态**（user 2026-12-30）: 源码按功能拆在 `src/`，成品是**一个** `index.html`，包含入口、手机端、网页端。零依赖、离线，用浏览器直接打开。
  The source is split by function in `src/`; the product is **one** `index.html` with the entry and both tools. Zero-dep, offline, opened directly.
  - **`index.html` 由 `node build.mjs` 生成，不要手改。** 改了 `src/` 就要重新生成并一起提交；不一致时 `tests/run.mjs` 会拒绝运行（`node build.mjs --check`）。
    `index.html` is generated: never edit it. After a change in `src/`, build and commit both; the tests refuse to run while they differ.

| `src/` | 内容 / Contents | 何时执行 / Runs |
| --- | --- | --- |
| `shell.html`, `boot.js` | 文档外壳；按网址的 `#mobile` / `#webpage` 选择视图，提供 `loadPart()` / the document, choice of the view, `loadPart()` | 打开时 / at once |
| `entry/` | 入口选择页。卡片显示已保存项目的页名、页数、元素数；**只读** localStorage，键写在 `data-keys`，改键时要同步（`tests/index.js` 会检查） | 入口 / entry only |
| `design/` | 两种工具共用的画面与样式；差异由 `APP_CONFIG.shell` 决定 / markup and styles of both tools | 工具 / tools |
| `config/mobile.js`, `config/webpage.js` | 各自的 `APP_CONFIG`（Material 风控件 / HTML 元素词汇） | 只执行所选的一个 / the chosen one |
| `engine/01-…17-*.js` | 共享引擎，按文件名顺序拼成**一段**脚本 / the shared engine, joined into **one** script in the order of the names | 工具 / tools |
| `features/agent_diff.js`, `agent_export.js` | 变更比较与 AI 导出 = part `agent` | 首次点击 For AI / first click |
| `features/html_import.js`, `html_import_ui.js` | 网页导入 = part `html_import` | 首次点击 Import HTML / first click |

  - `mcp_server.mjs` = MCP 服务器（Node，不在页面里；读取 `src/features/agent_diff.js`）；`tests/run.mjs` = 全部测试，对象是生成的 `index.html`；`tests/compare_import.mjs` = 比较网页导入的前后结果；两者共用 `tests/browser.mjs`
  - **延迟执行 / Lazy**: file:// 下不能再加载其他文件，也不能用 ES modules（CORS）。所以每个部分以文本形式放在 `<script type="text/plain" data-part>` 里，由 `loadPart(name)` 在需要时作为普通脚本在全局作用域执行一次。大小不变，省下的是启动时的解析与执行。引擎不能直接调用功能里的函数，要先 `loadPart()`；新增功能时加到 `build.mjs` 的 `PARTS`。
    Nothing can be fetched under file://, so each part is kept as text and runs once, when `loadPart(name)` asks for it. The engine must call `loadPart()` before it uses a feature.
  - 一次加载只显示一个视图：全局变量与 DOM 只有一套，切换视图 = 改网址的 `#` 并重新加载。One page load shows one view; another view reloads the page.
  - HTML 会在 `<script>` 里识别 `<!--`、`<script`、`</script`：生成时写成 `<@…`，执行前还原（`build.mjs` 的 `TAG`）。
- **依赖方针 / Dependencies**: 1) 能自写就自写；2) 必须用 OSS 时贴入并固定版本（vendoring，注明出处、版本、许可证）；3) 运行时不引用 CDN、不加载外部文件：否则离线不可用，还有 CDN 故障、版本漂移、需要 SRI 的问题。
  Write it ourselves if possible; otherwise vendor a fixed version with origin and license; never load anything from outside at run time.
- **配置驱动 APP_CONFIG**: `src/config/` 的文件在引擎**之前**执行，定义 `window.APP_CONFIG`：
  shell（标题、外框、画布最大宽度、是否有 Import HTML；由 `boot.js` 读取）、
  存储键（storeKey/prefsKey + legacy）、targets/defaultTarget、canvasPresets/defaultCanvas、
  mdFilename/jsonFilename/notePlaceholder、palette（工具栏分组，由 `buildPalette()` 生成进 `#paletteGroups`）、
  `types{}`（每类型：label/w/h/text/color?/textPos?/posPicker?/`draw(g,el)`/`place(el,W,H,x,y)?` 自动吸附）。
  引擎合并为 `TYPES`（include 内置引擎：要访问 project 并递归 drawShapes）；未知类型画灰框 `? type` 兜底（跨页粘贴 md 不崩）。
- **存储分离**: 两种工具各用自己的键（见下方"数据结构"）。键名不要改，否则读不到已保存的数据。**两者共享同一 origin，键不分离会互相覆盖**。
- **画布外框**: `#frame` + `.frame-phone`（圆角手机壳）/ `.frame-browser`（浏览器窗，`::before` 三圆点）。class 由 `boot.js` 按 `APP_CONFIG.shell.frame` 设定。
- **共享类型 shared types**: select/checkbox/radio/tabs/dialog/toast 定义在 `src/engine/01-types.js` 的 `TYPES`，由各自的 `palette` 决定是否显示，`CFG.types` 可覆盖。
- **页面模板 templates**: `APP_CONFIG.templates[]` = `{label,name,build(W,H)→元素数组}`，坐标按画布尺寸算。`applyTemplate()`：空页填入，否则新建页。

## 元素的属性 / Element attributes

- **语义名 name（Issue #2）**: 每个元素有**页内唯一**的 `name`（自动 `type-n`，可改）。`cleanName()` 去掉 `<>&"'` 和反引号、空白转 `-`；`uniqueName()` 冲突时加序号；`ensureNames(page)` 在 `migrate()` 里补全旧数据并去重（先出现者保留）。新增元素的途径（复制/拍平/模板/HTML 导入）都要保证唯一。
- **状态 states（Issue #2）**: 元素属性而非独立元素（避免画布膨胀）。`states[]` = 除默认外**需要实现**的状态（`STATES`: empty/loading/error/disabled），不是"当前显示的状态"。画布右下角画紫色徽标，导出 `states="loading,error"`。
- **约束 constraint（Issue #3）**: `fixed` | `flexible`（默认）。Markdown 只在 fixed 时写属性；JSON 总是写。
- **元素注释 element note**: 每个元素可写 `note`，导出时作为紧邻该元素上方的 XML 注释行 `<!-- … -->`（AI 易读，且与元素强绑定）。区别于画面级的 Vibe Memo。含 `--`、换行或制表符的注释放不进单行 XML 注释，改写为该元素的 `note="…"` 属性（内容原样保留，仅去掉首尾空白）。
  A note with `--`, a line break or a tab does not fit into a one-line XML comment; it is written as the attribute `note="…"` instead, unchanged except for spaces at its ends.

## 输出与解析 / Output and parsing

- **格式分工**: **JSON = 正本**（save/load/Import/Export，无损、`JSON.parse` 即可、最稳）；**Markdown = 面向 AI 的输出**（Code 视图仍可双向编辑，靠 `## 标题`+`home="true"` 解析，不依赖控制注释）。
- **输出**: Markdown 容器 + XML 风结构 + Vibe Memos + Links。
- **不用控制注释**: `target` 与入口写成**可读平文行**：`> Target: X` 和 `> Entry point (first screen shown on app launch): \`Name\``，解析器从这两行读取（仍能读旧导出的 `[TARGET:]/[HOME:]`）。
- **入口表达 entry point**: 入口页标题为 `## Name (entry point)`，screen 保留 `home="true"`，顶部平文句明确"启动时首屏"，避免被当成"首页 tab"。
- **页名 page name**: 以 `<screen name>` 为准；`## 标题` 是它的单行写法。只有手工改过标题（两者不一致）时才采用标题，此时按 `<screen name>` 旧名写的链接仍指向该页。链接按页名解析，所以页名不能重复：`migrate()` 与改名都用 `uniquePageTitle()` 补上 ` (2)`。Page names are unique; links follow a page renamed in its heading. 粘贴时：编号来源相同（含撤销、重做）按页面 id，Apply 时把复制的编号对应到新的页面（`carryClipboard()`，按"标题改过后链接仍指向该页"的规则），导入之后按页名。Pasted links use the page id within one origin (undo and redo included); Apply carries the copied ids on to the new pages, and after Import the page name counts. 因此同一来源内用过的编号不再使用，撤销之后也一样（`nextId()` 的 `issued`）。So a number once given is never given again within its origin, not even after an undo.
- **备忘 memos**: `- `@(x,y)` 文字`；大小不是默认的 180×70 时写 `@(x,y,w,h)`；多行文字的后续行缩进四个空格（`emitMemo()` / `parseMemos()`）。Further lines of a memo are indented by four spaces.
  `<screen name>` holds the exact name; the heading is its one-line form and wins only when it was edited by hand.
- **XML 转义**: `esc()` 转义 `& < > "`，换行（含 U+2028/2029）和制表符写成 `&#10;` 等：文字绝不能让 Markdown 另起一行；解析时容忍裸 `&`（旧导出/手写）。XML 不允许的字符（控制字符、半个 emoji）由 `xmlSafe()` 去掉：导入、`migrate()` 和各输出处都调用。xml 代码块在以三个反引号开头的行结束，行内的反引号是文字。
  `xmlSafe()` drops characters that XML does not allow, on import, in `migrate()` and in every output. The xml block ends at a line that starts with the fence; backticks inside a line are text.
- **读不懂的内容不能悄悄消失 / Nothing is left out in silence**: `parseMarkdown(md, lost)`。像是设计的一部分却读不懂（未闭合的代码块、`##Two`、嵌套元素、`x="auto"`、块外的标签等）→ 抛出 `line N: …`，设计不变；其余没采用的（普通文字、未知属性、指向不存在页面的 link 等）记入 `lost`，由 `showNotes("codeNotes", …)` 列出，直到用户关闭。给语法加新写法时，也要归入"采用 / 报错 / 列出"之一。
  What looks like design but cannot be read is an error with its line; anything else that is not taken in is listed. Every new form of the syntax must be one of: taken in, refused, listed.
- **Code 视图**: 可编辑的 Markdown+XML，`buildMarkdown()` 生成、`parseMarkdown()` 解析回模型（双向）。"应用 Apply" 显式回写；解析失败则留在 code 模式并 toast 报错。设计变化时 `render()` 会刷新 Code 视图，有未应用的编辑时除外：从代码以外改动设计的操作（新建/复制/删除/改名页面、设为 Home、模板、画布尺寸、Clear、Import HTML/JSON、agent 修改）先用 `settleCode()` / `settledPage()` 应用这些编辑，代码有错则不执行。新增这类操作时也要先调用。Apply 后停留在原来打开的页面。
- **Import JSON**: `importProject()` 先检查再替换，可撤销；文件不可用时项目、画面、撤销历史都不变。缺少的 id 与数字由 `repairIds()` 补全。A file that cannot be used changes nothing.
  `render()` refreshes the Code view when the design changes, except over unapplied edits (Import HTML applies them first, and imports nothing if they do not parse).
- **切字符串 cutting text**: 截断用 `cutText()`，逐字处理用 `graphemes()`（`src/engine/02-state.js`）。按下标切会把 emoji 切成半个，PNG 与 Apply 都会失败。
  Shorten with `cutText()`, walk characters with `graphemes()`: half an emoji makes the PNG and Apply fail.
- **语法高亮 highlighter**: 自写 `highlightCode()`，透明 textarea 叠在高亮 `<pre>` 上。注释先用 `~~CMT{i}~~` 占位再还原。**注意**：不要用 `\x00`/控制字符当占位符——会让文件变成二进制、破坏 grep（曾踩坑）。

## 交给 agent / Hand-over to agents

- **AI 导出 agent export（Issue #3）**: `src/features/agent_export.js`（两种工具共用）。zip = `ui.json`（真源，`format:"ui_prompted-agent"` + `version`）+ 每页 clean/labeled PNG，靠元素 id 互相引用。**不兼容变更时递增 `AGENT_VERSION`**；MCP 读取同一格式。
  - 与项目 JSON（无损正本）不同，不能 Import。层叠顺序与树的顺序不同时，页面另有 `stacking`（元素名，由后到前），`diff` 的 `order` 以它为准。层级由 `agentTree()` 推断：编组 = 节点，其余归属"完全包含且先绘制的最小容器"（`CONTAINER_TYPES`）。
  - 截图由模型重绘（`pageSvg`），不截画布；SVG 用 `data:` URL 载入（避免 file:// 下污染 canvas）。ZIP 自写（仅存储）。
  - 元素 id 在 Code 视图 Apply 后会重新分配；跨次引用请用 页名 + `name`。
  - 测试教训：headless `--virtual-time-budget` 等不到 PNG 生成，要用 DevTools 协议等待结果。
  - 颜色是否写出由 `colorChosen()` 决定（Markdown 同）：`TYPES[type].color` 没有定义的类型，白色 = 未指定，不写出（部分类型会画自己的默认色，如深色 footer，写白色会与截图矛盾）；有定义的类型（text、heading、link、icon 等）的白色是真的选了白色，要写出。反过来，读入时没有 `color` 一律当作白色（`parseScreen()`），所以有定义的类型再次输出时会写出 `color="#ffffff"`：画面本来就画成白色，而且旧的导出里"没有颜色"就是白色，改成类型默认色会让深色页面上的白字变黑。Read without `color` means white, as drawn and as in old exports.浮层（`FLOATING_TYPES`）不因重叠归为子元素。
- **增量 changes / 修改提案 edits（Issue #3）**: `src/features/agent_diff.js` 由页面与 MCP（require）共用，不得依赖 DOM。
  - `revision` = 设计内容指纹（不含 id 与截图文件名）。元素先按 `name` 配对，剩余按 id 配对视为改名。
  - 页面基线存 `<storeKey>-agent-base`，在下载包/复制 JSON/复制变更时更新。
  - agent 不直接改设计：`--allow-edits` 时 `propose_edit` 只写 `ui-edits-<revision>.json`（带 `was`），由用户在页面应用；当前值 ≠ `was` 的字段跳过，避免覆盖人的修改。这样不需要浏览器与文件的实时同步，保持"打开即用"。
- **MCP（Issue #3）**: `mcp_server.mjs`，stdio、零依赖、默认只读：get_tree/get_changes/get_screenshot/get_annotations。读取 "For AI" 的 zip/文件夹，每次调用重新读取。浏览器内的改动要重新导出才可见（file:// 页面无法直接供数）。stdout 只能输出协议消息。升 `AGENT_VERSION` 时同步 `VERSION`。

## 导入网页 / Import HTML

- **Import HTML（webpage 页）**: `src/features/html_import.js` 把现有网站**拍平**成草图元素（与 flattenInclude 同思想：一次性转换、转完即普通元素）。
  - **永远去脚本**（动态部分只取静态标记）；**图片只留框**（去掉 src，保留尺寸属性）；CSS 内联进文档用于布局测量（含 `@import`）；密码框的 `value` 不带入，其他栏位有值时只写 `(value)`。测量文档带 CSP，除 `data:` 外不加载任何资源（不访问网络）。
  - 测量：隐藏 iframe（`sandbox="allow-same-origin"`，宽=目标画布宽 → 座标 1:1）+ **同步 `document.write`**。
    **教训**：重复 srcdoc 导航的 onload 在 headless/后台不可靠；rAF 也可能不触发 → `nextFrame()` 带 setTimeout 兜底（`getBoundingClientRect` 本身强制同步回流，安全）。
  - 映射：广度优先（截断保浅层），上限 300 元素、深度 40（超出会进警告）；表单控件/媒体/hr/table 为叶；nav/fixed-top→`navbar`、footer→`footer`（在文本叶规则**之前**判，否则纯内联链接的 nav 会被当成一行文本）；有底色/边框的文本叶 → rect+text（保框，深底时文字另作元素）；区块级容器发 groupKey（宿主重映射成真 groupId）。
  - **iframe → 页面分离**：主页面放 rect 占位 + `linkTo` 指向子页 `<名>_iframe`（多个 `_iframe_2`…）；srcdoc / 选中文件内的 src 可解析则递归导入（仅一层，更深只留框）；外部 URL 留空页 + note。
  - 宿主胶水 `applyHtmlImport()`（`src/features/html_import_ui.js`）：一次 `snapshot()` → 建页（页名沿用短 hash 唯一化）→ 配真实 id → 按稳定的 `key` 接 linkTo（页名可能重复） → toast 提示 ⌘Z 可撤销。

  - **警告**：`res.warnings` 全部列在页面右上的面板（`showImportWarnings()`，由用户关闭；没有警告就不显示）。
  - **用真实页面校准的规则 / Rules tuned on real pages（2026-12-25）**。改规则时用同类页面再比对一次；回归测试在 `tests/import.js`。
    Compare again with pages of these kinds when changing a rule; regression tests are in `tests/import.js`.
  - **改规则之后要做的比较 / After changing a rule**: `node tests/compare_import.mjs`（约 10 秒）把 `tests/import_samples.mjs` 的常见写法分别交给上一个 commit 和现在的 `index.html`，列出差异，框在前。测试全部通过也要逐条看：以前的倒退都没有被测试发现。要修正的写法先加进样本；也可以把保存的真实页面作为参数。它不检查 Markdown 往返与 PNG。
    It lists what differs between the last commit and now, boxes first. Look at every line even when all tests pass: they missed all earlier regressions. Add the form you repair to the samples first; saved real pages can be given as arguments. It does not check the way through Markdown and PNG.

| 页面 / Page | 误判 / Wrong mapping | 规则 / Rule now |
| --- | --- | --- |
| 新闻列表 `news.ycombinator.com` | 整页只剩 1 个 `table` | `isDataTable()`：含嵌套表格、表单，或列数不齐且无 `th` 的表格是排版容器，继续向下展开 |
| 同上（展开表格之后） | 用 `\|` 隔开的菜单会变成一句长文字；`Search:` 会丢失 | `isLinkRow()`：只有分隔符的多个链接逐个输出；与其他元素并列的直接文字也输出 |
| 百科文章 `en.wikipedia.org/wiki/Website_wireframe` | navbar 列出隐藏菜单的链接，搜索框丢失 | 只取可见链接；含输入控件的顶栏不简化 |
| 同上 | 带下划线的标题、标签栏变成框 | 三边以上可见才算框；单条上/下边框 → `divider`；内阴影不算框；与背后同色的底色不算框 |
| 技术文档 `docs.python.org/3/library/json.html` | 深色页面没有底色，浅色文字看不见；代码框内深底深字；`Theme` 与下拉框并成一段文字 | 页面底色作为最底层 rect；深底文字另作元素；含控件的行不算文本叶 |
| 价格页 `getbootstrap.com` Pricing 示例 | 行标题混入表格列名；SVG logo 丢失；居中文字靠左 | 列名只取首行；内联 `svg` 的标签名是小写，48px 以下 → `icon`；`text-align` → `textPos` |
| 表单 `getbootstrap.com` Checkout 示例 | 复选框/单选框的标签重复且重叠 | 标签归控件所有，框扩大到包含标签。控件不可见（自制开关）或标签较长、有自己的框、像卡片时，标签另作元素，控件文字为一个空格（不画）；标签里的其他控件与图片照常输出 |
| 多个页面 | 长段落画成一行超大字；超过 12 层的内容无声消失 | `fitLabel()` 在框内换行（仅 webpage 页的 heading/text/link）；深度上限 40，超出进警告 |

  **定位 / Purpose**（user 2026-12-30）: 导入的是**设计的结构**（框的布局），链接的目标地址不在范围内，所以 `<a>` 作为普通的 text / heading 导入，不能看起来像链接，也不写地址（user 2026-12-31）。从已有的 HTML 得到可编辑的草稿，是近似转换，不追求与原页一致；重要的是框的布局，其次才是文字。只修正在真实页面上确认到的缺失或差异；只在自造输入里出现的，记入下面的已知不足。
  What is imported is the structure of the design; where links lead is out of scope, so an `<a>` becomes a plain text or heading: it must not look like a link, and its address is not written (user, 2026-12-31). It makes an editable draft from existing HTML: an approximation, not a copy; the placement of the boxes matters more than the text. Only what is confirmed on a real page is repaired; what appears only with made-up input is listed as a known limit.

  已知不足 / Known limits: 直接写在 `<body>` 里、或与标题等块级元素并列的句子，若含链接或控件并且折行，会拆成互相重叠的几段（T-000054）；行内显示的 `<p>`（如 docs.python.org 的 `Note:`）会与相邻段落重叠；按钮、输入框等控件不保留原来的文字颜色（由 `ink()` 决定），透明底按白底画；方框只有底色，不保留边框的颜色，浅底方框里的文字颜色也由 `ink()` 决定；夹在元素之间的符号（`|`、`→`）省略（有警告）；超过 120 字的文字会截断（有警告）；渐变文字只取一种颜色（有警告）；底图与渐变不导入。
  以下写法在 24 个公开页面（2026-12-31）中一次也没有出现，因此不处理，也没有警告 / Not found once on 24 public pages, so not handled, and not reported: `<base href>`；用 `onload` 启用的 `media=print` 样式表，以及带 `media=print` 的 `rel=preload`；`@layer` 名称或未知 @ 规则之后的 `@import`；直接写在 `<body>` 里的文字的几种情况（`body` 的透明度为 0、用 `<br>` 分开的短行合成一行、`<mark>` 之间的符号、flex 的 body 只有 `→` 和 `<br>`）。
- **填写的值与网址 / Typed values and addresses**（user 2026-12-26）: 栏位有值时写 `(value)`（有 placeholder 时写 placeholder；`contenteditable`、`role=textbox` 同样，无论里面是什么，整个内容都只写 `(value)`；整页是编辑器时（`<body contenteditable>`）也一样）。网址经 `safeUrl()`：去掉 `?` 之后、像 `#access_token=…` 的片段、`user:password@`；`file:` 只留文件名；`mailto:` 等只留协议。警告面板也用它。新增任何写出网址或栏位值的地方都要经过`dropValues()` / `safeUrl()`。
  A field with a value says `(value)`, never the value. Every address goes through `safeUrl()`, also in warnings.
- **颜色与编码 / Colors and encodings**: `parseColor()` 把 `oklch()`、`color()` 等画到 1×1 画布上换算。`readText()` 按浏览器的顺序判断编码（BOM → 文件的声明 → 页面的编码），判断不了就警告。Colors other than rgb() are converted by painting them; the encoding is found as a browser does, or there is a warning.
- **CSS 的生效条件**: `<link>` 与 `@import` 的 media、layer、supports 条件都保留（`inlineCss()`），`<style>` 里的 `@import` 同样处理；与浏览器一致，只认位于其他规则之前的 `@import`；并入的文件经 `selfContained()` 补全括号，不影响外面的规则。引用从所在文件的文件夹解析（`resolveRef()`）；选择文件夹而文件不在原位时用同名文件并警告；网络上的或缺失的样式表给出警告。CSS takes effect as in the page, and references are resolved from the folder of the file that holds them; what cannot be used, or is found somewhere else, is reported.
- **白底的 footer / video**: 这两种类型的 `#ffffff` 表示"未选颜色"（画成深色默认），导入真正的白底时写 `#fefefe`。A white footer or video is imported as `#fefefe`, because `#ffffff` means "no color chosen" there.

## 画布与编辑 / Canvas and editing

- **视图模式 view modes**: `mode = visual | code | preview`，由 `body.mode-*` class 控制可见性。
- **渲染**: SVG。元素层 `#elLayer` / 备忘层 `#memoLayer`（可折叠）/ 选中层 `#overlay`。
- **画面与输出一致 color and opacity**: 每种类型都必须画出 `el.color` 与 `el.opacity`，因为 Markdown 和 `ui.json` 会写出它们。没有底框的类型（文字、图标、radio、fab）设 `fade: true`，整体变淡。`tests/app.js` 对所有类型检查"画出 = 写出"。
  Every type draws its color and opacity, because the outputs state them. The test covers every type.
- **双击与右键 / Double click and right click**: 画布在 `pointerdown` 时捕获指针并重绘元素，被按下的节点消失后浏览器不发送 `click` / `dblclick`。所以双击用 `mouseup` 的 `detail === 2`（第二次按下变成拖动时也是 2，要用 `press` 排除），事件所指的元素用 `elementOf(e)` 查找。合成事件看不出这个问题，要用真实鼠标输入测试（`tests/run.mjs` 的 `alone()`）。
  The browser sends no click or dblclick for a node that was redrawn while pressed: use the count of `mouseup` and `elementOf(e)`, and test with real mouse input.
- **文字编辑框与属性面板 / Text editor and panel**: 编辑框失去焦点时，如果面板仍显示同一元素，只同步 Text 字段，不重建面板；否则正在按下的控件会消失，第一次点击无效。When the editor closes, the panel is not rebuilt while it shows the same element, or the press that closed it is lost.
- **控件的撤销步骤 / Undo steps of controls**: 文字字段以聚焦为一步的起点；滑块、颜色、勾选框、下拉框以按下（`pointerdown`）为起点，因为滑块在聚焦之前就已改变（`EDIT_FIELDS`、`held`）；用 Tab 移入时仍以聚焦为起点。按下时先让正在输入的文字字段失去焦点，使其内容各成一步。只有文字字段会挡住撤销键。A text field starts a step with its focus, the other controls with the press: a slider changes before it is focused (reached with Tab, the focus counts). The press first takes in what is still being typed elsewhere, as a step of its own. Only text fields keep the undo key for themselves.
- **双击组内元素 / Double click in a group**: 只选中该元素，这是有意的：文字属于单个元素。单击组内其他元素，会重新选中整组。It selects that one element on purpose: a text belongs to one element; a click on another member selects the whole group again.
- **已知限制 / Known limit**: 在代码中互换页名并 Apply，之后复制，再撤销 Apply，然后粘贴：链接按页名查找，会指向另一页。需要连续做这四步，很少见，因此不处理；粘贴后可在 Link to page 中改正。Exchange page names in the code, Apply, copy, undo the Apply, paste: the link is found by name and points to the other page. It takes all of these steps in a row, so it stays; correct it under "Link to page".
- **颜色写法**: `migrate()` 把颜色统一为小写，因为白色按 `"#ffffff"` 比较。Colors are kept in small letters.
- **透明度 fade**: `fade` 的类型画在单独的组里变淡；注释、链接、固定等标记不受影响。The signs on an element do not fade with it.
- **底色上的文字颜色 text on a fill**: 画在 `el.color` 上的文字一律经 `ink(el, 默认色)`：白色比默认色更易读（深色底）时用白色，否则不变。PNG 走同一段绘制代码。新类型也要这样写（`tests/app.js` 会检查所有类型）。
  Text drawn on the element's own fill goes through `ink(el, usual color)`: white where white is easier to read, unchanged otherwise. The test covers every type.
- **画面尺寸 canvas size**: 每页独立 `canvasW/canvasH`，预设见 `CANVAS_PRESETS`，与 `<screen width height>` 联动。
- **缩放 zoom**: `zoom` + `zoomFit`（默认自动适应）。`fitZoom()` 按 `#stage` 可用区域计算（上限 100%，不放大）。`applyZoom()` 只改 SVG width/height（viewBox 不变），故拖拽/落点的 `scale = rect.width/cw()` 自动跟随缩放，无需额外换算。右下角浮动 `#zoombar`：− / % 输入 / ＋ / 适应。`window resize` 时若 fit 则重算。
- **小窗适配 small viewport**: 工具栏可折叠（`body.tb-collapsed` → 隐藏 `#toolbar`，显示细条 `#tbMini`，含 ☰ 展开 + 视图切换）。工具栏点击监听挂在 `document` 上，使折叠后的细条按钮也生效。
- **空画布提示**: 无元素无 memo 时画 "Drag an element here"（overlay 文本）。
- **页面嵌套 include**: `include` 元素引用其他页面，画布上画 1 层缩放快照（`drawShapes` 的 `depth<1` 守卫，不递归）。`wouldRecurse()` 防环。
- **拍平 flatten**: `flattenInclude()` 把 include 按算好的坐标"复制粘贴"成普通元素（类似 group 粘贴）。一次性、不联动、用 visited 集防环——**绝对安全**，比实时递归嵌套稳。
- **复数选择 multi-select**: 状态 `selection = {kind, ids[]}`。Shift+点击切换、空白处拖拽框选（rubber-band，`band`）、⌘/Ctrl+A 全选。多选时拖动整体移动；缩放手柄仅单选。
- **编组 group**: 用共享 `groupId` 标记（**不做真正的嵌套树**，数组保持扁平）。点击组内任一元素即整组选中；⌘/Ctrl+G 编组、⌘/Ctrl+⇧+G 解组。导出时用 `<group>…</group>` 包裹，解析回来重新分配 groupId。元素顺序 = 层叠顺序，导出时不改动：成员之间夹有其他元素的组写成几个 `<group id="n">` 块，同 id 为同一组（`groupRuns()`）。对齐 `alignSelection()`。
- **z-order**: `reorder(front|back|forward|backward)` 直接重排 `page.elements`（数组序=绘制序）。无图层面板（用户要求），分组为主要组织手段。
- **吸附 snap**: `snapGrid`(默认开)+`GRID=8`。`smartSnap()` 把选区外框吸附到其他元素的边/中心和画布 0/中/满；命中画 `drawGuide()` 粉色参考线（`pointerup` 随 overlay 清除）；未命中则网格取整。缩放仅网格取整。工具栏 `data-act="snap"` 切换。
- **复制/粘贴/复制副本**: `clipboard`（元素深拷贝），`cloneInto()` 重映射 groupId 为新 ID（保留粘贴内的编组）、偏移 +14、选中新元素。`linkTo`/`ref` 的编号只在同一个 `project` 对象内有效；Apply、撤销、导入之后按页名重新找（`clipboardOf`），找不到就去掉并提示。`copySel/pasteSel/duplicateSel`。
- **撤销/重做 undo/redo**: `undoStack`/`redoStack` 存 `JSON.stringify(project)` 快照（上限 100）。`snapshot()` 在每个改动**之前**调用：离散动作内直接调；连续手势（拖拽/缩放）在 `pointermove` 首次移动时 `drag.snapped` 守卫调一次；属性输入不调 `snapshot()`：`#props` 的 `focusin` 只记下前态，首次真正修改时由 `flushEditSnap()` 入栈（避免空操作污染历史）；方向键微移 `!e.repeat` 时调。`restoreState()` 复原后 `migrate()`+健全化 activePageId+`clearSel`+`render`。
- **快捷键（Mac/Win 双支持，`metaKey||ctrlKey`）**: Undo `Z`／Redo `⇧Z`·`Y`／Copy `C`／Paste `V`／Duplicate `D`／全选 `A`／编组 `G`·解组 `⇧G`／层级 `]`前 `[`后（`⇧`=置顶/置底）／方向键 1px·`⇧`+方向键 10px／Delete。**仅在 visual 模式且非输入聚焦时生效**（code 模式交给浏览器原生）。
- **页面菜单 page menu**: PAGES 的 `⋯` 用非阻塞弹出菜单 `openPopmenu()`（Rename/Duplicate/Set as Home/Delete）。Rename 为列表内联输入（`renamingPageId`）；Delete 直接删（有 Undo，提示 ⌘/Ctrl+Z）。Duplicate 见 `duplicatePage()`（深拷贝+重映射 id/groupId）。**命名用复制时刻短 hash** `Name (xxxx)`（base36 末4位），并去掉旧的 `(hash)` 避免叠加——解决"多次复制都叫 X copy"的重名（Markdown 链接按页名解析，需唯一名）。**不用 alert/prompt/confirm 打断用户**（`tests/app.js` 检查源码里没有这些调用），用弹出菜单/内联编辑。
- **不打断的操作 no blocking dialogs**: `＋ New` 直接建页并进入列表内联改名；`🗑 Clear` 在弹出菜单里再点一次才清空（可 Undo）；带着未应用的编辑离开 Code 视图时，`askUnapplied()` 在菜单里选 Apply / Discard，关掉菜单则留在 Code；`↻ Regenerate` 直接重新生成。被丢弃的代码编辑存在 `codeDiscarded`，只有当设计仍是丢弃时的那一份（`designKey()`）且之后没有再输入时，⌘/Ctrl+Z 可找回（`restoreCode()`）。
  No blocking dialogs: `＋ New` adds the page and opens its name for editing in the list; `🗑 Clear` needs a second click in a menu (undoable); leaving the Code view with unapplied edits asks Apply / Discard in a menu, and closing the menu stays in Code; `↻ Regenerate` runs at once. Discarded code edits are kept in `codeDiscarded` and come back with ⌘/Ctrl+Z while the design is still the one they were written for and nothing was typed since.
- **右键菜单 context menu**: 画布右键元素 → `openPopmenu()`（Copy/Duplicate/Paste/置顶/置底/Delete），复用同一弹出菜单。

## 保存与性能 / Persistence and performance

- **两个标签页 / Two tabs**: 保存是整份写入，所以：没有改动设计的标签页不写（只切换页面不算改动）；存储里是本页没见过的版本时不覆盖，显示 `#otherTab`，由用户选 `Load that version` 或 `Keep this one`，另一个版本可用一次撤销找回；选择之前本页不保存。只有关闭会丢失内容时（未选择、保存失败、有未应用的代码编辑），浏览器才询问。写 `STORE_KEY` 的地方只有 `saveNow()`。
  A tab writes only what it changed, and never over a version it has not seen: the user chooses, and the other version is one undo away. Closing asks only if something would be lost.
- **Export 与未应用的代码编辑**: JSON 文件保存的是设计，Export 先经 `settleCode()` 应用编辑；读不懂则停止并提示。Export applies code edits first, or stops and says why.
- **保存**: localStorage 自动保存/自动加载；JSON 文件 Import/Export 用于备份迁移。`migrate()` 兼容旧数据。
- **界面偏好 prefs**: `snapGrid/zoom/zoomFit/memoVisible/折叠状态` 存 `PREFS_KEY`（与项目 JSON 分开），`savePrefs/loadPrefs`，启动时应用。
- **性能 perf**: 拖拽重绘用 `scheduleCanvas()`（requestAnimationFrame 每帧合并一次）；`save()` 防抖 300ms（`saveNow()` 立即落盘，`beforeunload` flush）。**保持轻量，避免大改/卡顿**。

## 测试 / Tests

- 一个测试比较几种输出（画面、Markdown、`ui.json`、PNG、打包）时，交付判定之前，在副本里把每种输出各弄坏一次，确认测试变红。
  When a test compares several outputs, break each output once in a copy and see the test turn red before handing it over for judgement.

## 数据结构 / Data model
```
project = { target, pages:[ { id, name, isHome, canvasW, canvasH,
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
- 结构性元素经 `types[type].place()` 自动吸附（mobile: topbar/bottombar/divider/fab/sheet；web: navbar/header/footer/sidebar/divider；共用: dialog/toast）。`types[type].color` 可指定前景色（text/icon/fab 等）。
- Markdown 顶部不写"实现 Android UI"之类的套话（用户要求）。
- `groupId`：同值 = 同组（扁平标记，非嵌套）。
- `textPos`：文本在框内的 9 宫格位置（tl/tc/tr/ml/mc/mr/bl/bc/br），见 `textXY()` 与 `types[type].textPos`；9 宫格选择器只对 `posPicker:true` 的类型显示。双击元素可内联编辑文本（`editTextInline`）。导出属性 `textpos`。
- localStorage keys:
  - mobile: `ui_prompted-project-v1` / `ui_prompted-prefs-v1`（旧 `easy-xml-*` 仍会被读取一次以迁移）
  - web: `ui_prompted-web-project-v1` / `ui_prompted-web-prefs-v1`（无 legacy）
