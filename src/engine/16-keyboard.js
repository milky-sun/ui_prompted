// ====================================================================
// Keyboard / 键盘
// ====================================================================
// a field that text is typed into; a slider, color or box is none / 可输入文字的控件；滑块、颜色、勾选框不算
function isTextField(n) {
  return n.tagName === "TEXTAREA" || n.tagName === "INPUT" && !/^(range|color|checkbox|radio|button|file)$/.test(n.type);
}
document.addEventListener("keydown", (e) => {
  const at = document.activeElement, typing = isTextField(at);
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
  if (at.tagName === "INPUT") return;   // a slider or a box uses the other keys itself / 其余按键归滑块、勾选框自己用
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
  if (arrows[e.key] && selection.ids.length && at.tagName !== "SELECT") {   // in a list they choose / 在下拉框里用于选择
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
// A slider changes before it gets the focus, and may be pressed again while it has it: for such controls the press counts,
// not the focus. 滑块在获得焦点之前就已改变，且持有焦点时还可再按：这类控件以按下为准，不以聚焦为准
const EDIT_FIELDS = "#props input, #props textarea, #props select, #fillColor, #opacity";
let held = null;      // the control whose press took the state / 按下时已记录前态的控件
document.addEventListener("pointerdown", (e) => {
  const n = e.target.closest("label, input, select"), field = n && (n.control || n);
  held = null;
  if (!field || !field.matches(EDIT_FIELDS) || isTextField(field)) return;
  // what is typed elsewhere is taken in first, as a step of its own / 先确认别处输入的内容，各成一步
  if (isTextField(document.activeElement)) document.activeElement.blur();
  editSnap = stateNow(); held = field;
}, true);
document.addEventListener("focusin", (e) => {
  if (e.target !== held && e.target.matches(EDIT_FIELDS)) editSnap = stateNow();
});
document.addEventListener("focusout", (e) => { if (e.target === held) held = null; });
$("#props").addEventListener("input", flushEditSnap);
$("#props").addEventListener("change", flushEditSnap);

