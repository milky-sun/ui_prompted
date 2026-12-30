let project = null;        // { pages, activePageId, seq }
let selection = { kind: "el", ids: [] };   // multi-select / 复数选择
// ---- selection helpers / 选择辅助 ----
function clearSel() { selection = { kind: "el", ids: [] }; }
function setSel(kind, ids) { selection = { kind, ids: ids.slice() }; }
function isSel(id) { return selection.ids.indexOf(id) >= 0; }
function selObjs() {
  const page = activePage();
  const src = selection.kind === "memo" ? page.memos : page.elements;
  return selection.ids.map(id => src.find(o => o.id === id)).filter(Boolean);
}
function primarySel() { return selObjs()[0] || null; }
let memoVisible = true;
let mode = "visual";       // 'visual' | 'code' | 'preview'
let codeDirty = false;     // code edited but not applied / 代码已改未应用
let codeDiscarded = null;  // { text, design } code edits thrown away last, and the design they belong to / 最近丢弃的代码编辑，及其所属的设计
let zoom = 1;              // canvas zoom factor / 画布缩放倍数
let zoomFit = true;        // auto-fit to window / 自动适应窗口
let clipboard = [];        // copied elements / 剪贴板（元素副本）
let snapGrid = true;       // snap to grid while moving / 移动时网格吸附
const GRID = 8;            // grid step (canvas units) / 网格步长

const SVGNS = "http://www.w3.org/2000/svg";
const $ = (sel) => document.querySelector(sel);
const canvas = $("#canvas");
const elLayer = $("#elLayer");
const memoLayer = $("#memoLayer");
const overlay = $("#overlay");

// ---- text pieces / 文字切分 ----
// An emoji can be several code units (or several emoji joined): never cut a string by index, use these.
// 一个 emoji 可能由多个码元组成：不要按下标切字符串，用这里的函数。
const SEGMENTER = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
function* graphemes(s) {
  if (SEGMENTER) { for (const g of SEGMENTER.segment(s)) yield g.segment; } else yield* s;
}
// at most `max` code units, the last one "…" if something was left out / 最多 max 个码元，截断时以 … 结尾
function cutText(s, max) {
  if (s.length <= max) return s;
  let out = "";
  for (const g of graphemes(s)) { if (out.length + g.length > max - 1) break; out += g; }
  return out + "…";
}

// Characters that XML does not allow (control characters, half of an emoji). One of them makes the PNG and
// Apply fail, and nobody can see them: they are dropped where text enters the design and where it is written.
// XML 不允许的字符（控制字符、半个 emoji）：看不见，却会让 PNG 和 Apply 失败，所以在进入设计和写出时去掉。
function xmlSafe(s) { return String(s == null ? "" : s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|\p{Cs}/gu, ""); }

// ---- ID / 唯一ID ----
// a number written as text, "12" or "12px"; anything else gives NaN / 文本形式的数字，其他内容返回 NaN
function numberOf(t) {
  return /^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(px)?\s*$/i.test(t) ? parseFloat(t) : NaN;
}
// Undo takes project.seq back, but a number given once is not given again within its origin (see newOrigin): a copied
// link would find another page under it. 撤销会让 project.seq 回退，但同一来源内用过的编号不再使用，否则复制的链接会指向别的页面
const issued = new Map();   // origin -> the last number given
function nextId(prefix) {
  project.seq = Math.max(project.seq || 0, issued.get(origin) || 0);
  // ids of a file written by hand may lie ahead / 手写文件里的编号可能在前方
  do project.seq++;
  while ((project.pages || []).some(p => p.id === prefix + project.seq || (p.elements || []).some(e => e.id === prefix + project.seq || e.groupId === prefix + project.seq) || (p.memos || []).some(m => m.id === prefix + project.seq)));
  issued.set(origin, project.seq);
  return prefix + project.seq;
}

