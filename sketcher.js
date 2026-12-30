"use strict";
// ====================================================================
// ui_prompted — shared sketch engine / 共享草图引擎
// Page-specific config (element types, presets, storage keys) comes from
// window.APP_CONFIG, defined inline by each host page BEFORE this script.
// 页面相关配置（元素类型、预设、存储键）由各宿主页在本脚本之前内联定义。
// ====================================================================
const CFG = window.APP_CONFIG;
const STORE_KEY = CFG.storeKey;
const STORE_KEY_LEGACY = CFG.storeKeyLegacy;  // pre-rename key; read once for migration (may be null)

// Element type registry / 元素类型注册表
// include is engine-built-in: it needs project access and drawShapes recursion.
// include 是引擎内置类型：需要访问 project 并递归 drawShapes。
// Types below are shared by all pages; a page shows them by listing them in its palette
// and may override them in CFG.types. 以下为各页共享类型，由各页 palette 决定是否显示。
const TYPES = Object.assign({
  include: { label: "📦 Include", title: "Embed another page as an element", w: 170, h: 130, text: "" },
  select: {
    label: "▾ Select", w: 200, h: 38, text: "Option", textPos: "ml",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 4);
      const s = 14, p = textXY(el, s);
      label(g, p.x, p.y, el.text || "Option", ink(el, "#444"), s, p.anchor);
      label(g, el.w - 12, el.h / 2 + 5, "▾", ink(el, "#8a8f99"), 14, "end");
    },
  },
  checkbox: {
    label: "☑ Checkbox", w: 160, h: 24, text: "Checkbox",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      const cy = el.h / 2;
      rect(g, 0, cy - 8, 16, 16, el.color, op, "#3a3d47", 3);
      label(g, 8, cy + 5, "✓", ink(el, "#2563eb"), 13, "middle", 700);
      label(g, 24, cy + 5, el.text || "Checkbox", "#1d2330", 14, "start");
    },
  },
  radio: {
    label: "◉ Radio", w: 160, h: 24, text: "Radio", fade: true,
    draw(g, el) {
      const cy = el.h / 2;
      circle(g, 8, cy, 8, el.color, "#3a3d47");
      circle(g, 8, cy, 4, ink(el, "#2563eb"), "none");
      label(g, 24, cy + 5, el.text || "Radio", "#1d2330", 14, "start");
    },
  },
  tabs: {
    label: "⊟ Tabs", title: "Tab strip; comma-separated labels, first one is active", w: 320, h: 44, text: "Tab 1,Tab 2,Tab 3",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 0, 0, el.w, el.h, el.color, op, "none", 0);
      line(g, 0, el.h, el.w, el.h, "#e2e5ea");
      const items = (el.text || "Tab").split(",").map(s => s.trim()).filter(Boolean);
      const tw = el.w / Math.max(1, items.length);
      items.forEach((it, i) => {
        label(g, (i + 0.5) * tw, el.h / 2 + 5, it, ink(el, i === 0 ? "#2563eb" : "#4a4f59"), 14, "middle", i === 0 ? 600 : 400);
        if (i === 0) rect(g, 0, el.h - 3, tw, 3, "#2563eb", op, "none", 0);
      });
    },
  },
  dialog: {
    label: "❐ Dialog", title: "Modal dialog", w: 320, h: 180, text: "Dialog title",
    place(el, W, H) { el.w = Math.min(el.w, W - 32); el.x = (W - el.w) / 2; el.y = Math.max(0, (H - el.h) / 2); },
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 3, 5, el.w, el.h, "#00000030", op, "none", 12);
      rect(g, 0, 0, el.w, el.h, el.color, op, "#c4c9d2", 12);
      label(g, 20, 34, el.text || "Dialog title", ink(el, "#1d2330"), 17, "start", 700);
      label(g, el.w - 18, 32, "✕", ink(el, "#8a8f99"), 14, "end");
      rect(g, 20, 54, el.w - 40, 8, "#e6e8ec", op, "none", 4);
      rect(g, 20, 72, (el.w - 40) * 0.6, 8, "#e6e8ec", op, "none", 4);
      rect(g, el.w - 184, el.h - 50, 76, 34, "#ffffff", op, "#c4c9d2", 6);
      label(g, el.w - 146, el.h - 28, "Cancel", "#4a4f59", 13, "middle");
      rect(g, el.w - 96, el.h - 50, 76, 34, "#2563eb", op, "none", 6);
      label(g, el.w - 58, el.h - 28, "OK", "#ffffff", 13, "middle", 600);
    },
  },
  toast: {
    label: "▬ Toast", title: "Toast / snackbar", w: 300, h: 44, text: "Saved", color: "#2b2f3a",
    place(el, W, H) { el.w = Math.min(el.w, W - 32); el.x = (W - el.w) / 2; el.y = Math.max(0, H - el.h - 80); },
    draw(g, el) {
      rect(g, 0, 0, el.w, el.h, el.color || "#2b2f3a", el.opacity != null ? el.opacity : 1, "none", 8);
      label(g, 16, el.h / 2 + 5, el.text || "Saved", "#ffffff", 14, "start");
    },
  },
}, CFG.types);

// States an element must handle besides its default look. An attribute, not separate elements.
// 元素除默认外还需实现的状态；作为属性而非独立元素。
const STATES = ["empty", "loading", "error", "disabled"];

// Canvas presets / 画面预设
const CANVAS_PRESETS = CFG.canvasPresets;

// target platforms (hint passed to AI) / 目标平台（提示给 AI）
const TARGETS = CFG.targets;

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

// ---- Persistence / 持久化 (localStorage) ----
const PREFS_KEY = CFG.prefsKey;
const PREFS_KEY_LEGACY = CFG.prefsKeyLegacy;  // pre-rename key; read once for migration (may be null)
let saveTimer = null;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }  // debounced
// Two tabs can hold the same sketch, and each saves the whole of it. So a tab writes only what it changed itself,
// and never over a version it has not seen: then the user chooses. true = nothing here is left unsaved.
// 两个标签页可能打开同一份草图，而保存是整份写入。所以没有改动的标签页不写；存储里若是本页没见过的版本，也不覆盖，由用户选择。
let storedRaw = null;      // what this tab last read or wrote / 本页最后读到或写入的内容
let savedDesign = null;    // designKey() at that moment
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  const changed = designKey() !== savedDesign;
  try {
    const now = localStorage.getItem(STORE_KEY), json = JSON.stringify(project);
    if (now !== null && now !== storedRaw && isOtherDesign(now)) { showOtherTab(); return !changed; }
    if (now !== null || changed) {         // not: an untouched sketch, or one that was deleted from the storage / 未动过的草图，或已从存储中删除的，不写
      if (now !== json) localStorage.setItem(STORE_KEY, json);
      storedRaw = json; savedDesign = designKey();
    }
    hideOtherTab();
    return true;
  } catch (e) { console.warn("save failed", e); return !changed; }
}
function load() {
  try {
    let raw = storedRaw = localStorage.getItem(STORE_KEY);
    if (!raw && STORE_KEY_LEGACY) raw = localStorage.getItem(STORE_KEY_LEGACY);
    if (raw) { project = JSON.parse(raw); newOrigin(); return true; }
  } catch (e) { console.warn("load failed", e); }
  return false;
}
// false for a version that differs only in the page that is open / 仅打开的页面不同时返回 false
function isOtherDesign(raw) {
  try { const p = JSON.parse(raw), d = JSON.stringify([p.target, p.pages]); return d !== savedDesign && d !== designKey(); } catch (e) { return true; }
}
function hideOtherTab() { const box = $("#otherTab"); if (box) box.remove(); }
function showOtherTab() {
  if ($("#otherTab")) return;
  const box = document.createElement("div"), msg = document.createElement("span");
  box.id = "otherTab"; box.setAttribute("role", "alert");
  msg.textContent = "This sketch was changed in another tab. Changes made here are not saved until you choose.";
  box.append(msg, ...[["Load that version", loadOtherTab], ["Keep this one", keepThisTab]].map(([text, act]) => {
    const b = document.createElement("button"); b.textContent = text; b.onclick = act; return b;
  }));
  document.body.appendChild(box);
}
// whichever is chosen, the other version is one undo away / 无论选哪个，另一个版本都可以用撤销找回
function loadOtherTab() {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw === null) { hideOtherTab(); return; }
  if (!settleCode()) return;
  try { importProject(JSON.parse(raw)); } catch (e) { toast("Could not load that version: " + e.message); return; }
  storedRaw = raw; savedDesign = designKey(); hideOtherTab();
  toast("Loaded — ⌘/Ctrl+Z brings back the version of this tab");
}
function keepThisTab() {
  const raw = localStorage.getItem(STORE_KEY);
  try { if (raw !== null && Array.isArray(JSON.parse(raw).pages)) { undoStack.push(raw); redoStack.length = 0; } } catch (e) { /* not a sketch / 不是草图 */ }
  storedRaw = raw; savedDesign = null;
  if (saveNow()) toast("Kept — ⌘/Ctrl+Z shows the version of the other tab");
}
window.addEventListener("storage", (e) => {
  if (e.key === STORE_KEY && e.newValue !== null && e.newValue !== storedRaw && isOtherDesign(e.newValue)) showOtherTab();
});
// read the saved sketch, or start an empty one / 读取已保存的草图，或新建
function boot() {
  if (!load()) freshProject();
  if (!project.pages || !project.pages.length) freshProject();
  repairIds(project);           // a file taken in by an older version / 旧版本导入的文件
  migrate();
  if (storedRaw !== null || !(STORE_KEY_LEGACY && localStorage.getItem(STORE_KEY_LEGACY))) savedDesign = designKey();   // else: old key, to be saved under the new one / 旧键的数据需写入新键
}
// ---- UI preferences (separate from the project) / 界面偏好（与项目分开） ----
function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      snapGrid, zoom, zoomFit, memoVisible,
      collapsed: document.body.classList.contains("tb-collapsed"),
    }));
  } catch (e) {}
}
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || (PREFS_KEY_LEGACY && localStorage.getItem(PREFS_KEY_LEGACY)) || "{}");
    if (typeof p.snapGrid === "boolean") snapGrid = p.snapGrid;
    if (typeof p.memoVisible === "boolean") memoVisible = p.memoVisible;
    if (typeof p.zoomFit === "boolean") zoomFit = p.zoomFit;
    if (typeof p.zoom === "number") zoom = p.zoom;
    if (p.collapsed) document.body.classList.add("tb-collapsed");
  } catch (e) {}
}
// save what is pending; the browser asks before closing only if something would be lost: a change that is not saved, or code
// edits that are not applied / 退出前落盘；只有会丢失内容（未保存的改动、未应用的代码编辑）时才让浏览器询问
window.addEventListener("beforeunload", (e) => { if (!saveNow() || codeDirty) { e.preventDefault(); e.returnValue = "x"; } });

// ---- Undo / Redo history / 撤销·重做历史 ----
const undoStack = [], redoStack = [];
const HMAX = 100;
// Page ids mean the same page only within one origin: Apply, Import and loading number the pages anew, Undo goes back.
// Each kept state remembers its origin. 页面编号只在同一来源内指同一页面：Apply、导入、加载会重新编号，撤销则回到原来的编号
let origin = 1, origins = 1;
const originOf = new Map();
function newOrigin() { origin = ++origins; }
function stateNow() {
  const json = JSON.stringify(project);
  if (originOf.size > 4 * HMAX) for (const k of [...originOf.keys()]) if (!undoStack.includes(k) && !redoStack.includes(k)) originOf.delete(k);
  originOf.set(json, origin);
  return json;
}
// capture the current state BEFORE a mutating action / 在改动前快照
function snapshot() {
  undoStack.push(stateNow());
  if (undoStack.length > HMAX) undoStack.shift();
  redoStack.length = 0;
}
function restoreState(json) {
  project = JSON.parse(json);
  if (originOf.has(json)) origin = originOf.get(json); else newOrigin();
  migrate();
  if (!project.pages.some(p => p.id === project.activePageId)) project.activePageId = project.pages[0].id;
  clearSel();
  render();
}
function undo() {
  if (canRestoreCode()) { restoreCode(); return; }
  if (!undoStack.length) { toast("Nothing to undo"); return; }
  redoStack.push(stateNow());
  restoreState(undoStack.pop());
}
function redo() {
  if (!redoStack.length) { toast("Nothing to redo"); return; }
  undoStack.push(stateNow());
  restoreState(redoStack.pop());
}
function activePage() {
  return project.pages.find(p => p.id === project.activePageId) || project.pages[0];
}
// active canvas size / 当前画面尺寸
function cw() { const p = activePage(); return (p && p.canvasW) || CFG.defaultCanvas.w; }
function ch() { const p = activePage(); return (p && p.canvasH) || CFG.defaultCanvas.h; }

