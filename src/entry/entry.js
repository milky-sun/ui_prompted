"use strict";
// Show what is saved behind each card. Read-only: never writes to localStorage.
// 在卡片上显示已保存的内容。只读，绝不写入 localStorage。
// data-keys = storeKey + storeKeyLegacy of the page's APP_CONFIG (tests/index.js checks that they match).
function savedProject(keys) {
  try {
    for (const k of keys) { const raw = localStorage.getItem(k); if (raw) return JSON.parse(raw); }   // same order as load()
  } catch (e) {}   // storage blocked or unreadable data: show nothing / 读不到就不显示
  return null;
}
function savedSummary(project) {
  const pages = project && Array.isArray(project.pages) ? project.pages.filter(Boolean) : [];
  const count = (key) => pages.reduce((n, p) => n + (Array.isArray(p[key]) ? p[key].length : 0), 0);
  const elements = count("elements"), memos = count("memos");
  const nameOf = (p) => typeof p.name === "string" && p.name ? p.name : "Untitled";
  if (!pages.length || (pages.length === 1 && !elements && !memos && nameOf(pages[0]) === "Home")) return null;   // untouched blank project / 空白项目
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  const names = pages.slice(0, 3).map(nameOf).join(", ");
  return {
    title: "Continue: " + names + (pages.length > 3 ? ", +" + (pages.length - 3) + " more" : ""),
    detail: plural(pages.length, "page") + " · " + plural(elements, "element") + (memos ? " · " + plural(memos, "memo") : ""),
  };
}
function showSaved() {
  document.querySelectorAll(".saved").forEach(box => {
    const s = savedSummary(savedProject(box.dataset.keys.split(" ")));
    box.hidden = !s;
    box.textContent = "";
    if (!s) return;
    const b = document.createElement("b");
    b.textContent = s.title;                                     // textContent: page names are user text
    box.append(b, s.detail);
  });
}
showSaved();
window.addEventListener("pageshow", showSaved);                  // coming back with the Back button / 后退返回时刷新
window.addEventListener("storage", showSaved);                   // edited in another tab / 其他标签页有改动
