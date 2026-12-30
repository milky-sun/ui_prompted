# ui_prompted — 项目记忆 / Project Memory

> 本文件是入口：概要、本项目的规则。设计在 `docs/design.md`，笔记在 `memory/`，任务在 `docs/tasks.md`（铁则：所有记忆只用本文件夹，且全部纳入 git 管理）。
> Entry point: overview, rules of this project. The design is in `docs/design.md`; notes go to `memory/`, tasks to `docs/tasks.md` (rule: all memory lives only in this folder, and is all under git version control).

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
- **零依赖优先。Dependency policy:** 1) 能自写就自写；2) 必须用 OSS 时**贴入并固定版本**（vendoring，注明出处/版本/许可证）；3) **不运行时引用 CDN/动态加载**（破坏离线、CDN 故障、版本漂移、需 SRI）。保持"离线·永久可用"。
- **源码可拆分，成品是单个 HTML**（user，2026-12-30）：为方便开发可以拆分代码，按功能拆，便于延迟加载；但最终必须 build 成一个 HTML。源码在 `src/`，成品是 `index.html`：用 `node build.mjs` 生成，不要手改，两者一起提交。
  The source may be split for development, by function so that lazy loading is easy, but it is finally built into one single HTML (user, 2026-12-30). Source: `src/`; product: `index.html`, made by `node build.mjs`. Never edit it by hand; commit both together.
- Git 版本管理，使用项目独立账户（非全局）。Per-project git account (not global):
  - 账号名和邮箱不写在文件里：看本仓库的 `.git/config`（`git config --local user.name` / `user.email`）。为空时先问 user，不要提交。
    The account name and mail are not written in files: they are in this repo's `.git/config`. If they are missing, ask the user before committing.
  - **必须用该账号推送，禁止使用 `gh` CLI**（gh 会用全局/默认登录账号，会推错账号）。**commit 不签名。**
    **Always push with that account; the `gh` CLI is FORBIDDEN** (it uses the global/default login → wrong account). **Do not sign commits.**
  - Remote（HTTPS + PAT）：`git remote get-url origin`
  - PAT: `../.cres/ui-prompt.pat`（文件内容只有 PAT 本身一行，没有 `名前=`）。由本仓库 `.git/config` 的 credential helper 读取，设置方法见 `../.cres/README.md`。
    **不要把 PAT 写进 URL、命令参数、日志或 commit。**
    The file holds only the raw token; the repo-local credential helper reads it. Never put the token in URLs, arguments, logs, or commits.
- 项目语言：代码注释可中英；但 **UI 显示一律英文（不出现中文）**，包括新增的按钮/标签/toast/prompt。
  Project language: comments may be CN+EN, but **the UI is English-only**: buttons, labels, toasts, prompts and all other new UI text (user, 2026-05-30).

### 工作习惯 / Working preferences
- **不要自动用浏览器打开 `index.html`**，用户会自己打开/刷新。Do NOT auto-run `open index.html`; the user opens it themselves.
- **可直接 push 到 main**（2026-12-22 起，目前只有用户一人使用；不需要 PR）。推送前先跑完测试（`node tests/run.mjs`，约 10 秒）。
  Pushing straight to main is fine (single user for now; no PR needed). Run the tests first.
- **commit message 不要写 `Co-Authored-By`**（也不要任何 AI 署名）。No `Co-Authored-By` / AI sign-off lines in commit messages.
- **记录（CLAUDE.md / commit）只写本项目，不提及任何其他项目/账号/路径。**
  Records (CLAUDE.md / commits) describe THIS project only — never reference other projects, accounts, or paths.

## 设计与数据结构 / Design and data model

见 [`docs/design.md`](docs/design.md)。**改代码之前必须先读**：里面有不能破坏的约束（file:// 下的限制、存储键分离、名字唯一、导出格式的版本等）。新的设计决策也写在那里，不写在本文件。
In [`docs/design.md`](docs/design.md). **Read it before changing any code**: it holds constraints that must not be broken (limits of file://, separate storage keys, unique names, version of the export format, ...). New design decisions go there, not here.

## 待办 / TODO

见任务台账 `docs/tasks.md`（`python3 tools/ledger.py list`）。See the task ledger.

## Rules of work

They are in [.claude/rules/work.md](.claude/rules/work.md), which Claude Code loads by itself; any other agent reads it now. That file comes from the template and is replaced when the template changes, so do not edit it. Write what differs here under "Rules of this project only": this file wins.