// ---- Init / 初始化 ----
function freshProject() {
  project = { pages: [], activePageId: null, seq: 0 };
  newOrigin();
  const p = createPage("Home");
  p.isHome = true;
  project.activePageId = p.id;
}
function createPage(name) {
  const p = {
    id: nextId("p"),
    name: name || ("Page " + (project.pages.length + 1)),
    isHome: false, elements: [], memos: [],
    canvasW: CFG.defaultCanvas.w, canvasH: CFG.defaultCanvas.h,
  };
  project.pages.push(p);
  return p;
}
// ---- semantic names / 语义名 ----
// Every element has a name that is unique within its page, so an AI can refer to it.
// 每个元素都有页内唯一的语义名，便于 AI 指代。
function cleanName(v) { return String(v == null ? "" : v).trim().replace(/[<>&"'`]/g, "").replace(/\s+/g, "-"); }
function uniqueName(used, want) {
  if (!used.has(want)) return want;
  const base = want.replace(/-\d+$/, "");
  let n = 2;
  while (used.has(base + "-" + n)) n++;
  return base + "-" + n;
}
function usedNames(page, except) { return new Set(page.elements.filter(e => e !== except).map(e => e.name)); }
function newName(page, type) { return uniqueName(usedNames(page), type + "-1"); }
// give missing names, resolve duplicates (first one keeps its name) / 补全并去重
function ensureNames(page) {
  const used = new Set();
  const missing = [];
  (page.elements || []).forEach(e => {
    e.name = cleanName(e.name);
    if (!e.name || used.has(e.name)) { missing.push(e); return; }
    used.add(e.name);
  });
  missing.forEach(e => { e.name = uniqueName(used, e.name || e.type + "-1"); used.add(e.name); });
}

// "Page n" that no page has yet; links go by name, so two pages must not share one / 未被占用的 "Page n"（链接按页名解析，不能重名）
function freePageName(pages, n) {
  while (pages.some(q => q.name === "Page " + n)) n++;
  return "Page " + n;
}

// links, includes and the Markdown go by page name, so no two pages may share one: the first keeps it
// 链接、include 与 Markdown 都按页名解析，页名不能重复：第一个保留原名
function uniquePageTitle(pages, want) {
  let name = want, n = 2;
  while (pages.some(q => q.name === name)) name = `${want} (${n++})`;
  return name;
}

// fill defaults for old data / 兼容旧数据
function migrate() {
  if (!project.pages) return;
  if (!project.target) project.target = CFG.defaultTarget;
  project.pages.forEach((p, i) => {
    if (!p.canvasW) p.canvasW = CFG.defaultCanvas.w;
    if (!p.canvasH) p.canvasH = CFG.defaultCanvas.h;
    if (!p.memos) p.memos = [];
    p.name = xmlSafe(p.name);
    if (!p.name.trim()) p.name = freePageName(project.pages, i + 1);   // the Markdown needs a heading / Markdown 需要标题
    p.memos.forEach(m => { m.text = xmlSafe(m.text); });
    // no color in old data: it is drawn in the default of its type, so the exports must say that one
    // 旧数据没有颜色时按类型默认色绘制，导出也要写同一颜色
    (p.elements || []).forEach(e => { if (!e.color && (TYPES[e.type] || {}).color) e.color = TYPES[e.type].color; });
    (p.elements || []).forEach(e => { e.text = xmlSafe(e.text); e.note = xmlSafe(e.note); if (e.ref === undefined) e.ref = null; if (e.groupId === undefined) e.groupId = null; if (e.textPos === undefined) e.textPos = null; e.constraint = e.constraint === "fixed" ? "fixed" : "flexible"; e.states = STATES.filter(st => (Array.isArray(e.states) ? e.states : []).includes(st)); });
    ensureNames(p);
  });
  project.pages.forEach((p, i, all) => { if (all.findIndex(q => q.name === p.name) < i) p.name = uniquePageTitle(all, p.name); });
}

// ====================================================================
// Rendering / 渲染
// ====================================================================
function render() {
  renderPageList();
  renderCanvas();
  renderProps();
  syncCanvasControls();
  syncStyleControls();
  // the Code view shows the design: refresh it, or a later Apply would bring the old design back
  // Code 视图要跟着设计更新，否则之后 Apply 会把旧设计写回来；有未应用的编辑时不覆盖
  if (mode === "code" && !codeDirty) renderCode();
  save();
}

// reflect the selected element's color/opacity in the toolbar Style controls
// 让工具栏样式控件反映当前选中元素的颜色/透明度
function syncStyleControls() {
  const sel = selection.kind === "el" ? primarySel() : null;
  if (sel) {
    $("#fillColor").value = sel.color || "#ffffff";
    $("#opacity").value = sel.opacity != null ? sel.opacity : 1;
  }
}

// apply a Style control to the current selection live (WYSIWYG) and keep as default
// 把样式控件实时应用到选中元素（所见即所得），同时作为新元素默认值
function applyStyleToSelection(key, val) {
  if (mode === "code") return;   // nothing is seen as selected there, and the code would not show the change / Code 视图里看不到选中，也不会反映改动
  if (selection.kind === "el" && selection.ids.length) {
    flushEditSnap();   // push pre-edit state on first change of this focus session
    selObjs().forEach(o => o[key] = val);
    renderCanvas(); renderProps(); save();
  }
}
$("#fillColor").addEventListener("input", (e) => applyStyleToSelection("color", e.target.value));
$("#opacity").addEventListener("input", (e) => applyStyleToSelection("opacity", parseFloat(e.target.value)));
// capture pre-edit state on focus; flushed only if an actual change happens / 聚焦记前态，改动才入栈
["#fillColor", "#opacity"].forEach(s => $(s).addEventListener("focus", () => {
  if (selection.kind === "el" && selection.ids.length) editSnap = JSON.stringify(project);
}));

function syncCanvasControls() {
  const p = activePage();
  $("#canvasW").value = p.canvasW;
  $("#canvasH").value = p.canvasH;
  const preset = CANVAS_PRESETS.findIndex(x => x.w === p.canvasW && x.h === p.canvasH);
  $("#canvasPreset").value = preset >= 0 ? String(preset) : "custom";
}

let renamingPageId = null;   // page being renamed inline / 正在内联重命名的页面

function renderPageList() {
  const list = $("#pageList");
  list.innerHTML = "";
  project.pages.forEach(p => {
    const div = document.createElement("div");
    div.className = "page-item" + (p.id === project.activePageId ? " active" : "");
    div.appendChild(makeSpan("home-dot", p.isHome ? "★" : ""));
    if (renamingPageId === p.id) {
      const inp = document.createElement("input");
      inp.type = "text"; inp.value = p.name; inp.className = "page-rename";
      const commit = (keep) => {
        renamingPageId = null;
        const v = inp.value.trim();
        if (keep && v && v !== p.name) {
          snapshot(); p.name = uniquePageTitle(project.pages.filter(q => q !== p), v);
          if (p.name !== v) toast(`"${v}" is taken — named "${p.name}"`);
        }
        render();
      };
      inp.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === "Enter") commit(true); else if (ev.key === "Escape") commit(false); };
      inp.onblur = () => commit(true);
      div.appendChild(inp);
      setTimeout(() => { inp.focus(); inp.select(); }, 0);
    } else {
      const name = makeSpan("name", p.name);
      name.onclick = () => { project.activePageId = p.id; clearSel(); render(); };
      div.appendChild(name);
      div.querySelector(".home-dot").onclick = () => { project.activePageId = p.id; clearSel(); render(); };
      const menu = makeSpan("pgmenu", "⋯"); menu.title = "Menu";
      menu.onclick = (e) => { e.stopPropagation(); const r = menu.getBoundingClientRect(); openPageMenu(p, r.left, r.bottom + 4); };
      div.appendChild(menu);
    }
    list.appendChild(div);
  });
}
function makeSpan(cls, text) { const s = document.createElement("span"); s.className = cls; s.textContent = text; return s; }

function openPageMenu(p, x, y) {
  openPopmenu(x, y, [
    { label: "✎ Rename", action: () => { if (!(p = settledPage(p))) return; renamingPageId = p.id; render(); } },
    { label: "⧉ Duplicate", action: () => duplicatePage(p) },
    { label: "★ Set as Home", disabled: p.isHome, action: () => {
        if (!(p = settledPage(p))) return;
        snapshot(); project.pages.forEach(x => x.isHome = false); p.isHome = true; render();
      } },
    { sep: true },
    { label: "🗑 Delete", danger: true, disabled: project.pages.length === 1, action: () => deletePage(p) },
  ]);
}
function duplicatePage(p) {
  if (!(p = settledPage(p))) return;
  snapshot();
  const np = JSON.parse(JSON.stringify(p));
  np.id = nextId("p"); np.isHome = false;
  // unique name via a short time-based hash; strip a previous "(hash)" so repeated
  // duplicates don't accumulate. Avoids "X copy" collisions on multiple duplicates.
  // 用复制时刻短 hash 保证唯一；去掉旧的"(hash)"避免叠加，规避多次复制重名。
  const base = p.name.replace(/\s*\([0-9a-z]{4}\)\s*$/i, "");
  np.name = uniquePageTitle(project.pages, `${base} (${Date.now().toString(36).slice(-4)})`);
  const gmap = {};
  (np.elements || []).forEach(e => {
    e.id = nextId("e");
    if (e.groupId) { if (!gmap[e.groupId]) gmap[e.groupId] = nextId("g"); e.groupId = gmap[e.groupId]; }
  });
  (np.memos || []).forEach(m => m.id = nextId("m"));
  project.pages.splice(project.pages.indexOf(p) + 1, 0, np);
  project.activePageId = np.id; clearSel(); render();
  toast("Page duplicated");
}
function deletePage(p) {
  if (!(p = settledPage(p)) || project.pages.length === 1) return;
  snapshot();
  project.pages = project.pages.filter(x => x.id !== p.id);
  project.pages.forEach(pg => pg.elements.forEach(el => {   // clear links / includes pointing here
    if (el.linkTo === p.id) el.linkTo = null;
    if (el.ref === p.id) el.ref = null;
  }));
  if (project.activePageId === p.id) project.activePageId = project.pages[0].id;
  if (!project.pages.some(x => x.isHome)) project.pages[0].isHome = true;
  render();
  toast("Page deleted — ⌘/Ctrl+Z to undo");
}

// ---- lightweight popup menu (non-blocking) / 轻量弹出菜单（不打断） ----
let popmenuEl = null;
function closePopmenu() {
  if (!popmenuEl) return;
  popmenuEl.remove(); popmenuEl = null;
  document.removeEventListener("pointerdown", onPopOutside, true);
}
function onPopOutside(e) { if (popmenuEl && !popmenuEl.contains(e.target)) closePopmenu(); }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePopmenu(); });
function openPopmenu(x, y, items) {
  closePopmenu();
  const m = document.createElement("div");
  m.className = "popmenu";
  items.forEach(it => {
    if (it.sep) { const s = document.createElement("div"); s.className = "sep"; m.appendChild(s); return; }
    const b = document.createElement("button");
    b.textContent = it.label;
    if (it.danger) b.className = "danger";
    if (it.disabled) b.disabled = true;
    else b.onclick = () => { closePopmenu(); it.action(); };
    m.appendChild(b);
  });
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, window.innerWidth - r.width - 8) + "px";
  m.style.top = Math.min(y, window.innerHeight - r.height - 8) + "px";
  popmenuEl = m;
  setTimeout(() => document.addEventListener("pointerdown", onPopOutside, true), 0);
}

function renderCanvas() {
  const page = activePage();
  const W = cw(), H = ch();
  canvas.setAttribute("viewBox", `0 0 ${W} ${H}`);
  applyZoom();   // sets width/height from zoom / 按缩放设置宽高

  elLayer.innerHTML = "";
  memoLayer.innerHTML = "";
  overlay.innerHTML = "";

  page.elements.forEach(el => elLayer.appendChild(buildElement(el)));
  memoLayer.style.display = memoVisible ? "" : "none";
  page.memos.forEach(m => memoLayer.appendChild(buildMemo(m)));

  // empty-canvas hint / 空画布提示
  if (!page.elements.length && !page.memos.length && mode === "visual") {
    label(overlay, W / 2, H / 2, "Drag an element here", "#c4c9d2", 16, "middle");
  }

  if (selection.ids.length && mode !== "preview") {
    const objs = selObjs();
    const single = objs.length === 1;
    objs.forEach(o => drawSelection(o.x, o.y, o.w || 200, o.h || 80, single));
  }
}

// build a top-level (interactive) element / 构建可交互的顶层元素
function buildElement(el) {
  const g = document.createElementNS(SVGNS, "g");
  g.setAttribute("class", "el" + (mode === "preview" && el.linkTo ? " preview-link" : ""));
  g.setAttribute("transform", `translate(${el.x},${el.y})`);
  g.dataset.id = el.id;
  g.dataset.kind = "el";
  drawShapes(g, el, 0);

  // note badge / 注释标记
  if (el.note && el.note.trim()) {
    const n = document.createElementNS(SVGNS, "text");
    n.setAttribute("x", 5); n.setAttribute("y", 15);
    n.setAttribute("font-size", "12"); n.setAttribute("fill", "#caa53a");
    n.textContent = "📝";
    const ttl = document.createElementNS(SVGNS, "title");
    ttl.textContent = el.note; n.appendChild(ttl);
    g.appendChild(n);
  }
  // fixed badge / 固定约束标记
  if (el.constraint === "fixed") label(g, el.note && el.note.trim() ? 20 : 5, 15, "📌", "#c2410c", 11);
  // states badge / 状态标记
  if (el.states && el.states.length) {
    const txt = el.states.join(" · "), bw = txt.length * 5.6 + 12;
    const b = document.createElementNS(SVGNS, "g");
    b.setAttribute("transform", `translate(${Math.max(el.w - bw, -el.x)},${el.h - 6})`);
    b.setAttribute("pointer-events", "none");
    rect(b, 0, 0, bw, 14, "#7c5cd6", 0.92, "none", 7);
    label(b, bw / 2, 10.5, txt, "#ffffff", 9.5, "middle", 600);
    g.appendChild(b);
  }
  // link badge / 链接标记
  if (el.linkTo) {
    const t = document.createElementNS(SVGNS, "text");
    t.setAttribute("x", el.w - 6); t.setAttribute("y", 16);
    t.setAttribute("text-anchor", "end"); t.setAttribute("font-size", "12");
    t.setAttribute("fill", "#5b9dff"); t.textContent = "🔗";
    g.appendChild(t);
  }
  return g;
}

// resolve {x, y, anchor} for an element's text given its 9-anchor position
// (default position per type comes from TYPES[type].textPos)
// 依据 9 宫格位置算出文本的 {x, y, anchor}（各类型默认位置取自 TYPES[type].textPos）
function textXY(el, size) {
  const pos = el.textPos || (TYPES[el.type] || {}).textPos || "mc";
  const row = pos[0], col = pos[1], pad = 10;
  let x, anchor;
  if (col === "l") { x = pad; anchor = "start"; }
  else if (col === "r") { x = el.w - pad; anchor = "end"; }
  else { x = el.w / 2; anchor = "middle"; }
  let y;
  if (row === "t") y = size + 6;
  else if (row === "b") y = el.h - 8;
  else y = el.h / 2 + size * 0.35;
  return { x, y, anchor };
}

