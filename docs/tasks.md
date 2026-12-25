# Task ledger

> **The source of truth for the state and dependencies of tasks.** Todos in a conversation disappear with the session.
> Finished tasks move to [`tasks-archive.md`](tasks-archive.md).

## Format

- id-width: 6
- Fields, states and rules: [`ledger-format.md`](ledger-format.md). Use `python3 tools/ledger.py`.

---

## Active tasks

### T-000002 プロジェクトの目的と範囲を決める

- status: `done`
- blockedBy: `—`
- order: 1
- body: この project が何を作るのかが未記入。user から聞いて `CLAUDE.md` の「Overview」と `docs/README.md` に書く。決まるまで、設計文書や実装のタスクは起票しない
- acceptance: ①`CLAUDE.md` の「Overview」と `docs/README.md` に目的が書かれ、`CLAUDE.md` 冒頭の未記入の注記が消える ②最初の実装・設計のタスクが T-000003 以降に起票される
- SoT: `CLAUDE.md`
- progress 2026-12-25: 目的と範囲は CLAUDE.md の Overview と README.md の Scope に既に書かれていた。読み取った内容: UI を素早く描いて説明を付け、agent がそのまま実装できる Markdown を出す道具。ブランドの視覚表現とピクセル単位の設計は作らない。この読み取りを user に改めて確かめてはいない
- result 2026-12-25: ①CLAUDE.md の Overview と docs/README.md に目的がある。CLAUDE.md に未記入の注記は無い ②T-000003 から T-000005 を以前の TODO から、T-000006 を文書の整理として起票した

### T-000003 入口ページ index.html を作り直す

- status: `blocked`
- blockedBy: `user`
- pending: `T-000003-1.md`
- order: 10
- origin: `user`
- body: CLAUDE.md の以前の TODO から移した。今は Mobile / Webpage の 2 枚のカードだけの簡素な画面。後で変えると user が予告している。何を変えるかはまだ聞いていない
- acceptance: user の答えで決まった項目が index.html にすべて在り、2 つの設計ページへのリンクが動く。共有 file に依存せず file:// で開ける。node tests/run.mjs がすべて通る
- SoT: index.html
- progress 2026-12-25: 入口ページの何を変えるかの答えを待つ

### T-000004 Import HTML を実際のサイトで調整する

- status: `open`
- blockedBy: `—`
- order: 20
- origin: `design`
- body: CLAUDE.md の以前の TODO から移した。①実際のサイトで、要素への割り当て規則としきい値を見直す ②取り込みの警告は今 console にだけ出るので、画面のパネルに出す（UI の文字は英語）
- acceptance: ①種類の違う実際のページ 3 件以上（選んだものを note に書く）を取り込み、ページごとに誤った割り当てと直した規則が記録されている ②警告が 1 件以上出る取り込みで、全件が画面に表示され、0 件なら何も出ない ③node tests/run.mjs がすべて通る
- SoT: html_import.js

### T-000005 貼り付けられる project のスナップショットを直接出力する

- status: `blocked`
- blockedBy: `user`
- pending: `T-000005-1.md`
- order: 30
- origin: `design`
- body: CLAUDE.md の以前の TODO「直接输出可粘贴的项目快照（HTML 内嵌）」から移した。何に貼り、何を含めるかが元の 1 行からは決まらない
- acceptance: user の答えで決まった形の出力が 1 回の操作で得られ、決めた貼り付け先で、元の project の全ページが読める。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- progress 2026-12-25: 貼り先と含めるもの、今も必要かの答えを待つ

### T-000006 文書を tidy-docs で整理する

- status: `open`
- blockedBy: `—`
- order: 5
- origin: `design`
- body: tidy-docs skill で行う。CLAUDE.md は規則・設計決定・データ構造・教訓が 1 つに入って長いので、設計決定とデータ構造を docs/ の文書へ分けるかも含めて決める。気付いた点: 設計決定の「渲染」の行が 2 回ある。以前の経緯の記述（旧い接続方法・旧い UI の規則など）が残っている
- acceptance: ①git ls-files '*.md' の全件（third_party/・reference/ の中身と skill を除く）が docs/README.md から辿れ、文書内のリンク切れが 0 件 ②同じ事実の重複と矛盾の一覧を user に見せ、全件に直した・残した理由が付いている ③CLAUDE.md の規則が 1 つも失われていない（消した行の差分で確かめる） ④ledger.py check が通る
- SoT: docs/README.md

### T-000007 レビューの基準 6 項目を決める

- status: `blocked`
- blockedBy: `user`
- pending: `T-000007-1.md`
- order: 40
- origin: `user`
- body: docs/review-profile.md の値が空欄。空欄の間は round-review が始まらない。急がない: 次にまとまった変更をするときまでに決めればよい
- acceptance: docs/review-profile.md の 6 項目すべてに、user が決めた値（無ければ none）が入っている
- SoT: docs/review-profile.md
- progress 2026-12-25: レビューの基準の値を待つ

### T-000008 秘密情報の検査の誤検出 2 件をどうするか決める

- status: `blocked`
- blockedBy: `user`
- pending: `T-000008-1.md`
- order: 41
- origin: `found`
- body: python3 tools/pii_gate.py scan が CLAUDE.md の 110 行と mobile_design.html の 132 行を秘密情報として挙げる。どちらも設定を保存する localStorage の鍵の名前で、秘密ではない。残すと scan は 1 で終わり、この行を移す commit（T-000006 の CLAUDE.md の分割など）が止まる
- acceptance: user の答えのとおりにした後、scan がこの 2 か所を挙げない。または、残すと決めた理由がこの task に在る
- SoT: CLAUDE.md
- progress 2026-12-25: 許可の一覧に入れるかの答えを待つ

### T-000009 手元の commit を push する

- status: `done`
- blockedBy: `—`
- order: 42
- origin: `user`
- body: 2026-12-25 の、作業の進め方をそろえた commit がまだ push されていない（git log origin/main..HEAD で分かる）。この repo は公開なので、台帳・問い・memory/ も公開される。user は公開してよいと答え、名前などの検査では、足した行に該当は無かった。push の指示はまだ無い
- acceptance: node tests/run.mjs がすべて通った後に push し、git status -sb に ahead が出ない
- SoT: CLAUDE.md
- progress 2026-12-25: push の指示を待つ
- progress 2026-12-25: 2026-12-25 user の答え: A（公開 repo の main へ push してよい）。README の個人の連絡先は消す。CLAUDE.md からもアカウント名を外した
- result 2026-12-25: 2026-12-25: node tests/run.mjs は全部通過。push の後、origin/main は 4069a56 で、git status -sb に ahead は出なかった

## Finished (swept to tasks-archive.md at the start of the next session)

### T-000001 文書とタスク管理の仕組みを立てる

- status: `done`
- blockedBy: `—`
- order: 0
- body: 既存の project に、共通の雛形の仕組みを足した。台帳（本 file と archive）・`pending-decision/`・`docs/handoff.md`・`CLAUDE.md`・`memory/MEMORY.md`。台帳の道具は `tools/ledger.py`
- acceptance: ①`CLAUDE.md` から台帳・目録・裁定待ち・handoff・memory に辿れる ②本節が `tasks-archive.md` に移せる形で書かれている
- SoT: `docs/tasks.md`
