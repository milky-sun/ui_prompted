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

- status: `done`
- blockedBy: `—`
- order: 30
- origin: `review`
- body: commit 2f12bea の製品コードを、コードだけを見る視点で調べた。どれも headless Chrome で再現済み。色と CSS の 2 件は T-000034 に足した
- acceptance: 子の task がすべて done になり、直した所だけをもう一度 1 視点で見て、害が無い
- note 2026-12-26: 直す計画: 原因は 3 つ。(A) 保存と取り込みの入口で確かめていない（T-000036・T-000038）、(B) 読み取れないものを黙って捨てる（T-000037・T-000040・T-000042）、(C) 操作や出力の道ごとに扱いが違う（T-000039・T-000041）。順は order のとおり、データが失われるものを先にする。B は「捨てるなら必ず知らせる」を design.md の決まりにしてから直す。確かめ方: 各 body の例を先にテストにして、今のコードで赤になることを見てから直す
- progress 2026-12-26: whether to look at the last repairs once more before closing (pending-decision/T-000035-1.md)
- note 2026-12-30: user の裁定 2026-12-30: A（直した所だけを 1 視点で 1 回見直してから閉じる）。理由: 過去 2 回の見直しは、どちらも直前の修正が作った害を見つけた。対象は 35c6bb5..8c684d0、視点は code-only
- progress 2026-12-30: A: 直した所だけを 1 回見直してから閉じる
- progress 2026-12-30: 2026-12-30 の見直し（35c6bb5..8c684d0、code-only）で、後戻りの害が 2 件見つかった。子として起票して直す
- note 2026-12-30: 直す計画（2026-12-30）: 2 件は原因が別。(1) 番号は来源ごとに、これまで出した最大より先だけを使う（Undo で戻さない）。来源が同じなら番号は同じ page、という design.md の前提をコードで成り立たせる。(2) body を 1 つの文か全部別々かの二択で扱うのが原因。body の中を br と block で行に分け、折り返す行だけを 1 つの文字にし、残りは別々にする。確かめ方: 例を先にテストにして赤を見てから直し、別の agent が判定する
- note 2026-12-30: user の裁定 2026-12-30: 見直しで見つかった 2 件のうち、T-000053 は直し、T-000054 は既知の制限として直さない。害の基準を docs/review-profile.md に足した。これで閉じる
- result 2026-12-30: 直した所だけを 1 視点で見直し、2 件見つけた。T-000053 は直して別の agent が満たすと判定、T-000054 は user の裁定で既知の制限とした。新しい基準で残る害は 0 件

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

- status: `done`
- blockedBy: `—`
- order: 90
- origin: `found`
- body: T-000039 の判定役が、headless Chrome に実際のマウス入力（CDP）を送ると、キャンバスの要素をダブルクリックしても文字の編集欄が開かないことを見つけた。dblclick の event を直接送ると開く。pointer capture と再描画を別々に止めても同じで、原因は不明。headless だけの現象かもしれない
- acceptance: 普通の画面の Chrome で、両方のページの要素をダブルクリックして編集欄が開く。開かないなら直し、実際のマウス入力で確かめるテストがある
- SoT: sketcher.js
- note 2026-12-30: 2026-12-30: user が普通の画面で確かめ、ダブルクリックしても文字の編集に入らなかった。実際の不具合。原因: 押したときに setPointerCapture と再描画の両方をするので、dblclick の target が要素でなく canvas になる。片方だけ止めても直らないのはこのため
- note 2026-12-30: 直し: 押した要素が再描画で消えると、ブラウザは click も dblclick も出さない。mouseup の回数（detail が 2）で編集欄を開く。同じ原因で右クリックのメニューも開かなかったので、右ボタンではドラッグを始めず、ポインタの下の要素を見る
- result 2026-12-31: mouseup の回数で編集欄を開く。両ページで実際のマウス入力のテストがある（直す前は赤）。別の agent が受入条件を満たすと判定し、クリック直後のドラッグでも開く後戻りを 1 件見つけたので直してテストを足した。日本語の変換中の Enter と Esc で閉じない、編集欄が窓の外に出ない、も直した。右クリックのメニューも開くようにした。通常の窓と実際の IME では user の確認待ち