// draw the shapes for an element into a group (local coords, no events)
// Per-type drawing lives in TYPES[type].draw (from APP_CONFIG); include stays
// engine-built-in because it reads project and recurses.
// 把元素的形状画进一个分组（局部坐标，无事件）。各类型绘制在 TYPES[type].draw；
// include 内置于引擎（需访问 project 并递归）。depth 用于限制 include 递归。
function drawShapes(g, el, depth) {
  if (el.type === "include") {
    const op = el.opacity != null ? el.opacity : 1;
    rect(g, 0, 0, el.w, el.h, "#eef2ff", op, "#5b9dff", 8);
    const ref = el.ref ? project.pages.find(p => p.id === el.ref) : null;
    label(g, 6, 14, "📦 " + (ref ? ref.name : "(no page)"), "#3a6dd0", 11, "start", 600);
    if (ref && depth < 1) {
      // scaled snapshot of the referenced page / 引用页面的缩放快照
      const pad = 4, top = 18;
      const sc = Math.min((el.w - pad * 2) / (ref.canvasW || CFG.defaultCanvas.w), (el.h - top - pad) / (ref.canvasH || CFG.defaultCanvas.h));
      const inner = document.createElementNS(SVGNS, "g");
      inner.setAttribute("transform", `translate(${pad},${top}) scale(${sc})`);
      inner.setAttribute("pointer-events", "none");
      const bg = document.createElementNS(SVGNS, "rect");
      bg.setAttribute("width", ref.canvasW || CFG.defaultCanvas.w); bg.setAttribute("height", ref.canvasH || CFG.defaultCanvas.h);
      bg.setAttribute("fill", "#fafafa"); inner.appendChild(bg);
      (ref.elements || []).forEach(ce => {
        const cg = document.createElementNS(SVGNS, "g");
        cg.setAttribute("transform", `translate(${ce.x},${ce.y})`);
        drawShapes(cg, ce, depth + 1); // depth+1 → nested includes won't expand
        inner.appendChild(cg);
      });
      g.appendChild(inner);
    } else if (ref) {
      label(g, el.w / 2, el.h / 2 + 10, "(nested)", "#9aa0ad", 10, "middle");
    }
    return;
  }
  const t = TYPES[el.type];
  if (t && t.draw) {
    // types without a box of their own fade as a whole / 没有底框的类型整体变淡
    if (t.fade && el.opacity != null && el.opacity !== 1) g.setAttribute("opacity", el.opacity);
    t.draw(g, el);
  } else {
    // unknown type (e.g. md from another platform pasted into Code view) / 未知类型兜底
    const op = el.opacity != null ? el.opacity : 1;
    rect(g, 0, 0, el.w, el.h, colorChosen(el) ? el.color : "#f0f0f0", op, "#c4c9d2", 4);
    label(g, 6, 16, "? " + el.type, ink(el, "#8a8f99"), 11, "start");
  }
}

function buildMemo(m) {
  const g = document.createElementNS(SVGNS, "g");
  g.setAttribute("class", "memo-card");
  g.setAttribute("transform", `translate(${m.x},${m.y})`);
  g.dataset.id = m.id; g.dataset.kind = "memo";
  const w = m.w || 180, h = m.h || 70;
  rect(g, 0, 0, w, h, "#fff4c2", 0.96, "#d9b94a", 6);
  const corner = document.createElementNS(SVGNS, "path");
  corner.setAttribute("d", `M${w-14},0 L${w},14 L${w-14},14 Z`);
  corner.setAttribute("fill", "#e0c45a");
  g.appendChild(corner);
  wrapText(g, 8, 18, m.text || "vibe...", w - 14, 13, "#5b4d12");
  return g;
}

// color for a text drawn on the element's own fill: the usual color, or white where white is easier to read
// (a dark fill). The fill is taken as painted over white, like everywhere else.
// 画在元素自身底色上的文字颜色：默认用 color；底色较深、白色更易读时用白色。半透明底按白底计算。
function ink(el, color) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(el.color || "");
  if (!m) return color;
  const op = el.opacity != null ? el.opacity : 1;
  const lum = (hex, a) => {        // relative luminance (WCAG) / 相对亮度
    const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
    const [r, g, b] = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) * a + 255 * (1 - a)) / 255)
      .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const fill = lum(m[0], op), own = lum(color, 1);
  return 1.05 / fill > Math.max(fill, own) / Math.min(fill, own) ? "#ffffff" : color;
}

// ---- SVG helpers / SVG 辅助 ----
function rect(parent, x, y, w, h, fill, op, stroke, r) {
  const e = document.createElementNS(SVGNS, "rect");
  e.setAttribute("x", x); e.setAttribute("y", y);
  e.setAttribute("width", w); e.setAttribute("height", h);
  e.setAttribute("rx", r || 0);
  e.setAttribute("fill", fill || "#ffffff");
  e.setAttribute("fill-opacity", op != null ? op : 1);
  e.setAttribute("stroke", stroke || "#3a3d47");
  e.setAttribute("stroke-width", "1.5");
  parent.appendChild(e);
}
function label(parent, x, y, txt, fill, size, anchor, weight) {
  const e = document.createElementNS(SVGNS, "text");
  e.setAttribute("x", x); e.setAttribute("y", y);
  e.setAttribute("fill", fill); e.setAttribute("font-size", size || 13);
  e.setAttribute("text-anchor", anchor || "start");
  if (weight) e.setAttribute("font-weight", weight);
  e.setAttribute("font-family", "sans-serif");
  e.textContent = txt;
  parent.appendChild(e);
}
function line(parent, x1, y1, x2, y2, color) {
  const e = document.createElementNS(SVGNS, "line");
  e.setAttribute("x1", x1); e.setAttribute("y1", y1);
  e.setAttribute("x2", x2); e.setAttribute("y2", y2);
  e.setAttribute("stroke", color); e.setAttribute("stroke-width", "1");
  parent.appendChild(e);
}
function circle(parent, cx, cy, r, fill, stroke) {
  const e = document.createElementNS(SVGNS, "circle");
  e.setAttribute("cx", cx); e.setAttribute("cy", cy); e.setAttribute("r", r);
  e.setAttribute("fill", fill || "#fff");
  if (stroke && stroke !== "none") { e.setAttribute("stroke", stroke); e.setAttribute("stroke-width", "1.5"); }
  parent.appendChild(e);
}
function wrapText(parent, x, y, txt, maxW, size, fill) {
  const words = String(txt).split(/\s+/);
  const charW = size * 0.6;
  const perLine = Math.max(1, Math.floor(maxW / charW));
  let line = "", ly = y, lines = 0;
  const flush = () => {
    const t = document.createElementNS(SVGNS, "text");
    t.setAttribute("x", x); t.setAttribute("y", ly);
    t.setAttribute("font-size", size); t.setAttribute("fill", fill);
    t.setAttribute("font-family", "sans-serif");
    t.textContent = line;
    parent.appendChild(t); ly += size + 3; lines++;
  };
  for (const w of words) {
    if ((line + " " + w).trim().length > perLine && line) { flush(); line = w; }
    else { line = (line + " " + w).trim(); }
    if (lines >= 4) break;
  }
  if (line && lines < 5) flush();
}

function drawSelection(x, y, w, h, withHandle) {
  const o = document.createElementNS(SVGNS, "rect");
  o.setAttribute("class", "sel-outline");
  o.setAttribute("x", x - 2); o.setAttribute("y", y - 2);
  o.setAttribute("width", w + 4); o.setAttribute("height", h + 4);
  overlay.appendChild(o);
  if (withHandle) {  // resize handle only for a single selection / 单选时才显示缩放手柄
    const hd = document.createElementNS(SVGNS, "rect");
    hd.setAttribute("class", "resize-handle");
    hd.setAttribute("x", x + w - 5); hd.setAttribute("y", y + h - 5);
    hd.setAttribute("width", 12); hd.setAttribute("height", 12);
    hd.setAttribute("rx", 2);
    hd.dataset.handle = "resize";
    overlay.appendChild(hd);
  }
}

// rubber-band selection rectangle / 框选矩形
function drawBand(x, y, w, h) {
  const b = document.createElementNS(SVGNS, "rect");
  b.setAttribute("x", x); b.setAttribute("y", y);
  b.setAttribute("width", w); b.setAttribute("height", h);
  b.setAttribute("fill", "rgba(91,157,255,0.12)");
  b.setAttribute("stroke", "#5b9dff"); b.setAttribute("stroke-width", "1");
  b.setAttribute("stroke-dasharray", "3 2"); b.setAttribute("pointer-events", "none");
  overlay.appendChild(b);
}

// ====================================================================
// Properties panel / 属性面板
// ====================================================================
function renderProps() {
  const body = $("#propBody");
  const objs = selObjs();

  if (!objs.length) { renderCanvasProps(body); return; }

  // ---- multi-selection / 复数选择 ----
  if (selection.kind === "el" && objs.length > 1) {
    renderMultiProps(body, objs);
    return;
  }

  const obj = objs[0];

  if (selection.kind === "memo") {
    body.innerHTML =
      `<div class="field"><label>Vibe Memo (note for AI)</label>` +
      `<textarea id="pMemoText">${escapeHtml(obj.text || "")}</textarea></div>` +
      `<button class="btn-danger" id="pDelete">Delete</button>`;
    $("#pMemoText").oninput = (e) => { obj.text = e.target.value; renderCanvas(); save(); };
    $("#pDelete").onclick = deleteSelected;
    return;
  }

  // ---- element / 元素 ----
  const otherPages = project.pages.filter(p => p.id !== activePage().id);
  const pageOpts = (selId) => otherPages
    .map(p => `<option value="${p.id}" ${selId === p.id ? "selected" : ""}>${escapeHtml(p.name)}</option>`).join("");

  let html = `<div class="field"><label>Type</label><div>${obj.type}</div></div>` +
    `<div class="field"><label>Name (unique in page, for AI)</label><input type="text" id="pName" value="${escapeHtml(obj.name || "")}"></div>`;

  if (obj.type === "include") {
    html += `<div class="field"><label>📦 Embed page</label>` +
      `<select id="pRef"><option value="">— Select —</option>${pageOpts(obj.ref)}</select></div>` +
      `<button class="tool" id="pFlatten" style="width:100%;margin-bottom:12px">🧩 Flatten to elements</button>`;
  } else {
    html += `<div class="field"><label>Text (double-click element to edit)</label>${/\n/.test(obj.text || "") ? `<textarea id="pText" rows="4">\n${escapeHtml(obj.text)}</textarea>` : `<input type="text" id="pText" value="${escapeHtml(obj.text || "")}">`}</div>`;
    if ((TYPES[obj.type] || {}).posPicker) {
      const cur = obj.textPos || TYPES[obj.type].textPos || "mc";
      const TPOS = ["tl","tc","tr","ml","mc","mr","bl","bc","br"];
      const GLYPH = { tl:"↖", tc:"↑", tr:"↗", ml:"←", mc:"•", mr:"→", bl:"↙", bc:"↓", br:"↘" };
      html += `<div class="field"><label>Text position</label><div class="pos-grid">` +
        TPOS.map(p => `<button data-pos="${p}" class="tool ${p === cur ? "active" : ""}">${GLYPH[p]}</button>`).join("") +
        `</div></div>`;
    }
    html += `<div class="field row"><div><label>Color</label><input type="color" id="pColor" value="${obj.color || "#ffffff"}"></div>` +
      `<div style="flex:1"><label>Opacity</label><input type="range" id="pOp" min="0" max="1" step="0.05" value="${obj.opacity != null ? obj.opacity : 1}"></div></div>`;
  }

  html += `<div class="field"><label>Constraint (for AI)</label><select id="pConstraint">` +
    `<option value="flexible">Flexible — free to improve</option>` +
    `<option value="fixed" ${obj.constraint === "fixed" ? "selected" : ""}>📌 Fixed — must follow</option></select></div>`;
  if (obj.type !== "include") {
    html += `<div class="field"><label>States to implement (besides default)</label><div class="state-grid">` +
      STATES.map(st => `<label><input type="checkbox" data-state="${st}" ${(obj.states || []).includes(st) ? "checked" : ""}> ${st}</label>`).join("") +
      `</div></div>`;
  }
  html += `<div class="field"><label>📝 Note (description for AI)</label>` +
    `<textarea id="pNote" placeholder="${CFG.notePlaceholder || "e.g. main login button, validates email on tap…"}">${escapeHtml(obj.note || "")}</textarea></div>` +
    `<div class="field row">` +
    `<div><label>W</label><input type="text" id="pW" value="${Math.round(obj.w)}"></div>` +
    `<div><label>H</label><input type="text" id="pH" value="${Math.round(obj.h)}"></div>` +
    `<div><label>X</label><input type="text" id="pX" value="${Math.round(obj.x)}"></div>` +
    `<div><label>Y</label><input type="text" id="pY" value="${Math.round(obj.y)}"></div></div>`;

  if (obj.type !== "include") {
    html += `<div class="field"><label>🔗 Link to page</label>` +
      `<select id="pLink"><option value="">— None —</option>${pageOpts(obj.linkTo)}</select></div>`;
  }
  html += zOrderHTML();
  if (obj.groupId) html += `<button class="tool" id="pUngroup1" style="width:100%;margin-bottom:8px">⊟ Ungroup</button>`;
  html += `<button class="btn-danger" id="pDelete">Delete</button>`;
  body.innerHTML = html;
  bindZOrder(body);

  if (obj.groupId && $("#pUngroup1")) $("#pUngroup1").onclick = () => {
    snapshot();
    const gid = obj.groupId;
    activePage().elements.forEach(e => { if (e.groupId === gid) e.groupId = null; });
    render(); toast("Ungrouped");
  };

  if (obj.type === "include") {
    $("#pRef").onchange = (e) => {
      const v = e.target.value;
      if (v && wouldRecurse(obj, v)) { toast("Would create a cycle"); e.target.value = obj.ref || ""; return; }
      obj.ref = v || null; renderCanvas(); save();
    };
    $("#pFlatten").onclick = () => flattenInclude(obj);
  } else {
    $("#pText").oninput = (e) => { obj.text = e.target.value; renderCanvas(); save(); };
    $("#pColor").oninput = (e) => { obj.color = e.target.value; renderCanvas(); save(); };
    $("#pOp").oninput = (e) => { obj.opacity = parseFloat(e.target.value); renderCanvas(); save(); };
    $("#pLink").onchange = (e) => { obj.linkTo = e.target.value || null; renderCanvas(); save(); };
    body.querySelectorAll(".pos-grid [data-pos]").forEach(b => b.onclick = () => {
      snapshot(); obj.textPos = b.dataset.pos; save(); renderCanvas(); renderProps();
    });
  }
  $("#pName").onchange = (e) => {
    const want = cleanName(e.target.value) || obj.type + "-1";
    obj.name = uniqueName(usedNames(activePage(), obj), want);
    if (obj.name !== e.target.value) { if (obj.name !== want) toast("Name in use — renamed to " + obj.name); e.target.value = obj.name; }
    save();
  };
  $("#pConstraint").onchange = (e) => { obj.constraint = e.target.value; renderCanvas(); save(); };
  body.querySelectorAll("[data-state]").forEach(c => c.onchange = () => {
    obj.states = STATES.filter(st => body.querySelector(`[data-state="${st}"]`).checked);
    renderCanvas(); save();
  });
  $("#pNote").oninput = (e) => { obj.note = e.target.value; renderCanvas(); save(); };
  ["W","H","X","Y"].forEach(k => {
    $("#p" + k).onchange = (e) => {
      const v = numberOf(e.target.value);
      if (Number.isFinite(v)) { e.target.value = v; obj[k.toLowerCase()] = v; renderCanvas(); save(); }
      else e.target.value = obj[k.toLowerCase()];      // not a number: keep and show the old one / 不是数字：保留并显示原值
    };
  });
  $("#pDelete").onclick = deleteSelected;
}

