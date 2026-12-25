# Review profile

Values of this project that the `round-review` skill needs. **The user decides them.** A review does not start while a value is blank; write `none` if there is none.

| Item | Value |
| --- | --- |
| Premises: who uses this, on which machines, and what does not happen here (e.g. one user, not shared, one branch) | 利用者は user 1 人。repo は公開だが共同作業はしない。ブラウザで file:// から開き、ネットワークを使わない |
| Kinds of harm that count (e.g. data loss, wrong result, leak of personal data) | 保存した project が失われる・壊れる。出力の内容が画面と食い違う。以前の保存データが読めない。公開してはいけない情報が入る |
| Things that do not count (e.g. wording, style) | 文言、好みの見た目、起きない規模の性能 |
| How to run the tests | node tests/run.mjs |
| What a review cannot see here (screens, devices, production values) | 実際のスマートフォンでの操作、画面の見た目 |
| Language of the findings | 日本語 |