### T-000044 リンク・型の既定色・取り込みに残る小さな食い違いを直す

- status: `done`
- blockedBy: `—`
- order: 100
- origin: `found`
- body: T-000039・041 の判定役が、受入条件の外で見つけた。(1) コピーの後に page の名前を入れ替えて Apply し、貼り付けると、リンクが同じ名前になった別の page を黙って指す。(2) 色を大文字の #FFFFFF で書くと、header・footer・sidebar・section・video・topbar は白く描かれるのに、出力には色が書かれない（colorChosen は小文字だけを見る）。(3) 白い fab は白い文字が見えない。(4) 文字・fab などの透明度は、注釈やリンクの印も薄くする。(5) 編集欄で入力してから Esc を押すと、何も変わらない undo が 1 段残る
- acceptance: 5 つとも、直すか、そのままにする理由が docs/design.md にある。node tests/run.mjs がすべて通る
- SoT: sketcher.js
- result 2026-12-31: 5 点とも直した: Apply をまたぐリンク（carryClipboard）、色は小文字に統一、明るい fab は濃い文字、印は薄くしない、Esc の後に undo を残さない。別の agent が満たすと判定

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

- status: `done`
- blockedBy: `—`
- order: 110
- origin: `found`
- body: T-000034・042・045〜049 の判定役が、受入条件の外で見つけた。どれも警告が出ない。(1) <base href> を無視し、同じ名前の別の file を使うことがある。(2) media=print の stylesheet を onload の setAttribute・removeAttribute で効かせる書き方を取り込まない。rel=preload に media=print が付くと、逆に取り込む。(3) @import の後の @layer 名の後や、知らない @規則の後の @import の扱いがブラウザと違う。(4) 文の中や span の中のリンクの行き先が消え、文だけが残る。(5) 透明度 0 の body の直下の文字が落ちる。(6) body の直下で <br> で分けた短い行が 1 行にまとまる
- acceptance: 6 つとも、ブラウザと同じになるか、警告が出るか、design.md の Known limits に理由がある。tests/import.js で確かめ、node tests/run.mjs がすべて通る
- SoT: html_import.js
- note 2026-12-26: 判定役が見つけた残り（警告は出る）: body の直下で <mark>one</mark>, <mark>two</mark>. のように色つきの語を記号だけでつなぐと、記号が落ちて箱に分かれる。flex の body が → と <br> だけだと空になる
- note 2026-12-30: 2026-12-30: user の裁定により、実際のページで確認できたものだけを直す。公開ページ 20 件で数えると、(4) 文の中のリンクの行き先が消える形に当たりうる文は 329 件あり、最も多い。始めるときは (4) を先にし、ほかは実際のページにあるかを数えてから決める
- note 2026-12-30: user の裁定 2026-12-30: 下書きなので、大事なのは文字より枠の配置。上の note の (4) を先にする案は取り消す。枠の位置・大きさ・抜けに関わるものを先にする
- result 2026-12-31: 公開ページ 24 件で数えた。実際にあったのは (4) 文の中のリンクだけ（18 ページ）。枠ではなく文字の話なので、文は 1 つのまま残し、行き先が落ちた数を警告に出した。(1)(2)(3)(5)(6) とメモの 2 件は 0 件だったので直さず、docs/design.md の Known limits に書いた。見本 57 件と実際の 24 ページを前の commit と比べ、違いは新しい警告だけで、枠と文字の変化は 0 件。別の agent の判定はしていない

### T-000051 Import HTML の結果を、変更の前後で比べる入力集を作る

