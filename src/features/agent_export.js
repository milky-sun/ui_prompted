"use strict";
// ====================================================================
// Export for AI agents / 面向 AI agent 的导出（两个 design 页共用，首次点击 "For AI" 时才执行）
//   ui.json      structure tree = source of truth / 结构树 = 真源
//   screens/*    screenshots    = look reference  / 截图 = 观感参考
// Both carry the same element ids. 两者用同一套元素 id 互相引用。
// Not the project file: Import/Export JSON stays the lossless original. 不是项目文件。
// ====================================================================
const AGENT_FORMAT = "ui_prompted-agent";
const AGENT_VERSION = 1;          // bump on breaking changes / 不兼容变更时递增

// types that can hold other elements / 可作为容器的类型
const CONTAINER_TYPES = new Set(["rect", "card", "section", "header", "footer", "navbar", "sidebar", "topbar", "bottombar", "dialog", "sheet", "list"]);
// float above the page: never a child of what they happen to overlap / 浮层：不因重叠而成为子元素
const FLOATING_TYPES = new Set(["fab", "toast", "dialog", "sheet"]);

// ---- structure tree / 结构树 ----
function agentNode(el) {
  const n = { id: el.id, name: el.name, type: el.type, constraint: el.constraint === "fixed" ? "fixed" : "flexible" };
  if (el.text) n.text = xmlSafe(el.text);
  if (el.note && el.note.trim()) n.intent = xmlSafe(el.note).trim();
  if (el.states && el.states.length) n.states = el.states.slice();
  if (el.linkTo) n.linkTo = pageNameById(el.linkTo);
  if (el.type === "include") n.includes = el.ref ? pageNameById(el.ref) : null;
  n.box = { x: r(el.x), y: r(el.y), w: r(el.w), h: r(el.h) };
  if (el.type !== "include") {
    n.style = { opacity: el.opacity != null ? el.opacity : 1 };
    if (colorChosen(el)) n.style.color = el.color;
    if (el.textPos) n.style.textPos = el.textPos;
  } else if (el.opacity != null && el.opacity !== 1) n.style = { opacity: el.opacity };
  return n;
}
// Groups become nodes. Otherwise an element belongs to the smallest container that fully
// encloses it and is drawn before it. 编组成为节点；其余按"完全包含且先绘制的最小容器"归属。
function agentTree(page) {
  const els = page.elements, nodes = new Map(els.map(e => [e, agentNode(e)]));
  const roots = [], groups = new Map();
  const inside = (b, c) => b.x >= c.x - 1 && b.y >= c.y - 1 && b.x + b.w <= c.x + c.w + 1 && b.y + b.h <= c.y + c.h + 1;
  const container = (b, before, ok) => {
    let best = null;
    for (let i = 0; i < before; i++) {
      const c = els[i];
      if (CONTAINER_TYPES.has(c.type) && ok(c) && inside(b, c) && (!best || c.w * c.h <= best.w * best.h)) best = c;
    }
    return best;
  };
  const attach = (node, parent) => {
    if (parent) (parent.children = parent.children || []).push(node); else roots.push(node);
  };
  els.forEach((e, i) => {
    if (!e.groupId) { const c = FLOATING_TYPES.has(e.type) ? null : container(e, i, () => true); attach(nodes.get(e), c && nodes.get(c)); return; }
    let g = groups.get(e.groupId);
    if (!g) {
      const ms = els.filter(x => x.groupId === e.groupId);
      const x = Math.min(...ms.map(m => m.x)), y = Math.min(...ms.map(m => m.y));
      const b = { x, y, w: Math.max(...ms.map(m => m.x + m.w)) - x, h: Math.max(...ms.map(m => m.y + m.h)) - y };
      g = { id: e.groupId, type: "group", box: { x: r(b.x), y: r(b.y), w: r(b.w), h: r(b.h) }, children: [] };
      groups.set(e.groupId, g);
      const c = container(b, i, c => c.groupId !== e.groupId);
      attach(g, c && nodes.get(c));
    }
    const c = container(e, i, c => c.groupId === e.groupId);
    attach(nodes.get(e), c ? nodes.get(c) : g);
  });
  return roots;
}

