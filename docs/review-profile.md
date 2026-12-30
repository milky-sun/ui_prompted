# Review profile

Values of this project that the `round-review` skill needs. **The user decides them.** A review does not start while a value is blank; write `none` if there is none.

| Item | Value |
| --- | --- |
| Premises: who uses this, on which machines, and what does not happen here (e.g. one user, not shared, one branch) | 利用者は user 1 人。repo は公開だが共同作業はしない。ブラウザで file:// から開き、ネットワークを使わない |
| Kinds of harm that count (e.g. data loss, wrong result, leak of personal data) | 保存した project が失われる・壊れる。出力の内容が画面と食い違う。以前の保存データが読めない。公開してはいけない情報が入る。**Import HTML だけは次の 3 つに限る**（user 2026-12-30。既存の HTML から下書きを作る近似の変換なので）: 個人情報や秘密が残る、保存済みの project が壊れる、実際のページで確認できた食い違い。食い違いは枠の配置（位置・大きさ・抜け）を優先し、文字の細部は軽く扱う |
| Things that do not count (e.g. wording, style) | 文言、好みの見た目、起きない規模の性能。Import HTML で、自作の入力でしか確認できていない食い違い（直さず、`docs/design.md` の既知の制限に書く） |
| How to run the tests | node tests/run.mjs |
| What a review cannot see here (screens, devices, production values) | 実際のスマートフォンでの操作、画面の見た目 |
| Language of the findings | 日本語 |
