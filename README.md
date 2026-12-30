# ui_prompted

> UI 草图工具（手机端 + 网页端）/ UI sketch tool (mobile + webpage)
> 快速绘制界面 → 输出可直接喂给 AI 的 Markdown。
> Sketch a UI fast → export Markdown you can paste straight into an AI prompt.

## 适用范围 / Scope

把"我想要这样"从语言变成结构，交给 AI agent 实现。
Turn "I want it like this" from words into structure, and hand it to an AI agent to build.

| | 场景 / Use case |
|---|---|
| ✅ 适合 Good fit | 由 agent 负责实现的 UI：落地页、dashboard、表单、内部工具、游戏 UI<br>UI that an agent will implement: landing pages, dashboards, forms, internal tools, game UI |
| ❌ 不适合 Not for | 品牌视觉、像素级设计稿（请用 Figma 等专业设计工具）<br>Brand visuals and pixel-perfect design files (use a design tool such as Figma) |

功能取舍只看一点：是否缩短从原型到实现的距离。不做通用绘图功能。
Features are judged by one question: does it shorten the way from sketch to implementation? General drawing features are out of scope.

完整流程（原型 → agent → 实现）见 [examples/](examples/)：落地页、dashboard、登录。
See [examples/](examples/) for complete workflows (sketch → agent → implementation): landing page, dashboard, login.

## 用法 / Usage

直接在浏览器中打开 `index.html`，选择设计类型。整个工具就是这一个文件，可以单独复制到别处使用；无需安装，离线可用。
Just open `index.html` in a browser and pick a design mode. The whole tool is this one file: copy it anywhere. No install, works offline.

卡片上会显示已保存的草图（`Continue: …`），点击即可继续。
Each card shows the sketch saved in this browser (`Continue: …`); click it to go on.

```
open index.html
```

- **📱 Mobile Design** (`index.html#mobile`) — 手机端界面（Android / iOS），Material 风通用控件。
- **🖥️ Webpage Design** (`index.html#webpage`) — 网页端界面，HTML 基本元素词汇（heading/input/navbar/footer/table…），并支持**导入现有网站**。

开发 / Development: `index.html` 由 `src/` 生成，请勿直接修改。改 `src/` 后运行 `node build.mjs`（零依赖）。结构见 [docs/design.md](docs/design.md)。
`index.html` is built from `src/`; do not edit it. After a change in `src/`, run `node build.mjs` (no dependencies). For the structure see [docs/design.md](docs/design.md).

## 功能 / Features

- **⇪ 导入现有网站 Import HTML（网页端 / webpage only）**: 选择 HTML+CSS 文件或整个文件夹，按真实布局**拍平**成可编辑的草图元素（脚本一律不执行、图片只留框）。页面里的 `<iframe>` 会拆成单独页面并用 🔗 链接占位框指向它。一次 ⌘/Ctrl+Z 可整体撤销。
  Pick HTML+CSS files (or a folder) and flatten the real rendered layout into editable sketch elements (scripts never run; images become boxes). `<iframe>`s split into separate linked pages. One undo reverts the whole import.

- **三种视图 Three views**: 🎨 设计 Visual / { } 代码 Code / ▶ 预览 Preview，工具栏一键切换。
  Switch between visual editing, an editable Markdown+XML code editor, and an interactive preview.
- **绘制 Draw**: 从工具栏拖拽到画布。Drag from the toolbar onto the canvas.
  - 手机端 Mobile — Text / Frame / Image / Icon / Divider / Button / Textfield / Select / Checkbox / Radio / Toggle / Card / List / Tabs / Top Bar / Bottom Bar / FAB / Include / Dialog / Bottom Sheet / Toast
  - 网页端 Webpage — Heading / Text / Link / Frame / Image / Icon / Divider / Button / Input / Textarea / Select / Checkbox / Radio / Navbar / Header / Footer / Sidebar / Section / Tabs / Card / List / Table / Video / Include / Dialog / Toast
- **🎯 目标平台 Target**: 选择目标平台（手机端: Android/iOS/…；网页端: Web/PWA/…），作为提示写进导出的 Markdown（`> Target: …`）。
  Pick a target platform; it's written into the exported Markdown as a hint for the AI.
- **样式 Style**: 颜色 + 透明度 / color + opacity.
- **▤ 页面模板 Templates**: 从常用页面骨架开始。空页直接填入，否则新建一页。
  Start from a common page skeleton. Fills the current page if it is empty, otherwise adds a page.
  - Mobile — Login / List / Detail / Settings
  - Webpage — Landing page / Dashboard / Form / Admin list
