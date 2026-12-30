// ---- Init / 初始化 ----
function freshProject() {
  project = { pages: [], activePageId: null, seq: 0 };
  newOrigin();
  const p = createPage("Home");
  p.isHome = true;
  project.activePageId = p.id;
}
function createPage(name) {
  const p = {
    id: nextId("p"),
    name: name || ("Page " + (project.pages.length + 1)),
    isHome: false, elements: [], memos: [],
    canvasW: CFG.defaultCanvas.w, canvasH: CFG.defaultCanvas.h,
  };
  project.pages.push(p);
  return p;
}
// ---- semantic names / 语义名 ----
// Every element has a name that is unique within its page, so an AI can refer to it.
// 每个元素都有页内唯一的语义名，便于 AI 指代。
function cleanName(v) { return String(v == null ? "" : v).trim().replace(/[<>&"'`]/g, "").replace(/\s+/g, "-"); }
function uniqueName(used, want) {
  if (!used.has(want)) return want;
  const base = want.replace(/-\d+$/, "");
  let n = 2;
  while (used.has(base + "-" + n)) n++;
  return base + "-" + n;
}
function usedNames(page, except) { return new Set(page.elements.filter(e => e !== except).map(e => e.name)); }
function newName(page, type) { return uniqueName(usedNames(page), type + "-1"); }
// give missing names, resolve duplicates (first one keeps its name) / 补全并去重
function ensureNames(page) {
  const used = new Set();
  const missing = [];
  (page.elements || []).forEach(e => {
    e.name = cleanName(e.name);
    if (!e.name || used.has(e.name)) { missing.push(e); return; }
    used.add(e.name);
  });
  missing.forEach(e => { e.name = uniqueName(used, e.name || e.type + "-1"); used.add(e.name); });
}

// "Page n" that no page has yet; links go by name, so two pages must not share one / 未被占用的 "Page n"（链接按页名解析，不能重名）
function freePageName(pages, n) {
  while (pages.some(q => q.name === "Page " + n)) n++;
  return "Page " + n;
}

// links, includes and the Markdown go by page name, so no two pages may share one: the first keeps it
// 链接、include 与 Markdown 都按页名解析，页名不能重复：第一个保留原名
function uniquePageTitle(pages, want) {
  let name = want, n = 2;
  while (pages.some(q => q.name === name)) name = `${want} (${n++})`;
  return name;
}

// fill defaults for old data / 兼容旧数据
function migrate() {
  if (!project.pages) return;
  if (!project.target) project.target = CFG.defaultTarget;
  project.pages.forEach((p, i) => {
    if (!p.canvasW) p.canvasW = CFG.defaultCanvas.w;
    if (!p.canvasH) p.canvasH = CFG.defaultCanvas.h;
    if (!p.memos) p.memos = [];
    p.name = xmlSafe(p.name);
    if (!p.name.trim()) p.name = freePageName(project.pages, i + 1);   // the Markdown needs a heading / Markdown 需要标题
    p.memos.forEach(m => { m.text = xmlSafe(m.text); });
    // no color in old data: it is drawn in the default of its type, so the exports must say that one
    // 旧数据没有颜色时按类型默认色绘制，导出也要写同一颜色
    (p.elements || []).forEach(e => { if (!e.color && (TYPES[e.type] || {}).color) e.color = TYPES[e.type].color; });
    // one way of writing a color, because white is compared with "#ffffff" / 颜色统一为小写，因为白色按 "#ffffff" 比较
    (p.elements || []).forEach(e => { if (typeof e.color === "string") e.color = e.color.toLowerCase(); });
    (p.elements || []).forEach(e => { e.text = xmlSafe(e.text); e.note = xmlSafe(e.note); if (e.ref === undefined) e.ref = null; if (e.groupId === undefined) e.groupId = null; if (e.textPos === undefined) e.textPos = null; e.constraint = e.constraint === "fixed" ? "fixed" : "flexible"; e.states = STATES.filter(st => (Array.isArray(e.states) ? e.states : []).includes(st)); });
    ensureNames(p);
  });
  project.pages.forEach((p, i, all) => { if (all.findIndex(q => q.name === p.name) < i) p.name = uniquePageTitle(all, p.name); });
}

