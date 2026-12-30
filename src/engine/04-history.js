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

