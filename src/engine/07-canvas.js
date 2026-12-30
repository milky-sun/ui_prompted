function renderCanvas() {
  const page = activePage();
  const W = cw(), H = ch();
  canvas.setAttribute("viewBox", `0 0 ${W} ${H}`);
  applyZoom();   // sets width/height from zoom / 按缩放设置宽高

  elLayer.innerHTML = "";
  memoLayer.innerHTML = "";
  overlay.innerHTML = "";

  page.elements.forEach(el => elLayer.appendChild(buildElement(el)));
  memoLayer.style.display = memoVisible ? "" : "none";
  page.memos.forEach(m => memoLayer.appendChild(buildMemo(m)));

  // empty-canvas hint / 空画布提示
  if (!page.elements.length && !page.memos.length && mode === "visual") {
    label(overlay, W / 2, H / 2, "Drag an element here", "#c4c9d2", 16, "middle");
  }

  if (selection.ids.length && mode !== "preview") {
    const objs = selObjs();
    const single = objs.length === 1;
    objs.forEach(o => drawSelection(o.x, o.y, o.w || 200, o.h || 80, single));
  }
}

// build a top-level (interactive) element / 构建可交互的顶层元素
function buildElement(el) {
  const g = document.createElementNS(SVGNS, "g");
  g.setAttribute("class", "el" + (mode === "preview" && el.linkTo ? " preview-link" : ""));
  g.setAttribute("transform", `translate(${el.x},${el.y})`);
  g.dataset.id = el.id;
  g.dataset.kind = "el";
  drawShapes(g, el, 0);

  // note badge / 注释标记
  if (el.note && el.note.trim()) {
    const n = document.createElementNS(SVGNS, "text");
    n.setAttribute("x", 5); n.setAttribute("y", 15);
    n.setAttribute("font-size", "12"); n.setAttribute("fill", "#caa53a");
    n.textContent = "📝";
    const ttl = document.createElementNS(SVGNS, "title");
    ttl.textContent = el.note; n.appendChild(ttl);
    g.appendChild(n);
  }
  // fixed badge / 固定约束标记
  if (el.constraint === "fixed") label(g, el.note && el.note.trim() ? 20 : 5, 15, "📌", "#c2410c", 11);
  // states badge / 状态标记
  if (el.states && el.states.length) {
    const txt = el.states.join(" · "), bw = txt.length * 5.6 + 12;
    const b = document.createElementNS(SVGNS, "g");
    b.setAttribute("transform", `translate(${Math.max(el.w - bw, -el.x)},${el.h - 6})`);
    b.setAttribute("pointer-events", "none");
    rect(b, 0, 0, bw, 14, "#7c5cd6", 0.92, "none", 7);
    label(b, bw / 2, 10.5, txt, "#ffffff", 9.5, "middle", 600);
    g.appendChild(b);
  }
  // link badge / 链接标记
  if (el.linkTo) {
    const t = document.createElementNS(SVGNS, "text");
    t.setAttribute("x", el.w - 6); t.setAttribute("y", 16);
    t.setAttribute("text-anchor", "end"); t.setAttribute("font-size", "12");
    t.setAttribute("fill", "#5b9dff"); t.textContent = "🔗";
    g.appendChild(t);
  }
  return g;
}

// resolve {x, y, anchor} for an element's text given its 9-anchor position
// (default position per type comes from TYPES[type].textPos)
// 依据 9 宫格位置算出文本的 {x, y, anchor}（各类型默认位置取自 TYPES[type].textPos）
function textXY(el, size) {
  const pos = el.textPos || (TYPES[el.type] || {}).textPos || "mc";
  const row = pos[0], col = pos[1], pad = 10;
  let x, anchor;
  if (col === "l") { x = pad; anchor = "start"; }
  else if (col === "r") { x = el.w - pad; anchor = "end"; }
  else { x = el.w / 2; anchor = "middle"; }
  let y;
  if (row === "t") y = size + 6;
  else if (row === "b") y = el.h - 8;
  else y = el.h / 2 + size * 0.35;
  return { x, y, anchor };
}