- **🏷 语义名 Name**: 每个元素都有页内唯一的名字（自动生成，可改），导出为 `name`，方便 AI 指代。
  Every element has a name that is unique within its page (generated, editable), exported as `name` so the AI can refer to it.
- **状态 States**: 勾选元素除默认外还要实现的状态（empty / loading / error / disabled），导出为 `states`。
  Tick the states an element needs besides its default look; exported as `states`.
- **📌 约束 Constraint**: 每个元素分两档：`fixed`（内容、顺序、相对位置必须照做）与 `flexible`（agent 可优化，默认）。
  Two levels per element: `fixed` (follow content, order and relative position) or `flexible` (free to improve; default).
- **🤖 交给 AI For AI**: 下载打包（`ui.json` + 每页截图），或复制 JSON / 当前页截图。
  Download a package (`ui.json` + screenshots of every page), or copy the JSON / a screenshot of the current page.
  - `Δ Copy changes`: 只复制上次交付之后的变更 / copy only what changed since the last hand-over.
  - `✎ Apply agent edits`: 应用 agent 的修改提案。之后被人改过的字段会跳过；一次撤销可全部还原。
    Apply changes an agent proposed. Fields you changed in the meantime are skipped; one undo reverts all.
- **📝 元素注释 Element note**: 每个元素可写说明，导出为该元素上方的 XML 注释行（AI 易读；含 `--` 或换行时写成 `note="…"` 属性）。
  Per-element description, exported as an XML comment line above the element (as a `note="…"` attribute if it contains `--` or a line break).
- **💭 Vibe Memo**: 给 AI 的自由描述，存在独立 SVG 图层，可折叠。
  Free-text notes for the AI, kept on a separate, foldable SVG layer.
- **🔗 Link**: 把元素链接到其他页面，预览模式可点击跳转。
  Link an element to another page; click to jump in Preview mode.
- **📦 嵌入 Include / 🧩 拍平 Flatten**: 把一整页作为元素嵌入（显示缩放快照），或"拍平"成算好坐标的普通元素副本。
  Embed a whole page as an element (scaled snapshot), or flatten it into copied primitives with computed coordinates.
- **复数选择 + 编组 Multi-select + Group**: Shift+点击 / 空白处框选多选；⌘/Ctrl+A 全选；⌘/Ctrl+G 编组、⌘/Ctrl+⇧+G 解组；可一键对齐 / 分布。组在导出里用 `<group>` 包裹。
  Shift-click or rubber-band to multi-select; ⌘/Ctrl+A select all; ⌘/Ctrl+G group, ⌘/Ctrl+⇧+G ungroup; one-click align / distribute. Groups export as `<group>` wrappers (as several blocks with the same `id` if other elements lie between the members).
