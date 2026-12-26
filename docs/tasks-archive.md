# Archive of the task ledger

> `done` and `dropped` tasks moved out of [`tasks.md`](tasks.md). Same format and fields, plus the date in `archived:`.
> Tasks are moved word for word. References by ID keep working: search for `T-nnnnnn`.

---

### T-000002 プロジェクトの目的と範囲を決める

- status: `done`
- archived: 2026-12-25
- blockedBy: `—`
- order: 1
- body: この project が何を作るのかが未記入。user から聞いて `CLAUDE.md` の「Overview」と `docs/README.md` に書く。決まるまで、設計文書や実装のタスクは起票しない
- acceptance: ①`CLAUDE.md` の「Overview」と `docs/README.md` に目的が書かれ、`CLAUDE.md` 冒頭の未記入の注記が消える ②最初の実装・設計のタスクが T-000003 以降に起票される
- SoT: `CLAUDE.md`
- progress 2026-12-25: 目的と範囲は CLAUDE.md の Overview と README.md の Scope に既に書かれていた。読み取った内容: UI を素早く描いて説明を付け、agent がそのまま実装できる Markdown を出す道具。ブランドの視覚表現とピクセル単位の設計は作らない。この読み取りを user に改めて確かめてはいない
- result 2026-12-25: ①CLAUDE.md の Overview と docs/README.md に目的がある。CLAUDE.md に未記入の注記は無い ②T-000003 から T-000005 を以前の TODO から、T-000006 を文書の整理として起票した

### T-000005 貼り付けられる project のスナップショットを直接出力する

- status: `dropped`
- archived: 2026-12-25
- blockedBy: `—`
- alternative: project のスナップショットを貼り付けられる HTML で直接出力する
- reason: 今の出力（zip・JSON のコピー・PNG・JSON の Export）で目的の多くを満たせる（user の答え C）
- revisit: 道具を持たない人に画面を見せる場面が出たとき
- order: 30
- origin: `design`
- body: CLAUDE.md の以前の TODO「直接输出可粘贴的项目快照（HTML 内嵌）」から移した。何に貼り、何を含めるかが元の 1 行からは決まらない
- acceptance: user の答えで決まった形の出力が 1 回の操作で得られ、決めた貼り付け先で、元の project の全ページが読める。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- progress 2026-12-25: 貼り先と含めるもの、今も必要かの答えを待つ
- note 2026-12-25: 2026-12-25 user の答え: C。今の出力（zip・JSON のコピー・PNG・JSON の Export）で足りるので、やめる
- progress 2026-12-25: user の答え: C。今の出力（zip・JSON のコピー・PNG・JSON の Export）で足りるので、やめる

### T-000007 レビューの基準 6 項目を決める

- status: `done`
- archived: 2026-12-25
- blockedBy: `—`
- order: 40
- origin: `user`
- body: docs/review-profile.md の値が空欄。空欄の間は round-review が始まらない。急がない: 次にまとまった変更をするときまでに決めればよい
- acceptance: docs/review-profile.md の 6 項目すべてに、user が決めた値（無ければ none）が入っている
- SoT: docs/review-profile.md
- progress 2026-12-25: レビューの基準の値を待つ
- note 2026-12-25: 2026-12-25 user の答え: A。推奨の値をそのまま使う
- progress 2026-12-25: user の答え: A。推奨の値をそのまま使う
- result 2026-12-25: docs/review-profile.md の 6 項目すべてに、user が認めた値が入っている

### T-000008 秘密情報の検査の誤検出 2 件をどうするか決める

- status: `done`
- archived: 2026-12-25
- blockedBy: `—`
- order: 41
- origin: `found`
- body: python3 tools/pii_gate.py scan が CLAUDE.md の 110 行と mobile_design.html の 132 行を秘密情報として挙げる。どちらも設定を保存する localStorage の鍵の名前で、秘密ではない。残すと scan は 1 で終わり、この行を移す commit（T-000006 の CLAUDE.md の分割など）が止まる
- acceptance: user の答えのとおりにした後、scan がこの 2 か所を挙げない。または、残すと決めた理由がこの task に在る
- SoT: CLAUDE.md
- progress 2026-12-25: 許可の一覧に入れるかの答えを待つ
- note 2026-12-25: 2026-12-25 user の答え: A。設定を保存する鍵の名前 1 つだけを .pii-names.ini の [allow] に入れる。秘密ではなく、許可の範囲も広がらない
- progress 2026-12-25: user の答え: A。設定を保存する鍵の名前 1 つだけを .pii-names.ini の [allow] に入れる。秘密ではなく、許可の範囲も広がらない
- result 2026-12-25: pii_gate.py scan は nothing found・終了コード 0。許可したのは名前 1 つだけ。.pii-names.ini は git に入らないので、別の機械では入れ直す