// draw the shapes for an element into a group (local coords, no events)
// Per-type drawing lives in TYPES[type].draw (from APP_CONFIG); include stays
// engine-built-in because it reads project and recurses.
// 把元素的形状画进一个分组（局部坐标，无事件）。各类型绘制在 TYPES[type].draw；
// include 内置于引擎（需访问 project 并递归）。depth 用于限制 include 递归。
function drawShapes(g, el, depth) {
  if (el.type === "include") {
    const op = el.opacity != null ? el.opacity : 1;
    rect(g, 0, 0, el.w, el.h, "#eef2ff", op, "#5b9dff", 8);
    const ref = el.ref ? project.pages.find(p => p.id === el.ref) : null;
    label(g, 6, 14, "📦 " + (ref ? ref.name : "(no page)"), "#3a6dd0", 11, "start", 600);
    if (ref && depth < 1) {
      // scaled snapshot of the referenced page / 引用页面的缩放快照
      const pad = 4, top = 18;
      const sc = Math.min((el.w - pad * 2) / (ref.canvasW || CFG.defaultCanvas.w), (el.h - top - pad) / (ref.canvasH || CFG.defaultCanvas.h));
      const inner = document.createElementNS(SVGNS, "g");
      inner.setAttribute("transform", `translate(${pad},${top}) scale(${sc})`);
      inner.setAttribute("pointer-events", "none");
      const bg = document.createElementNS(SVGNS, "rect");
      bg.setAttribute("width", ref.canvasW || CFG.defaultCanvas.w); bg.setAttribute("height", ref.canvasH || CFG.defaultCanvas.h);
      bg.setAttribute("fill", "#fafafa"); inner.appendChild(bg);
      (ref.elements || []).forEach(ce => {
        const cg = document.createElementNS(SVGNS, "g");
        cg.setAttribute("transform", `translate(${ce.x},${ce.y})`);
        drawShapes(cg, ce, depth + 1); // depth+1 → nested includes won't expand
        inner.appendChild(cg);
      });
      g.appendChild(inner);
    } else if (ref) {
      label(g, el.w / 2, el.h / 2 + 10, "(nested)", "#9aa0ad", 10, "middle");
    }
    return;
  }
  const t = TYPES[el.type];
  if (t && t.draw) {
    // types without a box of their own fade as a whole / 没有底框的类型整体变淡
    // in a group of their own: the signs that buildElement adds stay clear / 放在单独的组里，注释、链接等标记不变淡
    if (t.fade && el.opacity != null && el.opacity !== 1) {
      const s = document.createElementNS(SVGNS, "g");
      s.setAttribute("opacity", el.opacity);
      g.appendChild(s); g = s;
    }
    t.draw(g, el);
  } else {
    // unknown type (e.g. md from another platform pasted into Code view) / 未知类型兜底
    const op = el.opacity != null ? el.opacity : 1;
    rect(g, 0, 0, el.w, el.h, colorChosen(el) ? el.color : "#f0f0f0", op, "#c4c9d2", 4);
    label(g, 6, 16, "? " + el.type, ink(el, "#8a8f99"), 11, "start");
  }
}

function buildMemo(m) {
  const g = document.createElementNS(SVGNS, "g");
  g.setAttribute("class", "memo-card");
  g.setAttribute("transform", `translate(${m.x},${m.y})`);
  g.dataset.id = m.id; g.dataset.kind = "memo";
  const w = m.w || 180, h = m.h || 70;
  rect(g, 0, 0, w, h, "#fff4c2", 0.96, "#d9b94a", 6);
  const corner = document.createElementNS(SVGNS, "path");
  corner.setAttribute("d", `M${w-14},0 L${w},14 L${w-14},14 Z`);
  corner.setAttribute("fill", "#e0c45a");
  g.appendChild(corner);
  wrapText(g, 8, 18, m.text || "vibe...", w - 14, 13, "#5b4d12");
  return g;
}

// color for a text drawn on the element's own fill: the usual color, or white where white is easier to read
// (a dark fill). The fill is taken as painted over white, like everywhere else.
// 画在元素自身底色上的文字颜色：默认用 color；底色较深、白色更易读时用白色。半透明底按白底计算。
function luminance(hex, a) {       // relative luminance (WCAG) over white, + 0.05 / 白底上的相对亮度
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
  const [r, g, b] = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) * a + 255 * (1 - a)) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
}
function ink(el, color) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(el.color || "");
  if (!m) return color;
  const op = el.opacity != null ? el.opacity : 1;
  const fill = luminance(m[0], op), own = luminance(color, 1);
  return 1.05 / fill > Math.max(fill, own) / Math.min(fill, own) ? "#ffffff" : color;
}

