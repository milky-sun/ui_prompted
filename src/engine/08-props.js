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
    clipboardOf = { names: new Map(project.pages.map(p => [p.id, p.name])), at: new Map([[origin, new Map(project.pages.map(p => [p.id, p.id]))]]) };
    toast(`Copied ${clipboard.length}`);
  }
}
// Page ids hold only within one origin (see newOrigin). clipboardOf.at tells, for each origin the copy was followed to, which
// page a copied id is now: Apply carries it on. In any other design links are found by the name of the page.
// 页面编号只在同一来源内有效。clipboardOf.at 记录复制时的编号在各来源中对应的页面，Apply 时延续；其他设计中按页名查找
let clipboardOf = null;
function carryClipboard(before, from, pageOf) {
  const at = clipboardOf && clipboardOf.at.get(from);
  if (!at) return;
  const now = new Map();
  at.forEach((id, copied) => {
    const was = before.pages.find(p => p.id === id), page = was && pageOf(was.name);
    if (page) now.set(copied, page.id);
  });
  clipboardOf.at.set(origin, now);
}
function pasteSel() {
  if (!clipboard.length) return;
  const lost = new Set(), pageFor = (id) => {
    const at = clipboardOf.at.get(origin), name = clipboardOf.names.get(id), p = project.pages.find(q => at ? q.id === at.get(id) : q.name === name);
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

