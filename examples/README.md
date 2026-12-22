# 示例流程 / Example workflows

画原型 → 交给 agent → 得到实现。每个例子都包含这三步的文件。
Sketch → hand to an agent → implementation. Each example holds the files of all three steps.

| 例子 / Example | 原型 / Sketch | 实现 / Implementation | 看点 / What it shows |
|---|---|---|---|
| [landing](landing/) | [sketch](landing/export/screens/landing.png) | [result](landing/result.png) | `fixed` 的主按钮，其余由 agent 发挥 / a `fixed` primary button, the rest left to the agent |
| [dashboard](dashboard/) | [sketch](dashboard/export/screens/dashboard.png) | [result](dashboard/result.png) | empty / loading / error 状态，`fixed` 的表格列 / states, and `fixed` table columns |
| [login](login/) | [sketch](login/export/screens/login.png) | [result](login/result.png) | 表单校验、禁用按钮、跳转到第二页 / validation, disabled button, link to a second page |

## 文件 / Files

- `sketch.json` — 项目文件。在 design 页用 Import 打开（landing、dashboard 用 `webpage_design.html`，login 用 `mobile_design.html`）。
  Project file. Open it with Import in the design page (`webpage_design.html` for landing and dashboard, `mobile_design.html` for login). **Import 会替换当前项目，请先 Export 备份。Import replaces your current project; Export a backup first.**
- `export/` — `🤖 For AI` → `Download package` 解压后的内容 / the unzipped package.
- `index.html` — Claude 根据 `export/` 写的实现，未经人工修改 / the implementation Claude wrote from `export/`, not edited by hand.
- `result.png` — 实现的截图 / screenshot of the implementation.

实现里的 `data-name` 对应 `ui.json` 的 `name`，方便对照。状态可用网址查看：
`data-name` in the implementation matches `name` in `ui.json`. Preview the states with the URL:
`dashboard/index.html?state=loading`（`error`、`empty`）、`login/index.html?state=error`、`login/index.html?page=home&state=empty`、`landing/index.html?state=loading`.

## 给 agent 的提示词 / Prompt to use

> Implement the UI in `export/`. Read `ui.json` first: it is the source of truth, and its `guide` explains the fields. Use the screenshots only for the look. Follow every `constraint: "fixed"` element as drawn, implement every listed state, and make it work on narrow and wide screens.

数据均为虚构样例。All data is made up.