### T-000009 手元の commit を push する

- status: `done`
- archived: 2026-12-25
- blockedBy: `—`
- order: 42
- origin: `user`
- body: 2026-12-25 の、作業の進め方をそろえた commit がまだ push されていない（git log origin/main..HEAD で分かる）。この repo は公開なので、台帳・問い・memory/ も公開される。user は公開してよいと答え、名前などの検査では、足した行に該当は無かった。push の指示はまだ無い
- acceptance: node tests/run.mjs がすべて通った後に push し、git status -sb に ahead が出ない
- SoT: CLAUDE.md
- progress 2026-12-25: push の指示を待つ
- progress 2026-12-25: 2026-12-25 user の答え: A（公開 repo の main へ push してよい）。README の個人の連絡先は消す。CLAUDE.md からもアカウント名を外した
- result 2026-12-25: 2026-12-25: node tests/run.mjs は全部通過。push の後、origin/main は 4069a56 で、git status -sb に ahead は出なかった

### T-000001 文書とタスク管理の仕組みを立てる

- status: `done`
- archived: 2026-12-25
- blockedBy: `—`
- order: 0
- body: 既存の project に、共通の雛形の仕組みを足した。台帳（本 file と archive）・`pending-decision/`・`docs/handoff.md`・`CLAUDE.md`・`memory/MEMORY.md`。台帳の道具は `tools/ledger.py`
- acceptance: ①`CLAUDE.md` から台帳・目録・裁定待ち・handoff・memory に辿れる ②本節が `tasks-archive.md` に移せる形で書かれている
- SoT: `docs/tasks.md`

### T-000003 入口ページ index.html を作り直す

- status: `done`
- archived: 2026-12-25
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
- archived: 2026-12-25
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
- archived: 2026-12-25
- blockedBy: `—`
- order: 5
- origin: `design`
- body: tidy-docs skill で行う。CLAUDE.md は規則・設計決定・データ構造・教訓が 1 つに入って長いので、設計決定とデータ構造を docs/ の文書へ分けるかも含めて決める。気付いた点: 設計決定の「渲染」の行が 2 回ある。以前の経緯の記述（旧い接続方法・旧い UI の規則など）が残っている
- acceptance: ①git ls-files '*.md' の全件（third_party/・reference/ の中身と skill を除く）が docs/README.md から辿れ、文書内のリンク切れが 0 件 ②同じ事実の重複と矛盾の一覧を user に見せ、全件に直した・残した理由が付いている ③CLAUDE.md の規則が 1 つも失われていない（消した行の差分で確かめる） ④ledger.py check が通る
- SoT: docs/README.md
- result 2026-12-25: 別の agent の判定で①〜④すべて合格（1 回目は②の漏れ 3 件で不合格、直して合格）。①*.md 28 件・相対リンク 49 件で切れは 0 ②一覧 14 件すべてに扱いと理由がある（pending-decision/report-T-000006-1.md）③失われた規則は 0 ④違反 0

### T-000010 残っている alert/prompt/confirm を、画面を止めない操作に替える

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 43
- origin: `found`
- body: docs/design.md は「今後 alert/prompt/confirm で中断しない」と決めているが、sketcher.js に 4 か所残る（新しいページの名前・未適用の code・全消去・code の再生成）。それ以前からあるもので、壊れてはいない
- acceptance: sketcher.js と各 design ページに alert/prompt/confirm の呼び出しが 0 件で、4 つの操作がそれぞれ画面内の操作で行え、消えるものは ⌘/Ctrl+Z で戻せる。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- progress 2026-12-26: 課長役の交代で中断（user の指示）。実装とテストは commit 4828df2 で済み。4 か所を画面内の操作に替えた: ＋New はすぐ作ってページ一覧で名前を編集、Clear はボタン下の menu でもう 1 回押す、未適用の code でほかの表示へ移ると menu で Apply か Discard、Regenerate はすぐ実行。破棄した code の編集は codeDiscarded に残り、設計が次に変わるか入力するまで ⌘/Ctrl+Z で戻る。node tests/run.mjs は全部通過（HEAD d34b200 で確認）。残り: 別の agent による完了条件の判定を始めたが、結果を受け取る前に止めた。次の手: run-tasks の手順 4 で判定をやり直し（対象 commit 4828df2、git log -p --reverse --grep='^T-000010:'）、通れば done
- result 2026-12-26: 別の agent の判定で、完了条件の 3 節とも満たす。sketcher.js・design ページ 2 枚・agent_diff.js・agent_export.js・html_import.js・index.html に alert/prompt/confirm の呼び出しは 0 件。4 つの操作（新しいページ・全消去・未適用の code・再生成）は画面内で行え、直後の ⌘/Ctrl+Z で戻る（写しで keydown を送って確認）。node tests/run.mjs は 258 件通過、失敗 0。写しを 5 通り壊すと対応するテストが赤になった。人の手による操作と Chrome 以外は未確認