// ---- SVG helpers / SVG 辅助 ----
function rect(parent, x, y, w, h, fill, op, stroke, r) {
  const e = document.createElementNS(SVGNS, "rect");
  e.setAttribute("x", x); e.setAttribute("y", y);
  e.setAttribute("width", w); e.setAttribute("height", h);
  e.setAttribute("rx", r || 0);
  e.setAttribute("fill", fill || "#ffffff");
  e.setAttribute("fill-opacity", op != null ? op : 1);
  e.setAttribute("stroke", stroke || "#3a3d47");
  e.setAttribute("stroke-width", "1.5");
  parent.appendChild(e);
}
function label(parent, x, y, txt, fill, size, anchor, weight) {
  const e = document.createElementNS(SVGNS, "text");
  e.setAttribute("x", x); e.setAttribute("y", y);
  e.setAttribute("fill", fill); e.setAttribute("font-size", size || 13);
  e.setAttribute("text-anchor", anchor || "start");
  if (weight) e.setAttribute("font-weight", weight);
  e.setAttribute("font-family", "sans-serif");
  e.textContent = txt;
  parent.appendChild(e);
}
function line(parent, x1, y1, x2, y2, color) {
  const e = document.createElementNS(SVGNS, "line");
  e.setAttribute("x1", x1); e.setAttribute("y1", y1);
  e.setAttribute("x2", x2); e.setAttribute("y2", y2);
  e.setAttribute("stroke", color); e.setAttribute("stroke-width", "1");
  parent.appendChild(e);
}
function circle(parent, cx, cy, r, fill, stroke) {
  const e = document.createElementNS(SVGNS, "circle");
  e.setAttribute("cx", cx); e.setAttribute("cy", cy); e.setAttribute("r", r);
  e.setAttribute("fill", fill || "#fff");
  if (stroke && stroke !== "none") { e.setAttribute("stroke", stroke); e.setAttribute("stroke-width", "1.5"); }
  parent.appendChild(e);
}
function wrapText(parent, x, y, txt, maxW, size, fill) {
  const words = String(txt).split(/\s+/);
  const charW = size * 0.6;
  const perLine = Math.max(1, Math.floor(maxW / charW));
  let line = "", ly = y, lines = 0;
  const flush = () => {
    const t = document.createElementNS(SVGNS, "text");
    t.setAttribute("x", x); t.setAttribute("y", ly);
    t.setAttribute("font-size", size); t.setAttribute("fill", fill);
    t.setAttribute("font-family", "sans-serif");
    t.textContent = line;
    parent.appendChild(t); ly += size + 3; lines++;
  };
  for (const w of words) {
    if ((line + " " + w).trim().length > perLine && line) { flush(); line = w; }
    else { line = (line + " " + w).trim(); }
    if (lines >= 4) break;
  }
  if (line && lines < 5) flush();
}

function drawSelection(x, y, w, h, withHandle) {
  const o = document.createElementNS(SVGNS, "rect");
  o.setAttribute("class", "sel-outline");
  o.setAttribute("x", x - 2); o.setAttribute("y", y - 2);
  o.setAttribute("width", w + 4); o.setAttribute("height", h + 4);
  overlay.appendChild(o);
  if (withHandle) {  // resize handle only for a single selection / 单选时才显示缩放手柄
    const hd = document.createElementNS(SVGNS, "rect");
    hd.setAttribute("class", "resize-handle");
    hd.setAttribute("x", x + w - 5); hd.setAttribute("y", y + h - 5);
    hd.setAttribute("width", 12); hd.setAttribute("height", 12);
    hd.setAttribute("rx", 2);
    hd.dataset.handle = "resize";
    overlay.appendChild(hd);
  }
}

// rubber-band selection rectangle / 框选矩形
function drawBand(x, y, w, h) {
  const b = document.createElementNS(SVGNS, "rect");
  b.setAttribute("x", x); b.setAttribute("y", y);
  b.setAttribute("width", w); b.setAttribute("height", h);
  b.setAttribute("fill", "rgba(91,157,255,0.12)");
  b.setAttribute("stroke", "#5b9dff"); b.setAttribute("stroke-width", "1");
  b.setAttribute("stroke-dasharray", "3 2"); b.setAttribute("pointer-events", "none");
  overlay.appendChild(b);
}

