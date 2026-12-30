"use strict";
// ====================================================================
// html_import.js — 读取现有 HTML/CSS → 拍平成草图元素
// Import existing HTML/CSS, flatten the rendered layout into sketch elements.
//
// 思想 / Philosophy（与 flattenInclude 相同的"一次性转换、安全第一"）:
//   - One-shot conversion: imported elements are plain editable elements.
//   - Flattened on purpose: scripts are ALWAYS stripped (dynamic parts become
//     whatever is statically in the markup), images become placeholder boxes
//     (src removed — only the box is measured), iframes become a linked box
//     plus a separate page (1 level deep only).
//   - Zero dependencies: DOMParser + hidden iframe + getComputedStyle only
//     (plus the text helpers of the engine, which runs before).
//
// 公开 API / Public API (project-independent — caller assigns real ids):
//   HtmlImport.importHtmlFiles(fileList, { canvasW, maxElements?, htmlFile? })
//     → Promise<{ pages: [{ key, name, elements, suggestedW, suggestedH }],
//                 title, warnings, stats }>
//   elements carry NO id/groupId — instead an import-local `groupKey`, and
//   iframe placeholder rects carry `linkToPage` = `key` of the sub-page
//   (a stable key, NOT the display name — names may collide).
// ====================================================================
(function () {

  const MAX_CANVAS = 4000;      // matches applyCanvasSize clamp / 与画布上限一致
  const MAX_DEPTH = 40;         // real pages nest 20+ levels; the element cap is what bounds the result / 真实页面常超过 20 层
  const TRUNCATE_DEFAULT = 300;

  // ------------------------------------------------------------------
  // Bundle resolution / 文件束解析（相对路径 → 选中的文件）
  // ------------------------------------------------------------------
  function normPath(p) { return String(p || "").replace(/\\/g, "/").replace(/^\.\//, ""); }

  function buildFileMap(files) {
    const map = new Map();   // normalized lowercase path → File
    map.encodings = new Map();                // File → the encoding it was read with / 读取时使用的编码
    map.paths = new Map();   // File → that path; "" for files picked one by one, whose folders are unknown / 逐个选择的文件没有文件夹信息，记为 ""
    for (const f of files) {
      const rel = normPath(f.webkitRelativePath || f.name).toLowerCase();
      map.set(rel, f); map.paths.set(f, f.webkitRelativePath ? rel : "");
    }
    return map;
  }

  // The file that `ref` names, seen from the file `from`, as in a browser. Files picked one by one are found by name.
  // In a folder a file that is not where the page says is still used if its name fits, and that is reported.
  // 从 from 所在的文件夹解析 ref，与浏览器一致。逐个选择的文件按文件名找；选择文件夹时，位置不符但名字相同的文件仍会使用，并给出警告。
  function resolveRef(ref, fileMap, from, warnings) {
    ref = urlText(ref);
    if (!ref || /^(#|[\\/]{2}|(?!file:|[a-z]:[\\/])[a-z][a-z0-9+.-]*:)/i.test(ref)) return null;       // the web, data:, ...
    const plain = normPath(ref.split(/[?#]/)[0]).toLowerCase(), here = fileMap.paths.get(from) || "";
    let p = plain; try { p = decodeURIComponent(plain); } catch (e) { /* a lone % / 单独的 % */ }
    if (here && !/^(file:|[a-z]:\/)/.test(p)) {
      for (const q of [plain, p]) {
        const parts = q.startsWith("/") ? [here.split("/")[0]] : here.split("/").slice(0, -1);
        for (const x of q.split("/")) if (x === "..") parts.pop(); else if (x && x !== ".") parts.push(x);
        const f = fileMap.get(parts.join("/"));
        if (f) return f;
      }
    }
    // most folders in common from the end, then the shortest path / 从末尾起相同的层数最多者，其次路径最短者
    const want = p.split("/").filter(x => x && !/^\.\.?$/.test(x)).reverse();
    let best = null, score = 0, path = "";
    if (want.length) for (const [k, f] of fileMap) {
      const have = k.split("/").reverse(); let n = 0;
      while (n < want.length && have[n] === want[n]) n++;
      if (n > score || (n && n === score && k.length < path.length)) { best = f; score = n; path = k; }
    }
    if (best && here) warnings.push(`${cutText(safeUrl(ref), 100)} is not where the page says — ${cutText(path, 100)} was used`);
    return best;
  }

  // The encoding as a browser finds it: byte order mark, then what the file names (<meta charset>, @charset), then
  // that of the page (for CSS). 与浏览器相同的顺序判断编码：BOM → 文件自己的声明 → 所属页面的编码（CSS）
  async function readText(file, fileMap, warnings, outer) {     // outer = the encoding to use for CSS that names none / CSS 未声明时使用的编码
    const bytes = new Uint8Array(await file.arrayBuffer()), css = !/\.html?$/i.test(file.name);
    const starts = (...b) => b.every((v, i) => bytes[i] === v);
    const bom = starts(0xef, 0xbb, 0xbf) ? "utf-8" : starts(0xff, 0xfe) || (!css && starts(0x3c, 0, 0x3f, 0)) ? "utf-16le" : starts(0xfe, 0xff) || (!css && starts(0, 0x3c, 0, 0x3f)) ? "utf-16be" : "";
    const ascii = new TextDecoder("latin1").decode(bytes);
    let own = css ? (/^@charset "([^"]*)";/.exec(ascii) || ["", ""])[1] : "";
    // read as HTML, so that comments, scripts and other attributes do not count / 按 HTML 解析，避免误认注释、脚本和其他属性
    if (!css && !bom) for (const m of new DOMParser().parseFromString(ascii, "text/html").querySelectorAll("meta")) {
      own = m.getAttribute("charset") || (/^content-type$/i.test((m.getAttribute("http-equiv") || "").trim()) && (/charset\s*=\s*["']?\s*([^\s"';]+)/i.exec(m.getAttribute("content") || "") || ["", ""])[1]) || "";
      if (own) break;
    }
    own = own.trim().replace(/^utf-16(le|be)?$/i, "utf-8");     // a name that can be read as ASCII is not UTF-16
    if (!own && !css && /\x1b\$[@B]/.test(ascii)) own = "iso-2022-jp";
    let dec = null;
    for (const label of [bom, own, css && outer]) if (label && !dec) {
      try { dec = new TextDecoder(label); } catch (e) { warnings.push(`Unknown text encoding "${cutText(label, 40)}" in ${cutText(file.name, 80)}`); }
    }
    if (!dec) {
      try { new TextDecoder("utf-8", { fatal: true }).decode(bytes); dec = new TextDecoder("utf-8"); }
      catch (e) {
        dec = new TextDecoder("windows-1252");      // what browsers assume / 浏览器的默认假设
        warnings.push(`${cutText(file.name, 80)} is not UTF-8 and does not name its encoding — its text may be wrong`);
      }
    }
    fileMap.encodings.set(file, dec.encoding);
    return dec.decode(bytes);
  }

  // ---- reading CSS / 读取 CSS ----
  // End of the piece that starts at i: a comment, a string, url(...), an escape, or one character. What is inside
  // such a piece is never a bracket or a rule. 从 i 开始的一个片段的结尾：注释、字符串、url(...)、转义或单个字符；片段内部不算括号或规则
  const BARE_URL = /url\(\s*(?!["'\s])(?:\\[\s\S]|[^)\\])*\)?/iy;
  function pieceEnd(s, i) {
    const c = s[i];
    if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); return e < 0 ? s.length : e + 2; }
    if (c === "\\") return Math.min(s.length, i + 2);
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < s.length && s[j] !== c && s[j] !== "\n") j += s[j] === "\\" ? 2 : 1;
      return Math.min(s.length, s[j] === c ? j + 1 : j);
    }
    if ((c === "u" || c === "U") && !/[\w-]/.test(s[i - 1] || "")) { BARE_URL.lastIndex = i; const m = BARE_URL.exec(s); if (m) return i + m[0].length; }
    return i + 1;
  }
  // index after the bracket that closes the one at i / 与 i 处括号配对的右括号之后
  function bracketEnd(s, i) {
    for (let depth = 0; i < s.length;) {
      const j = pieceEnd(s, i);
      if (j === i + 1) { if (/[({[]/.test(s[i])) depth++; else if (/[)}\]]/.test(s[i]) && --depth === 0) return j; }
      i = j;
    }
    return i;
  }
  // A file may end inside a rule, a string or a comment, or have a "}" too many. Alone that harms only itself; put into
  // another sheet it must not reach further. 文件可能在规则、字符串或注释中间结束，或多出一个 "}"；并入别的样式表时不能影响到外面
  function selfContained(css) {
    const open = []; let out = "";
    for (let i = 0; i < css.length;) {
      const j = pieceEnd(css, i), c = css[i]; let t = css.slice(i, j);
      if (t.startsWith("/*")) { if (t.length < 4 || !t.endsWith("*/")) t += "*/"; }
      else if (c === '"' || c === "'") {
        // closed only if the last quote is not the first one and not escaped / 最后的引号既不是开头那个、也没有被转义，才算闭合
        if (j === css.length && (t.length < 2 || !t.endsWith(c) || /(^|[^\\])(\\\\)*\\["']$/.test(t))) t = (/(^|[^\\])(\\\\)*\\$/.test(t) ? t.slice(0, -1) : t) + c;
      } else if (c === "\\") { if (t.length < 2) t = ""; }
      else if (t.length > 1) { if (!t.endsWith(")")) t += ")"; }
      else if (/[({[]/.test(c)) open.push({ "(": ")", "{": "}", "[": "]" }[c]);
      else if (c === open[open.length - 1]) open.pop();
      else if (c === "}" && !open.length) t = "!";             // makes the next rule invalid, as it does alone / 与单独使用时一样，只让下一条规则无效
      out += t; i = j;
    }
    return out + open.reverse().join("") + "\n{}";              // ends a rule that has only its beginning, such as "i" / 结束只写了开头的规则
  }
  // Put imported files in the place of each @import, with its conditions (layer, supports, media). As in a browser, an
  // @import counts only before all other rules. One that cannot be used is reported. `open` = files being read, against cycles.
  // 用文件内容替换 @import，并保留其条件；与浏览器一致，只有位于其他规则之前的才有效；用不了的要给出警告。open = 正在读取的文件，防循环。
  async function inlineCss(css, fileMap, warnings, from, open = []) {
    let out = "", i = 0;
    for (;;) {
      const gap = /(?:\s|<!--|-->|\/\*[\s\S]*?\*\/)*/y; gap.lastIndex = i; i += gap.exec(css)[0].length;
      const at = /^@(import|layer|charset)(?![\w-])/i.exec(css.slice(i, i + 12));
      if (!at) break;
      let j = i + at[0].length, text = "", block = false, depth = 0;
      while (j < css.length && (depth || css[j] !== ";")) {
        if (!depth && css[j] === "{") { block = true; break; }
        const e = pieceEnd(css, j), t = css.slice(j, e);
        if (/^[({[]$/.test(t)) depth++; else if (depth && /^[)}\]]$/.test(t)) depth--;
        text += t.startsWith("/*") ? " " : t; j = e;
      }
      if (block) break;                          // "@layer a { ... }": the first rule / 第一条普通规则
      const stmt = css.slice(i, j) + ";"; i = Math.min(j + 1, css.length);
      if (/layer/i.test(at[1])) out += stmt + "\n";
      if (!/import/i.test(at[1])) continue;
      const m = /^\s*(?:url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|((?:[^)"'\\]|\\.)*))\s*\)|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')([\s\S]*)$/i.exec(text);
      const ref = m && (m[1] || m[2] || m[3] || m[4] || m[5] || "").replace(/\\(.)/g, "$1").trim();
      if (!ref) continue;                        // not valid in a browser either / 在浏览器中同样无效
      const f = resolveRef(ref, fileMap, from, warnings);
      if (!f) lostCss("CSS import", ref, warnings);
      else if (!open.includes(f)) out += withConditions(selfContained(await inlineCss(await readText(f, fileMap, warnings, fileMap.encodings.get(from)), fileMap, warnings, f, [...open, f])), m[6].trim()) + "\n";
    }
    return out + css.slice(i);
  }
  function withConditions(css, cond) {
    let layer = null, sup = null;
    if (/^layer(?![\w-])/i.test(cond)) {
      const e = cond[5] === "(" ? bracketEnd(cond, 5) : 5;
      layer = cond.slice(6, e - 1); cond = cond.slice(e).trim();
    }
    if (/^supports\(/i.test(cond)) { const e = bracketEnd(cond, 8); sup = cond.slice(9, e - 1); cond = cond.slice(e).trim(); }
    if (layer !== null) css = `@layer ${layer} {\n${css}\n}`;
    if (sup !== null) css = `@supports (${sup}) {\n${css}\n}`;
    return cond ? `@media ${cond} {\n${css}\n}` : css;
  }
  function lostCss(what, ref, warnings) {
    warnings.push(/^(https?:)?\/\//i.test(ref) ? `${what} from the web was not loaded: ${cutText(safeUrl(ref), 100)}` : `Missing ${what}: ${cutText(safeUrl(ref), 100)}`);
  }
  // styles loaded without blocking: <link media="print" onload="this.media='all'"> / 常见的异步加载写法，实际对屏幕生效
  function mediaOf(link) {
    const later = /\bmedia\s*=\s*(["'])(.*?)\1/i.exec(link.getAttribute("onload") || "");
    return later ? later[2] : link.getAttribute("media") || "";
  }

  // make a parsed document self-contained, script-free and image-free
  // 把文档变成自包含、无脚本、无图片实体（只留框）
  async function flattenDoc(doc, fileMap, warnings, from) {     // from = the file of the page / 页面所在的文件
    doc.querySelectorAll("script, base, noscript").forEach(n => n.remove());
    // strip the remaining active-content vectors too: inline event handlers,
    // javascript: URLs, plugin tags. The measuring iframe is sandboxed, but the
    // fallback path (engines that hide contentDocument under sandbox) drops the
    // sandbox — so the markup itself must be inert.
    // 除 <script> 外的活性内容也一并拔除：内联事件、javascript: URL、插件标签。
    // 测量 iframe 有沙箱，但兜底路径会摘掉沙箱，所以标记本身必须无害。
    doc.querySelectorAll("object, embed, applet").forEach(n => n.remove());
    dropValues(doc, warnings);
    const sheets = [...doc.querySelectorAll("link")].filter(l => /(^|\s)stylesheet(\s|$)/i.test(l.getAttribute("rel") || "") ||
      // <link rel="preload" as="style" onload="this.rel='stylesheet'">: in effect once loaded / 预加载后再切换为样式表的写法
      (/^style$/i.test(l.getAttribute("as") || "") && /stylesheet/i.test(l.getAttribute("onload") || ""))).map(link => ({ link, media: mediaOf(link) }));   // before on* goes / 须在移除 on* 之前
    const URL_ATTRS = ["href", "src", "action", "formaction", "xlink:href", "data"];
    for (const el of doc.querySelectorAll("*")) {
      for (const name of el.getAttributeNames()) {
        if (/^on/i.test(name)) el.removeAttribute(name);
        else if (URL_ATTRS.includes(name) && /^\s*javascript:/i.test(el.getAttribute(name) || "")) el.removeAttribute(name);
      }
    }
    const intoStyle = (st, css) => { st.textContent = css.replace(/<\/style/gi, "<\\/style"); };   // would end the element / 否则会提前结束 <style>
    for (const st of doc.querySelectorAll("style")) {
      if (/@import/i.test(st.textContent)) intoStyle(st, await inlineCss(st.textContent, fileMap, warnings, from));
    }
    for (const { link, media } of sheets) {
      const href = (link.getAttribute("href") || "").trim();
      if (!href || link.hasAttribute("disabled") || /\balternate\b/i.test(link.getAttribute("rel"))) { link.remove(); continue; }   // not in effect in a browser either
      const f = resolveRef(href, fileMap, from, warnings);
      if (!f) { lostCss("stylesheet", href, warnings); link.remove(); continue; }
      const st = doc.createElement("style");
      if (media) st.setAttribute("media", media);
      intoStyle(st, await inlineCss(await readText(f, fileMap, warnings, link.getAttribute("charset") || fileMap.encodings.get(from)), fileMap, warnings, f, [f]));
      link.replaceWith(st);
    }
    // measuring must not touch the network (CSS @import and url(), poster, preload, refresh, ...): one policy
    // blocks every load except data: URLs. Links other than stylesheets and all <meta http-equiv> go too.
    // 测量时不得访问网络（CSS 的 @import / url()、poster、预加载、刷新等）：用一条策略禁止 data: 以外的一切加载
    doc.querySelectorAll("link, meta[http-equiv]").forEach(n => n.remove());
    const csp = doc.createElement("meta");
    csp.setAttribute("http-equiv", "Content-Security-Policy");
    csp.setAttribute("content", "default-src 'none'; style-src 'unsafe-inline' data:; img-src data:; font-src data:");
    doc.head.prepend(csp);
    // images become boxes: drop the bitmap, keep layout-driving attributes
    // 图片只留框：去掉位图，保留决定布局的属性
    let unsized = 0;
    doc.querySelectorAll("img").forEach(img => {
      if (!img.getAttribute("width") && !img.getAttribute("height")) unsized++;
      img.removeAttribute("src"); img.removeAttribute("srcset");
    });
    if (unsized) warnings.push(unsized + " image(s) had no width/height attributes — their boxes may be smaller than in the real page");
    // iframes must not load — content is imported separately (1 level)
    // iframe 不真正加载，内容单独导入（仅一层）
    doc.querySelectorAll("iframe").forEach(ifr => {
      const src = ifr.getAttribute("src"), sd = ifr.getAttribute("srcdoc");
      if (src) { ifr.setAttribute("data-ui-src", src); ifr.removeAttribute("src"); }
      if (sd) { ifr.setAttribute("data-ui-srcdoc", sd); ifr.removeAttribute("srcdoc"); }
    });
    return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
  }

  async function prepareHtmlFile(file, fileMap, warnings) {
    const doc = new DOMParser().parseFromString(await readText(file, fileMap, warnings), "text/html");
    const t = doc.querySelector("title");
    // becomes a page name: one line, like the browser shows it / 用作页名：与浏览器显示一致，合并为一行
    const line = (s) => xmlSafe(s).replace(/\s+/g, " ").trim();
    const title = line(t && t.textContent) || line(file.name.replace(/\.[^.]*$/, "")) || "Imported page";
    return { html: await flattenDoc(doc, fileMap, warnings, file), title };
  }

  async function prepareHtmlString(htmlString, fileMap, warnings, from) {
    const doc = new DOMParser().parseFromString(htmlString, "text/html");
    return flattenDoc(doc, fileMap, warnings, from);
  }

  // ------------------------------------------------------------------
  // Render & measure in a hidden iframe / 隐藏 iframe 渲染并测量
  // ------------------------------------------------------------------
  // settle layout: double-rAF, with a timeout fallback because rAF can stop
  // firing in headless/background contexts. Measurement itself is safe either
  // way — getBoundingClientRect forces a synchronous reflow.
  // 等待布局稳定：双 rAF + 超时兜底（headless/后台下 rAF 可能不触发；
  // getBoundingClientRect 本身会强制同步回流，所以兜底是安全的）。
  function nextFrame() {
    return new Promise(r => {
      let done = false;
      const fin = () => { if (!done) { done = true; r(); } };
      requestAnimationFrame(() => requestAnimationFrame(fin));
      setTimeout(fin, 60);
    });
  }

  async function renderAndMeasure(html, opts) {
    const iframe = document.createElement("iframe");
    // off-screen but laid out — display:none would skip layout / 不能用 display:none（不排版）
    iframe.style.cssText = "position:fixed;left:-100000px;top:0;visibility:hidden;border:0";
    // synchronous document.write into the iframe's about:blank document:
    // no navigation, no onload race (srcdoc navigation proved unreliable when
    // repeated). sandbox without allow-scripts keeps scripts off as a second
    // belt — the markup is already script-stripped by flattenDoc().
    // 直接向 about:blank 同步 document.write：无导航、无 onload 竞争
    // （重复 srcdoc 导航不可靠）。sandbox 仍禁脚本作为双保险。
    iframe.setAttribute("sandbox", "allow-same-origin");
    iframe.width = opts.canvasW;
    iframe.height = 1200;
    document.body.appendChild(iframe);
    try {
      let doc = null;
      try { doc = iframe.contentDocument; } catch (e) { /* sandbox quirk */ }
      if (!doc) {
        // some engines hide the doc under sandbox. Dropping the sandbox means
        // the markup sanitation in flattenDoc() is the ONLY script barrier on
        // this path — flattenDoc must stay strict (on*/javascript:/plugins).
        // 个别引擎在沙箱下拿不到 doc。摘掉沙箱后唯一的防线是 flattenDoc 的
        // 清洗（on* / javascript: / 插件标签），那边必须保持严格。
        iframe.removeAttribute("sandbox");
        doc = iframe.contentDocument;
      }
      if (!doc) throw new Error("cannot access the measuring document");
      doc.open(); doc.write(html); doc.close();
      await nextFrame();
      const contentH = Math.max(doc.documentElement.scrollHeight, doc.body ? doc.body.scrollHeight : 0, 120);
      const H = Math.min(contentH, MAX_CANVAS);
      iframe.height = H;          // settle fixed elements against final viewport / 让 fixed 元素就位
      await nextFrame();
      const res = walkDom(doc, iframe.contentWindow, opts, H);
      res.suggestedH = H;
      if (contentH > MAX_CANVAS) res.warnings.push("Page is taller than " + MAX_CANVAS + "px — bottom part was cut off");
      return res;
    } finally {
      iframe.remove();
    }
  }

  // ------------------------------------------------------------------
  // Style helpers / 样式辅助
  // ------------------------------------------------------------------
  // Input is getComputedStyle output (or a shadow that starts with a color). sRGB colors come as rgb()/rgba(); oklch(),
  // lab(), color() and the like stay as they are and are converted by painting them. null = no color.
  // 输入为 getComputedStyle 的结果。普通颜色是 rgb()/rgba()；oklch()、lab()、color() 等保持原样，通过实际绘制来换算
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const painted = new Map();
  const toHex = (rgb) => "#" + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  function parseColor(c) {
    const m = /[a-z][a-z-]*\([^()]*\)/i.exec(c || "");
    if (!m) return null;
    const rgb = /^rgba?\(([^)]+)\)/i.exec(m[0]), parts = rgb ? rgb[1].split(",").map(s => parseFloat(s)) : [];
    if (parts.length >= 3) return { hex: toHex(parts.slice(0, 3)), a: parts.length > 3 ? parts[3] : 1 };
    if (!painted.has(m[0])) {
      const alpha = /\/\s*([\d.e+-]+)(%?)\s*\)$/i.exec(m[0]), solid = m[0].replace(/\s*\/[^)]*\)$/, ")");
      let res = null;
      if (CSS.supports("color", solid)) {
        pen.clearRect(0, 0, 1, 1); pen.fillStyle = solid; pen.fillRect(0, 0, 1, 1);
        res = { hex: toHex([...pen.getImageData(0, 0, 1, 1).data].slice(0, 3)), a: /\/\s*none/i.test(m[0]) ? 0 : alpha ? parseFloat(alpha[1]) / (alpha[2] ? 100 : 1) : 1 };
      }
      painted.set(m[0], res);
    }
    return painted.get(m[0]);
  }
  // color c painted over the opaque color `base` / 把 c 叠在不透明的 base 上
  function blend(c, base) {
    if (!c || c.a <= 0.01) return base;
    const at = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return "#" + [1, 3, 5].map(i => Math.round(at(c.hex, i) * Math.min(1, c.a) + at(base, i) * (1 - Math.min(1, c.a))).toString(16).padStart(2, "0")).join("");
  }
  function bgVisible(cs) { const c = parseColor(cs.backgroundColor); return !!(c && c.a > 0.01); }
  function sideVisible(cs, side) {
    const c = parseColor(cs["border" + side + "Color"]);
    return parseFloat(cs["border" + side + "Width"]) > 0 && !/^(none|hidden)$/.test(cs["border" + side + "Style"]) && !(c && c.a <= 0.01);
  }
  // a box needs three visible sides; one line above or below is a divider
  // 至少三边可见才算框；只有上/下一条线的是分隔线
  function borderVisible(cs) { return ["Top", "Right", "Bottom", "Left"].filter(s => sideVisible(cs, s)).length >= 3; }
  // inset shadows are mostly used as a single line / 内阴影多用来画单条线，不算框
  function shadowVisible(cs) {
    return !!cs.boxShadow && cs.boxShadow !== "none" &&
      cs.boxShadow.split(/,(?![^(]*\))/).some(s => !/inset/.test(s) && !((parseColor(s) || { a: 1 }).a <= 0.01));
  }
  function round2(v) { return Math.round(v * 100) / 100; }

  // ------------------------------------------------------------------
  // DOM → sketch elements / DOM 拍平成草图元素（广度优先）
  // ------------------------------------------------------------------
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "TITLE", "HEAD", "NOSCRIPT",
    "TEMPLATE", "BR", "WBR", "SOURCE", "TRACK", "PARAM", "OPTION", "OPTGROUP", "DATALIST", "MAP", "AREA"]);
  const SECTION_TAGS = new Set(["HEADER", "NAV", "MAIN", "SECTION", "FOOTER", "ASIDE", "ARTICLE", "FORM"]);
  const HEADINGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);
  const INLINE_TAGS = new Set(["A", "SPAN", "B", "I", "EM", "STRONG", "SMALL", "CODE", "LABEL",
    "SUP", "SUB", "U", "S", "ABBR", "TIME", "MARK", "Q", "CITE", "KBD", "VAR", "SAMP", "BDI", "BDO"]);

  function textOf(node, max) {
    // innerText leaves out hidden parts / innerText 不含隐藏内容
    const t = (typeof node.innerText === "string" ? node.innerText : node.textContent || "").replace(/\s+/g, " ").trim();
    return cutText(t, max);
  }

  function isTextLeaf(node) {
    if (!textOf(node, 120)) return false;          // nothing visible / 没有可见文字
    for (const c of node.querySelectorAll("*")) {
      if (!INLINE_TAGS.has(c.tagName) && !SKIP_TAGS.has(c.tagName)) return false;
    }
    return !isLinkRow(node);
  }

  // two or more links with only separators between them: a menu, not a sentence
  // 两个以上链接、之间只有分隔符：是菜单，不是一句话
  function isLinkRow(node) {
    if (node.querySelectorAll("a").length < 2) return false;
    const walk = (n) => [...n.childNodes].every(c => c.nodeType === 3 ? !HAS_WORD.test(c.data) : (c.nodeType !== 1 || c.tagName === "A" || walk(c)));
    return walk(node);
  }
  const HAS_WORD = /[\p{L}\p{N}]/u;
  const HAS_TEXT = /[\p{L}\p{N}\p{Extended_Pictographic}★☆]/u;     // also stars and emoji, but no separators / 含星号与 emoji，不含分隔符
  const HAS_SIGN = /[^\s\p{C}]/u;

  const H_ANY = "h1, h2, h3, h4, h5, h6";

  function isShown(node) {
    if (!node.getClientRects().length) return node.ownerDocument.defaultView.getComputedStyle(node).display === "contents";
    return !node.checkVisibility || node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  // <table> used for page layout is a container, not a table / 用于排版的 <table> 是容器
  function isDataTable(node) {
    if (/^(presentation|none)$/.test(node.getAttribute("role") || "")) return false;
    if (node.querySelector("table")) return false;
    if (node.querySelector("th, thead, caption")) return true;
    if (node.querySelector("input:not([type=hidden]), select, textarea, form, h1, h2, h3")) return false;
    const rows = [...node.rows], cols = rows.length ? rows[0].cells.length : 0;
    return rows.length >= 2 && cols >= 2 && rows.every(r => r.cells.length === cols && [...r.cells].every(c => c.colSpan === 1));
  }
  // column headers = first row, unless it has no <th> outside its first cell / 列标题取首行
  function tableHeads(node) {
    const row = (node.tHead && node.tHead.rows[0]) || node.rows[0];
    const cells = row ? [...row.cells] : [];
    if (!(node.tHead || cells.slice(1).some(c => c.tagName === "TH"))) return "";
    return cells.slice(0, 6).map(c => textOf(c, 16).replace(/,/g, " ") || "—").join(",");
  }

  // a URL as the browser reads it: without line breaks and tabs / 与浏览器一致：去掉 URL 里的换行和制表符
  function urlText(v) { return String(v || "").replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20\xa0]+|[\x00-\x20\xa0]+$/g, ""); }

  // Values typed into a saved page and secrets in addresses must not reach the project or an export.
  // A field that holds a value shows VALUE instead; an address keeps what a design needs: where the link goes.
  // 保存的网页里填写的值、网址里的秘密不得进入项目和导出：有值的栏位只写 VALUE；网址只保留"去哪里"。
  const VALUE = "(value)";
  const EDITABLE = '[contenteditable="" i], [contenteditable="true" i], [contenteditable="plaintext-only" i], [role~="textbox" i], [role~="searchbox" i], [role~="spinbutton" i]';
  const HELD = "data-ui-held";             // marks a field that held a value / 标记原本有值的栏位
  function fieldText(node) {
    return ["placeholder", "aria-placeholder", "data-placeholder"].map(n => node.getAttribute(n)).find(Boolean) || (node.hasAttribute(HELD) ? VALUE : "");
  }
  // done before measuring, so that no later rule can pick a value up / 在测量之前去掉，之后的任何规则都取不到
  function dropValues(doc, warnings) {
    doc.querySelectorAll("[" + HELD + "]").forEach(n => n.removeAttribute(HELD));
    doc.querySelectorAll("input").forEach(n => {
      const t = (n.getAttribute("type") || "text").trim().toLowerCase();
      if (/^(button|submit|reset)$/.test(t)) return;                 // there the value is the label / 按钮的 value 是标签
      if ((n.getAttribute("value") || "").trim() && t !== "password") n.setAttribute(HELD, "");
      n.removeAttribute("value");
    });
    doc.querySelectorAll("textarea").forEach(n => { if (n.textContent.trim()) n.setAttribute(HELD, ""); n.textContent = ""; });
    let docs = 0;
    doc.querySelectorAll(EDITABLE).forEach(n => {
      if (!doc.contains(n) || n.matches("input, textarea, select")) return;
      const inside = n.querySelector(EMBEDS + ", " + MEDIA);
      if (!n.textContent.trim() && !inside) return;
      if (n.querySelector(H_ANY + ", table")) docs++;                // a document in an editor / 编辑器里的整篇文档
      let box = n;
      if (n.matches("html, body")) {                                  // the page itself is the editor (often in an iframe) / 整页就是编辑器
        box = doc.createElement("div"); box.setAttribute("role", "textbox");
        doc.body.replaceChildren(box);
      }
      box.textContent = VALUE; box.setAttribute(HELD, "");
    });
    if (docs) warnings.push(docs + " editable area(s) held a whole document — only " + VALUE + " was imported for each");
  }
  function safeUrl(v) {
    let s = urlText(v);
    if (/^(file:|[a-z]:[\\/]|\\\\)/i.test(s)) {                     // a local path: the file name only
      const name = s.split(/[?#]/)[0].split(/[\\/]/).pop();
      // a folder can have a dot in its name (often the name of a person) / 文件夹名也可能带点（常是人名）
      return /[^.:]\.(html?|php|aspx?|jsp|pdf|png|jpe?g|gif|svg|webp|ico|css|m?js|json|txt|md|xml|csv|zip|docx?|xlsx?|pptx?|mp[34]|webm)$/i.test(name) ? "file: " + name : "file: (local path)";
    }
    const other = /^(?!https?:)([a-z][a-z0-9+.-]*):/i.exec(s);       // mailto:, tel:, data:, ...
    if (other) return other[1].toLowerCase() + ":" + VALUE;
    const [head, frag] = s.split("?")[0].split(/#(.*)/s);
    s = head.replace(/^(https?:[\\/]*|[\\/]{2})[^\\/]*@/i, "$1").replace(/;[^/]*/g, "");   // user:password@, ;jsessionid=
    if (!s && urlText(v).startsWith("?")) return "?";                 // the same page with other values / 同一页，参数不同
    return s + (frag && /^[\w\-/.]{1,40}$/.test(frag) && !/(?=\w*\d)\w{16}/.test(frag) || frag === "" ? "#" + frag : "");
  }

  function noteFor(node) {
    let s = node.tagName.toLowerCase();
    const cls = (node.getAttribute("class") || "").trim().split(/\s+/)[0];
    if (cls) s += "." + cls;
    return cutText(s, 60);
  }

  const EMBEDS = "input:not([type=hidden]), select, textarea, button, iframe, video, canvas, table";
  const MEDIA = "img, svg";
  // hidden by clipping ("visually hidden") although it has a size / 有尺寸但被裁剪隐藏
  function isClipped(cs) {
    return (/^(absolute|fixed)$/.test(cs.position) && /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/.test(cs.clip)) || /^inset\((50|100)%/.test(cs.clipPath);
  }
  // text with inline markup and controls only, no blocks / 只有行内标记和控件，没有块级内容
  function isInlineFlow(node) {
    return [...node.querySelectorAll("*")].every(c => INLINE_TAGS.has(c.tagName) || SKIP_TAGS.has(c.tagName) ||
      c.matches(EMBEDS + ", " + MEDIA + ", input") || c.closest("svg, select, button, table"));
  }

  // text of a label without the controls inside it / 标签文字，不含其中的控件
  function labelText(lb) {
    let s = "";
    const walk = (n) => n.childNodes.forEach(c => {
      if (c.nodeType === 3) s += c.data;
      else if (c.nodeType === 1 && !/^(SELECT|BUTTON|TEXTAREA|SVG|STYLE|SCRIPT)$/i.test(c.tagName) && isShown(c)) { s += " "; walk(c); s += " "; }
    });
    walk(lb);
    return s.replace(/\s+/g, " ").trim();
  }

  function labelForControl(node, doc) {
    if (node.id) {
      const lb = doc.querySelector('label[for="' + node.id.replace(/"/g, '\\"') + '"]');
      if (lb) return cutText(labelText(lb), 120);
    }
    const p = node.closest("label");
    return p ? cutText(labelText(p), 120) : "";
  }

  function walkDom(doc, win, opts, maxY) {
    const canvasW = opts.canvasW;
    const maxElements = opts.maxElements || TRUNCATE_DEFAULT;
    const out = [], warnings = [], iframes = [];
    const rects = [];                 // emitted container boxes, for near-duplicate skip
    let groupSeq = 0, visited = 0, truncated = false, tooDeep = 0;
    const sx = win.scrollX || 0, sy = win.scrollY || 0;

    const rectOf = (node) => {
      let r = node.getBoundingClientRect();
      if (!r.width && !r.height && win.getComputedStyle(node).display === "contents") {   // no box of its own
        const range = doc.createRange(); range.selectNodeContents(node); r = range.getBoundingClientRect();
      }
      return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height };
    };
    const push = (el) => {
      if (out.length >= maxElements) { truncated = true; return false; }
      out.push(el); return true;
    };
    let under = "#ffffff";            // background behind the current node / 当前节点背后的底色
    const makeEl = (type, node, cs, r, groupKey, extra) => {
      const bg = parseColor(cs.backgroundColor);
      const elOp = parseFloat(cs.opacity);
      const hasBg = bg && bg.a > 0.01;
      return Object.assign({
        type,
        x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)),
        w: Math.max(2, Math.round(r.w)), h: Math.max(2, Math.round(r.h)),
        text: "", note: noteFor(node), textPos: null,
        // frames keep the color behind them; controls without a color of their own stay white
        // 框沿用背后的颜色；没有自己底色的控件保持白底
        color: hasBg ? bg.hex : type === "rect" ? under : "#ffffff",
        opacity: round2(Math.min(1, (hasBg ? bg.a : 1) * (isNaN(elOp) ? 1 : elOp))),
        linkTo: null, ref: null, groupKey: groupKey || null,
      }, extra || {});
    };
    // A footer or a video in "#ffffff" is drawn in the dark default of its type (white = no color chosen), so a
    // white one gets the nearest color. 这两种类型的 "#ffffff" 表示"未选颜色"，会画成深色默认；真正的白底改用最接近的颜色
    const solid = (hex) => ({ color: hex === "#ffffff" ? "#fefefe" : hex });
    // the line of a rule: its background, or else its border / 分隔线的颜色：底色，否则取边框
    const ruleColor = (cs) => {
      if (bgVisible(cs)) return {};
      const side = ["Top", "Bottom", "Left", "Right"].find(s => sideVisible(cs, s)), c = side && parseColor(cs["border" + side + "Color"]);
      return c ? { color: c.hex, opacity: round2(c.a * (parseFloat(cs.opacity) || 1)) } : { color: "#d0d0d0" };
    };
    // color and opacity of text; opacity 0 = not seen / 文字的颜色与透明度；0 表示看不见
    const colorsOf = (v) => ((v || "").match(/[a-z][a-z-]*\([^()]*\)/gi) || []).map(parseColor).filter(Boolean);
    const fgOf = (cs, node) => {
      let c = parseColor(cs.webkitTextFillColor || cs.color) || { hex: "#1d2330", a: 1 };
      if (c.a < 0.01) {           // seen by its outline or its shadow / 靠描边或阴影显示
        c = [parseFloat(cs.webkitTextStrokeWidth) > 0 && parseColor(cs.webkitTextStrokeColor), ...colorsOf(cs.textShadow)].find(x => x && x.a >= 0.01) || c;
      }
      for (let n = node; c.a < 0.01 && n; n = n.parentElement) {      // text filled with a gradient, also that of a parent / 渐变文字，渐变也可能在父元素上
        const back = win.getComputedStyle(n);
        if (!/text/.test(back.webkitBackgroundClip || back.backgroundClip) || (back.backgroundImage === "none" && !bgVisible(back))) continue;
        const colors = colorsOf(back.backgroundImage);
        if (colors.length && !/url\(/i.test(back.backgroundImage) && !bgVisible(back) && colors.every(x => x.a < 0.01)) continue;      // nothing to see / 什么也看不见
        c = [...colors, parseColor(back.backgroundColor)].find(x => x && x.a >= 0.01) || { hex: parseInt(under.slice(3, 5), 16) < 110 ? "#ffffff" : "#1d2330", a: 1 };
        gradients++;
      }
      const own = parseFloat(cs.opacity);
      return { color: c.hex, opacity: round2(c.a * (isNaN(own) ? 1 : own)) };
    };
    // text and color of a node; if its own color cannot be seen, those of the parts that can / 自身文字看不见时，取看得见的部分
    const seenText = (node, cs, read) => {
      let fg = fgOf(cs, node);
      if (fg.opacity) return { fg, t: read(node) };
      // blank what cannot be seen for a moment, so that the rest is read as shown: spaces, lines, capitals
      // 暂时把看不见的文字换成空格，其余部分按显示的样子读取（空格、换行、大写）
      const tw = doc.createTreeWalker(node, 4), known = new Map([[node, fg]]), blanked = [];
      let first = null;
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const p = n.parentElement;
        if (!HAS_SIGN.test(n.data) || SKIP_TAGS.has(p.tagName)) continue;
        if (!known.has(p)) known.set(p, isShown(p) ? fgOf(win.getComputedStyle(p), p) : fg);
        if (known.get(p).opacity) first = first || known.get(p); else blanked.push([n, n.data]);
      }
      blanked.forEach(([n]) => { n.data = " "; });
      const t = first ? read(node) : "";
      blanked.forEach(([n, data]) => { n.data = data; });
      return { fg: first || fg, t };
    };
    let gradients = 0, longTexts = 0, signs = 0, innerLinks = 0;
    // links in a sentence: one text has room for one address at most / 句子中的链接：一段文字放不下多个地址
    const countLinks = (node) => { if (!node.closest("a")) innerLinks += [...node.querySelectorAll("a[href]")].filter(a => isShown(a) && textOf(a, 9)).length; };
    const clip = (t) => { if (t.length > 120) longTexts++; return cutText(t, 120); };

    // a box is only visible if it differs from what is behind it / 与背后颜色相同的底色等于看不见
    const isBoxy = (cs) => (blend(parseColor(cs.backgroundColor), under) !== under) || borderVisible(cs) || shadowVisible(cs);
    const alignOf = (cs) => cs.display === "inline" ? null : /center/.test(cs.textAlign) ? "mc" : /right|end/.test(cs.textAlign) ? "mr" : null;
    const pushLines = (node, cs, r, groupKey) => {
      if (borderVisible(cs)) return;
      const left = parseFloat(cs.borderLeftWidth);
      if (left >= 2 && r.h >= 16 && sideVisible(cs, "Left")) {      // accent line of a quote / 引用块的竖线
        const c = parseColor(cs.borderLeftColor) || { hex: "#d0d0d0", a: 1 };
        push(makeEl("divider", node, cs, { x: r.x, y: r.y, w: left, h: r.h }, groupKey, { color: c.hex, opacity: round2(c.a) }));
      }
      if (r.w < 40) return;
      for (const side of ["Top", "Bottom"]) if (sideVisible(cs, side)) {
        const h = parseFloat(cs["border" + side + "Width"]);
        const el = makeEl("divider", node, cs, { x: r.x, y: side === "Top" ? r.y : r.y + r.h - h, w: r.w, h }, groupKey);
        const c = parseColor(cs["border" + side + "Color"]) || { hex: "#d0d0d0", a: 1 };
        el.color = c.hex; el.opacity = round2(c.a);
        push(el);
      }
    };

    // page background: without it, light text of a dark page would be unreadable
    // 页面底色：深色页面若不画底色，浅色文字会看不见
    for (const n of [doc.documentElement, doc.body]) {
      under = blend(parseColor(win.getComputedStyle(n).backgroundColor), under);
    }
    const pageBg = under;
    if ([1, 3, 5].some(i => parseInt(pageBg.slice(i, i + 2), 16) < 240)) {
      const el = makeEl("rect", doc.body, win.getComputedStyle(doc.body), { x: 0, y: 0, w: canvasW, h: maxY }, null);
      el.color = pageBg; el.opacity = 1; el.note = "page background";
      push(el);
    }

    // a label next to a checkbox/radio is part of that control / 复选框与单选框的标签归控件所有
    const claimed = new Map();        // label → its control
    doc.querySelectorAll("input[type=checkbox], input[type=radio]").forEach(n => {
      const q = n.getBoundingClientRect();          // visually hidden (custom toggle): the label stands alone
      const ncs = win.getComputedStyle(n);
      if (q.width * q.height < 16 || !isShown(n) || parseFloat(ncs.opacity) === 0 || isClipped(ncs)) return;
      for (const lb of n.labels || []) {
        // long, styled or card-like labels are content of their own / 长标签、有样式的框、卡片式标签本身就是内容
        const lcs = win.getComputedStyle(lb);
        if (labelText(lb).length <= 120 && isInlineFlow(lb) && !bgVisible(lcs) && !borderVisible(lcs) && !shadowVisible(lcs)) claimed.set(lb, n);
      }
    });
    // " " = drawn without text: the label is an element of its own / 空格 = 不画文字，标签另有元素
    const checkText = (node) => {
      const lb = (node.labels || [])[0];
      return lb && !claimed.has(lb) && isShown(lb) && !isClipped(win.getComputedStyle(lb)) ? " " : labelForControl(node, doc);
    };
    const checkRect = (node, r) => {
      let x1 = r.x + r.w, y0 = r.y, y1 = r.y + r.h;
      for (const lb of node.labels || []) {
        if (!claimed.has(lb) || [...lb.querySelectorAll(EMBEDS + ", " + MEDIA)].some(n => n !== node)) continue;
        const q = rectOf(lb);
        if (!q.w || q.y > y1 || q.y + q.h < y0) continue;       // label elsewhere: keep the small box
        x1 = Math.max(x1, q.x + q.w); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y + q.h);
      }
      return { x: r.x, y: y0, w: x1 - r.x, h: y1 - y0 };
    };

    // breadth-first: truncation keeps the shallow (structural) elements
    // 广度优先：截断时保住浅层（结构性）元素
    const queue = [];
    // text directly in <body>: then the body is read like any other container / 文字直接写在 <body> 里时，把 body 当作普通容器读取
    const bodyCs = win.getComputedStyle(doc.body);
    if (bodyCs.visibility !== "hidden" && parseFloat(bodyCs.opacity) !== 0 && [...doc.body.childNodes].some(c => c.nodeType === 3 && HAS_SIGN.test(c.data))) queue.push({ node: doc.body, depth: -1, groupKey: null, bg: pageBg });
    else for (const c of doc.body.children) queue.push({ node: c, depth: 0, groupKey: null, bg: pageBg });

    while (queue.length) {
      const { node, depth, groupKey, bg } = queue.shift();
      under = bg;
      if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName)) continue;
      visited++;
      const cs = win.getComputedStyle(node);
      let r = rectOf(node);
      if (depth < 0 && r.h < 2) {                  // body { height: 0 }: its text is seen all the same / 文字仍然可见
        const range = doc.createRange(); range.selectNodeContents(node); const q = range.getBoundingClientRect();
        r = { x: q.left + sx, y: q.top + sy, w: q.width, h: q.height };
      }
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
      if (isClipped(cs)) continue;
      if (r.w < 2 && r.h < 2) continue;
      if (r.y >= maxY - 2) continue;            // below the cut line / 超出画布截断线
      if (r.w * r.h < 16 && !node.children.length) continue;   // tiny leaf / 极小元素
      const tag = node.tagName.toUpperCase();   // inline <svg> keeps lower case / 内联 svg 的标签名是小写
      if (depth > MAX_DEPTH) { if (textOf(node, 9) || node.matches(EMBEDS + ", " + MEDIA) || node.querySelector(EMBEDS + ", " + MEDIA)) tooDeep++; continue; }
      if (claimed.has(node)) {
        node.querySelectorAll(EMBEDS + ", " + MEDIA).forEach(n => {     // the control itself and anything else in the label
          if (!n.parentElement.closest("svg, button, select, table")) queue.push({ node: n, depth: depth + 1, groupKey, bg });
        });
        continue;
      }

      // ---- iframe → linked box + separate page (handled by caller) ----
      if (tag === "IFRAME") {
        const el = makeEl("rect", node, cs, r, groupKey);
        el.linkToPage = "__IFRAME__" + (iframes.length + 1);   // placeholder, renamed by importHtmlFiles
        el.note = cutText("iframe: " + (safeUrl(node.getAttribute("data-ui-src")) || "inline srcdoc"), 80);
        // push() checked here (unlike the leaf branches) because the iframes[]
        // side effect must stay in sync with the emitted placeholder
        // 这里特意检查 push() 的返回值：iframes[] 必须与占位框一一对应
        if (push(el)) {
          iframes.push({
            src: node.getAttribute("data-ui-src") || null,
            srcdoc: node.getAttribute("data-ui-srcdoc") || null,
            // content-box size (the iframe's inner viewport), not the border box
            // 用内容尺寸（iframe 内部视口），不含边框
            w: Math.max(120, node.clientWidth || Math.round(r.w) || canvasW),
            h: Math.max(120, node.clientHeight || Math.round(r.h) || 600),
          });
        }
        continue;
      }

      // ---- form controls (leaves) ----
      if (tag === "INPUT") {
        const it = (node.getAttribute("type") || "text").toLowerCase();
        if (it === "hidden") continue;
        if (["button", "submit", "reset"].includes(it)) { push(makeEl("button", node, cs, r, groupKey, { text: node.value || "Button" })); continue; }
        if (it === "checkbox") { push(makeEl("checkbox", node, cs, checkRect(node, r), groupKey, { text: checkText(node) })); continue; }
        if (it === "radio") { push(makeEl("radio", node, cs, checkRect(node, r), groupKey, { text: checkText(node) })); continue; }
        if (it === "range") { push(makeEl("divider", node, cs, r, groupKey, { note: "input.range", color: "#d0d0d0" })); continue; }
        push(makeEl("input", node, cs, r, groupKey, { text: fieldText(node) }));
        continue;
      }
      if (tag === "TEXTAREA") { push(makeEl("textarea", node, cs, r, groupKey, { text: fieldText(node) })); continue; }
      if (node.matches(EDITABLE) && (node.hasAttribute(HELD) || !textOf(node, 9))) {       // a field made of other elements / 用其他元素做成的输入栏
        push(makeEl(r.h > 60 ? "textarea" : "input", node, cs, r, groupKey, { text: fieldText(node) }));
        continue;
      }
      if (tag === "SELECT") {
        const selOpt = (node.selectedOptions || [])[0] || node.querySelector("option");
        push(makeEl("select", node, cs, r, groupKey, { text: selOpt ? textOf(selOpt, 30) : "Option" }));
        continue;
      }
      if (tag === "BUTTON") { push(makeEl("button", node, cs, r, groupKey, { text: textOf(node, 40) || "Button" })); continue; }

      // ---- media → box only (flattened, no bitmap) / 媒体一律只留框 ----
      if (tag === "VIDEO") { push(makeEl("video", node, cs, r, groupKey, bgVisible(cs) ? solid(parseColor(cs.backgroundColor).hex) : {})); continue; }
      if (tag === "SVG" && r.w <= 48 && r.h <= 48) {
        const fg = fgOf(cs, node);
        push(makeEl("icon", node, cs, r, groupKey, { color: fg.color, opacity: fg.opacity || 1 }));
        continue;
      }
      if (tag === "IMG" || tag === "SVG" || tag === "CANVAS" || tag === "PICTURE") {
        push(makeEl("image", node, cs, r, groupKey, { text: (node.getAttribute && node.getAttribute("alt")) || "" }));
        continue;
      }

      // ---- divider ----
      if (tag === "HR" || (r.h <= 3 && r.w >= 40 && bgVisible(cs))) {
        push(makeEl("divider", node, cs, r, groupKey, ruleColor(cs)));
        continue;
      }

      // ---- table → one table element with column headers (leaf) ----
      if (tag === "TABLE" && isDataTable(node)) {
        push(makeEl("table", node, cs, r, groupKey, { text: tableHeads(node) }));
        continue;
      }

      // ---- button-like links / role=button ----
      if (node.getAttribute("role") === "button" ||
          (tag === "A" && r.h <= 80 && isBoxy(cs))) {
        push(makeEl("button", node, cs, r, groupKey, { text: textOf(node, 40) || "Button" }));
        continue;
      }

      // ---- semantic bars (simplified leaves) — must run BEFORE the text-leaf
      // rule: a nav/footer with only inline links is also a "text leaf"
      // 语义性条状结构（简化为叶）——必须在文本叶规则之前：只含内联链接的
      // nav/footer 否则会被当成一行文本
      const fixedTop = cs.position === "fixed" && r.y <= 4;
      if (depth >= 0 && (tag === "NAV" || fixedTop || (tag === "HEADER" && r.h <= 120)) &&
          r.w >= canvasW * 0.8 && r.y <= 80 && r.h <= 140 &&
          // a bar with a search box etc. is descended into, so the control is kept / 含输入控件的条不简化，以免丢失控件
          ![...node.querySelectorAll("input:not([type=hidden]), select, textarea")].some(isShown)) {
        const links = [...node.querySelectorAll("a")].filter(isShown).slice(0, 6).map(a => textOf(a, 14)).filter(Boolean);
        push(makeEl("navbar", node, cs, r, groupKey, { text: links.join(",") }));
        continue;
      }
      if (tag === "FOOTER" && r.w >= canvasW * 0.8) {
        push(makeEl("footer", node, cs, r, groupKey, Object.assign({ text: textOf(node, 60) }, solid(bgVisible(cs) ? parseColor(cs.backgroundColor).hex : under))));
        continue;
      }

      // ---- text leaves ----
      // headings and paragraphs stay one text even with an icon or image inside
      // 标题和段落即使含图标/图片也保持为一段文字
      const wholeText = (HEADINGS.has(tag) || tag === "P") && !node.querySelector(EMBEDS) && !!textOf(node, 120);
      // the body is the page, not a sentence: its links, controls and lines stay apart / body 是整页，不是一句话：链接、控件和各行保持分开
      const apart = depth < 0 && [...node.children].some(n => n.tagName === "BR" || !SKIP_TAGS.has(n.tagName)) && (!!node.querySelector("a[href], " + EMBEDS + ", " + MEDIA) || (!!node.querySelector("br") && textOf(node, Infinity).length > 120) ||
        /flex|grid/.test(cs.display) || (!!textOf(node, 9) && [...node.querySelectorAll("*")].some(n => {
          if (SKIP_TAGS.has(n.tagName)) return false;
          const c = win.getComputedStyle(n);              // a part with a place of its own / 有自己位置的部分
          return !/^(inline|contents|none)$/.test(c.display) || /^(absolute|fixed)$/.test(c.position) ||
            (isBoxy(c) && ![...node.childNodes].some(x => x.nodeType === 3 && HAS_TEXT.test(x.data)));       // boxes with only signs between them / 之间只有符号的方框
        })));
      if (wholeText || (!apart && isTextLeaf(node))) {
        const { fg, t } = seenText(node, cs, n => textOf(n, Infinity)), text = clip(t);
        if (text) countLinks(node);
        if (wholeText) node.querySelectorAll(MEDIA).forEach(n => {
          if (!n.parentElement.closest("svg")) queue.push({ node: n, depth: depth + 1, groupKey, bg });
        });
        if (isBoxy(cs)) {
          // a boxy text leaf keeps its box: rect with the text inside
          // 有底色/边框的文本叶保留框：rect + 文字
          const box = makeEl("rect", node, cs, r, groupKey, { text, textPos: alignOf(cs) });
          if (parseInt(blend(parseColor(cs.backgroundColor), under).slice(3, 5), 16) < 110) {
            // a rect cannot keep the color of its text: on a dark box the text becomes its own element
            // rect 不保存文字颜色：深底上的文字另作一个元素，以保留原来的颜色
            const t = Object.assign({}, box, { type: "text" }, fg);
            box.text = ""; box.textPos = null;
            if (push(box) && text) push(t);
          } else push(box);
          continue;
        }
        const type = node.closest(H_ANY) && tag !== "A" ? "heading" : (tag === "A" ? "link" : "text");
        const el = makeEl(type, node, cs, r, groupKey, { text, textPos: alignOf(cs) });
        Object.assign(el, fg);                     // foreground color for text-likes / 文本类用前景色
        if (HEADINGS.has(tag)) el.note = tag.toLowerCase();
        if (tag === "A" && node.getAttribute("href")) el.note = cutText(noteFor(node) + " → " + safeUrl(node.getAttribute("href")), 80);
        if (text) push(el);
        pushLines(node, cs, r, groupKey);
        continue;
      }

      // ---- containers: visible box → rect + descend; transparent → descend only ----
      let gk = groupKey;
      if (depth >= 0 && depth <= 2 && node.children.length && (SECTION_TAGS.has(tag) || r.h >= 120)) {
        gk = "g" + (++groupSeq);                   // section-level flat group / 区块级扁平分组
      }
      if (isBoxy(cs) && r.w * r.h >= 1200) {
        // skip near-duplicate of an already-emitted box / 跳过与已发出框几乎重合的框
        const dup = rects.some(q => Math.abs(q.x - r.x) <= 1 && Math.abs(q.y - r.y) <= 1 &&
                                    Math.abs(q.w - r.w) <= 1 && Math.abs(q.h - r.h) <= 1);
        if (!dup) {
          if (push(makeEl("rect", node, cs, r, gk))) rects.push({ x: r.x, y: r.y, w: r.w, h: r.h });
        }
      }
      pushLines(node, cs, r, gk);
      if (out.length >= maxElements) { truncated = true; continue; }
      const inner = blend(parseColor(cs.backgroundColor), bg);
      // a wrapped sentence with a control in it stays one text; its pieces would overlap
      // 含控件的多行句子保持为一段文字，拆开会互相重叠
      const runs = [...node.childNodes].filter(c => c.nodeType === 3 && HAS_TEXT.test(c.data));
      const linesOf = (t) => { const g = doc.createRange(); g.selectNodeContents(t); return new Set([...g.getClientRects()].map(q => Math.round(q.top))).size; };
      if (!apart && isInlineFlow(node) && runs.some(t => linesOf(t) > 1)) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const tw = doc.createTreeWalker(node, 4);           // text nodes
        for (let t = tw.nextNode(); t; t = tw.nextNode()) {
          if (!HAS_WORD.test(t.data) || t.parentElement.closest("select, button, textarea, svg, table") || !isShown(t.parentElement)) continue;
          const g = doc.createRange(); g.selectNodeContents(t); const q = g.getBoundingClientRect();
          x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom);
        }
        const { fg, t } = seenText(node, cs, labelText);
        if (t) countLinks(node);
        if (t) push(makeEl(node.closest(H_ANY) ? "heading" : "text", node, cs, { x: x0 + sx, y: y0 + sy, w: x1 - x0, h: y1 - y0 }, gk,
          Object.assign({ text: clip(t) }, fg)));
        node.querySelectorAll(EMBEDS + ", " + MEDIA).forEach(n => {
          if (!n.parentElement.closest("svg, button, select, table")) queue.push({ node: n, depth: depth + 1, groupKey: gk, bg: inner });
        });
        continue;
      }
      for (const c of node.childNodes) {
        if (c.nodeType === 1) queue.push({ node: c, depth: depth + 1, groupKey: gk, bg: inner });
        // text directly inside a container, next to other elements / 容器里与其他元素并列的文字
        else if (c.nodeType === 3 && HAS_TEXT.test(c.data)) {
          const range = doc.createRange(); range.selectNodeContents(c);
          const q = range.getBoundingClientRect();
          if (q.width < 2 || q.height < 2 || q.top + sy >= maxY - 2) continue;
          const t = c.data.replace(/\s+/g, " ").trim();
          const fg = fgOf(cs, node);
          if (fg.opacity) push(makeEl(node.closest(H_ANY) ? "heading" : "text", node, cs, { x: q.left + sx, y: q.top + sy, w: q.width, h: q.height }, gk,
            Object.assign({ text: clip(t) }, fg)));
        } else if (c.nodeType === 3 && HAS_SIGN.test(c.data)) signs++;
      }
    }

    if (truncated) warnings.push("Truncated at " + maxElements + " elements — page is large, deeper details were omitted");
    if (longTexts) warnings.push(longTexts + " text(s) longer than 120 characters were cut");
    if (innerLinks) warnings.push(innerLinks + " link(s) inside a text kept their words but not their address");
    if (gradients) warnings.push(gradients + " text(s) filled with a gradient or an image got one plain color");
    if (signs) warnings.push(signs + " sign(s) standing between elements, such as | or →, were left out");
    if (tooDeep) warnings.push(tooDeep + " part(s) nested deeper than " + MAX_DEPTH + " levels were skipped");
    return { elements: out, iframes, warnings, stats: { emitted: out.length, visited, truncated } };
  }

  // ------------------------------------------------------------------
  // Entry point / 入口
  // ------------------------------------------------------------------
  async function importHtmlFiles(fileList, opts) {
    opts = Object.assign({ canvasW: 1280, maxElements: TRUNCATE_DEFAULT }, opts || {});
    const files = [...fileList];
    const fileMap = buildFileMap(files);
    const warnings = [];

    const htmls = files.filter(f => /\.html?$/i.test(f.name));
    const main = opts.htmlFile || htmls.find(f => /^index\.html?$/i.test(f.name)) || htmls[0];
    if (!main) throw new Error("no HTML file in the selection");

    const prepared = await prepareHtmlFile(main, fileMap, warnings);
    const res = await renderAndMeasure(prepared.html, opts);
    warnings.push(...res.warnings);
    // page `key` is the stable wiring handle for linkToPage (names may collide)
    // key 是 linkToPage 的稳定接线句柄（显示名可能重复）
    const pages = [{ key: "pg0", name: prepared.title, elements: res.elements, suggestedW: opts.canvasW, suggestedH: res.suggestedH }];
    const stats = { emitted: res.stats.emitted, visited: res.stats.visited, truncated: res.stats.truncated };

    // iframes → sub-pages, ONE level only (nested iframes stay plain boxes)
    // iframe → 子页面，仅一层（更深的 iframe 只留普通框）
    for (let i = 0; i < res.iframes.length; i++) {
      const info = res.iframes[i];
      const name = prepared.title + "_iframe" + (res.iframes.length > 1 ? "_" + (i + 1) : "");
      let subEls = [], subH = info.h;
      try {
        let subHtml = null;
        if (info.srcdoc) {
          subHtml = await prepareHtmlString(info.srcdoc, fileMap, warnings, main);
        } else if (info.src) {
          const f = resolveRef(info.src, fileMap, main, warnings);
          if (f) subHtml = (await prepareHtmlFile(f, fileMap, warnings)).html;
          else warnings.push("iframe content not in the selected files: " + safeUrl(info.src));
        }
        if (subHtml != null) {
          const subRes = await renderAndMeasure(subHtml, { canvasW: info.w, maxElements: opts.maxElements });
          warnings.push(...subRes.warnings);
          subEls = subRes.elements;
          subEls.forEach(e => { if (e.linkToPage) delete e.linkToPage; });   // depth-2: box only
          subH = subRes.suggestedH;
          stats.emitted += subEls.length;
        }
      } catch (e) {
        warnings.push("iframe import failed: " + (e && e.message ? e.message : e));
      }
      const key = "pg" + (i + 1);
      pages.push({ key, name, elements: subEls, suggestedW: info.w, suggestedH: subH });
      pages[0].elements.forEach(e => { if (e.linkToPage === "__IFRAME__" + (i + 1)) e.linkToPage = key; });
    }

    return { pages, title: prepared.title, warnings, stats };
  }

  window.HtmlImport = { importHtmlFiles };
})();
