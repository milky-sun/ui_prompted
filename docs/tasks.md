# Task ledger

> **The source of truth for the state and dependencies of tasks.** Todos in a conversation disappear with the session.
> Finished tasks move to [`tasks-archive.md`](tasks-archive.md).

## Format

- id-width: 6
- Fields, states and rules: [`ledger-format.md`](ledger-format.md). Use `python3 tools/ledger.py`.

---

## Active tasks

### T-000003 入口ページ index.html を作り直す

- status: `done`
- blockedBy: `—`
- order: 10
- origin: `user`
- body: CLAUDE.md の以前の TODO から移した。今は Mobile / Webpage の 2 枚のカードだけの簡素な画面。後で変えると user が予告している。何を変えるかはまだ聞いていない
- acceptance: user の答えで決まった項目が index.html にすべて在り、2 つの設計ページへのリンクが動く。共有 file に依存せず file:// で開ける。node tests/run.mjs がすべて通る
- SoT: index.html
- progress 2026-12-25: 入口ページの何を変えるかの答えを待つ
- note 2026-12-25: 2026-12-25 user の答え: B。保存済みの project の情報（名前・ページ数など）をカードに出し、続きを開きやすくする
- progress 2026-12-25: user の答え: B。保存済みの project の情報（名前・ページ数など）をカードに出し、続きを開きやすくする
- result 2026-12-25: 別の agent の判定で全項目合格。保存済みの草図のページ名・ページ数・要素数・メモ数がカードに出る。リンクは実際のクリックで動き、file:// で単独で開け、localStorage への書き込みは 0 回。鍵の一致の検査は、鍵を変えた写しで失敗することを確認。判定で出た軽い 2 件は直した。tests/run.mjs は全部通過。別タブからの更新（storage）は試していない

### T-000004 Import HTML を実際のサイトで調整する

- status: `done`
- blockedBy: `—`
- order: 20
- origin: `design`
- body: CLAUDE.md の以前の TODO から移した。①実際のサイトで、要素への割り当て規則としきい値を見直す ②取り込みの警告は今 console にだけ出るので、画面のパネルに出す（UI の文字は英語）
- acceptance: ①種類の違う実際のページ 3 件以上（選んだものを note に書く）を取り込み、ページごとに誤った割り当てと直した規則が記録されている ②警告が 1 件以上出る取り込みで、全件が画面に表示され、0 件なら何も出ない ③node tests/run.mjs がすべて通る
- SoT: html_import.js
- note 2026-12-25: 取り込んだページ 5 件: news.ycombinator.com（一覧）、en.wikipedia.org/wiki/Website_wireframe（記事）、docs.python.org/3/library/json.html（技術文書）、getbootstrap.com の Pricing 例（料金）と Checkout 例（フォーム）。誤りと規則の表は docs/design.md の Import HTML。1 回目の判定で、5 ページ以外の普通の書き方で悪くなる所が 6 件見つかり、直してテストを足した
- result 2026-12-25: 別の agent の 2 回の判定で①〜③合格。①5 ページの誤りと規則は docs/design.md の表 ②警告 5 件の取り込みで 5 件表示、0 件ならパネルは出ない ③tests/run.mjs は全部通過（取り込みは 46 件）。判定で見つかった 5 ページ以外での悪化（1 回目 6 件、2 回目 4 件）と軽い指摘は直してテストを足した。2 回目の修理分は、テストと 5 ページの比較だけで確かめた

### T-000006 文書を tidy-docs で整理する

- status: `done`
- blockedBy: `—`
- order: 5
- origin: `design`
- body: tidy-docs skill で行う。CLAUDE.md は規則・設計決定・データ構造・教訓が 1 つに入って長いので、設計決定とデータ構造を docs/ の文書へ分けるかも含めて決める。気付いた点: 設計決定の「渲染」の行が 2 回ある。以前の経緯の記述（旧い接続方法・旧い UI の規則など）が残っている
- acceptance: ①git ls-files '*.md' の全件（third_party/・reference/ の中身と skill を除く）が docs/README.md から辿れ、文書内のリンク切れが 0 件 ②同じ事実の重複と矛盾の一覧を user に見せ、全件に直した・残した理由が付いている ③CLAUDE.md の規則が 1 つも失われていない（消した行の差分で確かめる） ④ledger.py check が通る
- SoT: docs/README.md
- result 2026-12-25: 別の agent の判定で①〜④すべて合格（1 回目は②の漏れ 3 件で不合格、直して合格）。①*.md 28 件・相対リンク 49 件で切れは 0 ②一覧 14 件すべてに扱いと理由がある（pending-decision/report-T-000006-1.md）③失われた規則は 0 ④違反 0

### T-000010 残っている alert/prompt/confirm を、画面を止めない操作に替える

- status: `open`
- blockedBy: `—`
- order: 43
- origin: `found`
- body: docs/design.md は「今後 alert/prompt/confirm で中断しない」と決めているが、sketcher.js に 4 か所残る（新しいページの名前・未適用の code・全消去・code の再生成）。それ以前からあるもので、壊れてはいない
- acceptance: sketcher.js と各 design ページに alert/prompt/confirm の呼び出しが 0 件で、4 つの操作がそれぞれ画面内の操作で行え、消えるものは ⌘/Ctrl+Z で戻せる。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000011 暗い底色のボタンと入力欄の文字を、草図でも読めるようにする

