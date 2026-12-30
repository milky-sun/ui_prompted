// ====================================================================
// Markdown <-> model / Markdown 与模型互转
// ====================================================================
function pageNameById(id) { const p = project.pages.find(x => x.id === id); return p ? p.name : "?"; }
// line breaks and tabs are written as references: an XML parser would turn them into spaces, and a text must
// never start a new line of the Markdown. 换行和制表符写成字符引用：否则会被解析成空格，或让文字另起一行破坏 Markdown
function esc(s) { return xmlSafe(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\t\n\r\u2028\u2029]/g, c => `&#${c.charCodeAt(0)};`); }
function r(n) { return Math.round(n); }
function oneLine(s) { return xmlSafe(s).replace(/\s+/g, " ").trim(); }   // for the Markdown around the XML / 用于 XML 之外的 Markdown 行

// Is the color part of the design? White means "never set" for types without a color of their own (several draw
// another default, e.g. a dark footer: writing white would contradict the picture). Types that have one
// (text, icon, ...) start with that color, so white there is a real choice.
// 颜色是否要写出：没有自带颜色的类型，白色 = 未指定；自带颜色的类型（文字、图标等）的白色是真的选了白色。
function colorChosen(el) {
  return !!el.color && (el.color.toLowerCase() !== "#ffffff" || !!(TYPES[el.type] || {}).color);
}

// one element's XML line(s) with the given indent / 单个元素的 XML 行
function emitEl(el, ind) {
  let s = "";
  // the note is a comment above the element; what a one-line comment cannot hold as it is ("--", line breaks,
  // tabs) becomes an attribute. 注释写在元素上方；单行 XML 注释放不下的内容（"--"、换行、制表符）改写为 note 属性
  const note = xmlSafe(el.note).trim(), asAttr = /--|[\t\n\r\u2028\u2029]/.test(note);
  if (note && !asAttr) s += `${ind}<!-- ${note} -->\n`;
  let attrs;
  const nm = `name="${esc(el.name)}"`;
  if (el.type === "include") {
    attrs = [nm, `ref="${esc(pageNameById(el.ref))}"`, `x="${r(el.x)}"`, `y="${r(el.y)}"`, `w="${r(el.w)}"`, `h="${r(el.h)}"`];
    if (el.opacity != null && el.opacity !== 1) attrs.push(`opacity="${el.opacity}"`);
  } else {
    attrs = [nm, `x="${r(el.x)}"`, `y="${r(el.y)}"`, `w="${r(el.w)}"`, `h="${r(el.h)}"`,
             `opacity="${el.opacity != null ? el.opacity : 1}"`];
    if (colorChosen(el)) attrs.splice(5, 0, `color="${el.color}"`);
    if (el.text) attrs.push(`text="${esc(el.text)}"`);
    if (el.textPos) attrs.push(`textpos="${el.textPos}"`);
    if (el.states && el.states.length) attrs.push(`states="${el.states.join(",")}"`);
    if (el.linkTo) attrs.push(`link="${esc(pageNameById(el.linkTo))}"`);
  }
  if (el.constraint === "fixed") attrs.push(`constraint="fixed"`);
  if (asAttr) attrs.push(`note="${esc(note)}"`);
  s += `${ind}<${el.type} ${attrs.join(" ")}/>\n`;
  return s;
}

// The order of the elements is the stacking order, so it is never changed for the sake of a group: a group with
// other elements between its members is written in several blocks that share a number (`no`).
// 元素顺序就是层叠顺序，不能为了编组而改动：成员之间夹有其他元素的组，分成几块写出，用同一编号 no 关联。
function groupRuns(page) {
  const runs = [], count = new Map(), nos = new Map();
  page.elements.forEach(el => {
    const g = el.groupId || null, last = runs[runs.length - 1];
    if (last && last.groupId === g) { last.els.push(el); return; }
    runs.push({ groupId: g, els: [el], no: 0 });
    if (g) count.set(g, (count.get(g) || 0) + 1);
  });
  runs.forEach(r => {
    if (!r.groupId || count.get(r.groupId) < 2) return;
    if (!nos.has(r.groupId)) nos.set(r.groupId, nos.size + 1);
    r.no = nos.get(r.groupId);
  });
  return runs;
}

