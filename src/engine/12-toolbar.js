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
  } else if (act === "agent") {
    loadPart("agent"); openAgentMenu(btn);             // features run when first used / 功能代码首次使用时才执行
  } else if (act === "importhtml") {
    loadPart("html_import"); openImportMenu(btn);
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

