"use strict";
// ====================================================================
// Import HTML glue / 导入现有网页（webpage 页特有，首次点击 "Import HTML" 时才执行）
// HtmlImport 拍平 → 这里建页、配真实 id、按页名接好 iframe 链接。
// ====================================================================
(function () {
  const picker = (id, set) => { const i = document.createElement("input"); i.type = "file"; i.id = id; i.style.display = "none"; set(i); document.body.append(i); return i; };
  const filesInput = picker("htmlFiles", i => { i.multiple = true; i.accept = ".html,.htm,.css"; });
  const folderInput = picker("htmlFolder", i => { i.webkitdirectory = true; });

  window.openImportMenu = (btn) => {             // called by the toolbar / 由工具栏调用
    const r = btn.getBoundingClientRect();
    openPopmenu(r.left, r.bottom + 4, [
      { label: "📄 Select files (.html + .css)", action: () => filesInput.click() },
      { label: "📁 Select a folder", action: () => folderInput.click() },
    ]);
  };

  function handleFiles(files) {
    if (!files || !files.length) return;
    showImportWarnings([]);                      // belongs to the previous import / 上一次导入的警告
    const all = [...files];
    const htmls = all.filter(f => /\.html?$/i.test(f.name));
    if (!htmls.length) { toast("No .html file in the selection"); return; }
    const run = (mainFile) => {
      toast("Importing…");
      HtmlImport.importHtmlFiles(all, { canvasW: cw(), htmlFile: mainFile })
        .then(applyHtmlImport)
        .catch(err => { console.warn("HTML import failed", err); toast("Import failed: " + err.message); });
    };
    if (htmls.length > 1) {
      // several HTML files → let the user pick the entry one / 多个 HTML 时让用户选入口
      openPopmenu(window.innerWidth / 2 - 120, 80,
        htmls.slice(0, 10).map(f => ({ label: "📄 " + (f.webkitRelativePath || f.name), action: () => run(f) })));
    } else {
      run(htmls[0]);
    }
  }

  // unique page name, reusing the duplicate-page short-hash convention
  // 页名唯一化，沿用复制页面的短 hash 约定
  function uniquePageName(base) {
    if (!project.pages.some(p => p.name === base)) return base;
    return uniquePageTitle(project.pages, base.replace(/\s*\([0-9a-z]{4}\)\s*$/i, "") + " (" + Date.now().toString(36).slice(-4) + ")");
  }

  // exposed for testing & future reuse / 暴露便于测试与复用
  // everything the import could not carry over, until the user closes it; nothing when there is none
  // 列出导入时没能带过来的内容，由用户关闭；没有警告则不显示
  function showImportWarnings(list) { showNotes("importWarnings", "Import warnings", list); }

  window.applyHtmlImport = function (res) {
    showImportWarnings(res.warnings);
    if (!res.pages.length || !res.pages[0].elements.length) { toast("Nothing visible to import"); return; }
    // unapplied code edits belong to the design without the import: apply them first, so that neither is lost
    // 未应用的代码编辑基于导入前的设计：先应用，两边都不丢；代码有错则不导入
    if (!settleCode()) return;
    snapshot();                                  // one snapshot → one ⌘Z removes everything
    const pageMap = {};                          // import-page key → real page（按稳定 key 接线，与显示名解耦）
    res.pages.forEach(pg => {
      const p = createPage(uniquePageName(pg.name));
      p.canvasW = clamp(pg.suggestedW, 120, 4000);
      p.canvasH = clamp(pg.suggestedH, 120, 4000);
      pageMap[pg.key || pg.name] = p;
      const gmap = {};                           // groupKey → real groupId (same shape as cloneInto)
      pg.elements.forEach(e => {
        const el = {
          id: nextId("e"), type: e.type, x: e.x, y: e.y, w: e.w, h: e.h,
          text: xmlSafe(e.text), note: xmlSafe(e.note), textPos: e.textPos || null,
          color: e.color || "#ffffff", opacity: e.opacity != null ? e.opacity : 1,
          linkTo: null, ref: null, states: [],
          groupId: e.groupKey ? (gmap[e.groupKey] || (gmap[e.groupKey] = nextId("g"))) : null,
        };
        if (e.linkToPage) el._linkToPage = e.linkToPage;
        p.elements.push(el);
      });
      ensureNames(p);
    });
    // wire iframe placeholder boxes to their sub-pages / 接好 iframe 框 → 子页
    Object.values(pageMap).forEach(p => p.elements.forEach(el => {
      if (el._linkToPage) {
        const tp = pageMap[el._linkToPage];
        el.linkTo = tp ? tp.id : null;
        delete el._linkToPage;
      }
    }));
    project.activePageId = pageMap[res.pages[0].key || res.pages[0].name].id;
    clearSel(); render();
    const n = res.pages.reduce((s, p) => s + p.elements.length, 0);
    toast("Imported " + n + " elements (" + res.pages.length + " page" + (res.pages.length > 1 ? "s" : "") + ") — ⌘/Ctrl+Z to undo");
  };

  filesInput.addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
  folderInput.addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
})();
