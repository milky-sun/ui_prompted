// ====================================================================
// Code editor / 代码编辑器
// ====================================================================
const codeArea = $("#codeArea");
const codeHl = $("#codeHl").firstElementChild;

function renderCode() {
  const md = buildMarkdown();
  if (codeArea.value !== md) { codeArea.value = md; updateHighlight(); }   // unchanged: keep the caret and scroll position / 未变则保留光标与滚动位置
  codeDirty = false;
}
function updateHighlight() {
  codeHl.innerHTML = highlightCode(codeArea.value) + "\n";
  codeHl.parentElement.scrollTop = codeArea.scrollTop;
}
// a list that stays until the user closes it; an empty list removes it / 列表一直显示到用户关闭；空列表则移除
function showNotes(id, title, list) {
  const old = document.getElementById(id); if (old) old.remove();
  if (!list || !list.length) return;
  const box = document.createElement("div"), head = document.createElement("div"), b = document.createElement("b"), close = document.createElement("button"), ul = document.createElement("ul");
  box.id = id; box.className = "notes"; box.setAttribute("role", "status");
  b.textContent = title + " (" + list.length + ")";
  close.textContent = "✕"; close.title = "Close"; close.setAttribute("aria-label", "Close"); close.onclick = () => box.remove();
  list.forEach(w => { const li = document.createElement("li"); li.textContent = w; ul.appendChild(li); });
  head.append(b, close); box.append(head, ul); document.body.appendChild(box);
}
let codeError = "";        // why the last Apply failed / 上次 Apply 失败的原因
function applyCode() {
  try {
    const lost = [], found = {}, proj = parseMarkdown(codeArea.value, lost, found), shown = activePage().name, before = project, from = origin;
    snapshot();
    project = proj; newOrigin();
    migrate();              // fill defaults on the new project / 为新项目补默认值
    carryClipboard(before, from, found.page);
    const same = project.pages.find(p => p.name === shown);
    if (same) project.activePageId = same.id;       // stay on the page that was open / 停留在原来打开的页面
    clearSel(); codeDirty = false;
    showNotes("codeNotes", "Applied, but not kept from the code", lost);
    toast("Applied to design");
    return true;
  } catch (err) {
    codeError = err.message;
    toast("Parse failed: " + err.message);
    return false;
  }
}

// Unapplied code edits belong to the design as it is now. Anything that changes the design from outside the code
// applies them first, so that neither is lost; false = they cannot be parsed, and the caller must stop.
// 未应用的代码编辑基于当前设计。从代码以外改动设计之前先应用它们，两边都不丢；返回 false = 解析失败，调用方必须停止。
function settleCode() {
  if (mode !== "code" || !codeDirty || applyCode()) return true;
  toast("Not done. Fix or discard your code edits first: " + codeError);
  return false;
}

// The same for a change of one page: applying replaces all pages, so the page is looked up again by its name.
// null = stop: the edits cannot be parsed, or they removed or renamed that page.
// 针对某一页的操作也一样：应用会替换全部页面，因此按页名重新查找；返回 null = 停止（解析失败，或该页已被编辑删除、改名）。
function settledPage(page) {
  if (!settleCode()) return null;
  if (project.pages.includes(page)) return page;
  const now = project.pages.find(p => p.name === page.name);
  if (!now) { render(); toast("Code edits applied; that page is gone — choose again"); }
  return now || null;
}

codeArea.addEventListener("input", () => { codeDirty = true; codeDiscarded = null; updateHighlight(); });
codeArea.addEventListener("scroll", () => { codeHl.parentElement.scrollTop = codeArea.scrollTop; codeHl.parentElement.scrollLeft = codeArea.scrollLeft; });
$("#cApply").onclick = () => { if (applyCode()) { setMode("visual"); } };
$("#cRegen").onclick = () => {
  if (!codeDirty) { renderCode(); toast("Regenerated"); return; }
  discardCode(); renderCode(); toast("Regenerated — ⌘/Ctrl+Z restores your edits");
};
$("#cCopy").onclick = () => copyText(codeArea.value);
$("#cDownload").onclick = () => { download(new Blob([codeArea.value], { type: "text/markdown" }), CFG.mdFilename); toast("Downloaded"); };

// lightweight syntax highlighter (XML + Markdown) / 轻量语法高亮
function highlightCode(src) {
  let s = src.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const comments = [];
  s = s.replace(/&lt;!--[\s\S]*?--&gt;/g, (m) => { comments.push(m); return "~~CMT" + (comments.length - 1) + "~~"; });
  // xml tags + attributes
  s = s.replace(/(&lt;\/?)([a-zA-Z][\w-]*)([\s\S]*?)(\/?&gt;)/g, (m, open, name, attrs, close) => {
    const a = attrs.replace(/([\w-]+)(=)("[^"]*"|'[^']*')/g,
      (mm, nm, eq, val) => `<span class="at">${nm}</span>${eq}<span class="vl">${val}</span>`);
    return `<span class="pu">${open}</span><span class="tg">${name}</span>${a}<span class="pu">${close}</span>`;
  });
  // markdown headings & fences
  s = s.replace(/^(#{1,6} .*)$/gm, '<span class="hd">$1</span>');
  s = s.replace(/^(```.*)$/gm, '<span class="fn">$1</span>');
  // restore comments
  s = s.replace(/~~CMT(\d+)~~/g, (m, i) => `<span class="c">${comments[+i]}</span>`);
  return s;
}

function copyText(t) {
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast("Copied"), () => fallbackCopy(t));
  else fallbackCopy(t);
}
function fallbackCopy(t) {
  const ta = document.createElement("textarea");
  ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  ta.remove(); toast("Copied");
}