// file-safe, unique screenshot base names per page / 每页截图文件名（安全且唯一）
function screenFiles() {
  const used = new Set(), out = new Map();
  project.pages.forEach(p => {
    const safe = p.name.trim().replace(/[\\/:*?"<>|\x00-\x1f]+/g, "").replace(/\s+/g, "-").replace(/^\.+/, "").toLowerCase();
    // file systems allow 255 bytes for a name; 60 code units are at most 180 bytes / 文件名上限 255 字节
    const f = uniqueName(used, cutText(safe, 60).replace(/…$/, "") || "page");
    used.add(f); out.set(p.id, f);
  });
  return out;
}

function buildAgentExport(files) {
  const home = project.pages.find(p => p.isHome);
  const ui = {
    format: AGENT_FORMAT,
    version: AGENT_VERSION,
    revision: "",
    guide: {
      source: "This tree is the source of truth. Screenshots only show the intended look.",
      box: "x/y/w/h are approximate references measured on this page's canvas, not exact values. Adapt the layout to real screen sizes.",
      constraint: { fixed: "Must follow: content, order and relative position as drawn.", flexible: "Free to improve." },
      style: "No color means none was chosen; see the screenshot for the default look.",
      states: "UI states to implement in addition to the default look.",
      intent: "Why the element is there or how it should behave.",
      ids: "id is shared with the labeled screenshots. name is unique within a page.",
      revision: "Fingerprint of this design. Ask for the changes since a revision instead of reading everything again.",
      children: "Nesting comes from groups and from which element visually contains which.",
      stacking: "Element names from back to front. Given only where the picture is stacked in another order than the tree lists the elements.",
    },
    target: project.target || CFG.defaultTarget,
    entryPage: home ? home.name : null,
    pages: project.pages.map(p => {
      const pg = { id: p.id, name: p.name, canvas: { w: p.canvasW, h: p.canvasH } };
      if (files) pg.screenshots = { clean: `screens/${files.get(p.id)}.png`, labeled: `screens/${files.get(p.id)}.labeled.png` };
      if (p.memos.length) pg.memos = p.memos.map(m => ({ id: m.id, x: r(m.x), y: r(m.y), text: xmlSafe(m.text) }));
      pg.elements = agentTree(p);
      // nesting gathers elements that are drawn apart; keep the drawing order where the two differ
      // 层级会把分开绘制的元素归到一起；与绘制顺序不同时，另外写出绘制顺序
      const drawn = p.elements.map(e => e.name);
      if (!AgentDiff.same(drawn, AgentDiff.flatten(pg.elements).map(n => n.name))) pg.stacking = drawn;
      return pg;
    }),
  };
  ui.revision = AgentDiff.revision(ui);
  return ui;
}

// ---- changes since the last hand-over / 自上次交付以来的变更 ----
// The baseline is whatever was last given to the agent from this browser. 基线 = 本浏览器最近一次交给 agent 的内容
const AGENT_BASE_KEY = CFG.storeKey + "-agent-base";
function agentBase() { try { return JSON.parse(localStorage.getItem(AGENT_BASE_KEY)); } catch (e) { return null; } }
function setAgentBase(ui) {
  try { localStorage.setItem(AGENT_BASE_KEY, JSON.stringify(ui)); }
  catch (e) { console.warn("Could not remember this export", e); toast("Storage full — changes cannot be tracked"); }
}
function copyChanges() {
  const now = buildAgentExport(), d = AgentDiff.diff(agentBase(), now);
  if (d.unchanged) { toast("No changes since the last export"); return; }
  copyText(JSON.stringify({ format: "ui_prompted-changes", version: 1, guide: "Only what changed since revision `from`. Everything else stays as it was.", ...d }, null, 2));
  setAgentBase(now);
}

// ---- apply edits proposed by an agent (file written by mcp_server.mjs) / 应用 agent 的修改提案 ----
// A field is changed only if it still has the value the agent saw. One undo reverts all.
// 仅当字段仍是 agent 当时看到的值才修改；一次撤销可全部还原。
function applyAgentEdits(data) {
  if (!data || data.format !== AgentDiff.EDITS_FORMAT || !Array.isArray(data.edits)) throw new Error("Not an agent edits file");
  if (data.version !== AgentDiff.EDITS_VERSION) throw new Error("Unsupported edits version");
  if (!settleCode()) return { applied: 0, skipped: ["unapplied code edits"] };
  const names = project.pages.map(p => p.name), todo = [], skipped = [];
  data.edits.forEach(ed => {
    const page = project.pages.find(p => p.name === ed.page), el = page && page.elements.find(e => e.name === ed.name);
    const where = `${ed.page} / ${ed.name}`;
    if (!el) { skipped.push(where + ": not found"); return; }
    try { AgentDiff.checkSet(ed.set, names); } catch (err) { skipped.push(`${where}: ${err.message}`); return; }
    const node = agentNode(el);
    Object.entries(ed.set).forEach(([k, v]) => {
      if (el.type === "include" && k !== "box" && k !== "intent" && k !== "constraint") { skipped.push(`${where}.${k}: not available for include`); return; }
      const cur = AgentDiff.valueOf(node, k);
      if (k === "color" && typeof v === "string") v = v.toLowerCase();         // as in migrate()
      const want = k === "box" ? Object.assign({}, cur, v) : v;
      if (AgentDiff.same(cur, want)) return;                                  // already so / 已是该值
      let was = (ed.was || {})[k];
      if (k === "color" && typeof was === "string") was = was.toLowerCase();
      if (!AgentDiff.same(cur, was)) { skipped.push(`${where}.${k}: changed here since the export`); return; }
      todo.push({ page, el, k, v });
    });
  });
  if (todo.length) {
    snapshot();
    todo.forEach(({ el, k, v }) => {
      if (k === "intent") el.note = v;
      else if (k === "linkTo") { const p = project.pages.find(x => x.name === v); el.linkTo = p ? p.id : null; }
      else if (k === "box") Object.assign(el, v);
      else if (k === "states") el.states = STATES.filter(s => v.includes(s));
      else el[k] = v;                                                         // text, constraint, color
    });
    const page = todo[0].page;
    project.activePageId = page.id;
    setSel("el", [...new Set(todo.filter(t => t.page === page).map(t => t.el.id))]);
    render();
  }
  if (skipped.length) console.warn("Agent edits skipped:", skipped);
  toast(`Applied ${todo.length} change${todo.length === 1 ? "" : "s"}` + (skipped.length ? `, skipped ${skipped.length} (see console)` : "") + (todo.length ? " — ⌘/Ctrl+Z to undo" : ""));
  return { applied: todo.length, skipped };
}
const editsInput = document.createElement("input");
editsInput.type = "file"; editsInput.accept = ".json,application/json"; editsInput.style.display = "none";
document.body.appendChild(editsInput);
editsInput.addEventListener("change", () => {
  const f = editsInput.files[0];
  if (f) f.text().then(t => applyAgentEdits(JSON.parse(t))).catch(err => { console.warn("Edits failed", err); toast("Could not apply: " + err.message); });
  editsInput.value = "";
});

// ---- screenshots / 截图 ----
// Drawn from the model, so selection, badges and memos never appear. 由模型重绘，不含选中框/徽标/备忘。
function pageSvg(page, labeled) {
  const W = page.canvasW, H = page.canvasH;
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("xmlns", SVGNS);
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  rect(svg, 0, 0, W, H, "#fafafa", 1, "none", 0);
  page.elements.forEach(el => {
    const g = document.createElementNS(SVGNS, "g");
    g.setAttribute("transform", `translate(${el.x},${el.y})`);
    drawShapes(g, el, 0);
    svg.appendChild(g);
  });
  if (labeled) page.elements.forEach(el => {
    const fixed = el.constraint === "fixed", col = fixed ? "#c2410c" : "#7c5cd6";
    const g = document.createElementNS(SVGNS, "g");
    g.setAttribute("transform", `translate(${el.x},${el.y})`);
    rect(g, 0, 0, el.w, el.h, "#ffffff", 0, col, 0);
    const w = el.id.length * 6.2 + 8;
    rect(g, 0, 0, w, 13, col, 0.95, "none", 0);
    label(g, 4, 10, el.id, "#ffffff", 10, "start", 700);
    svg.appendChild(g);
  });
  return svg;
}
function pagePng(page, labeled) {
  return new Promise((resolve, reject) => {
    const src = xmlSafe(new XMLSerializer().serializeToString(pageSvg(page, labeled)));
    const scale = Math.min(2, 4096 / Math.max(page.canvasW, page.canvasH));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(page.canvasW * scale); c.height = Math.round(page.canvasH * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? resolve(b) : reject(new Error("PNG encoding failed")), "image/png");
    };
    img.onerror = () => reject(new Error("Could not draw " + page.name));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);   // data: keeps the canvas untainted under file://
  });
}

