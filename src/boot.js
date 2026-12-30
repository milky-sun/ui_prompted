"use strict";
// ====================================================================
// Start / 启动: the only script that runs when the file is opened.
// Everything else is kept in the document as text (script[data-part]) and runs when it is needed, because a page
// opened from file:// cannot load other files. One page load shows one view: #mobile, #webpage, or the entry.
// 打开文件时只运行这一段。其余代码以文本形式放在文档里，用到时才执行（file:// 下无法再加载其他文件）。
// 一次加载只显示一个视图：#mobile、#webpage 或入口页。
// ====================================================================
(() => {
  const done = new Set();
  // Runs a part once, in the global scope like any classic script. 每个部分只执行一次，与普通脚本一样在全局作用域
  window.loadPart = (name) => {
    if (done.has(name)) return;
    const box = document.querySelector(`script[data-part="${name}"]`);
    if (!box) throw new Error("No such part: " + name);
    done.add(name);
    const s = document.createElement("script");
    s.textContent = box.textContent.replaceAll("<@", "<") + `\n//# sourceURL=ui_prompted/${name}.js`;     // see build.mjs
    document.head.append(s);
    s.remove();
  };
  const show = (id) => document.body.append(document.getElementById(id).content);

  const want = location.hash.slice(1), view = ["mobile", "webpage"].includes(want) ? want : "";
  if (view) {
    loadPart(view);
    const shell = window.APP_CONFIG.shell;
    document.title = shell.title;
    document.body.className = "mode-visual";
    show("view-design");
    document.querySelector("#frame").className = shell.frame;
    document.querySelector("#canvasW").max = shell.maxCanvasW;
    document.querySelector("#tbHint").textContent = shell.hint;
    if (!shell.importHtml) document.querySelector("#importHtmlBtn").remove();
    loadPart("engine");
  } else {
    show("view-entry");
    loadPart("entry");
  }
  // Another view starts from a clean page. If the user stays because of unsaved edits, the address goes back too.
  // 切换视图时重新加载。用户因未保存的编辑而留下时，地址也改回来
  window.addEventListener("hashchange", () => {
    if (location.hash.slice(1) === view) return;
    location.reload();
    setTimeout(() => history.replaceState(null, "", "#" + view), 1000);
  });
})();