// multi-selection panel / 复数选择面板
function renderMultiProps(body, objs) {
  const groupIds = new Set(objs.map(o => o.groupId).filter(Boolean));
  const allSameGroup = groupIds.size === 1 && objs.every(o => o.groupId) &&
    activePage().elements.filter(e => e.groupId === [...groupIds][0]).length === objs.length;
  const anyGrouped = groupIds.size > 0;
  body.innerHTML =
    `<div class="field"><label>Selected</label><div>${objs.length} elements</div></div>` +
    `<button class="tool primary" id="pGroup" style="width:100%;margin-bottom:8px">⊞ Group</button>` +
    (anyGrouped ? `<button class="tool" id="pUngroup" style="width:100%;margin-bottom:8px">⊟ Ungroup</button>` : "") +
    `<div class="field row" style="margin-top:8px"><label style="margin:0">Align</label></div>` +
    `<div class="row" style="flex-wrap:wrap;gap:4px;margin-bottom:12px">` +
    `<button class="tool" data-align="left" title="Left">⇤</button>` +
    `<button class="tool" data-align="hcenter" title="Center H">⇔</button>` +
    `<button class="tool" data-align="right" title="Right">⇥</button>` +
    `<button class="tool" data-align="top" title="Top">⤒</button>` +
    `<button class="tool" data-align="vcenter" title="Center V">⇕</button>` +
    `<button class="tool" data-align="bottom" title="Bottom">⤓</button></div>` +
    `<div class="field row" style="margin-top:4px"><label style="margin:0">Distribute (3+)</label></div>` +
    `<div class="row" style="gap:4px;margin-bottom:12px">` +
    `<button class="tool" data-dist="h">↔ Horizontal</button>` +
    `<button class="tool" data-dist="v">↕ Vertical</button></div>` +
    zOrderHTML() +
    `<button class="btn-danger" id="pDelete">Delete all</button>`;
  if (allSameGroup) { const u = $("#pUngroup"); if (u) u.textContent = "⊟ Ungroup"; }
  $("#pGroup").onclick = groupSelection;
  if ($("#pUngroup")) $("#pUngroup").onclick = ungroupSelection;
  body.querySelectorAll("[data-align]").forEach(b => b.onclick = () => alignSelection(b.dataset.align));
  body.querySelectorAll("[data-dist]").forEach(b => b.onclick = () => distribute(b.dataset.dist));
  bindZOrder(body);
  $("#pDelete").onclick = deleteSelected;
}

// group / ungroup via shared groupId / 通过共享 groupId 编组与解组
function groupSelection() {
  const objs = selObjs();
  if (objs.length < 2) return;
  snapshot();
  const gid = nextId("g");
  objs.forEach(o => o.groupId = gid);
  render();
  toast("Grouped");
}
function ungroupSelection() {
  if (!selObjs().some(o => o.groupId)) return;
  snapshot();
  selObjs().forEach(o => o.groupId = null);
  render();
  toast("Ungrouped");
}
function alignSelection(how) {
  const objs = selObjs();
  if (objs.length < 2) return;
  snapshot();
  const xs = objs.map(o => o.x), ys = objs.map(o => o.y);
  const x2 = objs.map(o => o.x + o.w), y2 = objs.map(o => o.y + o.h);
  const minX = Math.min(...xs), maxX = Math.max(...x2);
  const minY = Math.min(...ys), maxY = Math.max(...y2);
  objs.forEach(o => {
    if (how === "left") o.x = minX;
    else if (how === "right") o.x = maxX - o.w;
    else if (how === "hcenter") o.x = (minX + maxX) / 2 - o.w / 2;
    else if (how === "top") o.y = minY;
    else if (how === "bottom") o.y = maxY - o.h;
    else if (how === "vcenter") o.y = (minY + maxY) / 2 - o.h / 2;
  });
  render();
}
// distribute 3+ elements with equal gaps along an axis / 沿轴等间隔分布
function distribute(axis) {
  const objs = selObjs();
  if (objs.length < 3) { toast("Select 3+ elements"); return; }
  snapshot();
  const sz = (o) => axis === "h" ? o.w : o.h;
  const pos = (o) => axis === "h" ? o.x : o.y;
  const set = (o, v) => { if (axis === "h") o.x = v; else o.y = v; };
  const sorted = objs.slice().sort((a, b) => (pos(a) + sz(a) / 2) - (pos(b) + sz(b) / 2));
  const first = sorted[0], last = sorted[sorted.length - 1];
  const span = (pos(last) + sz(last) / 2) - (pos(first) + sz(first) / 2);
  const step = span / (sorted.length - 1);
  sorted.forEach((o, i) => { if (i > 0 && i < sorted.length - 1) set(o, (pos(first) + sz(first) / 2) + step * i - sz(o) / 2); });
  render();
}

// ---- z-order (array order = paint order; last = front) / 层级（数组序=绘制序，末尾在前） ----
function reorder(mode) {
  if (selection.kind !== "el" || !selection.ids.length) return;
  snapshot();
  const page = activePage();
  const els = page.elements;
  const sel = new Set(selection.ids);
  if (mode === "front") {
    page.elements = els.filter(e => !sel.has(e.id)).concat(els.filter(e => sel.has(e.id)));
  } else if (mode === "back") {
    page.elements = els.filter(e => sel.has(e.id)).concat(els.filter(e => !sel.has(e.id)));
  } else if (mode === "forward") {            // one step toward front (array end)
    for (let i = els.length - 2; i >= 0; i--)
      if (sel.has(els[i].id) && !sel.has(els[i + 1].id)) { const t = els[i]; els[i] = els[i + 1]; els[i + 1] = t; }
  } else if (mode === "backward") {           // one step toward back (array start)
    for (let i = 1; i < els.length; i++)
      if (sel.has(els[i].id) && !sel.has(els[i - 1].id)) { const t = els[i]; els[i] = els[i - 1]; els[i - 1] = t; }
  }
  render();
}

// z-order buttons (shared by single & multi props) / 层级按钮（单选/多选共用）
function zOrderHTML() {
  return `<div class="field"><label>Order</label><div class="row" style="flex-wrap:wrap;gap:4px">` +
    `<button class="tool" data-z="front" title="Bring to front">⤒</button>` +
    `<button class="tool" data-z="forward" title="Forward">↑</button>` +
    `<button class="tool" data-z="backward" title="Backward">↓</button>` +
    `<button class="tool" data-z="back" title="Send to back">⤓</button></div></div>`;
}
function bindZOrder(scope) { scope.querySelectorAll("[data-z]").forEach(b => b.onclick = () => reorder(b.dataset.z)); }

// clone elements into the active page with an offset (paste / duplicate) / 复制粘贴
function cloneInto(srcEls, offset) {
  if (!srcEls || !srcEls.length) return;
  snapshot();
  const gmap = {};
  const newIds = [];
  srcEls.forEach(s => {
    const c = JSON.parse(JSON.stringify(s));
    c.id = nextId("e");
    c.x = clamp((s.x || 0) + offset, 0, cw() - (s.w || 40));
    c.y = clamp((s.y || 0) + offset, 0, ch() - (s.h || 40));
    if (s.groupId) { if (!gmap[s.groupId]) gmap[s.groupId] = nextId("g"); c.groupId = gmap[s.groupId]; }
    else c.groupId = null;
    c.name = uniqueName(usedNames(activePage()), c.name || c.type + "-1");
    activePage().elements.push(c);
    newIds.push(c.id);
  });
  setSel("el", newIds);
  render();
}
function copySel() {
  if (selection.kind === "el" && selection.ids.length) {
    clipboard = selObjs().map(o => JSON.parse(JSON.stringify(o)));
    clipboardOf = { origin, names: new Map(project.pages.map(p => [p.id, p.name])) };
    toast(`Copied ${clipboard.length}`);
  }
}
// Ids hold only within one project object: Apply, undo and import make a new one and may give an id to another page.
// Then links are found again by the name of the page. 编号只在同一个 project 对象内有效：Apply、撤销、导入会换成新的，此时按页名重新找链接目标
let clipboardOf = null;
function pasteSel() {
  if (!clipboard.length) return;
  const lost = new Set(), pageFor = (id) => {
    const name = clipboardOf.names.get(id), p = project.pages.find(q => clipboardOf.origin === origin ? q.id === id : q.name === name);
    if (!p && name !== undefined) lost.add(name);
    return p ? p.id : null;
  };
  cloneInto(clipboard.map(s => ({ ...s, linkTo: s.linkTo ? pageFor(s.linkTo) : null, ref: s.ref ? pageFor(s.ref) : null })), 14);
  if (lost.size) toast(`Pasted without the link to ${[...lost].map(n => `"${n}"`).join(", ")}: no such page now`);
}
function duplicateSel() { if (selection.kind === "el" && selection.ids.length) cloneInto(selObjs(), 14); }

// canvas-level properties shown when nothing selected / 未选中时显示画面属性
function renderCanvasProps(body) {
  const p = activePage();
  const targetOpts = TARGETS.map(t => `<option ${project.target === t ? "selected" : ""}>${t}</option>`).join("");
  body.innerHTML =
    `<div class="field"><label>🎯 Target platform (hint for AI)</label>` +
    `<select id="cpTarget">${targetOpts}</select></div>` +
    `<div class="field"><label>Current page</label><div>${escapeHtml(p.name)}${p.isHome ? " ★" : ""}</div></div>` +
    `<div class="field"><label>Canvas size (dp/px)</label>` +
    `<div class="row"><input type="text" id="cpW" value="${p.canvasW}"> × <input type="text" id="cpH" value="${p.canvasH}"></div></div>` +
    `<p class="empty-hint">Drag elements from the toolbar onto the canvas.<br><br>` +
    `Select an element to edit it.</p>`;
  $("#cpTarget").onchange = (e) => { project.target = e.target.value; save(); };
  $("#cpW").onchange = (e) => { const v = parseInt(e.target.value); if (v) applyCanvasSize(v, p.canvasH); };
  $("#cpH").onchange = (e) => { const v = parseInt(e.target.value); if (v) applyCanvasSize(p.canvasW, v); };
}

// detect include cycle / 检测 include 循环
function wouldRecurse(includeEl, targetPageId, seen) {
  seen = seen || new Set();
  if (targetPageId === activePage().id) return true; // self
  if (seen.has(targetPageId)) return true;
  seen.add(targetPageId);
  const tp = project.pages.find(p => p.id === targetPageId);
  if (!tp) return false;
  return (tp.elements || []).some(e => e.type === "include" && e.ref && wouldRecurse(includeEl, e.ref, seen));
}

function deleteSelected() {
  snapshot();
  const page = activePage();
  const ids = new Set(selection.ids);
  if (selection.kind === "memo") page.memos = page.memos.filter(m => !ids.has(m.id));
  else page.elements = page.elements.filter(e => !ids.has(e.id));
  clearSel();
  render();
}

// Flatten an include into copied primitive elements with computed coordinates.
// 把 include 焊接成带"算好坐标"的普通元素副本（类似 group 粘贴）。一次性、不再联动，绝对安全。
function flattenInclude(el) {
  const ref = el.ref && project.pages.find(p => p.id === el.ref);
  if (!ref) { toast("Pick a page to embed first"); return; }
  snapshot();
  const added = [];
  const visited = new Set();           // 防循环 / cycle guard
  function bake(srcPage, ox, oy, sc, depth) {
    if (!srcPage || depth > 8) return;
    (srcPage.elements || []).forEach(e => {
      if (e.type === "include") {       // resolve nested include recursively / 递归展开嵌套
        const rp = e.ref && project.pages.find(p => p.id === e.ref);
        if (rp && !visited.has(rp.id)) {
          visited.add(rp.id);
          const isc = sc * Math.min(e.w / (rp.canvasW || CFG.defaultCanvas.w), e.h / (rp.canvasH || CFG.defaultCanvas.h));
          bake(rp, ox + e.x * sc, oy + e.y * sc, isc, depth + 1);
          visited.delete(rp.id);
        }
        return;
      }
      added.push({
        id: nextId("e"), type: e.type,
        x: ox + e.x * sc, y: oy + e.y * sc, w: e.w * sc, h: e.h * sc,
        text: e.text || "", note: e.note || "",
        color: e.color || "#ffffff", opacity: e.opacity != null ? e.opacity : 1,
        linkTo: e.linkTo || null, ref: null,
        textPos: e.textPos || null, groupId: null,
        name: e.name, states: (e.states || []).slice(), constraint: e.constraint || "flexible",
      });
    });
  }
  const sc = Math.min(el.w / (ref.canvasW || CFG.defaultCanvas.w), el.h / (ref.canvasH || CFG.defaultCanvas.h));
  visited.add(ref.id);
  bake(ref, el.x, el.y, sc, 0);
  const page = activePage();
  page.elements = page.elements.filter(x => x.id !== el.id).concat(added);
  ensureNames(page);
  clearSel();
  render();
  toast(`Flattened into ${added.length} elements`);
}

function applyCanvasSize(w, h) {
  // NOTE: caller is responsible for snapshot() — toolbar handlers snapshot directly,
  // the #props cpW/cpH path is covered by the focusin/flushEditSnap session.
  const p = activePage();
  p.canvasW = clamp(w, 120, 4000);
  p.canvasH = clamp(h, 120, 4000);
  render();
}

// ====================================================================
// Interaction: drag from toolbar / 从工具栏拖拽
// ====================================================================
// build the element palette from CFG.palette into #paletteGroups
// (must run BEFORE the dragstart registration below) / 先生成再注册 dragstart
function buildPalette() {
  const host = $("#paletteGroups");
  if (!host) return;
  CFG.palette.forEach(grp => {
    const div = document.createElement("div");
    div.className = "group";
    const lab = document.createElement("span");
    lab.className = "group-label"; lab.textContent = grp.label;
    div.appendChild(lab);
    grp.types.forEach(type => {
      const t = TYPES[type];
      if (!t) return;
      const b = document.createElement("div");
      b.className = "tool draw"; b.draggable = true;
      b.dataset.type = type;
      b.textContent = t.label || type;
      if (t.title) b.title = t.title;
      div.appendChild(b);
    });
    host.appendChild(div);
  });
}
buildPalette();
document.querySelectorAll(".tool.draw").forEach(t => {
  t.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", t.dataset.type));
});
canvas.addEventListener("dragover", (e) => { if (mode === "visual") e.preventDefault(); });
canvas.addEventListener("drop", (e) => {
  if (mode !== "visual") return;
  e.preventDefault();
  const type = e.dataTransfer.getData("text/plain");
  if (!type) return;
  const pt = clientToSvg(e.clientX, e.clientY);
  if (type === "memo") addMemo(pt.x, pt.y);
  else addElement(type, pt.x, pt.y);
});

