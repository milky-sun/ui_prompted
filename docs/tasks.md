# Task ledger

> **The source of truth for the state and dependencies of tasks.** Todos in a conversation disappear with the session.
> Finished tasks move to [`tasks-archive.md`](tasks-archive.md).

## Format

- id-width: 6
- Fields, states and rules: [`ledger-format.md`](ledger-format.md). Use `python3 tools/ledger.py`.

---

## Active tasks

### T-000020 ⌘/Ctrl+Z の割り当てと、止める呼び出しの検査を、テストで守る

- status: `done`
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
- blockedBy: `—`
- order: 72
- origin: `found`
- body: T-000013 で Import HTML の分は直した。Code 表示で未適用の編集があるときに、＋ New・Template・ページの削除や複製・JSON の Import・Clear を行い、その後 Apply すると、古い Code 欄の内容で全体が置き換わり、間の変更が警告なしに消える。⌘/Ctrl+Z で戻る
- acceptance: 未適用の編集がある Code 表示で上の各操作を行い、その後 Apply しても、編集と操作の両方が残るか、操作の前に Apply か Discard を選ばせる。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 4d9e082 と fe5822f。Code 以外から設計を変える操作は、先に未適用の編集を適用し、解析できなければ止める。Apply の後は開いていたページに留まる。Code 表示の裏で色が変わる経路も塞いだ。別の agent の 1 回目は不合格（同名ページで別のページを消した）、名前を一意にした後は満たす、3 通り壊して 3 通りとも赤。残り: 未適用の編集でページ名を別のページと同じ名前に変え、そのまま一覧で操作すると、名前を変えた側に当たる（⌘Z で戻る）。node tests/run.mjs は失敗 0

### T-000025 JSON の Import が失敗しても元の project が上書きされ、成功しても元に戻せない

- status: `done`
- blockedBy: `—`
- order: 1
- origin: `review`
- body: T-000012 の見直しで再現。sketcher.js の #fileInput の処理は、中身を確かめる前に project を差し替え、snapshot() も呼ばない。elements の無いページを持つ JSON を読み込むと「Import failed」と出るが、壊れた project が localStorage に保存され、次の起動も失敗する見込み（起動の失敗は未確認）。Code 表示の未適用の編集も残り、Apply すると読み込んだ設計が古い設計で置き換わる。保存した project が失われる害なので、先に扱う
- acceptance: 壊れた JSON を読み込んだ後、画面と localStorage の project が読み込む前と同じ。正しい JSON の読み込みは ⌘/Ctrl+Z で戻る。Code 表示に未適用の編集があっても、読み込んだ設計が Apply で消えない。tests/app.js のテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 1d83199 と 4355b5d。読み込む file を先に検査し、描画か出力で失敗したら project・画面・undo と redo・未適用の Code の編集を元に戻す。成功した読み込みは ⌘Z で戻る。別の agent の 1 回目の判定は不合格（失敗する file でも編集だけが適用された）、直した後は満たす（不正な値の組合せ 448 件で問題 0 件、3 通り壊して 3 通りとも赤）。node tests/run.mjs は失敗 0

### T-000026 取り込み以外で、Markdown の往復により失われるものを無くす

- status: `done`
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
- blockedBy: `—`
- order: 5
- origin: `review`
- body: run の終わりの見直し（T-000010、コードだけ）が再現。codeDiscarded を snapshot()・flushEditSnap()・Code 欄の入力でしか捨てていない。(1) コードを編集して捨てる → 別の JSON を Import → ⌘Z → Apply で、読み込んだ project が前の設計に置き換わる。(2) 要素を足す → ⌘Z → コードを編集して捨てる → ⌘⇧Z → ⌘Z → Apply で、戻した要素が消える。どちらも Visual の ⌘Z で戻せるが、再読み込みの後は戻せない。(1) は T-000025 と同じ場所。flushEditSnap() の行を消しても赤くなるテストが無い
- acceptance: (1)(2) の操作で、⌘Z が前の設計のコードを出さない。flushEditSnap() の経路も含めてテストで確かめ、node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit d1f78ee。捨てた編集に、その時の設計（designKey）を添えて持ち、設計が同じ間だけ ⌘Z で戻す。別の agent の判定で満たす、写しを 4 通り壊して 3 通りが赤（target だけの変更は、テストで守られていない）。node tests/run.mjs は失敗 0

### T-000031 テストの実行が、ページが固まると終わらず、途中で止めると一時 folder が残る

