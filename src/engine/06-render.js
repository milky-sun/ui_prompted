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