// ---- minimal ZIP writer (stored, no compression) / 极简 ZIP（仅存储，不压缩） ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function makeZip(files) {   // [{ name, data: Uint8Array }]
  const enc = new TextEncoder(), parts = [], central = [];
  const d = new Date();
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1;
  const date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  let offset = 0, cdSize = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
    // fields shared by the local and central headers; flag 0x800 = UTF-8 names
    const common = v => { v.u16(20); v.u16(0x800); v.u16(0); v.u16(time); v.u16(date); v.u32(crc); v.u32(n); v.u32(n); v.u16(name.length); v.u16(0); };
    const lh = header(30, v => { v.u32(0x04034b50); common(v); });
    const ch = header(46, v => { v.u32(0x02014b50); v.u16(20); common(v); v.u16(0); v.u16(0); v.u16(0); v.u32(0); v.u32(offset); });
    parts.push(lh, name, f.data); central.push(ch, name);
    offset += 30 + name.length + n; cdSize += 46 + name.length;
  });
  const end = header(22, v => { v.u32(0x06054b50); v.u16(0); v.u16(0); v.u16(files.length); v.u16(files.length); v.u32(cdSize); v.u32(offset); v.u16(0); });
  return new Blob([...parts, ...central, end], { type: "application/zip" });

  function header(size, fill) {
    const dv = new DataView(new ArrayBuffer(size)); let p = 0;
    fill({ u16(x) { dv.setUint16(p, x, true); p += 2; }, u32(x) { dv.setUint32(p, x, true); p += 4; } });
    return new Uint8Array(dv.buffer);
  }
}