### T-000011 暗い底色のボタンと入力欄の文字を、草図でも読めるようにする

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 44
- origin: `found`
- body: webpage_design.html と sketcher.js の button・input・select などは文字を濃い色で描く。底色を暗くすると（手で色を選んだときも、Import HTML で取り込んだときも）読めない。例: 青いボタンの中の黒い文字。T-000004 の比較で気付いた。以前からの動作
- acceptance: 底色が暗いとき文字が明るい色で描かれ、明るいとき今のままであることを、文字を持つ全種類の要素についてテストが確かめる。書き出す PNG も同じ。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- note 2026-12-26: 未着手のまま引き継ぎ。先に書いたテストが git stash にある（git stash list の「T-000011: test written first」。tests/app.js の「// HTML import」の前に入る 1 ブロック）。変更前のコードで失敗を確認済み（暗い塗りの上の暗い文字を全種類で検出）。計画: sketcher.js の「SVG helpers」の前に isDarkFill(color, opacity)（白地に不透明度で重ねた塗りの相対輝度が 0.179 未満なら暗い）と ink(el, color)（暗い塗りなら #ffffff、補助色 #8a8f99・#c4c9d2 は #e2e5ea、明るい塗りなら元の色）を足し、el.color の上に文字を書く draw の label の色を ink(el, 元の色) で包む。対象: sketcher.js の select・tabs・dialog（題名と ✕）、webpage_design.html の rect・image・button・input・textarea・navbar・header・footer・sidebar・section・card・list、mobile_design.html の rect・image・button・textfield・card・list・bottombar・sheet。テストの LIGHT（明るい塗りでの変更前の色の一覧。storeKey ごと）は空なので、stash のテストを変更前のコードで走らせた失敗出力から埋める。heading・text・link・icon は文字色が el.color 自身なので「self」と書いて比べる。終わったら docs/design.md の Known limits から「控件的文字颜色固定为深色」の文を外す
- result 2026-12-26: commit d66c8c8。el.color の上に書く文字は ink() を通し、白のほうが読みやすい底色のときだけ白にする。全種類の要素を暗い底 3 色・明るい底・白・透明に近い底と、書き出し用の画像で検査。別の agent の判定で 4 節とも満たす、写しを 5 通り壊して赤になった（PNG 化の関数の中だけで色を変えた 6 通り目は赤にならない。PNG は大きさしか見ていない）。node tests/run.mjs は失敗 0。条件の外: 自分の底色を持たない checkbox・radio の文字は濃い色のままなので、暗いページの上では読みにくい

### T-000012 取り込んだ内容が、保存と出力でそのまま残るようにする

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 45
- origin: `review`
- body: 2026-12-25 の run の最後の見直し（コードだけを読む観点、対象 8941944）で見つかった害をまとめて直す親。原因の多くは、取り込んだ任意の文字が Markdown・XML・PNG の往復を通ることをテストしていなかったこと
- acceptance: 子がすべて終わり、絵文字・連続するハイフン・& 付き URL・バッククォート 3 つ・制御文字・改行入りの題名・白い文字を含む 1 つの取り込みで、画面・Markdown の往復・ui.json・PNG・package の内容が食い違わないことを 1 つのテストが確かめる
- SoT: html_import.js
- note 2026-12-25: 修理の計画: 先に往復のテスト（親の完了条件）を書いて失敗を見る。次に T-000013（データが消える）、T-000014（出力が作れない。文字の切り方を 1 つの関数にまとめる）、T-000015（色の「未指定」の表し方。データ形式に関わるので案を比べてから）、T-000016 と T-000017（XML に書く文字の扱いを 1 か所にまとめる）、T-000018、T-000019 の順。観察は往復のテストと各子のテスト
- note 2026-12-25: 同じ見直しで出た、害ではないが覚えておくこと: 画面外に隠した要素が端に重なる。oklch() の色が読めない。折り返す文の中の checkbox のラベルが二重。navbar のリンク文字のコンマで項目が分かれる。select は選択中でなく先頭を出す。保存の容量超過が画面に出ない。未確認: 測定用の iframe が CSS の @import や url() で外部へ読みに行く可能性（前提の「ネットワークを使わない」に関わるので、最初に確かめる）
- progress 2026-12-26: 子 8 件は終わり、完了条件のテストを tests/import.js に入れた（直す前の版では失敗する）。node tests/run.mjs は失敗 0。次の手: round-review（design・self-consistency・code-only）を 1 回行い、害を子として直してから、完了条件の判定をして閉じる
- note 2026-12-26: 見直し 1 回目（3 観点）の修理の計画。共通の原因は、Markdown が「組は 1 か所にまとまる」「文は 1 行で終わる」と仮定して書き、読み戻しでは見出しとメモを文の中からも探すこと。まず書き方を直す: 組は連続する分ごとに <group> を書き、分かれるときだけ同じ id を付ける（T-000023）。次に、行を区切る文字はすべて文字参照にし、メモは xml のブロックの後だけで探す（T-000024。題名の長さもここ）。観察は、要素の順と PNG の比較、2 回目の往復で Markdown が同じこと
- note 2026-12-26: 見直し 2 回目（3 観点）: 範囲内の害は 1 件（T-000029）。コードだけの観点は、乱数の project 3997 件の往復で不一致 0 件。これを直した後にもう一度だけ見て、害があれば次の run に回し、この親は質問を付けて block する
- note 2026-12-26: 直した所をもう一度だけ見た結果（1 人、コードだけ）: 新しい害は 0 件
- result 2026-12-26: 子 12 件が終わり、完了条件のテスト（tests/import.js の awkward import）は commit 28ff681・fac6dbd・760d234・0102252。別の agent の判定は 4 回目で満たす。1〜3 回目は、テストの比較が浅く、画面・PNG・ui.json の食い違いを見逃すとして不合格だった。見直しは 2 回（3 観点ずつ）、最後に直した所を 1 人が見て害 0 件。ui.json の states・constraint・memos は、このテストでは設計と直接比べていない。node tests/run.mjs は失敗 0

