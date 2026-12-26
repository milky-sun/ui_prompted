# Task ledger

> **The source of truth for the state and dependencies of tasks.** Todos in a conversation disappear with the session.
> Finished tasks move to [`tasks-archive.md`](tasks-archive.md).

## Format

- id-width: 6
- Fields, states and rules: [`ledger-format.md`](ledger-format.md). Use `python3 tools/ledger.py`.

---

## Active tasks

### T-000033 Import HTML が、入力欄に入っている値とリンク先をそのまま取り込む

- status: `done`
- blockedBy: `—`
- order: 10
- origin: `user`
- body: 2026-12-26 の user の指示（以前に取り込んだ値の PII 処理）に伴う起票。取り込みは今も、type=text などの入力欄の value（placeholder が無いとき）と、注釈に書くリンク先（href と iframe の src、80 文字まで）を残す。保存した Web ページには、氏名・メール・file:/// の path・token を含む URL が入りうる。パスワード欄の値は T-000019 から取り込まない。repo の中と全履歴には、取り込みで入った値は無かった（見本の JSON 全 12 版と全 blob を検索）
- acceptance: user の答えで決めた扱いのとおりに、入力欄の値とリンク先が、project・Markdown・ui.json・PNG に残るか残らないかをテストで確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- progress 2026-12-26: 入力欄の値とリンク先の扱い（A 落とす・B 伏せる・C 警告）の答えを待つ
- progress 2026-12-26: user の裁定 2026-12-26: B（伏せる）。値が入っていた欄には決まった文字 (value) を入れ、元の値は残さない。リンク先は ? より後ろを消し、file:/// は file 名だけにする
- result 2026-12-26: Typed values, editable text and addresses are masked on import; tested on project, storage, Markdown, ui.json, SVG and warnings; third judgement: met

### T-000034 Import HTML で、まれな書き方の CSS が警告なしで効かない。白い footer の文字が薄い