- status: `done`
- blockedBy: `—`
- order: 95
- origin: `review`
- body: 振り返り（2026-12-26）で決めた。T-000042 の直しは、直すたびに別の書き方を壊し、判定が 6 回になった。どの後戻りも、既存のテストは全部通り、判定役が前の版と同じ入力で比べて初めて見つけた
- acceptance: よくある書き方の HTML 30 件以上について、前の commit と今の結果の違いを 1 つの命令で一覧でき、わざと入れた後戻りがその一覧に出る。依存は増やさない
- SoT: tests/import.js
- result 2026-12-31: node tests/compare_import.mjs。よくある書き方 57 件を前の commit と今の index.html に通し、違いを枠を先にして一覧する。依存なし。別の agent が 28 件の後戻りを入れ、一覧に出たのは 11 件だった。指摘を受けて、ページの大きさも比べる・組み合わせの誤り・途中で落ちたときの終了と一時フォルダを直し、見逃した書き方を見本に足した。見逃し 17 種のうち 10 種を入れ直して、すべて一覧に出ることを確かめた。残り 7 種は見本を足しただけで、入れ直してはいない。直した後の再判定はしていない。限界: 見本に無い書き方は見つからない。Markdown の往復と PNG は比べない。負荷の高いときに 1 度だけ 80 秒で止まった（原因は不明、その後 20 回以上は再現せず。止まると終了コード 2 と進み具合が出る）

### T-000052 開発用のコードを機能ごとに分け、1 つの HTML に build する

- status: `done`
- blockedBy: `—`
- order: 80
- origin: `user`
- body: user の裁定 2026-12-30: 開発しやすくするためにコードを分けてよい。ただし最終成果物は 1 つの HTML に build する。分けるなら機能ごとにし、遅延読み込み（lazy loading）をしやすくする。今は index・mobile_design・webpage_design の 3 つの HTML と、共有の JS 4 つ・CSS 1 つを、build なしで直接開く。考える点: (1) 3 つの HTML を 1 つにまとめる（入口で Mobile / Webpage を選ぶ）。(2) file:// では外の file を後から読めないので、遅延読み込みは、HTML の中に実行しない形で埋めた機能（Import HTML、AI export など）を、初めて使うときに評価する形になる。(3) localStorage の鍵は変えず、以前の保存を読めるようにする。(4) build の道具も自作し、依存を増やさない。(5) agent_diff.js は MCP（Node）も読む
- acceptance: build の命令 1 つで、外の file を参照しない HTML が 1 つできる。その HTML だけを別の folder に置いて file:// で開き、Mobile と Webpage の両方が使え、以前の鍵の保存データが読める。Import HTML と AI export のコードは、初めて使うまで評価されない。node tests/run.mjs が build した HTML に対してすべて通る。元のコードと成果物がずれたら検査が赤になる。docs/design.md・README.md・CLAUDE.md が新しい形と一致する
- SoT: docs/design.md, README.md, CLAUDE.md
- result 2026-12-30: src/ を機能ごとに分け、node build.mjs で index.html（252 KB）1 つにした。Import HTML と AI export は初めて使うときに実行する。分割前と 13 画面の画像が一致し、以前の鍵の保存データも読めた。別の agent の判定で害は 0 件。design.md の古い記述 2 か所は判定の後に直した。build は、使われない file・構文エラー・名前の重複・file の欠落でも止まる（engine の file の欠落は --check だけが見つける）。Safari と Firefox では未確認

### T-000053 取り消しで消えた page の番号が使い回され、貼り付けたリンクが別の page を指す

- status: `done`
- blockedBy: `—`
- order: 126
- parent: `T-000035`
- origin: `review`
- body: sketcher.js の nextId・pasteSel（8c684d0）。T-000045 の修正による後戻り。page Landing を作り、Home のボタンをリンクしてコピーし、Undo を 2 回して page Dashboard を作り、貼り付けると、リンクが Dashboard を指す。知らせも出ない。Undo が project.seq も戻すので、消えた page と同じ番号が次の page に付く
- acceptance: 例の手順でリンクが外れ、Landing が無いと知らせる。Undo・Redo・Apply をまたいでも、同じ来源の中で番号が使い回されない。別の project を読み込んだ後の貼り付けは番号でなく名前で探すことも、テストで確かめる。直す前のコードで赤になる。node tests/run.mjs がすべて通る
- SoT: sketcher.js, docs/design.md
- result 2026-12-30: 番号は来源ごとに一度しか使わない（nextId の issued）。別の agent の乱数操作 1,250 手で、同じ番号が別の page を指した回数は 0（直す前は 264）。条件を逆にするとテストが赤になる。judged met