### T-000013 Code 表示のまま Import HTML して Apply すると、取り込んだページが消える

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 10
- parent: `T-000012`
- origin: `review`
- body: webpage_design.html の applyHtmlImport が Code 欄を更新しない。古い Code 欄を applyCode が読むので、取り込んだページが警告なしに消える。Undo で戻る作りだが未確認
- acceptance: Code 表示（未適用の編集がある場合も含む）で取り込んだ後に Apply しても、取り込んだページが残る。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit 623a276 とその次の commit。設計が変わると Code 欄も更新する。未適用の編集があれば先に適用してから取り込み、code に誤りがあれば取り込まない。tests/import.js に 9 件（変更前のコードで 7 件が赤）。別の agent の判定で全節を満たす、写しを 5 通り壊してすべて赤。判定で見つかった、空の取り込みで編集が保存されない点は直した。node tests/run.mjs は失敗 0

### T-000014 絵文字の途中で文字列を切り、PNG と Code の Apply が失敗する

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 20
- parent: `T-000012`
- origin: `review`
- body: html_import.js の textOf などの slice と、webpage_design.html の fitLabel の語の分割が、絵文字を半分に割る。pagePng が URIError になる。fitLabel の分は 2026-12-25 の変更（T-000004）で入った
- acceptance: 切り詰めと折り返しのどの位置に絵文字が来ても割れず、PNG の作成と Apply が成功する。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit a999524 と bf57b93。切り詰めは cutText()、折り返しは graphemes() に集め、つないだ絵文字も 1 文字として扱う。家族の絵文字で 9 通りの位置を試し、文・注釈・折り返しのどこでも割れず、PNG と Apply が成功。変更前のコードでは URIError。別の agent の判定で全節を満たす。写しを壊すと 5 通りは赤、labelForControl の切り詰め 2 か所は赤にならない（120 字を超えるラベルは別の要素になるため、普通は通らない経路）。node tests/run.mjs は失敗 0

### T-000015 白い文字の色が、Markdown と ui.json で「指定なし」になる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 30
- parent: `T-000012`
- origin: `review`
- body: emitEl と agentNode は #ffffff を未指定とみなして省く。暗いページから取り込んだ白い文字では、出力が画面と食い違う
- acceptance: 暗い底の上の白い文字の色が Markdown と ui.json に出る。色を選んでいない要素には今までどおり出ない。以前の保存データも読める。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit 315cc44。白を書くかどうかを colorChosen() に集めた。自分の色を持つ種類（文字・リンク・アイコンなど）の白は Markdown と ui.json に書き、ほかの種類の白は今までどおり書かない。別の agent の判定で全節を満たす、写しを 5 通り壊してすべて赤。但し書き: color の無い手書きの Markdown を読み込んで出力し直すと白が書かれる（画面でも白なので一致）。pending-decision/report-T-000015-1.md に記録。node tests/run.mjs は失敗 0

### T-000016 注釈の -- と & が、出力と Apply で変わる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 40
- parent: `T-000012`
- origin: `review`
- body: emitEl が -- を — に替え、parseScreen が注釈の中の & を &amp; にする。取り込みは注釈に URL とクラス名を入れるので、AI に渡る URL が誤る
- acceptance: -- と & を含む注釈が、Markdown の往復の後も元と同じ。出力の XML が正しく読める。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit 4b5f52b。注釈の中の & はそのまま、-- を含む注釈は note 属性に書く（XML のコメントに -- は書けないため）。別の agent の判定で全節を満たす。乱数の注釈 3000 件の往復で、-- と & による不一致は 0 件（残りの不一致 47 件はタブとバッククォート 3 つで、T-000017 で扱う）。写しを 5 通り壊してすべて赤。node tests/run.mjs は失敗 0