- status: `done`
- blockedBy: `—`
- order: 60
- origin: `review`
- body: 判定役と見直し役の 2 人が、tests/run.mjs が返らない場面に当たった（1 回は製品のコードを壊した写し、1 回は壊していない写しで原因不明。再実行では通った）。send() に時間制限が無いためと推定（未確認）。止めた後、一時 folder の ui_prompted-test-* が残る
- acceptance: 固まったページがあっても 1 分以内に失敗として終わり、途中で止めたとき（SIGINT・SIGTERM）も一時 folder が残らないことを、写しで確かめる
- SoT: tests/run.mjs
- result 2026-12-26: commit 3b59dd3 と e7ee77b。待ちは全体で 50 秒まで（TEST_LIMIT で変えられる）。SIGINT・SIGTERM・SIGHUP で browser と MCP server を止め、一時 folder を消す。別の agent の 1 回目は不合格（folder を作ってから受け口を登録するまでの隙間）、直した後は満たす: 信号 368 回と固まったページ 4 通りで、残った folder と process は 0

### T-000032 複数の出力を比べるテストは、判定に出す前に出力ごとに 1 回壊して確かめると、テストの決まりに書く

- status: `done`
- blockedBy: `—`
- order: 70
- origin: `review`
- body: 振り返りの 3 番。T-000012 の判定が 4 回かかった。実装役が、前後の一致だけを見るテストを『確かめた』と考えていた。壊して試せば最初の 1 回で分かった
- acceptance: テストの書き方を決めている文書に 1〜2 行で入り、ほかの文書と矛盾しない
- SoT: CLAUDE.md
- result 2026-12-26: commit e0094df。docs/design.md のテストの節に 1 項目で入れた（CLAUDE.md の変更は user の裁定が要るため、design.md にした）。別の agent の判定は満たす。指摘された重複 1 項目を削り、docs/README.md の索引に足した

### T-000033 Import HTML が、入力欄に入っている値とリンク先をそのまま取り込む

- status: `blocked`
- blockedBy: `user`
- pending: `T-000033-1.md`
- order: 10
- origin: `user`
- body: 2026-12-26 の user の指示（以前に取り込んだ値の PII 処理）に伴う起票。取り込みは今も、type=text などの入力欄の value（placeholder が無いとき）と、注釈に書くリンク先（href と iframe の src、80 文字まで）を残す。保存した Web ページには、氏名・メール・file:/// の path・token を含む URL が入りうる。パスワード欄の値は T-000019 から取り込まない。repo の中と全履歴には、取り込みで入った値は無かった（見本の JSON 全 12 版と全 blob を検索）
- acceptance: user の答えで決めた扱いのとおりに、入力欄の値とリンク先が、project・Markdown・ui.json・PNG に残るか残らないかをテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- progress 2026-12-26: 入力欄の値とリンク先の扱い（A 落とす・B 伏せる・C 警告）の答えを待つ

### T-000034 Import HTML で、まれな書き方の CSS が警告なしで効かない。白い footer の文字が薄い