- status: `done`
- blockedBy: `—`
- order: 80
- origin: `review`
- body: T-000027 の判定役が、ブラウザの表示と比べて見つけた。警告なしで結果が違うもの: (a) @import の途中のコメント、(b) supports の括弧が 2 段以上、(c) <style> の @import で読む file の中に </style> の文字がある、(d) <link rel=preload as=style onload=...> で後から効く stylesheet、(e) 規則の後や @media の中の、ブラウザが無視する @import を取り込む、(f) 読み込む file の閉じていない { やコメントが、読み込み元の規則まで飲む、(g) css/a.css の @import b.css で、root に同じ名前があるとそちらを使う、(h) href が //cdn... の link が、同じ名前の選んだ file に置き換わる。ほかに、CSS の文字列の中の @import で誤った警告が出る。白い footer の文字は薄い灰色（#c4c9d2）のままで読みにくい。色の無い video は、白い箱の中でも濃い色になる
- acceptance: (a)〜(h) は、ブラウザと同じ結果になるか警告が出る。白い footer の文字が読める濃さで描かれる。tests/import.js で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- note 2026-12-26: round-review（2026-12-26）でも (d) と (g) を再現。(g) は @import だけでなく link でも起きる: site/b/index.html を選んでも site/a/style.css を使う。原因は resolveRef と buildFileMap が参照元の folder を見ないこと。「最も短いパスを優先」を無効にしても、今のテストは全部通る
- result 2026-12-26: Forms (a) to (h) act as in a browser or are told, references follow folders, footer text can be read; judged met

### T-000035 round-review（2026-12-26、code-only）で見つかった害を直す

- status: `blocked`
- blockedBy: `user`
- pending: `T-000035-1.md`
- order: 30
- origin: `review`
- body: commit 2f12bea の製品コードを、コードだけを見る視点で調べた。どれも headless Chrome で再現済み。色と CSS の 2 件は T-000034 に足した
- acceptance: 子の task がすべて done になり、直した所だけをもう一度 1 視点で見て、害が無い
- note 2026-12-26: 直す計画: 原因は 3 つ。(A) 保存と取り込みの入口で確かめていない（T-000036・T-000038）、(B) 読み取れないものを黙って捨てる（T-000037・T-000040・T-000042）、(C) 操作や出力の道ごとに扱いが違う（T-000039・T-000041）。順は order のとおり、データが失われるものを先にする。B は「捨てるなら必ず知らせる」を design.md の決まりにしてから直す。確かめ方: 各 body の例を先にテストにして、今のコードで赤になることを見てから直す
- progress 2026-12-26: whether to look at the last repairs once more before closing (pending-decision/T-000035-1.md)

### T-000036 2 つのタブで開くと、何も変えていない古いタブを閉じたときに、新しい保存が上書きされる

- status: `done`
- blockedBy: `—`
- order: 10
- parent: `T-000035`
- origin: `review`
- body: beforeunload の saveNow が、変更の有無を見ずに project を localStorage に書く。別のタブで編集して保存した後に古いタブを閉じると、古い内容に戻る。localStorage を新しくしてから beforeunload を発火させて再現
- acceptance: 変更していないタブを閉じても保存は変わらない。両方のタブで変えたときの扱い（後から書く側が知らせる等）を design.md に書き、テストで確かめる。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: commit 1d6c9f4 と、この commit。変更していないタブは保存に書かない。別のタブの版とぶつかったら上書きせず、読み込むか残すかを選ばせ、もう一方は ⌘Z で戻る。失う物があるときだけ、閉じる前にブラウザが確認する。別の agent が headless Chrome の実際の 2 タブで両ページを確かめて満たす（壊すと赤）。判定で出た 2 点（ページを切り替えただけで知らせが出る、旧キーのテストが無い）も直した。残り: 退けた版はそのタブの ⌘Z にしか残らず、再読み込みで消える

### T-000037 Code 表示で、読み取れなかった部分が、成功の表示のまま消える

- status: `done`
- blockedBy: `—`
- order: 20
- parent: `T-000035`
- origin: `review`
- body: parseMarkdown・parseScreen・parseEl が、読み取れない所を黙って捨てる。例: 閉じの ``` を消す・```xml を ``` に変えると要素が 0 件。`## Two` を `##Two` にするとページごと消える。<card> の中の <text>、<text>文字</text>、<group> の中の <group> の中身、2 つ続くコメントの 1 つ目が消える。x="auto" や opacity="x" は NaN になり、保存では null になる。settleCode が自動で適用するので、Apply を押さなくても起きる
- acceptance: 例のどれも、取り込まれるか、行の分かるエラーになって設計が変わらない。数でない座標は保存されない。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: What Apply cannot read is told with its line, coordinates are numbers in the code view and in the property panel; judged met

### T-000038 同じ id が 2 つある JSON、id が数値の JSON を取り込むと、削除で両方消え、選べない要素ができる

- status: `done`
- blockedBy: `—`
- order: 30
- parent: `T-000035`
- origin: `review`
- body: repairIds は空の id だけを補う。手で要素やページを写した JSON で起きる。⌘Z で戻せる
- acceptance: 重複した id と数値の id が取り込みで直り、リンクと組が保たれる。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: Doubled and numeric ids are repaired with links and groups kept; judged met

### T-000039 改行を含む文が、ダブルクリックして離れるだけで変わる。コピーした要素のリンクが、Apply の後の貼り付けで切れる

- status: `done`
- blockedBy: `—`
- order: 40
- parent: `T-000035`
- origin: `review`
- body: (1) editTextInline の commit が、変更が無くても 1 行の入力欄の値で上書きし、改行が消える。undo にも積まれない。(2) applyCode が id を全部振り直すので、先にコピーした要素の linkTo が無い id を指す（link="?"）
- acceptance: (1) 触らずに離れると変わらない。(2) 貼り付けた要素のリンクが元のページを指すか、外れたと分かる。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: Text editors keep line breaks and change nothing when left; pasted links follow the page name; judged met

### T-000040 未適用のコードの編集があるとき、JSON の Export がそれを含まず、成功と表示する

- status: `done`
- blockedBy: `—`
- order: 50
- parent: `T-000035`
- origin: `review`
- body: exportJSON は project をそのまま書く。For AI は同じ状態を拒む。未適用の編集があるままタブを閉じても、確認が出ない
- acceptance: Export が、編集を含むか、含まないことを知らせて止める。タブを閉じるときの扱いを決めて design.md に書く。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-26: Export includes code edits or stops; closing asks while there are any; judged met

### T-000041 画面では変わらない色と透明度が、Markdown と ui.json に書かれる

- status: `done`
- blockedBy: `—`
- order: 60
- parent: `T-000035`
- origin: `review`
- body: checkbox と radio は色を変えても絵が変わらず、text・heading・link・icon・radio・fab は透明度を変えても絵が変わらない。出力には書かれる。赤い要素を選んだ後に checkbox を置くだけで color="#ff0000" が出る
- acceptance: どの型でも、画面に出る色と透明度だけが出力に書かれる（画面に反映するか、書かないかのどちらか）。node tests/run.mjs がすべて通る
- SoT: sketcher.js, agent_export.js, webpage_design.html, mobile_design.html
- result 2026-12-26: Every type draws its color and opacity; tested for all types of both pages; judged met

### T-000042 Import HTML で、oklch() の色・UTF-8 以外の文字・body 直下の文字が失われる

- status: `done`
- blockedBy: `—`
- order: 70
- parent: `T-000035`
- origin: `review`
- body: (1) parseColor が rgb() だけを読むので、oklch() と color-mix() の色が全部落ちる（以前の見直しの note にもある）。(2) readText が常に UTF-8 で読み、Shift_JIS のページと CSS が文字化けする。(3) walkDom が body の子の要素だけを見るので、直下の文字が落ちる。どれも警告が出ない
- acceptance: 3 つとも、元のページと同じ色・文字になるか警告が出る。node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: Colors, encodings and text directly in the body are the same as in the page or told; judged met on 8c684d0

### T-000043 キャンバスの要素を実際のダブルクリックで編集できるかを確かめる

- status: `open`
- blockedBy: `—`
- order: 90
- origin: `found`
- body: T-000039 の判定役が、headless Chrome に実際のマウス入力（CDP）を送ると、キャンバスの要素をダブルクリックしても文字の編集欄が開かないことを見つけた。dblclick の event を直接送ると開く。pointer capture と再描画を別々に止めても同じで、原因は不明。headless だけの現象かもしれない
- acceptance: 普通の画面の Chrome で、両方のページの要素をダブルクリックして編集欄が開く。開かないなら直し、実際のマウス入力で確かめるテストがある
- hold: `next-run`
- SoT: sketcher.js

### T-000044 リンク・型の既定色・取り込みに残る小さな食い違いを直す

- status: `open`
- blockedBy: `—`
- order: 100
- origin: `found`
- body: T-000039・041 の判定役が、受入条件の外で見つけた。(1) コピーの後に page の名前を入れ替えて Apply し、貼り付けると、リンクが同じ名前になった別の page を黙って指す。(2) 色を大文字の #FFFFFF で書くと、header・footer・sidebar・section・video・topbar は白く描かれるのに、出力には色が書かれない（colorChosen は小文字だけを見る）。(3) 白い fab は白い文字が見えない。(4) 文字・fab などの透明度は、注釈やリンクの印も薄くする。(5) 編集欄で入力してから Esc を押すと、何も変わらない undo が 1 段残る
- acceptance: 5 つとも、直すか、そのままにする理由が docs/design.md にある。node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: sketcher.js

### T-000045 Undo の後に貼り付けると、リンクが別の page を指すか消える

- status: `done`
- blockedBy: `—`
- order: 121
- parent: `T-000035`
- origin: `review`
- body: T-000035 の見直しで見つけた、今回の修正による後戻り。c6cbb65 では起きない
- acceptance: page の id で探し、Undo の後も元の page を指す。tests で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: Pasted links use the page id within one origin, undo and redo included; judged met

### T-000046 透明な body の直下に文字があると、page 全体が取り込まれない

- status: `done`
- blockedBy: `—`
- order: 122
- parent: `T-000035`
- origin: `review`
- body: T-000035 の見直しで見つけた、今回の修正による後戻り。c6cbb65 では起きない
- acceptance: 見出しが取り込まれる。tests で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: Pages faded in later are imported; judged met

### T-000047 body の直下に文字があると、並んだリンクが 1 つの文字に潰れる

- status: `done`
- blockedBy: `—`
- order: 123
- parent: `T-000035`
- origin: `review`
- body: T-000035 の見直しで見つけた、今回の修正による後戻り。c6cbb65 では起きない
- acceptance: リンクが 1 つずつ行き先つきで残る。tests で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: Links, controls and lines directly in the body stay apart; judged met

### T-000048 親の文字色が透明だと、見えている子の文字が消える

- status: `done`
- blockedBy: `—`
- order: 124
- parent: `T-000035`
- origin: `review`
- body: T-000035 の見直しで見つけた、今回の修正による後戻り。c6cbb65 では起きない
- acceptance: 見える部分の文字と色が残る。tests で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: The seen parts of transparent text stay, read as shown; judged met

### T-000049 contenteditable=inherit の本文が (value) に置き換わる

- status: `done`
- blockedBy: `—`
- order: 125
- parent: `T-000035`
- origin: `review`
- body: T-000035 の見直しで見つけた、今回の修正による後戻り。c6cbb65 では起きない
- acceptance: 見出しと本文が残り、編集できる欄は隠れたまま。tests で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- result 2026-12-26: Only real contenteditable values count as an editor; judged met

### T-000050 Import HTML に残る、まれな書き方の食い違いを直す

- status: `open`
- blockedBy: `—`
- order: 110
- origin: `found`
- body: T-000034・042・045〜049 の判定役が、受入条件の外で見つけた。どれも警告が出ない。(1) <base href> を無視し、同じ名前の別の file を使うことがある。(2) media=print の stylesheet を onload の setAttribute・removeAttribute で効かせる書き方を取り込まない。rel=preload に media=print が付くと、逆に取り込む。(3) @import の後の @layer 名の後や、知らない @規則の後の @import の扱いがブラウザと違う。(4) 文の中や span の中のリンクの行き先が消え、文だけが残る。(5) 透明度 0 の body の直下の文字が落ちる。(6) body の直下で <br> で分けた短い行が 1 行にまとまる
- acceptance: 6 つとも、ブラウザと同じになるか、警告が出るか、design.md の Known limits に理由がある。tests/import.js で確かめ、node tests/run.mjs がすべて通る
- hold: `next-run`
- SoT: html_import.js
- note 2026-12-26: 判定役が見つけた残り（警告は出る）: body の直下で <mark>one</mark>, <mark>two</mark>. のように色つきの語を記号だけでつなぐと、記号が落ちて箱に分かれる。flex の body が → と <br> だけだと空になる

### T-000051 Import HTML の結果を、変更の前後で比べる入力集を作る

- status: `open`
- blockedBy: `—`
- order: 95
- origin: `review`
- body: 振り返り（2026-12-26）で決めた。T-000042 の直しは、直すたびに別の書き方を壊し、判定が 6 回になった。どの後戻りも、既存のテストは全部通り、判定役が前の版と同じ入力で比べて初めて見つけた
- acceptance: よくある書き方の HTML 30 件以上について、前の commit と今の結果の違いを 1 つの命令で一覧でき、わざと入れた後戻りがその一覧に出る。依存は増やさない
- hold: `next-run`
- SoT: tests/import.js

## Finished (swept to tasks-archive.md at the start of the next session)