function addElement(type, x, y) {
  const d = TYPES[type];
  if (!d) return;
  snapshot();
  const el = {
    id: nextId("e"), type,
    x: clamp(x - d.w / 2, 0, cw() - d.w), y: clamp(y - d.h / 2, 0, ch() - d.h),
    w: d.w, h: d.h,
    text: d.text, note: "", textPos: null,
    color: d.color || $("#fillColor").value,
    opacity: parseFloat($("#opacity").value),
    linkTo: null, ref: null, groupId: null,
    name: newName(activePage(), type), states: [], constraint: "flexible",
  };
  // structural elements snap into place via the type's place() hook
  // 结构性元素通过类型的 place() 钩子自动吸附
  if (d.place) d.place(el, cw(), ch(), x, y);
  activePage().elements.push(el);
  setSel("el", [el.id]);
  render();
  if (type === "include") toast("Pick a page to embed →");
}

// ---- page templates / 页面骨架模板 ----
// CFG.templates: [{ label, name, build(W, H) → [{ type, name, x, y, w, h, text?, color?, note?, states? }] }]
// Fills the current page when it is empty, otherwise adds a new page. 空页则填入，否则新建页。
function openTemplateMenu(x, y) {
  openPopmenu(x, y, (CFG.templates || []).map(t => ({ label: t.label, action: () => applyTemplate(t) })));
}
function applyTemplate(t) {
  if (!settledPage(activePage())) return;
  snapshot();
  let p = activePage();
  if (p.elements.length || p.memos.length) {
    let name = t.name, n = 2;
    while (project.pages.some(q => q.name === name)) name = t.name + " " + n++;
    const size = { w: p.canvasW, h: p.canvasH };
    p = createPage(name);
    p.canvasW = size.w; p.canvasH = size.h;
    project.activePageId = p.id;
  }
  t.build(p.canvasW, p.canvasH).forEach(e => {
    const d = TYPES[e.type];
    p.elements.push(Object.assign({
      id: nextId("e"), w: d.w, h: d.h, text: d.text || "", note: "", textPos: null,
      color: d.color || "#ffffff", opacity: 1, linkTo: null, ref: null, groupId: null, states: [], constraint: "flexible",
    }, e));
  });
  ensureNames(p);
  clearSel(); render();
  toast(`Added "${t.name}" template — ⌘/Ctrl+Z to undo`);
}

function addMemo(x, y) {
  snapshot();
  const m = { id: nextId("m"), x: clamp(x - 90, 0, cw() - 180), y: clamp(y - 35, 0, ch() - 70), w: 180, h: 70, text: "" };
  activePage().memos.push(m);
  setSel("memo", [m.id]);
  memoVisible = true;
  render();
}

// ====================================================================
// Interaction: move / resize on canvas / 画布上拖动与缩放
// ====================================================================
let drag = null;   // move / resize
let band = null;   // rubber-band selection / 框选

// coalesce drag re-renders to one per animation frame / 把拖拽重绘合并到每帧一次
let rafPending = false, pendingOverlay = null;
function scheduleCanvas(overlayFn) {
  pendingOverlay = overlayFn || null;
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; renderCanvas(); if (pendingOverlay) pendingOverlay(); });
}

// expand an element id to its whole group (or just itself) / 展开到整组
function groupMates(id) {
  const el = activePage().elements.find(x => x.id === id);
  if (el && el.groupId) return activePage().elements.filter(x => x.groupId === el.groupId).map(x => x.id);
  return [id];
}

canvas.addEventListener("pointerdown", (e) => {
  if (mode !== "visual") {
    if (mode === "preview") {
      const g = e.target.closest(".el");
      if (g) {
        const el = activePage().elements.find(x => x.id === g.dataset.id);
        if (el && el.linkTo && project.pages.some(p => p.id === el.linkTo)) {
          project.activePageId = el.linkTo; clearSel(); render();
        }
      }
    }
    return;
  }
  // resize handle (single selection only) / 缩放手柄（仅单选）
  if (e.target.dataset && e.target.dataset.handle === "resize") {
    const obj = primarySel();
    if (!obj) return;
    drag = { mode: "resize", obj, startX: e.clientX, startY: e.clientY, ow: obj.w, oh: obj.h };
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  const g = e.target.closest(".el, .memo-card");
  if (!g) {
    // empty area → rubber-band select / 空白处框选
    if (!e.shiftKey) clearSel();
    const pt = clientToSvg(e.clientX, e.clientY);
    band = { x0: pt.x, y0: pt.y, base: selection.kind === "el" ? selection.ids.slice() : [] };
    canvas.setPointerCapture(e.pointerId);
    renderCanvas(); renderProps();
    return;
  }
  const id = g.dataset.id, kind = g.dataset.kind;
  if (kind === "memo") {
    setSel("memo", [id]);
  } else {
    const mates = groupMates(id);
    if (e.shiftKey && selection.kind === "el") {
      let ids = selection.ids.slice();
      const allIn = mates.every(m => ids.indexOf(m) >= 0);
      ids = allIn ? ids.filter(m => mates.indexOf(m) < 0) : ids.concat(mates.filter(m => ids.indexOf(m) < 0));
      setSel("el", ids);
    } else if (!(selection.kind === "el" && isSel(id))) {
      setSel("el", mates);   // not yet selected → select its group
    }
  }
  // begin moving every selected object / 拖动所有已选
  const items = selObjs().map(o => ({ o, ox: o.x, oy: o.y }));
  drag = { mode: "move", startX: e.clientX, startY: e.clientY, items };
  canvas.setPointerCapture(e.pointerId);
  renderCanvas(); renderProps();
});

canvas.addEventListener("pointermove", (e) => {
  const scale = canvas.getBoundingClientRect().width / cw();
  if (band) {
    const pt = clientToSvg(e.clientX, e.clientY);
    const bx = Math.min(band.x0, pt.x), by = Math.min(band.y0, pt.y);
    const bw = Math.abs(pt.x - band.x0), bh = Math.abs(pt.y - band.y0);
    const hit = [];
    activePage().elements.forEach(el => {
      if (el.x < bx + bw && el.x + el.w > bx && el.y < by + bh && el.y + el.h > by) {
        groupMates(el.id).forEach(m => { if (hit.indexOf(m) < 0) hit.push(m); });
      }
    });
    const ids = band.base.slice();
    hit.forEach(m => { if (ids.indexOf(m) < 0) ids.push(m); });
    setSel("el", ids);
    scheduleCanvas(() => drawBand(bx, by, bw, bh));
    return;
  }
  if (!drag) return;
  const dx = (e.clientX - drag.startX) / scale;
  const dy = (e.clientY - drag.startY) / scale;
  if ((dx || dy) && !drag.snapped) { snapshot(); drag.snapped = true; }  // history once per gesture
  if (drag.mode === "move") {
    const its = drag.items;
    let ndx = dx, ndy = dy;
    // selection bounding box at origin (no delta) / 选区原始外框
    const ax0 = Math.min(...its.map(it => it.ox));
    const ay0 = Math.min(...its.map(it => it.oy));
    const ax1 = Math.max(...its.map(it => it.ox + it.o.w));
    const ay1 = Math.max(...its.map(it => it.oy + it.o.h));
    const snap = smartSnap(ax0 + ndx, ay0 + ndy, ax1 + ndx, ay1 + ndy);
    ndx += snap.ox; ndy += snap.oy;
    // clamp the WHOLE group's delta so the group stays rigid at the edges
    // 对整组的位移做钳制，避免靠边时各元素分别截断导致变形
    ndx = clamp(ndx, -ax0, cw() - ax1);
    ndy = clamp(ndy, -ay0, ch() - ay1);
    its.forEach(it => {
      it.o.x = it.ox + ndx;
      it.o.y = it.oy + ndy;
    });
    scheduleCanvas(() => snap.guides.forEach(drawGuide));
  } else if (drag.mode === "resize") {
    let w = drag.ow + dx, h = drag.oh + dy;
    if (snapGrid) { w = Math.round(w / GRID) * GRID; h = Math.round(h / GRID) * GRID; }
    drag.obj.w = clamp(w, 24, cw() - drag.obj.x);
    drag.obj.h = clamp(h, 20, ch() - drag.obj.y);
    scheduleCanvas();
  }
});

canvas.addEventListener("pointerup", () => {
  if (band) { band = null; renderCanvas(); renderProps(); save(); return; }   // clear band rect
  if (drag) { drag = null; renderCanvas(); renderProps(); save(); }            // clear snap guides
});

// snap the selection bbox to other elements' edges/centers & canvas guides; else grid
// 将选区外框吸附到其他元素的边/中心和画布参考线；否则吸附到网格
function smartSnap(bx0, by0, bx1, by1) {
  const T = 6 / zoom;
  const selIds = new Set(selection.ids);
  const xs = [0, cw() / 2, cw()], ys = [0, ch() / 2, ch()];
  activePage().elements.forEach(el => {
    if (selIds.has(el.id)) return;
    xs.push(el.x, el.x + el.w / 2, el.x + el.w);
    ys.push(el.y, el.y + el.h / 2, el.y + el.h);
  });
  const guides = [];
  const findSnap = (edges, cands) => {
    let best = null;
    edges.forEach(edge => cands.forEach(c => {
      const d = c - edge;
      if (Math.abs(d) <= T && (best === null || Math.abs(d) < Math.abs(best.d))) best = { d, c };
    }));
    return best;
  };
  let ox = 0, oy = 0;
  const sx = findSnap([bx0, (bx0 + bx1) / 2, bx1], xs);
  const sy = findSnap([by0, (by0 + by1) / 2, by1], ys);
  if (sx) { ox = sx.d; guides.push({ x: sx.c }); }
  else if (snapGrid) ox = Math.round(bx0 / GRID) * GRID - bx0;
  if (sy) { oy = sy.d; guides.push({ y: sy.c }); }
  else if (snapGrid) oy = Math.round(by0 / GRID) * GRID - by0;
  return { ox, oy, guides };
}
function drawGuide(gd) {
  const ln = document.createElementNS(SVGNS, "line");
  if (gd.x != null) { ln.setAttribute("x1", gd.x); ln.setAttribute("y1", 0); ln.setAttribute("x2", gd.x); ln.setAttribute("y2", ch()); }
  else { ln.setAttribute("x1", 0); ln.setAttribute("y1", gd.y); ln.setAttribute("x2", cw()); ln.setAttribute("y2", gd.y); }
  ln.setAttribute("stroke", "#ff4db8"); ln.setAttribute("stroke-width", "1");
  ln.setAttribute("pointer-events", "none");
  overlay.appendChild(ln);
}

// double-click an element to edit its text inline / 双击元素直接编辑文本
canvas.addEventListener("dblclick", (e) => {
  if (mode !== "visual") return;
  const g = e.target.closest(".el");
  if (!g) return;
  const el = activePage().elements.find(x => x.id === g.dataset.id);
  if (!el || el.type === "include") return;
  setSel("el", [el.id]); renderCanvas(); renderProps();
  editTextInline(el);
});

// right-click an element → context menu (reuses the popup menu) / 右键元素 → 上下文菜单
canvas.addEventListener("contextmenu", (e) => {
  if (mode !== "visual") return;
  const g = e.target.closest(".el");
  if (!g) return;
  e.preventDefault();
  const id = g.dataset.id;
  if (!(selection.kind === "el" && isSel(id))) { setSel("el", groupMates(id)); renderCanvas(); renderProps(); }
  openPopmenu(e.clientX, e.clientY, [
    { label: "Copy", action: copySel },
    { label: "Duplicate", action: duplicateSel },
    ...(clipboard.length ? [{ label: "Paste", action: pasteSel }] : []),
    { sep: true },
    { label: "Bring to front", action: () => reorder("front") },
    { label: "Send to back", action: () => reorder("back") },
    { sep: true },
    { label: "Delete", danger: true, action: deleteSelected },
  ]);
});

let inlineEditor = null;
function editTextInline(el) {
  if (inlineEditor) inlineEditor.remove();
  const r = canvas.getBoundingClientRect();
  const scale = r.width / cw();
  // a one-line field would drop the line breaks of a text / 单行输入框会丢掉换行
  const many = /\n/.test(el.text || ""), inp = document.createElement(many ? "textarea" : "input");
  if (many) inp.rows = Math.min(8, el.text.split("\n").length + 1); else inp.type = "text";
  inp.value = el.text || ""; inp.className = "inline-edit";
  inp.style.left = (r.left + el.x * scale) + "px";
  inp.style.top  = (r.top + el.y * scale) + "px";
  inp.style.width = Math.max(60, el.w * scale) + "px";
  document.body.appendChild(inp);
  inlineEditor = inp;
  inp.focus(); inp.select();
  const orig = el.text || "", shown = inp.value;
  editSnap = JSON.stringify(project);   // pre-edit state; pushed on first change
  let done = false;
  const commit = (keep) => {
    if (done) return; done = true;
    el.text = keep && inp.value !== shown ? inp.value : orig;   // Escape restores original / Esc 还原
    if (el.text === orig) editSnap = null;     // no change kept → discard pending snapshot
    save();
    inp.remove(); inlineEditor = null; renderCanvas(); renderProps();
  };
  inp.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter" && !(many && ev.shiftKey)) { ev.preventDefault(); commit(true); }
    else if (ev.key === "Escape") { ev.preventDefault(); commit(false); }
  });
  inp.addEventListener("blur", () => commit(true));
  inp.addEventListener("input", () => { flushEditSnap(); el.text = inp.value; renderCanvas(); });
}

