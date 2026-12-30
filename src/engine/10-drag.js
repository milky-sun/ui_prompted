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

// The element an event is meant for. While the canvas holds the pointer it is the target itself; then look at what lies
// under the pointer. 事件所指的元素。画布捕获指针时，事件目标是画布本身，此时改为查看指针下方
function elementOf(e) {
  const hit = [e.target, ...document.elementsFromPoint(e.clientX, e.clientY)].map(n => n.closest(".el, .memo-card")).find(Boolean);
  return hit && hit.dataset.kind === "el" ? activePage().elements.find(x => x.id === hit.dataset.id) : undefined;
}

let press = null;     // the last press: where, how far it moved, on which element, and the element of the press before / 最近一次按下
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;         // the right button only opens the menu / 右键只打开菜单
  const pressed = elementOf(e);
  press = { x: e.clientX, y: e.clientY, far: 0, id: pressed && pressed.id, before: press && press.id };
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
  if (press) press.far = Math.max(press.far, Math.hypot(e.clientX - press.x, e.clientY - press.y));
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
// Not by "dblclick": pointerdown draws the elements anew, and for a pressed node that is gone the browser sends neither click
// nor dblclick. mouseup still counts the clicks. 不能用 dblclick：pointerdown 会重绘元素，被按下的节点消失后浏览器不再发送 click 和 dblclick；mouseup 仍带有点击次数
canvas.addEventListener("mouseup", (e) => {
  if (mode !== "visual" || e.button !== 0 || e.detail !== 2 || e.shiftKey) return;
  const el = elementOf(e);
  if (!el || el.type === "include") return;
  // the count is 2 also when the second press became a drag or a frame; a trembling hand is no drag
  // 第二次按下变成拖动或框选时次数也是 2；轻微抖动不算拖动
  if (!press || press.far > 4 || press.id !== el.id || press.before !== el.id) return;
  setSel("el", [el.id]); renderCanvas(); renderProps();
  editTextInline(el);
});

// right-click an element → context menu (reuses the popup menu) / 右键元素 → 上下文菜单
canvas.addEventListener("contextmenu", (e) => {
  if (mode !== "visual") return;
  const el = elementOf(e);
  if (!el) return;
  e.preventDefault();
  const id = el.id;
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
  // over the element, but inside the window / 位于元素上方，但不超出窗口
  inp.style.left = clamp(r.left + el.x * scale, 4, Math.max(4, window.innerWidth - 80)) + "px";
  inp.style.top  = clamp(r.top + el.y * scale, 4, Math.max(4, window.innerHeight - 40)) + "px";
  inp.style.width = Math.max(60, el.w * scale) + "px";
  document.body.appendChild(inp);
  inlineEditor = inp;
  inp.focus(); inp.select();
  const orig = el.text || "", shown = inp.value;
  editSnap = stateNow();                // pre-edit state; pushed on first change
  const undos = undoStack.slice(), redos = redoStack.slice();
  let done = false;
  const commit = (keep) => {
    if (done) return; done = true;
    el.text = keep && inp.value !== shown ? inp.value : orig;   // Escape restores original / Esc 还原
    if (el.text === orig) {                    // no change kept → no step to undo / 没有改动就不留撤销步骤
      editSnap = null;
      undoStack.splice(0, Infinity, ...undos); redoStack.splice(0, Infinity, ...redos);
    }
    save();
    inp.remove(); inlineEditor = null; renderCanvas();
    // The editor may close because something in the panel is being pressed: the panel is not built anew then, or the press is lost.
    // 可能正是因为按下了属性面板里的控件才关闭：此时不能重建面板，否则这次按下会丢失
    const field = $("#pText"), sel = selObjs();
    if (field && selection.kind === "el" && sel.length === 1 && sel[0] === el) field.value = el.text; else renderProps();
  };
  inp.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.isComposing || ev.keyCode === 229) return;       // the input method takes this key / 该按键由输入法处理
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

