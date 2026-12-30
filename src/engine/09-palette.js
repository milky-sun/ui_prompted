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