function clientToSvg(cx, cy) {
  const r = canvas.getBoundingClientRect();
  const scale = r.width / cw();
  return { x: (cx - r.left) / scale, y: (cy - r.top) / scale };
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ====================================================================
// Zoom / 缩放
// ====================================================================
function fitZoom() {
  const s = $("#stage");
  const availW = s.clientWidth - 64;   // padding margin / 留白
  const availH = s.clientHeight - 64;
  const z = Math.min(availW / cw(), availH / ch());
  return clamp(z, 0.1, 1);             // never upscale past 100% / 不放大超过 100%
}
function applyZoom() {
  if (zoomFit) zoom = fitZoom();
  canvas.setAttribute("width", cw() * zoom);
  canvas.setAttribute("height", ch() * zoom);
  const zv = $("#zVal"); if (zv) zv.value = Math.round(zoom * 100);
  const zf = $("#zFit"); if (zf) zf.classList.toggle("active", zoomFit);
}
function setZoom(z) { zoomFit = false; zoom = clamp(z, 0.1, 4); applyZoom(); savePrefs(); }

$("#zOut").onclick = () => setZoom(Math.round((zoom - 0.1) * 10) / 10);
$("#zIn").onclick = () => setZoom(Math.round((zoom + 0.1) * 10) / 10);
$("#zFit").onclick = () => { zoomFit = true; applyZoom(); savePrefs(); };
$("#zVal").onchange = (e) => { const v = parseInt(e.target.value); if (v) setZoom(v / 100); };
window.addEventListener("resize", () => { if (zoomFit) applyZoom(); });

// ====================================================================
// Toolbar actions / 工具栏动作
// ====================================================================
// listen on document so both the toolbar and the collapsed mini-bar work
// 监听 document，让工具栏和折叠后的细条都生效
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "newpage") {
    // no dialog: add the page, then let its name be edited in the list / 不弹窗：先建页，再在列表里内联改名
    if (!settleCode()) return;
    snapshot();
    const p = createPage(freePageName(project.pages, project.pages.length + 1));
    project.activePageId = p.id; renamingPageId = p.id; clearSel(); render();
  } else if (act === "template") {
    const b = btn.getBoundingClientRect();
    openTemplateMenu(b.left, b.bottom + 4);
  } else if (act === "export") {
    exportJSON();
  } else if (act === "import") {
    $("#fileInput").click();
  } else if (act === "clear") {
    // a second click in the menu instead of a dialog / 用菜单里的第二次点击代替确认框
    const b = btn.getBoundingClientRect();
    openPopmenu(b.left, b.bottom + 4, [{ label: "🗑 Clear all pages and elements", danger: true, action: clearAll }]);
  } else if (act === "view") {
    setMode(btn.dataset.mode);
  } else if (act === "link") {
    if (selection.kind === "el" && selection.ids.length === 1) { toast("Pick target page in the panel →"); const s = $("#pLink"); if (s) s.focus(); }
    else toast("Select an element first");
  } else if (act === "foldmemo") {
    memoVisible = !memoVisible;
    $("#toggleMemo").classList.toggle("active", !memoVisible);
    renderCanvas(); savePrefs();
  } else if (act === "toggletb") {
    toggleToolbar();
  } else if (act === "snap") {
    snapGrid = !snapGrid;
    $("#snapBtn").classList.toggle("active", snapGrid);
    toast(snapGrid ? "Snap on" : "Snap off"); savePrefs();
  }
});

// collapse / expand the toolbar; the toggle stays put and flips its glyph
// 折叠/展开工具栏；按钮位置不变，仅切换箭头
function toggleToolbar() {
  const collapsed = document.body.classList.toggle("tb-collapsed");
  const btn = $("#tbToggle");
  btn.textContent = collapsed ? "▼" : "▲";
  btn.title = collapsed ? "Expand toolbar" : "Collapse toolbar";
  if (zoomFit) applyZoom();   // layout changed → refit / 布局变化后重新适应
  savePrefs();
}

// canvas size controls / 画面尺寸控件
function buildCanvasPresets() {
  const sel = $("#canvasPreset");
  sel.innerHTML = CANVAS_PRESETS.map((p, i) => `<option value="${i}">${p.label}</option>`).join("") +
    `<option value="custom">Custom</option>`;
}
$("#canvasPreset").addEventListener("change", (e) => {
  const v = e.target.value;
  if (v === "custom") return;
  const p = CANVAS_PRESETS[+v];
  if (p) setCanvasSize(p.w, p.h);
});
$("#canvasW").addEventListener("change", (e) => { const v = parseInt(e.target.value); if (v) setCanvasSize(v, null); });
$("#canvasH").addEventListener("change", (e) => { const v = parseInt(e.target.value); if (v) setCanvasSize(null, v); });
function setCanvasSize(w, h) {     // from the toolbar; null = keep / 来自工具栏；null = 保持不变
  if (!settledPage(activePage())) { syncCanvasControls(); return; }
  snapshot(); applyCanvasSize(w || cw(), h || ch());
}

// ---- view mode switch / 视图切换 ----
function setMode(m) {
  if (mode === "code" && m !== "code" && codeDirty) { askUnapplied(m); return; }   // stay in code until the user chooses
  mode = m;
  document.body.className = "mode-" + m;
  document.querySelectorAll('[data-act="view"]').forEach(b => b.classList.toggle("active", b.dataset.mode === m));
  clearSel();
  render();                // also fills the Code view / 同时填充 Code 视图
  if (m === "preview") toast("Preview: click 🔗 elements to jump");
}

// leaving the Code view with unapplied edits: choose in a menu; closing the menu stays in Code
// 带着未应用的编辑离开 Code 视图：在菜单里选择；关掉菜单则留在 Code
function askUnapplied(m) {
  const btn = [...document.querySelectorAll('[data-act="view"]')].find(b => b.dataset.mode === m && b.offsetParent);
  const at = btn ? btn.getBoundingClientRect() : { left: window.innerWidth / 2 - 100, bottom: 56 };
  openPopmenu(at.left, at.bottom + 4, [
    { label: "✓ Apply edits to design", action: () => { if (applyCode()) setMode(m); } },   // parse failed → stay in code
    { label: "✕ Discard edits", danger: true, action: () => { discardCode(); setMode(m); toast("Edits discarded — ⌘/Ctrl+Z to restore"); } },
  ]);
}
// Discarded code edits can be brought back only while the design is the one they were written for: applied to
// another design they would replace it. Compared here, so that no way of changing the design can be forgotten.
// 丢弃的代码编辑只有在设计仍是当时那一份时才能找回，否则应用后会覆盖新的设计。在此统一比较，不依赖各处改动时清除。
function designKey() { return JSON.stringify([project.target, project.pages]); }
function discardCode() { codeDiscarded = { text: codeArea.value, design: designKey() }; codeDirty = false; }
function canRestoreCode() { return codeDiscarded !== null && codeDiscarded.design === designKey(); }
function restoreCode() {
  const text = codeDiscarded.text;
  codeDiscarded = null;
  if (mode !== "code") setMode("code");
  codeArea.value = text; updateHighlight(); codeDirty = true;
  toast("Code edits restored");
}

// ====================================================================
// Import / Export JSON / 导入导出
// ====================================================================
function exportJSON() {
  // the file holds the design, so code edits that are not applied yet go into the design first / 文件保存的是设计，所以先应用未应用的代码编辑
  const edited = mode === "code" && codeDirty;
  if (!settleCode()) return;
  if (edited) render();
  download(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), CFG.jsonFilename);
  toast(edited ? "Code edits applied — exported JSON" : "Exported JSON");
}

// reset the whole project to a blank state (undoable) / 清空全部（可撤销）
function clearAll() {
  if (!settleCode()) return;
  snapshot();
  freshProject();
  clearSel();
  render();
  toast("Cleared — ⌘/Ctrl+Z to undo");
}
// replaces the project by a project file. A file that cannot be used changes nothing: it is checked first, and
// if it still cannot be shown, the old project comes back.
// 用项目文件替换当前项目。文件不可用时什么都不改：先检查，若仍无法显示则恢复原项目。
function importProject(data) {
  const obj = v => !!v && typeof v === "object" && !Array.isArray(v);
  if (!obj(data) || !Array.isArray(data.pages) || !data.pages.length) throw new Error("no pages");
  data.pages.forEach(p => {
    if (!obj(p) || !Array.isArray(p.elements) || !p.elements.every(e => obj(e) && typeof e.type === "string" && e.type)) throw new Error("a page without a list of elements");
    if (p.memos != null && !(Array.isArray(p.memos) && p.memos.every(obj))) throw new Error("memos are not a list");
  });
  const before = JSON.stringify(project), undos = undoStack.slice(), redos = redoStack.slice(), edits = codeDirty ? codeArea.value : null, from = origin;
  if (!settleCode()) return;
  snapshot();
  try {
    project = data; newOrigin();
    repairIds(project);
    migrate();
    if (!project.pages.some(p => p.id === project.activePageId)) project.activePageId = (project.pages.find(p => p.isHome) || project.pages[0]).id;
    buildMarkdown();        // values that can be drawn but not written / 能画但写不出的值
    clearSel(); render();
  } catch (err) {
    undoStack.splice(0, undoStack.length, ...undos); redoStack.splice(0, redoStack.length, ...redos);
    project = JSON.parse(before); origin = from; clearSel(); render();
    if (edits !== null) { codeArea.value = edits; updateHighlight(); codeDirty = true; }   // they were applied above / 上面已应用，改回未应用
    throw err;
  }
  toast("Imported — ⌘/Ctrl+Z to undo");
}
// a file edited by hand may lack ids or numbers; new ids must not repeat the ones in the file
// 手工改过的文件可能缺少 id 或数字；新 id 不能与文件里已有的重复
function repairIds(proj) {
  // ids are text, and each belongs to one thing: a page or element copied by hand in the file gets a new one.
  // Links and groups that use a number stay connected. 编号必须是文本且唯一：手工复制的页面或元素换新编号；用数字写的链接和编组保持有效
  const text = v => typeof v === "number" && Number.isFinite(v) ? String(v) : typeof v === "string" ? v : "";
  const lists = p => [p.elements || [], p.memos || []];
  const all = proj.pages.flatMap(p => [p, ...lists(p).flat()]);
  proj.activePageId = text(proj.activePageId);
  all.forEach(o => { o.id = text(o.id); });
  const LIMIT = 1e12, seq = Number(proj.seq);     // beyond the limit counting would stop working / 超过上限后计数会失效
  const top = all.reduce((n, o) => [o.id, text(o.groupId)].reduce((m, v) => { const k = +(/\d+$/.exec(v) || [0])[0]; return k < LIMIT ? Math.max(m, k) : m; }, n), 0);
  proj.seq = Number.isInteger(seq) && seq >= top && seq < 2 * LIMIT ? seq : top;
  const used = new Set(all.map(o => o.id)), seen = new Set();
  const own = (o, prefix) => {
    if (!o.id || seen.has(o.id)) { do o.id = nextId(prefix); while (used.has(o.id)); used.add(o.id); }
    seen.add(o.id);
  };
  const size = (o, w, h) => [["x", 0], ["y", 0], ["w", w], ["h", h]].forEach(([k, d]) => { if (!Number.isFinite(o[k])) o[k] = d; });
  proj.pages.forEach(p => own(p, "p"));        // first, so that links to a page stay right / 页面优先，链接才不会错
  let home = false;
  proj.pages.forEach(p => {
    if (home) p.isHome = false; else home = !!p.isHome;
    const [els, memos] = lists(p);
    els.forEach(e => {
      own(e, "e"); size(e, 100, 40);
      ["linkTo", "ref", "groupId"].forEach(k => { if (e[k] !== undefined) e[k] = text(e[k]) || null; });
    });
    memos.forEach(m => { own(m, "m"); size(m, 180, 70); });
  });
}
$("#fileInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data && data.format === "ui_prompted-agent") { toast("This is an AI export, not a project file"); return; }
      if (data && data.format === "ui_prompted-edits") { toast("Use 🤖 For AI → Apply agent edits"); return; }
      importProject(data);
    } catch (err) { console.warn("Import failed", err); toast("Import failed — nothing was changed"); }
  };
  reader.readAsText(file);
  e.target.value = "";
});

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ====================================================================
// Markdown <-> model / Markdown 与模型互转
// ====================================================================
function pageNameById(id) { const p = project.pages.find(x => x.id === id); return p ? p.name : "?"; }
// line breaks and tabs are written as references: an XML parser would turn them into spaces, and a text must
// never start a new line of the Markdown. 换行和制表符写成字符引用：否则会被解析成空格，或让文字另起一行破坏 Markdown
function esc(s) { return xmlSafe(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\t\n\r\u2028\u2029]/g, c => `&#${c.charCodeAt(0)};`); }
function r(n) { return Math.round(n); }
function oneLine(s) { return xmlSafe(s).replace(/\s+/g, " ").trim(); }   // for the Markdown around the XML / 用于 XML 之外的 Markdown 行

// Is the color part of the design? White means "never set" for types without a color of their own (several draw
// another default, e.g. a dark footer: writing white would contradict the picture). Types that have one
// (text, icon, ...) start with that color, so white there is a real choice.
// 颜色是否要写出：没有自带颜色的类型，白色 = 未指定；自带颜色的类型（文字、图标等）的白色是真的选了白色。
function colorChosen(el) {
  return !!el.color && (el.color.toLowerCase() !== "#ffffff" || !!(TYPES[el.type] || {}).color);
}

// one element's XML line(s) with the given indent / 单个元素的 XML 行
function emitEl(el, ind) {
  let s = "";
  // the note is a comment above the element; what a one-line comment cannot hold as it is ("--", line breaks,
  // tabs) becomes an attribute. 注释写在元素上方；单行 XML 注释放不下的内容（"--"、换行、制表符）改写为 note 属性
  const note = xmlSafe(el.note).trim(), asAttr = /--|[\t\n\r\u2028\u2029]/.test(note);
  if (note && !asAttr) s += `${ind}<!-- ${note} -->\n`;
  let attrs;
  const nm = `name="${esc(el.name)}"`;
  if (el.type === "include") {
    attrs = [nm, `ref="${esc(pageNameById(el.ref))}"`, `x="${r(el.x)}"`, `y="${r(el.y)}"`, `w="${r(el.w)}"`, `h="${r(el.h)}"`];
    if (el.opacity != null && el.opacity !== 1) attrs.push(`opacity="${el.opacity}"`);
  } else {
    attrs = [nm, `x="${r(el.x)}"`, `y="${r(el.y)}"`, `w="${r(el.w)}"`, `h="${r(el.h)}"`,
             `opacity="${el.opacity != null ? el.opacity : 1}"`];
    if (colorChosen(el)) attrs.splice(5, 0, `color="${el.color}"`);
    if (el.text) attrs.push(`text="${esc(el.text)}"`);
    if (el.textPos) attrs.push(`textpos="${el.textPos}"`);
    if (el.states && el.states.length) attrs.push(`states="${el.states.join(",")}"`);
    if (el.linkTo) attrs.push(`link="${esc(pageNameById(el.linkTo))}"`);
  }
  if (el.constraint === "fixed") attrs.push(`constraint="fixed"`);
  if (asAttr) attrs.push(`note="${esc(note)}"`);
  s += `${ind}<${el.type} ${attrs.join(" ")}/>\n`;
  return s;
}

// The order of the elements is the stacking order, so it is never changed for the sake of a group: a group with
// other elements between its members is written in several blocks that share a number (`no`).
// 元素顺序就是层叠顺序，不能为了编组而改动：成员之间夹有其他元素的组，分成几块写出，用同一编号 no 关联。
function groupRuns(page) {
  const runs = [], count = new Map(), nos = new Map();
  page.elements.forEach(el => {
    const g = el.groupId || null, last = runs[runs.length - 1];
    if (last && last.groupId === g) { last.els.push(el); return; }
    runs.push({ groupId: g, els: [el], no: 0 });
    if (g) count.set(g, (count.get(g) || 0) + 1);
  });
  runs.forEach(r => {
    if (!r.groupId || count.get(r.groupId) < 2) return;
    if (!nos.has(r.groupId)) nos.set(r.groupId, nos.size + 1);
    r.no = nos.get(r.groupId);
  });
  return runs;
}

