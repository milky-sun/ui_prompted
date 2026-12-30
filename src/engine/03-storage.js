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

