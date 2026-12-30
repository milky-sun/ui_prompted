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