// a memo: position, its size unless it is the default one, and the text; further lines are indented by four
// spaces, so none of them can look like a heading or a fence of the Markdown
// 备忘：位置、非默认时的大小、文字；后续行缩进四个空格，不会被当成 Markdown 的标题或代码围栏
const MEMO_W = 180, MEMO_H = 70;
function emitMemo(m) {
  const w = r(m.w || MEMO_W), h = r(m.h || MEMO_H), size = w === MEMO_W && h === MEMO_H ? "" : `,${w},${h}`;
  const text = xmlSafe(m.text).split(/\r\n|[\n\r\u2028\u2029]/).join("\n    ");
  return `- \`@(${r(m.x)},${r(m.y)}${size})\` ${text || "(empty)"}\n`;
}
function parseMemos(txt, id, line, lost, linkLines = []) {     // line = number of the first line of txt; lost(n, text) = not taken in
  const memos = [];
  let on = false, links = false, cur = null, gap = 0;          // in the section; the memo being read; blank lines after it
  const all = txt.split("\n"), fence = /^ {0,3}```/;
  let skip = -1;                               // last line of a block of other code / 其他代码块的最后一行
  all.forEach((ln, i) => {
    if (i <= skip) return;
    const more = cur && /^(?: {4}|\t)(.*)$/.exec(ln);
    if (more) { cur.text += "\n".repeat(gap + 1) + more[1]; gap = 0; return; }
    if (cur && !ln.trim()) { gap++; return; }   // counts only if the memo goes on / 仅当后面还有续行时才算
    cur = null; gap = 0;
    if (!ln.trim()) return;
    const n = line + i;
    if (/^ {0,3}##(?!#)/.test(ln)) throw new Error(`line ${n}: a page starts with "## Name", with a space and nothing before it`);
    if (fence.test(ln)) {
      const to = all.findIndex((l, k) => k > i && fence.test(l)), first = all.slice(i + 1).find(l => l.trim()) || "";
      if (to < 0 || /```xml/i.test(ln) || /^\s*</.test(first)) throw new Error(`line ${n}: \`\`\` does not belong to an xml block of this page (one block per page, opened with \`\`\`xml and closed with \`\`\`)`);
      skip = to; on = links = false; lost(n, `${ln} (${to - i + 1} lines)`); return;
    }
    if (/^\s*<(?!!--|[a-z][a-z0-9+.-]*:)[!/a-z]/i.test(ln)) throw new Error(`line ${n}: this is outside the xml block of the page`);
    if (/^\s*###/.test(ln)) { on = /Vibe Memos/.test(ln); links = /🔗 Links/u.test(ln); if (!on && !links) lost(n, ln); return; }
    const m = on && ln.match(/^\s*-\s*`?@\((-?\d+),\s*(-?\d+)(?:,\s*(\d+),\s*(\d+))?\)`? ?(.*)$/);
    if (!m) {
      if (on && /^\s*-\s*`?@\(/.test(ln)) throw new Error(`line ${n}: a memo starts with @(x,y) or @(x,y,w,h), whole numbers`);
      if (links && /^\s*- \*\*/.test(ln)) linkLines.push({ n, ln }); else lost(n, ln);
      return;
    }
    if (![m[1], m[2], m[3] || 0, m[4] || 0].every(v => Number.isSafeInteger(+v))) throw new Error(`line ${n}: a number of this memo is too large`);
    cur = { id: id("m"), x: +m[1], y: +m[2], w: +m[3] || MEMO_W, h: +m[4] || MEMO_H, text: m[5].trim() === "(empty)" ? "" : m[5] };
    memos.push(cur);
  });
  return memos;
}

function buildMarkdown() {
  let md = "";
  md += "# UI Design\n\n";

  const target = project.target || CFG.defaultTarget;
  const home = project.pages.find(p => p.isHome);
  md += `> Target: ${target}\n`;
  md += `> Entry point (first screen shown on app launch): ${home ? "`" + oneLine(home.name) + "`" : "—"}\n`;
  md += "> Coordinates are approximate references, not exact values; adapt the layout to real screen sizes\n";
  if (project.pages.some(p => p.elements.some(e => e.constraint === "fixed"))) {
    md += "> `constraint=\"fixed\"`: follow content, order and relative position as drawn; everything else is free to improve\n";
  }
  if (project.pages.some(p => p.elements.some(e => e.states && e.states.length))) {
    md += "> `states`: UI states to implement for that element in addition to its default look\n";
  }
  if (project.pages.some(p => groupRuns(p).some(r => r.no))) {
    md += "> `<group id>`: blocks with the same id on a page are one group; elements are listed back to front\n";
  }
  md += "\n";

  project.pages.forEach(p => {
    md += `## ${oneLine(p.name)}${p.isHome ? " (entry point)" : ""}\n\n`;
    md += "```xml\n";
    md += `<screen name="${esc(p.name)}"${p.isHome ? ' home="true"' : ""} width="${p.canvasW}" height="${p.canvasH}">\n`;
    groupRuns(p).forEach(run => {
      if (!run.groupId) { run.els.forEach(el => { md += emitEl(el, "  "); }); return; }
      md += run.no ? `  <group id="${run.no}">\n` : `  <group>\n`;
      run.els.forEach(el => { md += emitEl(el, "    "); });
      md += `  </group>\n`;
    });
    md += `</screen>\n`;
    md += "```\n\n";

    if (p.memos.length) {
      md += `### 💭 Vibe Memos\n`;
      p.memos.forEach(m => { md += emitMemo(m); });
      md += "\n";
    }
    const links = p.elements.filter(e => e.linkTo);
    if (links.length) {
      md += `### 🔗 Links\n`;
      links.forEach(e => { md += `- **${e.type}** \`${e.name}\`${e.text ? ` "${oneLine(e.text)}"` : ""} → **${oneLine(pageNameById(e.linkTo))}**\n`; });
      md += "\n";
    }
  });
  return md;
}

// ---- parse Markdown back into the model / 将 Markdown 解析回模型 ----
// Nothing disappears in silence. What looks like a part of the design but cannot be read is an error with its line,
// and the design stays as it is; anything else that is not taken in is added to `lost`, which the user gets to see.
// 不能悄悄丢失内容：像是设计的一部分却读不懂 → 带行号的错误，设计不变；其余没有采用的内容记入 lost，显示给用户。
function parseMarkdown(md, lost = []) {
  const miss = (n, what) => lost.push(`line ${n}: ${cutText(what.trim(), 80)}`);
  md = md.replace(/\r\n?/g, "\n");
  const proj = { pages: [], activePageId: null, seq: 0 };
  let n = 0;
  const id = (pre) => pre + (++n);
  const linkFix = [], refFix = [];
  const written = new Map();   // page → the name in its <screen>, which the links still use after its heading was edited / 标题改过后，链接仍用 <screen> 里的旧名

  // target: from readable "> Target: X" line (or legacy [TARGET:] marker)
  const targetM = md.match(/^>\s*Target:\s*(.+?)\s*$/m) || md.match(/\[TARGET:\s*([^\]]*)\]/);
  proj.target = targetM ? targetM[1].trim() : CFG.defaultTarget;
  // entry/home: prefer screen home="true"; fall back to the readable line or legacy [HOME:]
  const homeM = md.match(/^>?\s*Entry point[^:\n]*:\s*`?([^\n]+?)`?\s*$/m) || md.match(/\[HOME:\s*([^\]]*)\]/);
  const homeName = homeM ? homeM[1].trim() : null;

  const starts = [...md.matchAll(/^##(?=[ \t]|$)/gm)].map(m => m.index);
  // before the first page: lines that are written anew each time / 第一页之前：每次重新生成的行
  parseMemos(md.slice(0, starts[0]).replace(/^(# UI Design|> ?(Target:|Entry point|Coordinates are|`(constraint|states|<group))|\[(TARGET|HOME):).*$/gm, ""), id, 1, miss);
  if (!starts.length) throw new Error("No pages (## headings) found");

  starts.forEach((start, i) => {
    const part = md.slice(start + 2, starts[i + 1]), partLine = md.slice(0, start).split("\n").length;
    const nl = part.indexOf("\n");
    const heading = (nl >= 0 ? part.slice(0, nl) : part).trim();
    const header = heading.replace(/\((entry point|Home)\)\s*$/i, "").trim();
    const bodyTxt = nl >= 0 ? part.slice(nl + 1) : "";
    const page = { id: id("p"), name: header, isHome: false, elements: [], memos: [], canvasW: CFG.defaultCanvas.w, canvasH: CFG.defaultCanvas.h };

    // the block ends at a line that starts with ```, or right after </screen> at the end of a line (hand-written);
    // the same characters elsewhere inside a line are part of a text
    // 代码块在以 ``` 开头的行结束，或在行末的 </screen>``` 处结束（手写）；行内其他位置的 ``` 是文字的一部分
    // a fence without "xml" is accepted when a tag follows / 没写 xml 但后面是标签时也接受
    const open = /^ {0,3}```(?:xml\b[^\n]*?(?=<|\n|$)|[ \t]*(?:html)?[ \t]*\n(?=\s*<))/im.exec(bodyTxt);
    const inner = open ? bodyTxt.slice(open.index + open[0].length) : "";
    const end = open && (/\n {0,3}```[^\n]*|(<\/screen>)[ \t]*```[ \t]*(?=\n|$)/.exec(inner) || /```/.exec(inner));
    if (open && !end) throw new Error(`line ${partLine + bodyTxt.slice(0, open.index).split("\n").length}: this block is not closed; add a line with \`\`\` after </screen>`);
    if (open) {
      const word = open[0].replace(/^ *```(xml|html)?/i, "").trim(), tail = end[0].replace(/^[^`]*```/, "").trim(), tailLine = partLine + bodyTxt.slice(0, open.index + open[0].length + end.index + end[0].length).split("\n").length;
      if (word) miss(partLine + bodyTxt.slice(0, open.index).split("\n").length, word);
      if (tail.includes("<")) throw new Error(`line ${tailLine}: text after the closing \`\`\` is outside the xml block`);
      if (tail) miss(tailLine, tail);
      const xmlLine = partLine + bodyTxt.slice(0, open.index + open[0].length).split("\n").length;
      // <screen name> holds the exact name; the heading wins only if it was edited by hand
      // <screen name> 是准确的页名；只有标题被手工改过时才以标题为准
      const exact = parseScreen(inner.slice(0, end.index) + (end[1] || ""), page, id, linkFix, refFix, xmlLine, miss), shown = oneLine(exact);
      if (exact) written.set(page, exact);
      if (shown && (shown === heading || shown === heading.replace(/\s*\(entry point\)$/, ""))) page.name = exact;
    }

    // outside the xml block only: a text of an element may look like this heading / 只在 xml 块之外找，元素文字可能与此标题相同
    const blockEnd = open ? open.index + open[0].length + end.index + end[0].length : 0;
    const rest = open ? bodyTxt.slice(0, open.index) + bodyTxt.slice(open.index, blockEnd).replace(/[^\n]+/g, "") + bodyTxt.slice(blockEnd) : bodyTxt;   // the lines keep their numbers / 行号不变
    const linkLines = [];
    page.memos = parseMemos(rest, id, partLine + 1, miss, linkLines);
    // "Links" repeats what the elements say; a line for an element without a link was added by hand / "Links" 只是重复元素上的 link；元素没有 link 的行是手工加的
    linkLines.forEach(({ n, ln }) => {
      const nm = (/`([^`]*)`/.exec(ln) || [])[1];
      if (!linkFix.some(f => f.el.name === nm && page.elements.includes(f.el))) miss(n, ln + " (write link=\"…\" on the element)");
    });
    proj.pages.push(page);
  });

  proj.pages.forEach((p, i) => { if (!p.name.trim()) p.name = freePageName(proj.pages, i + 1); });   // when all other names are known
  const old = p => written.get(p) || p.name;
  const byName = (nm) => proj.pages.find(p => p.name === nm && old(p) === nm) || proj.pages.find(p => old(p) === nm) || proj.pages.find(p => p.name === nm);
  // "?" is written for a page that is gone / 页面已不存在时写的是 "?"
  const pageFor = (name, line, attr) => { const p = byName(name); if (!p && name !== "?") miss(line, `${attr}="${name}" (no such page)`); return p ? p.id : null; };
  linkFix.forEach(({ el, name, line }) => { el.linkTo = pageFor(name, line, "link"); });
  refFix.forEach(({ el, name, line }) => { el.ref = pageFor(name, line, "ref"); });

  // home / 入口
  const isNamedHome = p => oneLine(old(p)) === homeName || oneLine(p.name) === homeName;
  let home = homeName ? proj.pages.find(p => p.isHome && isNamedHome(p)) || proj.pages.find(isNamedHome) : null;
  if (!home) home = proj.pages.find(p => p.isHome) || proj.pages[0];
  proj.pages.forEach(p => p.isHome = false);
  if (home) home.isHome = true;

  proj.seq = n;
  proj.activePageId = (home || proj.pages[0]).id;
  return proj;
}

// fills `page` from the xml block; returns the name in <screen> ("" if none) / 填充 page，返回 <screen> 里的页名
function parseScreen(xml, page, id, linkFix, refFix, line, miss) {     // line = number of the first line of xml
  // tolerate a bare & (hand-written or older exports); comments are left alone, & is plain text there
  // 容忍裸 &（手写或旧导出）；注释里的 & 本来就是普通文字，不动
  xml = xmlSafe(xml).replace(/<!--[\s\S]*?-->|&(?!(?:#\d+|#x[\da-f]+|amp|lt|gt|quot|apos);)/gi, m => m === "&" ? "&amp;" : m);
  const doc = new DOMParser().parseFromString("<root>" + xml + "</root>", "application/xml");
  const bad = doc.querySelector("parsererror");
  if (bad) {
    const at = /line (\d+)/i.exec(bad.textContent);
    throw new Error((at ? `line ${line + Number(at[1]) - 1}: ` : "") + "XML parse error in " + page.name);
  }
  // a parsed document knows no line numbers: the n-th tag or comment of the text is the n-th node / 解析结果没有行号：文本中第 n 个标签或注释即第 n 个节点
  const lines = new Map(), src = [...xml.matchAll(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<[^\s!/?](?:"[^"]*"|'[^']*'|[^>"'])*>/g)]
    .filter(m => !m[0].startsWith("<![")).map(m => line + xml.slice(0, m.index).split("\n").length - 1);
  const walk = doc.createTreeWalker(doc.documentElement, 1 | 128);
  for (let i = 0; walk.nextNode(); i++) lines.set(walk.currentNode, src[i]);
  const lineOf = (n) => { while (n && !lines.has(n)) n = n.previousSibling || n.parentNode; return lines.get(n) || line; };
  const fail = (n, msg) => { throw new Error(`line ${lineOf(n)}: ${msg}`); };
  const tag = (n) => n.tagName.toLowerCase();
  const noText = (n) => { if (/\S/.test(n.nodeValue)) fail(n, `"${cutText(n.nodeValue.trim(), 30)}" after this is outside an element; write it as text="…"`); };
  const known = (n, names) => { for (const a of n.getAttributeNames()) if (!names.includes(a)) miss(lineOf(n), `${a}="${n.getAttribute(a)}" of <${n.tagName}>`); };
  // digits, "px" allowed; "" and a missing attribute give the default / 数字，可带 px；空或缺省时用默认值
  const number = (n, a, d) => {
    const v = (n.getAttribute(a) || "").trim();
    if (!v) return d;
    const x = numberOf(v);
    if (!Number.isFinite(x)) fail(n, `${a}="${cutText(v, 20)}" is not a number`);
    return x;
  };
  const screens = doc.querySelectorAll("screen"), screen = screens[0] || doc.documentElement;
  if (screens.length > 1) fail(screens[1], "a second <screen> in one page; start it with its own ## heading");
  if (screens.length) {
    if (screen.parentNode !== doc.documentElement) fail(screen, "<screen> must not be inside another element");
    known(screen, ["name", "home", "width", "height"]);
    doc.documentElement.childNodes.forEach(n => {
      if (n === screen) return;
      if (n.nodeType === 1) fail(n, `<${tag(n)}> is outside <screen>`);
      if (n.nodeType === 8) miss(lineOf(n), `<!-- ${n.nodeValue.trim()} -->`); else noText(n);
    });
    const size = (a, d) => { const v = Math.round(number(screen, a, d)); if (v <= 0) fail(screen, `${a}="${v}" must be more than 0`); return v; };
    page.canvasW = size("width", CFG.defaultCanvas.w);
    page.canvasH = size("height", CFG.defaultCanvas.h);
    if (screen.getAttribute("home") === "true") page.isHome = true;
  }

  // parse one element node (not <group>) / 解析单个元素节点
  function parseEl(node, note, groupId) {
    const type = tag(node), num = (a, d) => number(node, a, d);
    known(node, ["name", "x", "y", "w", "h", "color", "opacity", "text", "textpos", "states", "link", "ref", "constraint", "note"]);
    // <text>Hello</text> is read as text="Hello" / 标签之间的文字等同于 text 属性
    const text = node.getAttribute("text") || ""; let between = "";
    node.childNodes.forEach(c => {
      if (c.nodeType === 1) fail(c, `<${tag(c)}> is inside <${type}>; elements are not nested: write it after <${type}/>, or put both into a <group>`);
      if (c.nodeType === 8 || c.nodeType === 7) miss(lineOf(c), `<!-- ${c.nodeValue.trim()} -->`); else between += c.nodeValue;
    });
    between = between.trim();
    if (between && text && between !== text) fail(node, `<${type}> has a text attribute and other text between its tags`);
    if (between && type === "include") fail(node, "<include> has no text");
    const states = (node.getAttribute("states") || "").split(",").map(v => v.trim()).filter(Boolean), odd = states.filter(v => !STATES.includes(v));
    if (odd.length) miss(lineOf(node), `states="${odd.join(",")}" (known: ${STATES.join(", ")})`);
    const own = (node.getAttribute("note") || "").trim();
    const con = node.getAttribute("constraint"); if (con && !/^(fixed|flexible)$/.test(con)) miss(lineOf(node), `constraint="${con}"`);
    const el = {
      id: id("e"), type,
      x: num("x", 0), y: num("y", 0), w: num("w", 100), h: num("h", 40),
      text: text || between, note: own && note && own !== note ? note + "\n" + own : own || note,
      textPos: node.getAttribute("textpos") || null,
      color: node.getAttribute("color") || "#ffffff",
      opacity: num("opacity", 1),
      linkTo: null, ref: null, groupId: groupId || null,
      name: node.getAttribute("name") || "",     // blanks and duplicates are fixed by migrate()
      constraint: node.getAttribute("constraint") || "flexible",
      states,
    };
    const lk = node.getAttribute("link"); if (lk) linkFix.push({ el, name: lk, line: lineOf(node) });
    const rf = node.getAttribute("ref"); if (rf) refFix.push({ el, name: rf, line: lineOf(node) });
    page.elements.push(el);
  }

  // comments above an element are its note, several of them one line each / 元素上方的注释是它的备注，多条则各占一行
  const gids = new Map();   // <group id> → groupId; blocks with the same id are one group / 同 id 的块是同一组
  function parseList(parent, notes, gid) {
    parent.childNodes.forEach(node => {
      if (node.nodeType === 8) { const t = node.nodeValue.trim(); if (t) notes.push({ t, line: lineOf(node) }); return; }
      if (node.nodeType !== 1) { noText(node); return; }
      if (tag(node) !== "group") { parseEl(node, notes.map(x => x.t).join("\n"), gid); notes = []; return; }
      if (gid) fail(node, "<group> is inside another <group>; groups are not nested");
      known(node, ["id"]);
      const no = node.getAttribute("id"), own = (no && gids.get(no)) || id("g");
      if (no) gids.set(no, own);
      parseList(node, notes, own); notes = [];
    });
    notes.forEach(x => miss(x.line, `<!-- ${x.t} --> (no element follows)`));
  }
  parseList(screen, [], null);
  return (screen.getAttribute && screen.getAttribute("name")) || "";
}

// ====================================================================
// Code editor / 代码编辑器
// ====================================================================
const codeArea = $("#codeArea");
const codeHl = $("#codeHl").firstElementChild;

function renderCode() {
  const md = buildMarkdown();
  if (codeArea.value !== md) { codeArea.value = md; updateHighlight(); }   // unchanged: keep the caret and scroll position / 未变则保留光标与滚动位置
  codeDirty = false;
}
function updateHighlight() {
  codeHl.innerHTML = highlightCode(codeArea.value) + "\n";
  codeHl.parentElement.scrollTop = codeArea.scrollTop;
}
// a list that stays until the user closes it; an empty list removes it / 列表一直显示到用户关闭；空列表则移除
function showNotes(id, title, list) {
  const old = document.getElementById(id); if (old) old.remove();
  if (!list || !list.length) return;
  const box = document.createElement("div"), head = document.createElement("div"), b = document.createElement("b"), close = document.createElement("button"), ul = document.createElement("ul");
  box.id = id; box.className = "notes"; box.setAttribute("role", "status");
  b.textContent = title + " (" + list.length + ")";
  close.textContent = "✕"; close.title = "Close"; close.setAttribute("aria-label", "Close"); close.onclick = () => box.remove();
  list.forEach(w => { const li = document.createElement("li"); li.textContent = w; ul.appendChild(li); });
  head.append(b, close); box.append(head, ul); document.body.appendChild(box);
}
let codeError = "";        // why the last Apply failed / 上次 Apply 失败的原因
function applyCode() {
  try {
    const lost = [], proj = parseMarkdown(codeArea.value, lost), shown = activePage().name;
    snapshot();
    project = proj; newOrigin();
    migrate();              // fill defaults on the new project / 为新项目补默认值
    const same = project.pages.find(p => p.name === shown);
    if (same) project.activePageId = same.id;       // stay on the page that was open / 停留在原来打开的页面
    clearSel(); codeDirty = false;
    showNotes("codeNotes", "Applied, but not kept from the code", lost);
    toast("Applied to design");
    return true;
  } catch (err) {
    codeError = err.message;
    toast("Parse failed: " + err.message);
    return false;
  }
}

// Unapplied code edits belong to the design as it is now. Anything that changes the design from outside the code
// applies them first, so that neither is lost; false = they cannot be parsed, and the caller must stop.
// 未应用的代码编辑基于当前设计。从代码以外改动设计之前先应用它们，两边都不丢；返回 false = 解析失败，调用方必须停止。
function settleCode() {
  if (mode !== "code" || !codeDirty || applyCode()) return true;
  toast("Not done. Fix or discard your code edits first: " + codeError);
  return false;
}

// The same for a change of one page: applying replaces all pages, so the page is looked up again by its name.
// null = stop: the edits cannot be parsed, or they removed or renamed that page.
// 针对某一页的操作也一样：应用会替换全部页面，因此按页名重新查找；返回 null = 停止（解析失败，或该页已被编辑删除、改名）。
function settledPage(page) {
  if (!settleCode()) return null;
  if (project.pages.includes(page)) return page;
  const now = project.pages.find(p => p.name === page.name);
  if (!now) { render(); toast("Code edits applied; that page is gone — choose again"); }
  return now || null;
}

codeArea.addEventListener("input", () => { codeDirty = true; codeDiscarded = null; updateHighlight(); });
codeArea.addEventListener("scroll", () => { codeHl.parentElement.scrollTop = codeArea.scrollTop; codeHl.parentElement.scrollLeft = codeArea.scrollLeft; });
$("#cApply").onclick = () => { if (applyCode()) { setMode("visual"); } };
$("#cRegen").onclick = () => {
  if (!codeDirty) { renderCode(); toast("Regenerated"); return; }
  discardCode(); renderCode(); toast("Regenerated — ⌘/Ctrl+Z restores your edits");
};
$("#cCopy").onclick = () => copyText(codeArea.value);
$("#cDownload").onclick = () => { download(new Blob([codeArea.value], { type: "text/markdown" }), CFG.mdFilename); toast("Downloaded"); };

// lightweight syntax highlighter (XML + Markdown) / 轻量语法高亮
function highlightCode(src) {
  let s = src.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const comments = [];
  s = s.replace(/&lt;!--[\s\S]*?--&gt;/g, (m) => { comments.push(m); return "~~CMT" + (comments.length - 1) + "~~"; });
  // xml tags + attributes
  s = s.replace(/(&lt;\/?)([a-zA-Z][\w-]*)([\s\S]*?)(\/?&gt;)/g, (m, open, name, attrs, close) => {
    const a = attrs.replace(/([\w-]+)(=)("[^"]*"|'[^']*')/g,
      (mm, nm, eq, val) => `<span class="at">${nm}</span>${eq}<span class="vl">${val}</span>`);
    return `<span class="pu">${open}</span><span class="tg">${name}</span>${a}<span class="pu">${close}</span>`;
  });
  // markdown headings & fences
  s = s.replace(/^(#{1,6} .*)$/gm, '<span class="hd">$1</span>');
  s = s.replace(/^(```.*)$/gm, '<span class="fn">$1</span>');
  // restore comments
  s = s.replace(/~~CMT(\d+)~~/g, (m, i) => `<span class="c">${comments[+i]}</span>`);
  return s;
}

function copyText(t) {
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast("Copied"), () => fallbackCopy(t));
  else fallbackCopy(t);
}
function fallbackCopy(t) {
  const ta = document.createElement("textarea");
  ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  ta.remove(); toast("Copied");
}

// ====================================================================
// Keyboard / 键盘
// ====================================================================
document.addEventListener("keydown", (e) => {
  const typing = document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA";
  const mod = e.metaKey || e.ctrlKey;   // ⌘ (Mac) or Ctrl (Windows) / 跨平台
  const k = e.key.toLowerCase();
  // bring back code edits that were just discarded; in the Code view only while nothing was typed since
  // 找回刚丢弃的代码编辑；在 Code 视图里仅当之后没有再输入时
  if (mode !== "visual" && mod && k === "z" && !e.shiftKey && (mode === "code" ? !codeDirty : !typing) && canRestoreCode()) {
    e.preventDefault(); restoreCode(); return;
  }
  if (typing || mode !== "visual") return;

  // ---- undo / redo ----
  if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && k === "y") { e.preventDefault(); redo(); return; }
  // ---- copy / paste / duplicate ----
  if (mod && k === "c") { e.preventDefault(); copySel(); return; }
  if (mod && k === "v") { e.preventDefault(); pasteSel(); return; }
  if (mod && k === "d") { e.preventDefault(); duplicateSel(); return; }
  // ---- select all / group ----
  if (mod && k === "a") { e.preventDefault(); setSel("el", activePage().elements.map(el => el.id)); render(); return; }
  if (mod && k === "g") { e.preventDefault(); if (e.shiftKey) ungroupSelection(); else groupSelection(); return; }
  // ---- z-order: ] forward / [ backward, Shift → front / back ----
  if (mod && (k === "]" || k === "}")) { e.preventDefault(); reorder(e.shiftKey ? "front" : "forward"); return; }
  if (mod && (k === "[" || k === "{")) { e.preventDefault(); reorder(e.shiftKey ? "back" : "backward"); return; }
  // ---- delete ----
  if ((e.key === "Delete" || e.key === "Backspace") && selection.ids.length) { e.preventDefault(); deleteSelected(); return; }
  // ---- arrow-key nudge (1px, Shift = 10px) ----
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key] && selection.ids.length) {
    e.preventDefault();
    if (!e.repeat) snapshot();
    const step = e.shiftKey ? 10 : 1;
    const [sx, sy] = arrows[e.key];
    selObjs().forEach(o => {
      o.x = clamp(o.x + sx * step, 0, cw() - (o.w || 0));
      o.y = clamp(o.y + sy * step, 0, ch() - (o.h || 0));
    });
    renderCanvas(); renderProps(); save();
  }
});