### T-000054 body に直接書いた、リンク入りの折り返す文が、重なった断片になる

- status: `dropped`
- blockedBy: `—`
- alternative: body 直下の折り返す文を、行ごとに 1 つの文字にまとめる
- reason: user の裁定 2026-12-30: Import HTML は既存の HTML から下書きを作る機能で、実際のページで確認できた食い違いだけを直す。公開ページ 20 件では、リンクか入力欄が混ざる文 332 件のうち body 直下の文は 0 件。2 回直したが、どちらも別の後戻りを作ったので取り消した。既知の制限として design.md に書いた
- revisit: 実際に取り込むページで、この重なりに困ったとき
- order: 127
- parent: `T-000035`
- origin: `review`
- body: html_import.js の walkDom の apart（8c684d0）。T-000047 の修正による後戻り。幅 390 で <body>This page has moved. Please go to <a href=new.html>the new address</a> and update your bookmarks. を取り込むと、前半・後半・リンクの 3 つに分かれ、行全体の四角が重なる。b と br を含む長い文、文中の img・input・inline-block の span でも同じ
- acceptance: 例の文がどれも、重ならない、文の順どおりの文字になる。1 行に収まる文、br で区切ったリンクの一覧、並んだラベルは今までどおり別々のまま。直す前のコードで赤になるテストがある。node tests/run.mjs がすべて通る
- SoT: html_import.js
- note 2026-12-30: 1 回目の判定（2026-12-30）: 満たさない。後戻り 3 件: (1) sup・code・radio など高さの違う部品を 2 行と数え、1 行の文のリンクが消える・ラベルが二重になる。(2) font・閉じ忘れの b などの中の見出しや一覧が 1 つの文字につぶれる。(3) body が透明だと位置がずれる。直し方: 折り返しの推測でなく、実際に四角が重なる行だけをまとめる。中に block や br がある要素は行に入れない。透明な body では、まとめない
- note 2026-12-30: 2 回目の判定（2026-12-30）: 1 回目の後戻り 3 件は直った。まだ満たさない: (1) HEAD からの直し残し: 両側とも 2 行以上の文が隣り合うと 1 行分重なる。overlap() が縦の重なりに低い方の高さの半分を求めるため。(2) 後戻り: 折り返す文の後の <input id><label for> で、ラベルの文字が文と radio・checkbox の両方に出る。isControl が label for を見ていない。(3) 後戻り、まれ: 折り返す文の中の透明な文字が出る。直す案: (1) 1 行分の高さと比べる。(2) label.control を見る。(3) 見えない文字を読まない。逆にしても赤にならない条件が 14 あり、縦の重なりもその 1 つ。この方式で続けるかを user に聞く

### T-000055 文字の編集中に右の Properties を操作すると、最初の 1 回が効かない

- status: `done`
- blockedBy: `—`
- order: 95
- origin: `found`
- body: T-000043 の判定で見つけた。(1) キャンバスの編集欄が開いているときに Properties の Delete や Note を押すと、編集欄が閉じて Properties が作り直され、押したことが失われる。もう一度押せば効く。(2) ページの名前を入れ替えて Apply し、コピーして Undo してから貼り付けると、リンクが別の page を指す（まれ。以前から）。(3) グループの中の要素を 2 回押すと、その 1 つだけが選ばれる
- acceptance: (1) は 1 回で効くことを実際のマウス入力のテストで確かめる。(2)(3) は直すか、そのままにする理由が docs/design.md にある。node tests/run.mjs がすべて通る
- SoT: src/engine/10-drag.js, src/engine/08-props.js
- note 2026-12-31: user の確認 2026-12-31: 普通のブラウザで、ダブルクリックの編集・日本語入力の変換確定・右クリックのメニューの 3 つとも OK（T-000043 の残りの確認）
- result 2026-12-31: (1) 編集欄が閉じるとき、同じ要素を表示中なら Properties を作り直さない。Note と Delete を両ページで実際のマウス入力でテスト（直す前は赤）。(2)(3) はそのままにする理由を docs/design.md に書いた。別の agent が満たす・後戻りなしと判定（HEAD と 85 通りの操作を比較）

