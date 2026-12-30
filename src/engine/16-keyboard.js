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