### T-000017 文にバッククォート 3 つか制御文字があると、Code の Apply ができない

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 50
- parent: `T-000012`
- origin: `review`
- body: parseMarkdown と esc が、xml ブロックの中のこれらの文字を考えていない
- acceptance: どちらを含む文でも Apply が成功し、バッククォートは元のまま残る。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit d139087。xml のブロックは行頭の ``` で終わるとみなし、行の中のものは文として残す。XML に書けない文字（制御文字・半分の絵文字）は xmlSafe() で、取り込み・読み込み・各出力のときに除く。文の改行とタブは往復で残る。別の agent の判定で全節を満たす、写しを 6 通り壊して 5 通りが赤（Code 欄に手で入れた制御文字を除く所だけは、テストが無い）。node tests/run.mjs は失敗 0

### T-000018 題名に改行があると、Apply で iframe のリンクが切れる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 60
- parent: `T-000012`
- origin: `review`
- body: prepareHtmlFile が題名の改行を畳まない。往復でページ名が途中で切れて重複し、linkTo が null になる。「(Home)」で終わる題名も往復で変わる
- acceptance: 改行を含む題名と「(Home)」で終わる題名の取り込みで、往復の後もページ名とリンクが変わらない。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit b9b5ed4。取り込む題名を 1 行にし、読み戻しでは <screen name> の名前を使う（見出しを手で直したときだけ見出しを使う）。「Shop: Home」のような題名のページをホームにしたとき、別のページがホームになる誤りも直した。別の agent の判定で全節を満たす。写しを 7 通り壊して 4 通りが赤。赤にならない 3 通りのうち 2 つは、改行入りの名前が保存済みのデータにだけ効く所で、判定役が手で試して名前とリンクが保たれた。node tests/run.mjs は失敗 0

### T-000019 パスワード欄の値を取り込まない

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 70
- parent: `T-000012`
- origin: `review`
- body: walkDom の INPUT が type=password の value を text に入れる。保存データと出力に残る
- acceptance: value のある password 欄を取り込んでも、その値が要素・Markdown・ui.json のどこにも出ない。tests/import.js か tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit 2c899b6。type=password（大文字混じりも）の value を取り込まない。placeholder は残す。取り込み結果・project・Markdown・ui.json のどこにも値が出ないことを、iframe の中の欄も含めてテスト。別の agent の判定で全節を満たす、写しを 2 通り壊して両方赤。node tests/run.mjs は失敗 0。残ること: これより前に取り込んで保存した project の値は消えない。type=text にした欄の値は取り込む

### T-000022 取り込むページの測定で、外部へ読みに行かない

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 80
- parent: `T-000012`
- origin: `review`
- body: T-000012 のメモにある未確認の点。測定用の iframe は script と img の src を外すが、CSS の @import・url()、poster、preload、meta refresh などは残る。外部へ読みに行くなら、前提の「ネットワークを使わない」に反し、どのページを取り込んだかが相手に伝わる
- acceptance: 外部を指す参照（CSS の @import と url()、フォント、poster、preload、refresh、picture、svg の image、iframe）を持つページを取り込んでも要求が 1 件も出ないことを、要求を記録する手元のサーバーを使うテストが確かめる。同じページを取り込みでなく普通に開くと要求が記録されることも確かめる。node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: commit 36391b0。変更前は、取り込むだけで外部への要求が出ていた（@import・背景・poster・preload・動画・音声・picture など）。測定用の文書に CSP を付け、data: 以外の読み込みをすべて止めた。手元のサーバーで 0 件を確認し、同じページを普通に開くと 18 件記録された。別の agent の判定で全節を満たす。写しを 6 通り壊して 5 通りが赤（link と meta http-equiv の削除だけは、外しても赤にならない）。node tests/run.mjs は失敗 0

### T-000023 組の要素が交互に並ぶとき、Apply と Markdown で重なり順が変わる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 90
- parent: `T-000012`
- origin: `review`
- body: buildMarkdown が組の要素を最初の 1 つの位置にまとめて書く。取り込みは幅優先なので、2 つの section の要素が交互に並び、読み戻すと順が変わる。前の section のボタンが次の section の底に隠れる（編集せずに Apply しただけで PNG が 10,101 画素変わった）。間に別の要素を挟んだ手作業の組でも起きる
- acceptance: 2 つの section が交互に並び、ボタンが次の section に重なるページを取り込み、往復の後も要素の順・組・画像が変わらない。連続した組の書き方は今までどおり <group>。以前の Markdown も読める。tests のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 126485b。Markdown は要素の順を変えずに書き、間に別の要素が入る組だけを同じ id の <group> に分けて書く。2 つの section が交互に並ぶ取り込みで、Apply の後も順・組・PNG が同じ（変更前のコードでは変わった）。別の agent の判定で全節を満たす、写しを 6 通り壊して 5 通りが赤（説明の 1 行を消しても赤にならない）。node tests/run.mjs は失敗 0

### T-000024 特殊な文字・注釈の改行・長い題名で、往復や package の内容が変わる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 100
- parent: `T-000012`
- origin: `review`
- body: 見直しで再現したもの。(1) 文に U+2028 と「## 」が続くと、Apply でページが割れて要素が消える。(2) 文に「### Vibe Memos」があると、そのページのメモが消える。(3) 注釈の改行が Markdown で空白になり、ui.json と食い違う。href の改行も同じ。(4) 名前の無いページは Apply で要素が消える。(5) 題名が長いと package の中の PNG の名前が長すぎて、展開できない見込み
- acceptance: (1)〜(4) の入力で、往復の後もページ・要素・メモ・注釈が変わらない。(5) 300 文字の題名でも、package の中の file 名が 255 byte 以内で重複しない。tests のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 880f8b4。行を区切る文字を文字参照にし、注釈の改行は note 属性で保ち、メモは xml のブロックの外で探し、名前の無いページに名前を付け、画像の file 名を 60 文字までにした。別の agent の判定で (1)〜(5) とも満たす、写しを壊して 7 通りが赤、3 通りは赤にならない。見直し役が文字を混ぜた 3000 通りの project を往復させ、不一致は 0 件（メモの改行は除く。変更前は 2720 件）。zip の展開そのものは試していない。補った名前の重複は T-000028 で直す。node tests/run.mjs は失敗 0

### T-000028 修理で、手書きの Markdown のメモが読まれなくなり、名前を補ったページが重複する

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 110
- parent: `T-000012`
- origin: `review`
- body: T-000023 と T-000024 の見直しで再現。(1) Vibe Memos が xml のブロックの前にある、見出しの前に空白がある、</screen> と同じ行で xml を閉じて後ろに別の囲みがある、のどれかだと、Apply でメモが警告なしに消える。修理の前は読めた。(2) 名前の無いページに付ける「Page n」が既存のページと重なり、リンクが別のページに付け替わる
- acceptance: (1) の 3 つの形でメモが読める。文と注釈の中の同じ文字は、今までどおり文として残る。(2) 補った名前が重複せず、往復の後もリンク先が変わらない。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 0ba5427 と 187a3e3。手書きの 3 つの形でメモが読め、文と注釈の中の同じ文字は文のまま残る。名前の付け方を freePageName() にまとめ、保存データ・手書きの Markdown・新しいページで重複しない。別の agent の 1 回目の判定は (2) が不合格（手書きの Markdown の経路が残っていた）、直した後の 2 回目で両方とも満たす。写しを壊して、migrate() だけ前のページしか調べない形にしても赤にならない。node tests/run.mjs は失敗 0

### T-000029 ui.json に重なり順が残らず、順だけを変えても「変更なし」になる

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 120
- parent: `T-000012`
- origin: `review`
- body: 見直し 2 回目で再現。ui.json は組と枠の入れ子で並べ直すので、間に挟まる要素との前後関係が消える。取り込みでは section ごとの組が交互に並びやすい。順だけを変えると、PNG と Markdown は変わるのに revision が同じで、Copy changes と MCP の get_changes が「変更なし」を返す。案: 要素ごとに番号を付けると、1 つ足すたびに全要素が変更になる。ページごとに、木の順と違うときだけ名前の並び（stacking）を足す。項目の追加なので version は上げない
- acceptance: 組が交互に並ぶ設計と、枠・その子・間の要素の設計で、ui.json から描く順が分かり、順だけの変更で revision が変わり、差分に順が出る。木の順と同じときは何も増えない。examples の ui.json も今の形に合う。tests のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: agent_export.js
- result 2026-12-26: commit 7a4e77b。描く順が木の順と違うページにだけ、名前の並び stacking を足した。順だけの変更で revision が変わり、差分の order に出る。guide に説明が 1 行増えた（examples の 3 件も更新、revision は同じ）。別の agent の判定で全項目を満たす、写しを壊して 5 通りとも赤。変更前に保存した基準と比べると、順が交互の設計では最初の 1 回だけ order が出る。node tests/run.mjs は失敗 0

### T-000020 ⌘/Ctrl+Z の割り当てと、止める呼び出しの検査を、テストで守る

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 71
- origin: `review`
- body: T-000010 の判定で見つかった、テストの抜け。(1) visual 表示の ⌘/Ctrl+Z のキー割り当てを外しても全テストが通る。壊れると、消したページや要素を戻せなくなる（保存した project が失われる害につながる）。(2) alert/prompt/confirm の検査は正規表現で、window["confirm"](...) の形を拾わない
- acceptance: visual 表示で keydown の ⌘/Ctrl+Z を送って戻ることをテストが確かめ、割り当てを外した写しでそのテストが赤になる。window["confirm"](...) の形を足した写しで検査が赤になる。node tests/run.mjs がすべて通る
- SoT: tests/app.js
- note 2026-12-26: 判定役が見つけたテストの穴: migrate() の補う名前が後ろのページと重なる場合、新しいページのボタンの名前の重複、空白だけのページ名、要素の追加・削除だけでは差分に order が出ないこと
- result 2026-12-26: commit 3776f29 と、この commit の 1 語。visual 表示の ⌘/Ctrl+Z・Shift+Z・Y、確認ダイアログの呼び出しの各形、ページ名、並び順、復元の target のテストを足した。実装役が 7 通り、別の agent が 5 通り壊し、Shift+Z の大文字を除いて赤。それも直して赤を確かめた。残り: (0,confirm)(...) や文字列の連結で作った呼び出しは、検査に掛からない

### T-000021 未適用の code の編集があるまま設計を変えて Apply すると、その変更が消える

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 72
- origin: `found`
- body: T-000013 で Import HTML の分は直した。Code 表示で未適用の編集があるときに、＋ New・Template・ページの削除や複製・JSON の Import・Clear を行い、その後 Apply すると、古い Code 欄の内容で全体が置き換わり、間の変更が警告なしに消える。⌘/Ctrl+Z で戻る
- acceptance: 未適用の編集がある Code 表示で上の各操作を行い、その後 Apply しても、編集と操作の両方が残るか、操作の前に Apply か Discard を選ばせる。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 4d9e082 と fe5822f。Code 以外から設計を変える操作は、先に未適用の編集を適用し、解析できなければ止める。Apply の後は開いていたページに留まる。Code 表示の裏で色が変わる経路も塞いだ。別の agent の 1 回目は不合格（同名ページで別のページを消した）、名前を一意にした後は満たす、3 通り壊して 3 通りとも赤。残り: 未適用の編集でページ名を別のページと同じ名前に変え、そのまま一覧で操作すると、名前を変えた側に当たる（⌘Z で戻る）。node tests/run.mjs は失敗 0

### T-000025 JSON の Import が失敗しても元の project が上書きされ、成功しても元に戻せない

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 1
- origin: `review`
- body: T-000012 の見直しで再現。sketcher.js の #fileInput の処理は、中身を確かめる前に project を差し替え、snapshot() も呼ばない。elements の無いページを持つ JSON を読み込むと「Import failed」と出るが、壊れた project が localStorage に保存され、次の起動も失敗する見込み（起動の失敗は未確認）。Code 表示の未適用の編集も残り、Apply すると読み込んだ設計が古い設計で置き換わる。保存した project が失われる害なので、先に扱う
- acceptance: 壊れた JSON を読み込んだ後、画面と localStorage の project が読み込む前と同じ。正しい JSON の読み込みは ⌘/Ctrl+Z で戻る。Code 表示に未適用の編集があっても、読み込んだ設計が Apply で消えない。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 1d83199 と 4355b5d。読み込む file を先に検査し、描画か出力で失敗したら project・画面・undo と redo・未適用の Code の編集を元に戻す。成功した読み込みは ⌘Z で戻る。別の agent の 1 回目の判定は不合格（失敗する file でも編集だけが適用された）、直した後は満たす（不正な値の組合せ 448 件で問題 0 件、3 通り壊して 3 通りとも赤）。node tests/run.mjs は失敗 0

### T-000026 取り込み以外で、Markdown の往復により失われるものを無くす

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 101
- origin: `review`
- body: T-000012 の見直しで再現。編集していない Code を Apply しただけでも起きる。(1) 同じ名前のページがあると、リンクが別のページに付け替わる。(2) 見出しだけを直してページ名を変えると、そのページへのリンクが消える。(3) include の不透明度が Markdown と ui.json に出ず、1 に戻る。(4) メモの改行と大きさが失われる。(5) color の無い古い見出しが白になる。案: 編集されていない Code の Apply では何もしない
- acceptance: (1)〜(5) の入力で、往復の後も画面と同じ内容が残る。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- note 2026-12-26: 見直しの追加（手書きの Markdown だけ）: メモの行の字下げ、見出しの前の全角空白、Vibe Memos の見出しが 2 つあるとき、閉じ記号の後ろに文字があるときは、メモが読まれない
- result 2026-12-26: commit c73467f。ページ名を必ず一意にし、見出しで改名したページへのリンクを追わせ、include の不透明度、メモの改行と大きさ、色の無い古いデータの既定色を残す。別の agent の判定で (1)〜(5) とも満たす、写しを 6 通り壊してすべて赤。旧版が書いた色なしの Markdown は、今までどおり白として読む（report-T-000015-1.md）。メモの全文が『(empty)』だと空になる。node tests/run.mjs は失敗 0

### T-000027 Import HTML で、CSS の一部が元のページと違う効き方をする

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 102
- origin: `review`
- body: T-000012 の見直しで再現。docs/review-profile.md の害の種類には当たらないが、警告なしに結果が変わる。(1) media=print の stylesheet が通常の CSS として効く。(2) @import した CSS に $' があると置換が壊れる。(3) <style> の中の @import は、選んだ file にあっても使われず、警告も出ない。https の stylesheet も警告なしで外れる。(4) 白い底の footer・header・video が、既定の濃い色で描かれる
- acceptance: (1)〜(3) は、元のページと同じ効き方になるか警告が出る。(4) は、白い底のまま描かれる。tests/import.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- note 2026-12-26: 見直し 2 回目の追加: 底色の無い <hr> が白い線（#ffffff）になり、#fafafa の画面でほぼ見えない。<select> は選択中の項目でなく先頭が入る
- result 2026-12-26: commit 45a7bf1。link と @import の media・layer・supports を保ち、<style> の中の @import も使い、web 上や見つからない stylesheet は警告に出す。白い底の footer・video は #fefefe にして白く描く。hr は枠の色、select は選ばれた項目になる。別の agent の判定は 4 項目とも満たす（ブラウザの表示の色と比べ、壊すと赤）。端の書き方の残りは次の task に起票。node tests/run.mjs は失敗 0

### T-000030 捨てたコードの編集が、JSON の Import や Redo の後も ⌘Z で戻り、Apply すると今の設計を置き換える

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 5
- origin: `review`
- body: run の終わりの見直し（T-000010、コードだけ）が再現。codeDiscarded を snapshot()・flushEditSnap()・Code 欄の入力でしか捨てていない。(1) コードを編集して捨てる → 別の JSON を Import → ⌘Z → Apply で、読み込んだ project が前の設計に置き換わる。(2) 要素を足す → ⌘Z → コードを編集して捨てる → ⌘⇧Z → ⌘Z → Apply で、戻した要素が消える。どちらも Visual の ⌘Z で戻せるが、再読み込みの後は戻せない。(1) は T-000025 と同じ場所。flushEditSnap() の行を消しても赤くなるテストが無い
- acceptance: (1)(2) の操作で、⌘Z が前の設計のコードを出さない。flushEditSnap() の経路も含めてテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit d1f78ee。捨てた編集に、その時の設計（designKey）を添えて持ち、設計が同じ間だけ ⌘Z で戻す。別の agent の判定で満たす、写しを 4 通り壊して 3 通りが赤（target だけの変更は、テストで守られていない）。node tests/run.mjs は失敗 0

### T-000031 テストの実行が、ページが固まると終わらず、途中で止めると一時 folder が残る

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 60
- origin: `review`
- body: 判定役と見直し役の 2 人が、tests/run.mjs が返らない場面に当たった（1 回は製品のコードを壊した写し、1 回は壊していない写しで原因不明。再実行では通った）。send() に時間制限が無いためと推定（未確認）。止めた後、一時 folder の ui_prompted-test-* が残る
- acceptance: 固まったページがあっても 1 分以内に失敗として終わり、途中で止めたとき（SIGINT・SIGTERM）も一時 folder が残らないことを、写しで確かめる
- SoT: tests/run.mjs
- result 2026-12-26: commit 3b59dd3 と e7ee77b。待ちは全体で 50 秒まで（TEST_LIMIT で変えられる）。SIGINT・SIGTERM・SIGHUP で browser と MCP server を止め、一時 folder を消す。別の agent の 1 回目は不合格（folder を作ってから受け口を登録するまでの隙間）、直した後は満たす: 信号 368 回と固まったページ 4 通りで、残った folder と process は 0

### T-000032 複数の出力を比べるテストは、判定に出す前に出力ごとに 1 回壊して確かめると、テストの決まりに書く

- status: `done`
- archived: 2026-12-26
- blockedBy: `—`
- order: 70
- origin: `review`
- body: 振り返りの 3 番。T-000012 の判定が 4 回かかった。実装役が、前後の一致だけを見るテストを『確かめた』と考えていた。壊して試せば最初の 1 回で分かった
- acceptance: テストの書き方を決めている文書に 1〜2 行で入り、ほかの文書と矛盾しない
- SoT: CLAUDE.md
- result 2026-12-26: commit e0094df。docs/design.md のテストの節に 1 項目で入れた（CLAUDE.md の変更は user の裁定が要るため、design.md にした）。別の agent の判定は満たす。指摘された重複 1 項目を削り、docs/README.md の索引に足した