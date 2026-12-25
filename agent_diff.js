"use strict";
// ====================================================================
// Shared by the design pages (classic script) and mcp_server.mjs (require).
// 页面与 MCP 服务器共用：版本指纹、差异、修改提案的校验。不依赖 DOM。
// ====================================================================
const AgentDiff = (() => {
  const EDITS_FORMAT = "ui_prompted-edits", EDITS_VERSION = 1;
  const STATE_NAMES = ["empty", "loading", "error", "disabled"];
  const FIELDS = ["text", "intent", "states", "constraint", "box", "color", "linkTo"];   // editable by an agent / agent 可改的字段
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Fingerprint of the design itself: ids and file names do not count (cyrb53). 内容指纹，不含 id 与文件名
  function revision(ui) {
    const s = JSON.stringify([ui.target, ui.entryPage, ui.pages], (k, v) => k === "id" || k === "screenshots" ? undefined : v);
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0");
  }

  // tree → list; the parent is the nearest named element, a group is known by its first member
  // 树 → 列表；parent 为最近的具名祖先，编组以首个成员命名
  function flatten(nodes, parent = null, group = null, out = []) {
    (nodes || []).forEach(n => {
      if (n.type === "group") {
        const first = flatten(n.children)[0];
        flatten(n.children, parent, first ? first.name : null, out);
      } else {
        const { children, ...own } = n;
        out.push({ ...own, parent, ...(group ? { group } : {}) });
        flatten(children, n.name, null, out);
      }
    });
    return out;
  }
  // pair by name, then leftovers by id (= renamed) / 先按名字配对，剩余按 id 配对（视为改名）
  function pair(olds, news, extra = () => true) {
    const pairs = [], left = new Set(olds), added = [];
    const take = (n, o) => { pairs.push([o, n]); left.delete(o); };
    const rest = news.filter(n => { const o = olds.find(x => x.name === n.name); if (o) take(n, o); return !o; });
    rest.forEach(n => { const o = [...left].find(x => x.id === n.id && extra(x, n)); if (o) take(n, o); else added.push(n); });
    return { pairs, added, removed: [...left] };
  }
  function fieldChanges(o, n, skip) {
    const out = {};
    new Set([...Object.keys(o), ...Object.keys(n)]).forEach(k => { if (!skip.includes(k) && !same(o[k], n[k])) out[k] = { from: o[k] ?? null, to: n[k] ?? null }; });
    return out;
  }
  function diff(before, after) {
    const res = { from: revision(before), to: revision(after) };
    const top = fieldChanges({ target: before.target, entryPage: before.entryPage }, { target: after.target, entryPage: after.entryPage }, []);
    if (Object.keys(top).length) res.project = top;
    const pages = pair(before.pages, after.pages);
    if (pages.added.length) res.addedPages = pages.added.map(({ screenshots, ...p }) => p);
    if (pages.removed.length) res.removedPages = pages.removed.map(p => p.name);
    const changed = [];
    pages.pairs.forEach(([o, n]) => {
      const fo = flatten(o.elements), fn = flatten(n.elements), els = pair(fo, fn, (a, b) => a.type === b.type), c = { page: n.name };
      if (o.name !== n.name) c.renamedFrom = o.name;
      if (!same(o.canvas, n.canvas)) c.canvas = { from: o.canvas, to: n.canvas };
      const memos = p => (p.memos || []).map(({ id, ...m }) => m);
      if (!same(memos(o), memos(n))) c.memos = memos(n);
      if (els.added.length) c.added = els.added;
      if (els.removed.length) c.removed = els.removed.map(e => e.name);
      const ch = els.pairs.map(([a, b]) => ({ name: b.name, id: b.id, type: b.type, ...(a.name !== b.name ? { renamedFrom: a.name } : {}), changes: fieldChanges(a, b, ["id", "name"]) }))
        .filter(x => x.renamedFrom || Object.keys(x.changes).length);
      if (ch.length) c.changed = ch;
      const kept = new Map(els.pairs.map(([a, b]) => [a.name, b.name])), drawn = (p, flat) => p.stacking || flat.map(e => e.name);
      const was = drawn(o, fo).filter(x => kept.has(x)).map(x => kept.get(x)), now = drawn(n, fn).filter(x => was.includes(x));
      if (!same(was, now)) c.order = drawn(n, fn);                 // back to front / 由后到前
      if (Object.keys(c).length > 1) changed.push(c);
    });
    if (changed.length) res.changedPages = changed;
    res.unchanged = Object.keys(res).length === 2;
    return res;
  }

  // ---- edit proposals / 修改提案 ----
  // Throws unless `set` holds only known fields with valid values. 校验字段与取值
  function checkSet(set, pageNames) {
    if (!set || typeof set !== "object" || Array.isArray(set) || !Object.keys(set).length) throw new Error("set must be an object with at least one field");
    Object.entries(set).forEach(([k, v]) => {
      const bad = why => { throw new Error(`${k}: ${why}`); };
      if (!FIELDS.includes(k)) bad("not editable. Editable: " + FIELDS.join(", "));
      if (k === "text" || k === "intent") { if (typeof v !== "string" || v.length > 4000) bad("must be a string of at most 4000 characters"); }
      else if (k === "states") { if (!Array.isArray(v) || !v.every(s => STATE_NAMES.includes(s))) bad("must be a list of " + STATE_NAMES.join(", ")); }
      else if (k === "constraint") { if (v !== "fixed" && v !== "flexible") bad("must be fixed or flexible"); }
      else if (k === "color") { if (typeof v !== "string" || !/^#[0-9a-f]{6}$/i.test(v)) bad("must look like #1f5fd1"); }
      else if (k === "linkTo") { if (v !== null && !pageNames.includes(v)) bad("must be null or a page name: " + pageNames.join(", ")); }
      else if (k === "box") {
        if (!v || typeof v !== "object" || Array.isArray(v) || !Object.keys(v).length) bad("must have some of x, y, w, h");
        Object.entries(v).forEach(([d, x]) => {
          if (!["x", "y", "w", "h"].includes(d) || !Number.isFinite(x) || x > 10000 || x < (d === "w" || d === "h" ? 1 : 0)) bad(`${d} is not a valid number`);
        });
      }
    });
  }
  // current value of a field, as compared with an edit's `was` / 当前值，用于和提案的 was 比较
  function valueOf(node, k) {
    if (k === "color") return (node.style && node.style.color) || null;
    if (k === "states") return node.states || [];
    if (k === "text" || k === "intent") return node[k] || "";
    if (k === "linkTo") return node.linkTo || null;
    return node[k];
  }
  return { EDITS_FORMAT, EDITS_VERSION, FIELDS, STATE_NAMES, revision, flatten, diff, checkSet, valueOf, same };
})();
if (typeof module !== "undefined") module.exports = AgentDiff;
