# ui_prompted — 项目记忆 / Project Memory

> 本文件是入口：概要、本项目的规则。设计在 `docs/design.md`，笔记在 `memory/`，任务在 `docs/tasks.md`（铁则：所有记忆只用本文件夹，且全部纳入 git 管理）。
> Entry point: overview, rules of this project. The design is in `docs/design.md`; notes go to `memory/`, tasks to `docs/tasks.md` (rule: all memory lives only in this folder, and is all under git version control).

## 目标 / Overview
为 UI 建模做一个轻量草图工具（手机端 + 网页端）：快速绘制 + 写描述 → 输出可直接喂给 AI 的 Markdown。
A lightweight sketch tool for UI modeling (mobile + webpage): draw fast + add descriptions → output AI-ready Markdown.

## Rules of this project only

以下规则优先于 `.claude/rules/work.md`。本文件只写"不先读就会弄坏东西或造成大返工"的规则；其余设计决策写在 [`docs/design.md`](docs/design.md)，这里只引用。
These rules win over `.claude/rules/work.md`. Only what breaks things or costs much rework when it is not read belongs here; every other design decision goes to [`docs/design.md`](docs/design.md) and is only referred to.

### 设计：改代码之前 / Design: before changing code
- **先读 [`docs/design.md`](docs/design.md)**，那里的约束同样有效。Read it first; its constraints bind too.
- **`index.html` 是生成物，不要手改**：改 `src/`，运行 `node build.mjs`，两者一起提交。成品始终是一个 HTML。→ design.md「结构」
  `index.html` is generated: change `src/`, run `node build.mjs`, commit both. The product stays one single HTML.
- **零依赖、离线可用**：不引用 CDN，运行时不加载外部文件。→ design.md「结构」 No dependencies, no CDN, nothing loaded at run time.
- **不要改 localStorage 的键名**，否则用户已保存的数据读不到。→ design.md「结构」 Never rename the storage keys: saved work would be lost.
- **UI 文字一律英文**（按钮、标签、toast、prompt）；代码注释可中英。The UI is English-only; comments may be CN+EN.

### Git
- 使用本仓库 `.git/config` 的账号（`user.name` / `user.email`）；为空时先问 user，不要提交。commit 不签名。
  Use the account in this repo's `.git/config`; if it is missing, ask the user before committing. Do not sign commits.
- **禁止使用 `gh` CLI**（会推到错误的账号）；`work.md` 中关于 PR / issue 命令的说明不适用。The `gh` CLI is forbidden: it uses the wrong account.
- PAT 在 `../.cres/ui-prompt.pat`（不放 `.secret/`），由 credential helper 读取，见 `../.cres/README.md`。**不要写进 URL、命令参数、日志或 commit。**
  The PAT stays there, not in `.secret/`; never put it in URLs, arguments, logs or commits.
- **可直接 push 到 main，不需要 PR**；先跑完测试（`node tests/run.mjs`）。Push straight to main, after the tests; no PR.
- commit message 不写 `Co-Authored-By` 或任何 AI 署名。No `Co-Authored-By` or AI sign-off lines.

### 记录与工作 / Records and work
- 所有记忆只保存在本文件夹内，并全部纳入 git 管理。All memory stays inside this folder, under git.
- 记录（文档、commit）只写本项目，不提及其他项目、账号、路径。Records describe this project only.
- 任务台账、提问和报告用日文；其他文档中英双语。The ledger, questions and reports are in Japanese; other documents CN+EN.
- 不要自动用浏览器打开 `index.html`，用户自己打开。Do not open `index.html`; the user does.

## 待办 / TODO

见任务台账 `docs/tasks.md`（`python3 tools/ledger.py list`）。See the task ledger.

## Rules of work

They are in [.claude/rules/work.md](.claude/rules/work.md), which Claude Code loads by itself; any other agent reads it now. That file comes from the template and is replaced when the template changes, so do not edit it. Write what differs here under "Rules of this project only": this file wins.