- **编辑基础 Editing essentials（Mac/Win 双支持）**:
  撤销/重做 Undo/Redo（⌘/Ctrl+Z, ⇧Z 或 Ctrl+Y）；复制/粘贴/副本 Copy/Paste/Duplicate（⌘/Ctrl+C/V/D）；
  方向键微移 1px、⇧+方向键 10px；层级 z-order（⌘/Ctrl+]/[，⇧ 置顶/置底，或属性面板按钮）。
- **吸附 Snap**: 网格吸附 + 智能参考线（拖动时对齐其他元素的边/中心和画布中线），工具栏可开关。
  Grid snapping + smart guides (align to other elements' edges/centers and canvas midlines) while dragging; toggle in the toolbar.
- **画面尺寸 Canvas size**: 每页可选预设或自由设定宽高。
  Per-page preset or custom width/height.
- **小窗适配 Small viewport**: 工具栏可折叠（☰ 展开），画布自动缩放适应窗口，右下角可输入缩放百分比。
  Collapsible toolbar (☰ to expand); the canvas auto-fits the window, with a zoom % box at the bottom-right.
- **页面 Pages**: 左侧纵向页面列表，支持入口页 (Home)。
  Vertical page list on the left, with a Home entry page.
- **保存 Persistence**: 自动保存到 localStorage（刷新不丢）。
  Auto-saved to localStorage (survives reload).
- **导入/导出 Import/Export**: 整个项目以 JSON 文件备份/迁移；Code 视图可复制/下载 `.md`。
  Back up / move the whole project as JSON; copy or download `.md` from the Code view.
- **代码即编辑器 Code = editor**: Markdown+XML 双向可编辑，"应用 Apply" 解析回设计，带语法高亮。
  The Markdown+XML is editable two-way; "Apply" parses it back into the design, with syntax highlighting.

## 输出格式 / Output format

Markdown 容器 + XML 风的界面结构：
Markdown container + XML-flavored UI structure:

```markdown
# UI Design

> Target: Android
> Entry point (first screen shown on app launch): `Home`
> Coordinates are approximate references, not exact values; adapt the layout to real screen sizes
> `states`: UI states to implement for that element in addition to its default look

## Home (entry point)

​```xml
<screen name="Home" home="true" width="360" height="720">
  <!-- Primary action; disabled until both fields are filled -->
  <button name="login-button" x="40" y="600" w="280" h="46" color="#5b9dff" opacity="1" text="Login" states="loading,disabled" link="Dashboard"/>
</screen>
​```

### 💭 Vibe Memos
- `@(40,80)` make the header feel calm and modern

### 🔗 Links
- **button** `login-button` "Login" → **Dashboard**
```

### 给 agent 的打包 / Package for AI agents

`🤖 For AI` → `Download package` 得到一个 zip / gives you a zip:

```
ui.json                     结构树（真源）/ structure tree, the source of truth
screens/<page>.png          观感参考 / look reference
screens/<page>.labeled.png  标出元素 id，与 ui.json 的 id 对应 / element ids, matching ui.json
```

`ui.json` 带 `format` 与 `version`，并在 `guide` 里说明各字段含义。它不是项目文件，不能用 Import 读回；备份请用 Export。
`ui.json` carries `format` and `version`, and explains its fields under `guide`. It is not a project file and cannot be imported back; use Export for backups.

```json
{ "id": "e5", "name": "login-button", "type": "button", "constraint": "fixed",
  "text": "Login", "intent": "Primary action", "states": ["loading", "disabled"],
  "linkTo": "Dashboard", "box": { "x": 40, "y": 600, "w": 280, "h": 46 } }
```

### MCP 服务器（可选）/ MCP server (optional)

`mcp_server.mjs` 让 agent 直接读取下载的包。默认只读、零依赖，需要 Node.js 18+。画图本身不需要它。
`mcp_server.mjs` lets an agent read the downloaded package directly. Read-only by default, zero dependencies, needs Node.js 18+. The sketch tool itself does not need it.

```sh
# Claude Code（在仓库目录下执行 / run in this repo's folder）
claude mcp add ui_prompted -- node "$PWD/mcp_server.mjs" ~/Downloads
```

参数可以是 zip、解压后的文件夹，或存放下载文件的文件夹（自动取最新的 `*-ui-for-ai*.zip`）。每次调用都重新读取：改完画面后重新 `Download package` 即可，无需重启。
The argument is a zip, an extracted folder, or a folder of downloads (the newest `*-ui-for-ai*.zip` is used). It is re-read on every call: after changing the design, just `Download package` again; no restart needed.

| 工具 / Tool | 返回 / Returns |
|---|---|
| `get_tree` | 结构树 / structure tree |
| `get_changes` | 自某个 `revision` 以来的变更 / what changed since a `revision` |
| `get_screenshot` | 页面 PNG，`labeled` 标出元素 id / page PNG, `labeled` shows element ids |
| `get_annotations` | 意图、状态、fixed 约束、链接、备忘 / intent, states, fixed constraints, links, memos |
| `propose_edit` | 仅在 `--allow-edits` 时：提议修改一个元素 / only with `--allow-edits`: propose a change to one element |

让 agent 提议修改 / Let the agent propose changes:

```sh
claude mcp add ui_prompted -- node "$PWD/mcp_server.mjs" --allow-edits ~/Downloads
```

`propose_edit` 不会直接改设计，只在包旁边写 `ui-edits-<revision>.json`。在页面里选 `🤖 For AI` → `Apply agent edits…` 应用，再重新导出。可改：文字、意图、状态、约束、位置大小、颜色、链接。
`propose_edit` never changes the design itself. It writes `ui-edits-<revision>.json` next to the package; apply it with `🤖 For AI` → `Apply agent edits…`, then export again. Editable: text, intent, states, constraint, box, color, link.

## 测试 / Tests

```sh
node tests/run.mjs      # Node.js 22+ 与 Chrome/Chromium / Node.js 22+ and Chrome or Chromium
```

## License

[LICENSE](LICENSE)