- status: `open`
- blockedBy: `—`
- order: 44
- origin: `found`
- body: webpage_design.html と sketcher.js の button・input・select などは文字を濃い色で描く。底色を暗くすると（手で色を選んだときも、Import HTML で取り込んだときも）読めない。例: 青いボタンの中の黒い文字。T-000004 の比較で気付いた。以前からの動作
- acceptance: 底色が暗いとき文字が明るい色で描かれ、明るいとき今のままであることを、文字を持つ全種類の要素についてテストが確かめる。書き出す PNG も同じ。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000012 取り込んだ内容が、保存と出力でそのまま残るようにする

- status: `open`
- blockedBy: `—`
- order: 45
- origin: `review`
- body: 2026-12-25 の run の最後の見直し（コードだけを読む観点、対象 8941944）で見つかった害をまとめて直す親。原因の多くは、取り込んだ任意の文字が Markdown・XML・PNG の往復を通ることをテストしていなかったこと
- acceptance: 子がすべて終わり、絵文字・連続するハイフン・& 付き URL・バッククォート 3 つ・制御文字・改行入りの題名・白い文字を含む 1 つの取り込みで、画面・Markdown の往復・ui.json・PNG・package の内容が食い違わないことを 1 つのテストが確かめる
- hold: `next-run`
- SoT: html_import.js
- note 2026-12-25: 修理の計画: 先に往復のテスト（親の完了条件）を書いて失敗を見る。次に T-000013（データが消える）、T-000014（出力が作れない。文字の切り方を 1 つの関数にまとめる）、T-000015（色の「未指定」の表し方。データ形式に関わるので案を比べてから）、T-000016 と T-000017（XML に書く文字の扱いを 1 か所にまとめる）、T-000018、T-000019 の順。観察は往復のテストと各子のテスト
- note 2026-12-25: 同じ見直しで出た、害ではないが覚えておくこと: 画面外に隠した要素が端に重なる。oklch() の色が読めない。折り返す文の中の checkbox のラベルが二重。navbar のリンク文字のコンマで項目が分かれる。select は選択中でなく先頭を出す。保存の容量超過が画面に出ない。未確認: 測定用の iframe が CSS の @import や url() で外部へ読みに行く可能性（前提の「ネットワークを使わない」に関わるので、最初に確かめる）

### T-000013 Code 表示のまま Import HTML して Apply すると、取り込んだページが消える

- status: `open`
- blockedBy: `—`
- order: 10
- parent: `T-000012`
- origin: `review`
- body: webpage_design.html の applyHtmlImport が Code 欄を更新しない。古い Code 欄を applyCode が読むので、取り込んだページが警告なしに消える。Undo で戻る作りだが未確認
- acceptance: Code 表示（未適用の編集がある場合も含む）で取り込んだ後に Apply しても、取り込んだページが残る。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000014 絵文字の途中で文字列を切り、PNG と Code の Apply が失敗する

- status: `open`
- blockedBy: `—`
- order: 20
- parent: `T-000012`
- origin: `review`
- body: html_import.js の textOf などの slice と、webpage_design.html の fitLabel の語の分割が、絵文字を半分に割る。pagePng が URIError になる。fitLabel の分は 2026-12-25 の変更（T-000004）で入った
- acceptance: 切り詰めと折り返しのどの位置に絵文字が来ても割れず、PNG の作成と Apply が成功する。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000015 白い文字の色が、Markdown と ui.json で「指定なし」になる

- status: `open`
- blockedBy: `—`
- order: 30
- parent: `T-000012`
- origin: `review`
- body: emitEl と agentNode は #ffffff を未指定とみなして省く。暗いページから取り込んだ白い文字では、出力が画面と食い違う
- acceptance: 暗い底の上の白い文字の色が Markdown と ui.json に出る。色を選んでいない要素には今までどおり出ない。以前の保存データも読める。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000016 注釈の -- と & が、出力と Apply で変わる

- status: `open`
- blockedBy: `—`
- order: 40
- parent: `T-000012`
- origin: `review`
- body: emitEl が -- を — に替え、parseScreen が注釈の中の & を &amp; にする。取り込みは注釈に URL とクラス名を入れるので、AI に渡る URL が誤る
- acceptance: -- と & を含む注釈が、Markdown の往復の後も元と同じ。出力の XML が正しく読める。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000017 文にバッククォート 3 つか制御文字があると、Code の Apply ができない

- status: `open`
- blockedBy: `—`
- order: 50
- parent: `T-000012`
- origin: `review`
- body: parseMarkdown と esc が、xml ブロックの中のこれらの文字を考えていない
- acceptance: どちらを含む文でも Apply が成功し、バッククォートは元のまま残る。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000018 題名に改行があると、Apply で iframe のリンクが切れる

- status: `open`
- blockedBy: `—`
- order: 60
- parent: `T-000012`
- origin: `review`
- body: prepareHtmlFile が題名の改行を畳まない。往復でページ名が途中で切れて重複し、linkTo が null になる。「(Home)」で終わる題名も往復で変わる
- acceptance: 改行を含む題名と「(Home)」で終わる題名の取り込みで、往復の後もページ名とリンクが変わらない。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

### T-000019 パスワード欄の値を取り込まない

- status: `open`
- blockedBy: `—`
- order: 70
- parent: `T-000012`
- origin: `review`
- body: walkDom の INPUT が type=password の value を text に入れる。保存データと出力に残る
- acceptance: value のある password 欄を取り込んでも、その値が要素・Markdown・ui.json のどこにも出ない。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

## Finished (swept to tasks-archive.md at the start of the next session)