### T-000056 CLAUDE.md を短くし、設計の決めは docs/design.md の引用にする

- status: `done`
- blockedBy: `—`
- order: 128
- origin: `user`
- body: user の指示 2026-12-31: 設計の決めなどは、読み込まないと壊れる・手戻りが大きい項目以外、設計文書を引用する形にする
- acceptance: CLAUDE.md に残る設計の項目は、読まないと壊れるか手戻りが大きいものだけで、詳細は docs/design.md を引用している。以前の CLAUDE.md の規則が、CLAUDE.md か docs/design.md のどちらかに全部ある
- SoT: CLAUDE.md, docs/design.md
- result 2026-12-31: 56 行から 44 行。設計の項目は 5 つだけ残し（design.md を先に読む・index.html は生成物・依存なし・保存の鍵・UI は英語）、詳細は docs/design.md を引用。依存の方針の詳細は design.md へ移した。以前の規則を 1 つずつ照らし、どちらかの文書にあることを確かめた

### T-000057 Opacity を 1 回押して変えると、その変更だけを undo で戻せない

- status: `done`
- blockedBy: `—`
- order: 129
- origin: `found`
- body: T-000055 の判定で見つけた。以前からある。要素を選び、Opacity のつまみの列を 1 回押して undo しても、透明度が戻らない。値が変わった後に「変更前」の状態を記録しているらしい（イベントの順序は未確認）。あわせて見る: Constraint や Link の選択欄にフォーカスがあるとき、矢印キーで要素が 1px 動く（headless で確認。普通のブラウザでは未確認）
- acceptance: Opacity を 1 回押した変更が、undo 1 回で元に戻る。選択欄にフォーカスがあるとき、矢印キーで要素が動かない。どちらも両ページで実際の入力のテストがある。node tests/run.mjs がすべて通る
- SoT: src/engine/16-keyboard.js, src/engine/08-props.js
- result 2026-12-31: つまみ・色・チェック欄・選択欄は、押した時点の状態を「変更前」とする。文字の欄だけが undo のキーを自分で使う。選択欄の矢印キーで要素は動かない。上のツールバーの Color と Opacity も同じ仕組みにした。別の agent が受入条件の動作を満たすと判定し、数値を打った直後に別の欄を押すと undo 1 回で両方戻る後戻りを見つけたので、入力中の欄を先に確定するよう直してテストを足した（直す前は赤）。直した後の再判定はしていない。Import HTML のテストの待つ上限を 30 秒から延ばした（負荷が高いと 40 秒ほどかかる）

### T-000058 Import HTML の、リンクの飛び先が消えたという警告を取り除く

- status: `done`
- blockedBy: `—`
- order: 130
- origin: `user`
- body: user の裁定 2026-12-31: Import HTML でリンクを取り込む想定はしていない。取り込むのはデザインの構造。T-000050 で足した警告は不要
- acceptance: 警告が出ない。docs/design.md に、取り込むのは構造で、リンクの飛び先は対象外と書いてある。T-000050 の前の commit と比べて結果の違いが 0 件。node tests/run.mjs がすべて通る
- SoT: src/features/html_import.js, docs/design.md
- note 2026-12-31: user の指摘 2026-12-31: リンクは取り込んでいないのに、画面ではリンクがあるように見えるのは間違い。範囲を広げる: 単独の <a> も link 部品（下線つき）ではなく普通の文字にし、住所のメモを付けない
- result 2026-12-31: 警告を取り除いた。単独の <a> も普通の文字（見出しの中なら見出し）として取り込み、下線と住所のメモを付けない。見本 57 件と実際の 24 ページで T-000050 の前と比べ、違いは link 93 個の種類とメモだけ。位置・大きさ・文字の変化は 0 件。住所の秘密を消す検査は iframe のメモで続けている。acceptance の「違い 0 件」は、警告だけを取り除いた時点で確かめ、その後 user の指摘で範囲を広げた。別の agent の判定はしていない

## Finished (swept to tasks-archive.md at the start of the next session)