// lazy edit-session history: capture pre-state on focus, push it to undo ONLY on
// the first actual change (avoids polluting history with no-op focus events)
// 惰性编辑历史：聚焦时记下前态，仅在首次真正修改时入栈（避免空操作污染历史）
let editSnap = null;
function flushEditSnap() {
  if (editSnap === null) return;
  undoStack.push(editSnap);
  if (undoStack.length > HMAX) undoStack.shift();
  redoStack.length = 0;
  editSnap = null;
}
$("#props").addEventListener("focusin", (e) => {
  if (e.target.matches("input, textarea, select")) editSnap = stateNow();
});
$("#props").addEventListener("input", flushEditSnap);
$("#props").addEventListener("change", flushEditSnap);

// ====================================================================
// Misc / 杂项
// ====================================================================
function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c]));
}
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), Math.max(1800, msg.length * 60));   // long enough to read / 按长度留出阅读时间
}

// ====================================================================
// Boot / 启动
// ====================================================================
buildCanvasPresets();
boot();
loadPrefs();
// apply restored UI prefs / 应用恢复的界面偏好
$("#snapBtn").classList.toggle("active", snapGrid);
$("#toggleMemo").classList.toggle("active", !memoVisible);
if (document.body.classList.contains("tb-collapsed")) { $("#tbToggle").textContent = "▼"; $("#tbToggle").title = "Expand toolbar"; }
document.querySelector('[data-mode="visual"]').classList.add("active");
render();