async function buildAgentPackage() {
  const names = screenFiles(), enc = new TextEncoder();
  const ui = buildAgentExport(names), files = [{ name: "ui.json", data: enc.encode(JSON.stringify(ui, null, 2)) }];
  for (const p of project.pages) {
    for (const labeled of [false, true]) {
      const png = await pagePng(p, labeled);
      files.push({ name: `screens/${names.get(p.id)}${labeled ? ".labeled" : ""}.png`, data: new Uint8Array(await png.arrayBuffer()) });
    }
  }
  const zip = makeZip(files);
  setAgentBase(ui);
  return zip;
}

// ---- menu / 菜单 ----
function copyScreenshot() {
  const page = activePage();
  const save = () => pagePng(page, false).then(b => { download(b, screenFiles().get(page.id) + ".png"); toast("Clipboard unavailable — downloaded PNG"); });
  const fail = err => { console.warn("Screenshot failed", err); toast("Screenshot failed: " + err.message); };
  if (!navigator.clipboard || !window.ClipboardItem) { save().catch(fail); return; }
  // pass the promise directly: Safari requires write() inside the click / Safari 需在点击内同步调用
  navigator.clipboard.write([new ClipboardItem({ "image/png": pagePng(page, false) })])
    .then(() => toast("Copied screenshot of this page"), () => save().catch(fail));
}
function openAgentMenu(btn) {       // called by the toolbar / 由工具栏调用
  if (mode === "code" && codeDirty) { toast("Apply your code edits first"); return; }
  const b = btn.getBoundingClientRect();
  openPopmenu(b.left, b.bottom + 4, [
    { label: "📦 Download package (JSON + screenshots)", action: () => {
        toast("Building package…");
        buildAgentPackage().then(z => { download(z, CFG.agentFilename || "ui-for-ai.zip"); toast("Downloaded package"); })
          .catch(err => { console.warn("Package failed", err); toast("Package failed: " + err.message); });
      } },
    { label: "{ } Copy JSON", action: () => { const ui = buildAgentExport(); copyText(JSON.stringify(ui, null, 2)); setAgentBase(ui); } },
    { label: "Δ Copy changes since last export", disabled: !agentBase(), action: copyChanges },
    { label: "🖼 Copy screenshot (this page)", action: copyScreenshot },
    { sep: true },
    { label: "✎ Apply agent edits…", action: () => editsInput.click() },
  ]);
}