- status: `open`
- blockedBy: `—`
- order: 80
- origin: `review`
- body: T-000027 の判定役が、ブラウザの表示と比べて見つけた。警告なしで結果が違うもの: (a) @import の途中のコメント、(b) supports の括弧が 2 段以上、(c) <style> の @import で読む file の中に </style> の文字がある、(d) <link rel=preload as=style onload=...> で後から効く stylesheet、(e) 規則の後や @media の中の、ブラウザが無視する @import を取り込む、(f) 読み込む file の閉じていない { やコメントが、読み込み元の規則まで飲む、(g) css/a.css の @import b.css で、root に同じ名前があるとそちらを使う、(h) href が //cdn... の link が、同じ名前の選んだ file に置き換わる。ほかに、CSS の文字列の中の @import で誤った警告が出る。白い footer の文字は薄い灰色（#c4c9d2）のままで読みにくい。色の無い video は、白い箱の中でも濃い色になる
- acceptance: (a)〜(h) は、ブラウザと同じ結果になるか警告が出る。白い footer の文字が読める濃さで描かれる。tests/import.js で確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js
- note 2026-12-26: round-review（2026-12-26）でも (d) と (g) を再現。(g) は @import だけでなく link でも起きる: site/b/index.html を選んでも site/a/style.css を使う。原因は resolveRef と buildFileMap が参照元の folder を見ないこと。「最も短いパスを優先」を無効にしても、今のテストは全部通る

### T-000035 round-review（2026-12-26、code-only）で見つかった害を直す

- status: `open`
- blockedBy: `—`
- order: 30
- origin: `review`
- body: commit 2f12bea の製品コードを、コードだけを見る視点で調べた。どれも headless Chrome で再現済み。色と CSS の 2 件は T-000034 に足した
- acceptance: 子の task がすべて done になり、直した所だけをもう一度 1 視点で見て、害が無い
- hold: `next-run`
- note 2026-12-26: 直す計画: 原因は 3 つ。(A) 保存と取り込みの入口で確かめていない（T-000036・T-000038）、(B) 読み取れないものを黙って捨てる（T-000037・T-000040・T-000042）、(C) 操作や出力の道ごとに扱いが違う（T-000039・T-000041）。順は order のとおり、データが失われるものを先にする。B は「捨てるなら必ず知らせる」を design.md の決まりにしてから直す。確かめ方: 各 body の例を先にテストにして、今のコードで赤になることを見てから直す

### T-000036 2 つのタブで開くと、何も変えていない古いタブを閉じたときに、新しい保存が上書きされる

- status: `open`
- blockedBy: `—`
- order: 10
- parent: `T-000035`
- origin: `review`
- body: beforeunload の saveNow が、変更の有無を見ずに project を localStorage に書く。別のタブで編集して保存した後に古いタブを閉じると、古い内容に戻る。localStorage を新しくしてから beforeunload を発火させて再現
- acceptance: 変更していないタブを閉じても保存は変わらない。両方のタブで変えたときの扱い（後から書く側が知らせる等）を design.md に書き、テストで確かめる。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000037 Code 表示で、読み取れなかった部分が、成功の表示のまま消える

- status: `open`
- blockedBy: `—`
- order: 20
- parent: `T-000035`
- origin: `review`
- body: parseMarkdown・parseScreen・parseEl が、読み取れない所を黙って捨てる。例: 閉じの ``` を消す・```xml を ``` に変えると要素が 0 件。`## Two` を `##Two` にするとページごと消える。<card> の中の <text>、<text>文字</text>、<group> の中の <group> の中身、2 つ続くコメントの 1 つ目が消える。x="auto" や opacity="x" は NaN になり、保存では null になる。settleCode が自動で適用するので、Apply を押さなくても起きる
- acceptance: 例のどれも、取り込まれるか、行の分かるエラーになって設計が変わらない。数でない座標は保存されない。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000038 同じ id が 2 つある JSON、id が数値の JSON を取り込むと、削除で両方消え、選べない要素ができる

- status: `open`
- blockedBy: `—`
- order: 30
- parent: `T-000035`
- origin: `review`
- body: repairIds は空の id だけを補う。手で要素やページを写した JSON で起きる。⌘Z で戻せる
- acceptance: 重複した id と数値の id が取り込みで直り、リンクと組が保たれる。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000039 改行を含む文が、ダブルクリックして離れるだけで変わる。コピーした要素のリンクが、Apply の後の貼り付けで切れる

- status: `open`
- blockedBy: `—`
- order: 40
- parent: `T-000035`
- origin: `review`
- body: (1) editTextInline の commit が、変更が無くても 1 行の入力欄の値で上書きし、改行が消える。undo にも積まれない。(2) applyCode が id を全部振り直すので、先にコピーした要素の linkTo が無い id を指す（link="?"）
- acceptance: (1) 触らずに離れると変わらない。(2) 貼り付けた要素のリンクが元のページを指すか、外れたと分かる。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000040 未適用のコードの編集があるとき、JSON の Export がそれを含まず、成功と表示する

- status: `open`
- blockedBy: `—`
- order: 50
- parent: `T-000035`
- origin: `review`
- body: exportJSON は project をそのまま書く。For AI は同じ状態を拒む。未適用の編集があるままタブを閉じても、確認が出ない
- acceptance: Export が、編集を含むか、含まないことを知らせて止める。タブを閉じるときの扱いを決めて design.md に書く。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000041 画面では変わらない色と透明度が、Markdown と ui.json に書かれる

- status: `open`
- blockedBy: `—`
- order: 60
- parent: `T-000035`
- origin: `review`
- body: checkbox と radio は色を変えても絵が変わらず、text・heading・link・icon・radio・fab は透明度を変えても絵が変わらない。出力には書かれる。赤い要素を選んだ後に checkbox を置くだけで color="#ff0000" が出る
- acceptance: どの型でも、画面に出る色と透明度だけが出力に書かれる（画面に反映するか、書かないかのどちらか）。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js, agent_export.js, webpage_design.html, mobile_design.html

### T-000042 Import HTML で、oklch() の色・UTF-8 以外の文字・body 直下の文字が失われる

- status: `open`
- blockedBy: `—`
- order: 70
- parent: `T-000035`
- origin: `review`
- body: (1) parseColor が rgb() だけを読むので、oklch() と color-mix() の色が全部落ちる（以前の見直しの note にもある）。(2) readText が常に UTF-8 で読み、Shift_JIS のページと CSS が文字化けする。(3) walkDom が body の子の要素だけを見るので、直下の文字が落ちる。どれも警告が出ない
- acceptance: 3 つとも、元のページと同じ色・文字になるか警告が出る。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js

## Finished (swept to tasks-archive.md at the start of the next session)
