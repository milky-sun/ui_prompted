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