// a memo: position, its size unless it is the default one, and the text; further lines are indented by four
// spaces, so none of them can look like a heading or a fence of the Markdown
// 备忘：位置、非默认时的大小、文字；后续行缩进四个空格，不会被当成 Markdown 的标题或代码围栏
const MEMO_W = 180, MEMO_H = 70;
function emitMemo(m) {
  const w = r(m.w || MEMO_W), h = r(m.h || MEMO_H), size = w === MEMO_W && h === MEMO_H ? "" : `,${w},${h}`;
  const text = xmlSafe(m.text).split(/\r\n|[\n\r\u2028\u2029]/).join("\n    ");
  return `- \`@(${r(m.x)},${r(m.y)}${size})\` ${text || "(empty)"}\n`;
}
function parseMemos(txt, id, line, lost, linkLines = []) {     // line = number of the first line of txt; lost(n, text) = not taken in
  const memos = [];
  let on = false, links = false, cur = null, gap = 0;          // in the section; the memo being read; blank lines after it
  const all = txt.split("\n"), fence = /^ {0,3}```/;
  let skip = -1;                               // last line of a block of other code / 其他代码块的最后一行
  all.forEach((ln, i) => {
    if (i <= skip) return;
    const more = cur && /^(?: {4}|\t)(.*)$/.exec(ln);
    if (more) { cur.text += "\n".repeat(gap + 1) + more[1]; gap = 0; return; }
    if (cur && !ln.trim()) { gap++; return; }   // counts only if the memo goes on / 仅当后面还有续行时才算
    cur = null; gap = 0;
    if (!ln.trim()) return;
    const n = line + i;
    if (/^ {0,3}##(?!#)/.test(ln)) throw new Error(`line ${n}: a page starts with "## Name", with a space and nothing before it`);
    if (fence.test(ln)) {
      const to = all.findIndex((l, k) => k > i && fence.test(l)), first = all.slice(i + 1).find(l => l.trim()) || "";
      if (to < 0 || /```xml/i.test(ln) || /^\s*</.test(first)) throw new Error(`line ${n}: \`\`\` does not belong to an xml block of this page (one block per page, opened with \`\`\`xml and closed with \`\`\`)`);
      skip = to; on = links = false; lost(n, `${ln} (${to - i + 1} lines)`); return;
    }
    if (/^\s*<(?!!--|[a-z][a-z0-9+.-]*:)[!/a-z]/i.test(ln)) throw new Error(`line ${n}: this is outside the xml block of the page`);
    if (/^\s*###/.test(ln)) { on = /Vibe Memos/.test(ln); links = /🔗 Links/u.test(ln); if (!on && !links) lost(n, ln); return; }
    const m = on && ln.match(/^\s*-\s*`?@\((-?\d+),\s*(-?\d+)(?:,\s*(\d+),\s*(\d+))?\)`? ?(.*)$/);
    if (!m) {
      if (on && /^\s*-\s*`?@\(/.test(ln)) throw new Error(`line ${n}: a memo starts with @(x,y) or @(x,y,w,h), whole numbers`);
      if (links && /^\s*- \*\*/.test(ln)) linkLines.push({ n, ln }); else lost(n, ln);
      return;
    }
    if (![m[1], m[2], m[3] || 0, m[4] || 0].every(v => Number.isSafeInteger(+v))) throw new Error(`line ${n}: a number of this memo is too large`);
    cur = { id: id("m"), x: +m[1], y: +m[2], w: +m[3] || MEMO_W, h: +m[4] || MEMO_H, text: m[5].trim() === "(empty)" ? "" : m[5] };
    memos.push(cur);
  });
  return memos;
}

function buildMarkdown() {
  let md = "";
  md += "# UI Design\n\n";

  const target = project.target || CFG.defaultTarget;
  const home = project.pages.find(p => p.isHome);
  md += `> Target: ${target}\n`;
  md += `> Entry point (first screen shown on app launch): ${home ? "`" + oneLine(home.name) + "`" : "—"}\n`;
  md += "> Coordinates are approximate references, not exact values; adapt the layout to real screen sizes\n";
  if (project.pages.some(p => p.elements.some(e => e.constraint === "fixed"))) {
    md += "> `constraint=\"fixed\"`: follow content, order and relative position as drawn; everything else is free to improve\n";
  }
  if (project.pages.some(p => p.elements.some(e => e.states && e.states.length))) {
    md += "> `states`: UI states to implement for that element in addition to its default look\n";
  }
  if (project.pages.some(p => groupRuns(p).some(r => r.no))) {
    md += "> `<group id>`: blocks with the same id on a page are one group; elements are listed back to front\n";
  }
  md += "\n";

  project.pages.forEach(p => {
    md += `## ${oneLine(p.name)}${p.isHome ? " (entry point)" : ""}\n\n`;
    md += "```xml\n";
    md += `<screen name="${esc(p.name)}"${p.isHome ? ' home="true"' : ""} width="${p.canvasW}" height="${p.canvasH}">\n`;
    groupRuns(p).forEach(run => {
      if (!run.groupId) { run.els.forEach(el => { md += emitEl(el, "  "); }); return; }
      md += run.no ? `  <group id="${run.no}">\n` : `  <group>\n`;
      run.els.forEach(el => { md += emitEl(el, "    "); });
      md += `  </group>\n`;
    });
    md += `</screen>\n`;
    md += "```\n\n";

    if (p.memos.length) {
      md += `### 💭 Vibe Memos\n`;
      p.memos.forEach(m => { md += emitMemo(m); });
      md += "\n";
    }
    const links = p.elements.filter(e => e.linkTo);
    if (links.length) {
      md += `### 🔗 Links\n`;
      links.forEach(e => { md += `- **${e.type}** \`${e.name}\`${e.text ? ` "${oneLine(e.text)}"` : ""} → **${oneLine(pageNameById(e.linkTo))}**\n`; });
      md += "\n";
    }
  });
  return md;
}

// ---- parse Markdown back into the model / 将 Markdown 解析回模型 ----
// Nothing disappears in silence. What looks like a part of the design but cannot be read is an error with its line,
// and the design stays as it is; anything else that is not taken in is added to `lost`, which the user gets to see.
// 不能悄悄丢失内容：像是设计的一部分却读不懂 → 带行号的错误，设计不变；其余没有采用的内容记入 lost，显示给用户。
// found.page(name) = the page that a link with this name goes to, by the rules for edited headings / 按该名字的链接所指的页面
function parseMarkdown(md, lost = [], found = {}) {
  const miss = (n, what) => lost.push(`line ${n}: ${cutText(what.trim(), 80)}`);
  md = md.replace(/\r\n?/g, "\n");
  const proj = { pages: [], activePageId: null, seq: 0 };
  let n = 0;
  const id = (pre) => pre + (++n);
  const linkFix = [], refFix = [];
  const written = new Map();   // page → the name in its <screen>, which the links still use after its heading was edited / 标题改过后，链接仍用 <screen> 里的旧名

  // target: from readable "> Target: X" line (or legacy [TARGET:] marker)
  const targetM = md.match(/^>\s*Target:\s*(.+?)\s*$/m) || md.match(/\[TARGET:\s*([^\]]*)\]/);
  proj.target = targetM ? targetM[1].trim() : CFG.defaultTarget;
  // entry/home: prefer screen home="true"; fall back to the readable line or legacy [HOME:]
  const homeM = md.match(/^>?\s*Entry point[^:\n]*:\s*`?([^\n]+?)`?\s*$/m) || md.match(/\[HOME:\s*([^\]]*)\]/);
  const homeName = homeM ? homeM[1].trim() : null;

  const starts = [...md.matchAll(/^##(?=[ \t]|$)/gm)].map(m => m.index);
  // before the first page: lines that are written anew each time / 第一页之前：每次重新生成的行
  parseMemos(md.slice(0, starts[0]).replace(/^(# UI Design|> ?(Target:|Entry point|Coordinates are|`(constraint|states|<group))|\[(TARGET|HOME):).*$/gm, ""), id, 1, miss);
  if (!starts.length) throw new Error("No pages (## headings) found");

  starts.forEach((start, i) => {
    const part = md.slice(start + 2, starts[i + 1]), partLine = md.slice(0, start).split("\n").length;
    const nl = part.indexOf("\n");
    const heading = (nl >= 0 ? part.slice(0, nl) : part).trim();
    const header = heading.replace(/\((entry point|Home)\)\s*$/i, "").trim();
    const bodyTxt = nl >= 0 ? part.slice(nl + 1) : "";
    const page = { id: id("p"), name: header, isHome: false, elements: [], memos: [], canvasW: CFG.defaultCanvas.w, canvasH: CFG.defaultCanvas.h };

    // the block ends at a line that starts with ```, or right after </screen> at the end of a line (hand-written);
    // the same characters elsewhere inside a line are part of a text
    // 代码块在以 ``` 开头的行结束，或在行末的 </screen>``` 处结束（手写）；行内其他位置的 ``` 是文字的一部分
    // a fence without "xml" is accepted when a tag follows / 没写 xml 但后面是标签时也接受
    const open = /^ {0,3}```(?:xml\b[^\n]*?(?=<|\n|$)|[ \t]*(?:html)?[ \t]*\n(?=\s*<))/im.exec(bodyTxt);
    const inner = open ? bodyTxt.slice(open.index + open[0].length) : "";
    const end = open && (/\n {0,3}```[^\n]*|(<\/screen>)[ \t]*```[ \t]*(?=\n|$)/.exec(inner) || /```/.exec(inner));
    if (open && !end) throw new Error(`line ${partLine + bodyTxt.slice(0, open.index).split("\n").length}: this block is not closed; add a line with \`\`\` after </screen>`);
    if (open) {
      const word = open[0].replace(/^ *```(xml|html)?/i, "").trim(), tail = end[0].replace(/^[^`]*```/, "").trim(), tailLine = partLine + bodyTxt.slice(0, open.index + open[0].length + end.index + end[0].length).split("\n").length;
      if (word) miss(partLine + bodyTxt.slice(0, open.index).split("\n").length, word);
      if (tail.includes("<")) throw new Error(`line ${tailLine}: text after the closing \`\`\` is outside the xml block`);
      if (tail) miss(tailLine, tail);
      const xmlLine = partLine + bodyTxt.slice(0, open.index + open[0].length).split("\n").length;
      // <screen name> holds the exact name; the heading wins only if it was edited by hand
      // <screen name> 是准确的页名；只有标题被手工改过时才以标题为准
      const exact = parseScreen(inner.slice(0, end.index) + (end[1] || ""), page, id, linkFix, refFix, xmlLine, miss), shown = oneLine(exact);
      if (exact) written.set(page, exact);
      if (shown && (shown === heading || shown === heading.replace(/\s*\(entry point\)$/, ""))) page.name = exact;
    }

    // outside the xml block only: a text of an element may look like this heading / 只在 xml 块之外找，元素文字可能与此标题相同
    const blockEnd = open ? open.index + open[0].length + end.index + end[0].length : 0;
    const rest = open ? bodyTxt.slice(0, open.index) + bodyTxt.slice(open.index, blockEnd).replace(/[^\n]+/g, "") + bodyTxt.slice(blockEnd) : bodyTxt;   // the lines keep their numbers / 行号不变
    const linkLines = [];
    page.memos = parseMemos(rest, id, partLine + 1, miss, linkLines);
    // "Links" repeats what the elements say; a line for an element without a link was added by hand / "Links" 只是重复元素上的 link；元素没有 link 的行是手工加的
    linkLines.forEach(({ n, ln }) => {
      const nm = (/`([^`]*)`/.exec(ln) || [])[1];
      if (!linkFix.some(f => f.el.name === nm && page.elements.includes(f.el))) miss(n, ln + " (write link=\"…\" on the element)");
    });
    proj.pages.push(page);
  });

  proj.pages.forEach((p, i) => { if (!p.name.trim()) p.name = freePageName(proj.pages, i + 1); });   // when all other names are known
  const old = p => written.get(p) || p.name;
  const byName = (nm) => proj.pages.find(p => p.name === nm && old(p) === nm) || proj.pages.find(p => old(p) === nm) || proj.pages.find(p => p.name === nm);
  found.page = byName;
  // "?" is written for a page that is gone / 页面已不存在时写的是 "?"
  const pageFor = (name, line, attr) => { const p = byName(name); if (!p && name !== "?") miss(line, `${attr}="${name}" (no such page)`); return p ? p.id : null; };
  linkFix.forEach(({ el, name, line }) => { el.linkTo = pageFor(name, line, "link"); });
  refFix.forEach(({ el, name, line }) => { el.ref = pageFor(name, line, "ref"); });

  // home / 入口
  const isNamedHome = p => oneLine(old(p)) === homeName || oneLine(p.name) === homeName;
  let home = homeName ? proj.pages.find(p => p.isHome && isNamedHome(p)) || proj.pages.find(isNamedHome) : null;
  if (!home) home = proj.pages.find(p => p.isHome) || proj.pages[0];
  proj.pages.forEach(p => p.isHome = false);
  if (home) home.isHome = true;

  proj.seq = n;
  proj.activePageId = (home || proj.pages[0]).id;
  return proj;
}

// fills `page` from the xml block; returns the name in <screen> ("" if none) / 填充 page，返回 <screen> 里的页名
function parseScreen(xml, page, id, linkFix, refFix, line, miss) {     // line = number of the first line of xml
  // tolerate a bare & (hand-written or older exports); comments are left alone, & is plain text there
  // 容忍裸 &（手写或旧导出）；注释里的 & 本来就是普通文字，不动
  xml = xmlSafe(xml).replace(/<!--[\s\S]*?-->|&(?!(?:#\d+|#x[\da-f]+|amp|lt|gt|quot|apos);)/gi, m => m === "&" ? "&amp;" : m);
  const doc = new DOMParser().parseFromString("<root>" + xml + "</root>", "application/xml");
  const bad = doc.querySelector("parsererror");
  if (bad) {
    const at = /line (\d+)/i.exec(bad.textContent);
    throw new Error((at ? `line ${line + Number(at[1]) - 1}: ` : "") + "XML parse error in " + page.name);
  }
  // a parsed document knows no line numbers: the n-th tag or comment of the text is the n-th node / 解析结果没有行号：文本中第 n 个标签或注释即第 n 个节点
  const lines = new Map(), src = [...xml.matchAll(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<[^\s!/?](?:"[^"]*"|'[^']*'|[^>"'])*>/g)]
    .filter(m => !m[0].startsWith("<![")).map(m => line + xml.slice(0, m.index).split("\n").length - 1);
  const walk = doc.createTreeWalker(doc.documentElement, 1 | 128);
  for (let i = 0; walk.nextNode(); i++) lines.set(walk.currentNode, src[i]);
  const lineOf = (n) => { while (n && !lines.has(n)) n = n.previousSibling || n.parentNode; return lines.get(n) || line; };
  const fail = (n, msg) => { throw new Error(`line ${lineOf(n)}: ${msg}`); };
  const tag = (n) => n.tagName.toLowerCase();
  const noText = (n) => { if (/\S/.test(n.nodeValue)) fail(n, `"${cutText(n.nodeValue.trim(), 30)}" after this is outside an element; write it as text="…"`); };
  const known = (n, names) => { for (const a of n.getAttributeNames()) if (!names.includes(a)) miss(lineOf(n), `${a}="${n.getAttribute(a)}" of <${n.tagName}>`); };
  // digits, "px" allowed; "" and a missing attribute give the default / 数字，可带 px；空或缺省时用默认值
  const number = (n, a, d) => {
    const v = (n.getAttribute(a) || "").trim();
    if (!v) return d;
    const x = numberOf(v);
    if (!Number.isFinite(x)) fail(n, `${a}="${cutText(v, 20)}" is not a number`);
    return x;
  };
  const screens = doc.querySelectorAll("screen"), screen = screens[0] || doc.documentElement;
  if (screens.length > 1) fail(screens[1], "a second <screen> in one page; start it with its own ## heading");
  if (screens.length) {
    if (screen.parentNode !== doc.documentElement) fail(screen, "<screen> must not be inside another element");
    known(screen, ["name", "home", "width", "height"]);
    doc.documentElement.childNodes.forEach(n => {
      if (n === screen) return;
      if (n.nodeType === 1) fail(n, `<${tag(n)}> is outside <screen>`);
      if (n.nodeType === 8) miss(lineOf(n), `<!-- ${n.nodeValue.trim()} -->`); else noText(n);
    });
    const size = (a, d) => { const v = Math.round(number(screen, a, d)); if (v <= 0) fail(screen, `${a}="${v}" must be more than 0`); return v; };
    page.canvasW = size("width", CFG.defaultCanvas.w);
    page.canvasH = size("height", CFG.defaultCanvas.h);
    if (screen.getAttribute("home") === "true") page.isHome = true;
  }

  // parse one element node (not <group>) / 解析单个元素节点
  function parseEl(node, note, groupId) {
    const type = tag(node), num = (a, d) => number(node, a, d);
    known(node, ["name", "x", "y", "w", "h", "color", "opacity", "text", "textpos", "states", "link", "ref", "constraint", "note"]);
    // <text>Hello</text> is read as text="Hello" / 标签之间的文字等同于 text 属性
    const text = node.getAttribute("text") || ""; let between = "";
    node.childNodes.forEach(c => {
      if (c.nodeType === 1) fail(c, `<${tag(c)}> is inside <${type}>; elements are not nested: write it after <${type}/>, or put both into a <group>`);
      if (c.nodeType === 8 || c.nodeType === 7) miss(lineOf(c), `<!-- ${c.nodeValue.trim()} -->`); else between += c.nodeValue;
    });
    between = between.trim();
    if (between && text && between !== text) fail(node, `<${type}> has a text attribute and other text between its tags`);
    if (between && type === "include") fail(node, "<include> has no text");
    const states = (node.getAttribute("states") || "").split(",").map(v => v.trim()).filter(Boolean), odd = states.filter(v => !STATES.includes(v));
    if (odd.length) miss(lineOf(node), `states="${odd.join(",")}" (known: ${STATES.join(", ")})`);
    const own = (node.getAttribute("note") || "").trim();
    const con = node.getAttribute("constraint"); if (con && !/^(fixed|flexible)$/.test(con)) miss(lineOf(node), `constraint="${con}"`);
    const el = {
      id: id("e"), type,
      x: num("x", 0), y: num("y", 0), w: num("w", 100), h: num("h", 40),
      text: text || between, note: own && note && own !== note ? note + "\n" + own : own || note,
      textPos: node.getAttribute("textpos") || null,
      color: node.getAttribute("color") || "#ffffff",
      opacity: num("opacity", 1),
      linkTo: null, ref: null, groupId: groupId || null,
      name: node.getAttribute("name") || "",     // blanks and duplicates are fixed by migrate()
      constraint: node.getAttribute("constraint") || "flexible",
      states,
    };
    const lk = node.getAttribute("link"); if (lk) linkFix.push({ el, name: lk, line: lineOf(node) });
    const rf = node.getAttribute("ref"); if (rf) refFix.push({ el, name: rf, line: lineOf(node) });
    page.elements.push(el);
  }

  // comments above an element are its note, several of them one line each / 元素上方的注释是它的备注，多条则各占一行
  const gids = new Map();   // <group id> → groupId; blocks with the same id are one group / 同 id 的块是同一组
  function parseList(parent, notes, gid) {
    parent.childNodes.forEach(node => {
      if (node.nodeType === 8) { const t = node.nodeValue.trim(); if (t) notes.push({ t, line: lineOf(node) }); return; }
      if (node.nodeType !== 1) { noText(node); return; }
      if (tag(node) !== "group") { parseEl(node, notes.map(x => x.t).join("\n"), gid); notes = []; return; }
      if (gid) fail(node, "<group> is inside another <group>; groups are not nested");
      known(node, ["id"]);
      const no = node.getAttribute("id"), own = (no && gids.get(no)) || id("g");
      if (no) gids.set(no, own);
      parseList(node, notes, own); notes = [];
    });
    notes.forEach(x => miss(x.line, `<!-- ${x.t} --> (no element follows)`));
  }
  parseList(screen, [], null);
  return (screen.getAttribute && screen.getAttribute("name")) || "";
}

