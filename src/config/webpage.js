"use strict";
// ====================================================================
// Webpage config / 网页端配置 — read by boot.js and the engine, which runs after it
// Element vocabulary follows basic HTML elements / 元素词汇贴合 HTML 基本元素
// ====================================================================
// Text that does not fit on one line is wrapped inside its box; otherwise drawn as one line.
// 一行放不下的文字在框内换行；放得下则照旧画一行。
function fitLabel(g, el, text, color, s, wrapMax, minH, weight) {
  const width = (t, size) => [...graphemes(t)].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.52), 0) * size;
  const maxW = Math.max(20, el.w - 12);
  const p0 = textXY(el, s);
  if (width(text, s) <= el.w || el.h < minH) { label(g, p0.x, p0.y, text, color, s, p0.anchor, weight); return true; }
  // pieces that stay on one line: a word with the spaces after it, or one CJK character or emoji
  // 不拆开的单位：单词（含其后空格），或一个汉字·假名·emoji
  const words = [];
  let wide = true, space = false;                // of the previous character / 前一个字符的种类
  for (const c of graphemes(text)) {
    const w = c.charCodeAt(0) >= 0x2e80, sp = /^\s/.test(c);
    if (w || wide || (space && !sp)) words.push(c); else words[words.length - 1] += c;
    wide = w; space = sp;
  }
  const wrap = (size) => {
    const lines = []; let line = "";
    for (const w of words) {
      if (line && width((line + w).trimEnd(), size) > maxW) { lines.push(line.trim()); line = w; } else line += w;
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  };
  let size = Math.min(s, wrapMax), lines = wrap(size);
  while (size > 10 && lines.length * size * 1.35 > el.h) { size--; lines = wrap(size); }
  const p = textXY(el, size), lh = size * 1.35, pos = (el.textPos || "ml")[0];
  const top = pos === "t" ? 4 : pos === "b" ? el.h - lines.length * lh - 4 : (el.h - lines.length * lh) / 2;
  lines.forEach((t, i) => label(g, p.x, top + i * lh + size, t, color, size, p.anchor, weight));
  return false;
}
window.APP_CONFIG = {
  shell: { title: "ui_prompted · Webpage UI Sketch", frame: "frame-browser", maxCanvasW: 4000, hint: "COLLAPSED · click ▼ to expand", importHtml: true },   // read by boot.js
  storeKey: "ui_prompted-web-project-v1",
  storeKeyLegacy: null,
  prefsKey: "ui_prompted-web-prefs-v1",
  prefsKeyLegacy: null,
  targets: ["Web", "Web (responsive)", "Web (desktop-first)", "PWA"],
  defaultTarget: "Web",
  defaultCanvas: { w: 1280, h: 800 },
  canvasPresets: [
    { label: "Web 1280×800",      w: 1280, h: 800 },
    { label: "Laptop 1366×768",   w: 1366, h: 768 },
    { label: "Desktop 1440×900",  w: 1440, h: 900 },
    { label: "Full HD 1920×1080", w: 1920, h: 1080 },
    { label: "Tablet 768×1024",   w: 768,  h: 1024 },
    { label: "Mobile 390×844",    w: 390,  h: 844 },
  ],
  agentFilename: "web-ui-for-ai.zip",
  mdFilename: "web-ui.md",
  jsonFilename: "ui_prompted-web-project.json",
  notePlaceholder: "e.g. primary CTA, submits the signup form on click…",
  palette: [
    { label: "Basic",  types: ["heading", "text", "link", "rect", "image", "icon", "divider"] },
    { label: "Form",   types: ["button", "input", "textarea", "select", "checkbox", "radio"] },
    { label: "Layout", types: ["navbar", "header", "footer", "sidebar", "section", "tabs", "card", "list", "table", "video", "include"] },
    { label: "Overlay", types: ["dialog", "toast"] },
  ],
  // page skeletons; coordinates derive from the canvas size / 页面骨架，坐标按画布尺寸计算
  templates: [
    { label: "🚀 Landing page", name: "Landing", build(W, H) {
      const m = Math.round(W * 0.06), cw3 = (W - m * 2 - 48) / 3;
      return [
        { type: "navbar", name: "main-nav", x: 0, y: 0, w: W, h: 64, text: "Features,Pricing,Contact" },
        { type: "header", name: "hero", x: 0, y: 64, w: W, h: 260, text: "Hero headline", note: "States the main value in one sentence" },
        { type: "button", name: "primary-cta", x: W / 2 - 80, y: 250, w: 160, h: 44, text: "Get started", color: "#5b9dff", note: "Primary action; must stand out most on this page" },
        ...[1, 2, 3].map((n, i) => ({ type: "card", name: "feature-" + n, x: m + i * (cw3 + 24), y: 364, w: cw3, h: 200, text: "Feature " + n })),
        { type: "footer", name: "site-footer", x: 0, y: Math.max(604, H - 100), w: W, h: 100 },
      ];
    } },
    { label: "📊 Dashboard", name: "Dashboard", build(W, H) {
      const sw = Math.min(220, W * 0.25), x0 = sw + 24, iw = W - x0 - 24, kw = (iw - 48) / 3;
      return [
        { type: "sidebar", name: "side-menu", x: 0, y: 0, w: sw, h: H, text: "Overview,Reports,Settings" },
        { type: "heading", name: "page-title", x: x0, y: 20, w: iw, h: 40, text: "Overview" },
        ...[1, 2, 3].map((n, i) => ({ type: "card", name: "kpi-" + n, x: x0 + i * (kw + 24), y: 76, w: kw, h: 110, text: "KPI " + n, states: ["loading", "error"] })),
        { type: "section", name: "main-chart", x: x0, y: 210, w: iw, h: 230, text: "Chart", states: ["empty", "loading", "error"] },
        { type: "table", name: "recent-items", x: x0, y: 464, w: iw, h: Math.max(140, H - 488), text: "Name,Status,Updated", states: ["empty", "loading", "error"] },
      ];
    } },
    { label: "📝 Form", name: "Form", build(W, H) {
      const w = Math.min(480, W - 48), x = (W - w) / 2;
      return [
        { type: "heading", name: "form-title", x, y: 60, w, h: 40, text: "Create account" },
        { type: "input", name: "name-field", x, y: 124, w, h: 44, text: "Name", states: ["error"] },
        { type: "input", name: "email-field", x, y: 184, w, h: 44, text: "Email", states: ["error"] },
        { type: "select", name: "plan-select", x, y: 244, w, h: 44, text: "Plan" },
        { type: "checkbox", name: "terms-check", x, y: 308, w, h: 24, text: "I agree to the terms", states: ["error"] },
        { type: "button", name: "submit-button", x, y: 356, w, h: 46, text: "Sign up", color: "#5b9dff", states: ["loading", "disabled"], note: "Disabled until all required fields are valid" },
      ];
    } },
    { label: "🗂 Admin list", name: "Admin list", build(W, H) {
      const m = 32, w = W - m * 2;
      return [
        { type: "navbar", name: "app-nav", x: 0, y: 0, w: W, h: 64, text: "Items,Users,Settings" },
        { type: "heading", name: "page-title", x: m, y: 88, w: w - 180, h: 40, text: "Items" },
        { type: "button", name: "create-button", x: W - m - 140, y: 88, w: 140, h: 40, text: "New item", color: "#5b9dff" },
        { type: "input", name: "search-field", x: m, y: 148, w: Math.min(360, w), h: 38, text: "Search..." },
        { type: "table", name: "items-table", x: m, y: 206, w, h: Math.max(200, H - 238), text: "Name,Owner,Status,Actions", states: ["empty", "loading", "error"] },
      ];
    } },
  ],
  types: {
    heading: {
      label: "H Heading", w: 320, h: 40, text: "Heading", color: "#1d2330", fade: true, textPos: "ml",
      draw(g, el) {
        const s = Math.min(Math.max(el.h * 0.7, 16), 34);
        fitLabel(g, el, el.text || "Heading", el.color || "#1d2330", s, 34, 48, 700);
      },
    },
    text: {
      label: "T Text", w: 280, h: 24, text: "Paragraph text", color: "#1d2330", fade: true, textPos: "ml",
      draw(g, el) {
        const s = Math.min(Math.max(el.h * 0.7, 12), 28);
        fitLabel(g, el, el.text || "Text", el.color || "#1d2330", s, 16, 28);
      },
    },
    link: {
      label: "🔗 Link", w: 120, h: 22, text: "Link", color: "#2563eb", fade: true, textPos: "ml",
      draw(g, el) {
        const s = Math.min(Math.max(el.h * 0.7, 12), 24), p = textXY(el, s);
        if (!fitLabel(g, el, el.text || "Link", el.color || "#2563eb", s, 16, 28)) return;   // wrapped: no underline
        const tw = (el.text || "Link").length * s * 0.55;   // approx underline width / 近似下划线宽
        line(g, p.x, p.y + 3, p.x + Math.min(tw, el.w - 10), p.y + 3, el.color || "#2563eb");
      },
    },
    rect: {
      label: "▭ Frame", w: 280, h: 160, text: "", textPos: "tl", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 6);
        if (el.text) { const s = 14, p = textXY(el, s); label(g, p.x, p.y, el.text, ink(el, "#1d2330"), s, p.anchor); }
      },
    },
    image: {
      label: "🖼 Image", w: 240, h: 160, text: "", color: "#eef0f3",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color || "#eef0f3", op, "#c4c9d2", 6);
        line(g, 0, 0, el.w, el.h, "#c4c9d2"); line(g, el.w, 0, 0, el.h, "#c4c9d2");
        label(g, el.w / 2, el.h / 2 + 6, el.text || "🖼", ink(el, "#8a8f99"), 16, "middle");
      },
    },
    icon: {
      label: "★ Icon", w: 40, h: 40, text: "★", color: "#1d2330", fade: true,
      draw(g, el) {
        const s = Math.min(el.w, el.h) * 0.82;
        label(g, el.w / 2, el.h / 2 + s * 0.35, el.text || "★", el.color || "#1d2330", s, "middle");
      },
    },
    divider: {
      label: "— Divider", w: 320, h: 2, text: "", color: "#d0d0d0",
      place(el, W, H, x, y) { el.w = Math.min(W, 320); el.x = clamp(x - el.w / 2, 0, W - el.w); },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, Math.max(1, el.h), el.color || "#d0d0d0", op, "none", 0);
      },
    },
    button: {
      label: "▢ Button", w: 140, h: 40, text: "Button", textPos: "mc", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 6);
        const s = 15, p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Button", ink(el, "#1d2330"), s, p.anchor, 600);
      },
    },
    input: {
      label: "▭ Input", w: 260, h: 38, text: "Input...", textPos: "ml", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 4);
        const s = 14, p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Input...", ink(el, el.text ? "#444" : "#8a8f99"), s, p.anchor);
      },
    },
    textarea: {
      label: "▤ Textarea", w: 320, h: 100, text: "Text...", textPos: "tl",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 4);
        const s = 14, p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Text...", ink(el, el.text ? "#444" : "#8a8f99"), s, p.anchor);
        // resize grip at bottom-right / 右下角拖拽纹
        line(g, el.w - 10, el.h - 3, el.w - 3, el.h - 10, "#9aa0ad");
        line(g, el.w - 6, el.h - 3, el.w - 3, el.h - 6, "#9aa0ad");
      },
    },
    navbar: {
      label: "▔ Navbar", w: 1280, h: 64, text: "Home,Products,About,Contact",
      place(el, W, H) { el.w = W; el.x = 0; el.y = 0; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#ffffff" : el.color, op, "#e2e5ea", 0);
        label(g, 20, el.h / 2 + 5, "◼ Logo", ink(el, "#1d2330"), 16, "start", 700);
        const items = (el.text || "Menu").split(",").map(s => s.trim()).filter(Boolean);
        const n = Math.max(1, items.length);
        items.forEach((it, i) => {
          const cx = el.w * 0.45 + (i + 0.5) * (el.w * 0.52 / n);
          label(g, cx, el.h / 2 + 5, it, ink(el, "#4a4f59"), 14, "middle");
        });
      },
    },
    header: {
      label: "▆ Header / Hero", w: 1280, h: 240, text: "Hero headline",
      place(el, W, H) { el.w = W; el.x = 0; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#eef2f8" : el.color, op, "none", 0);
        label(g, el.w / 2, el.h / 2, el.text || "Hero headline", ink(el, "#1d2330"), 28, "middle", 700);
        label(g, el.w / 2, el.h / 2 + 26, "Sub copy goes here", ink(el, "#8a8f99"), 14, "middle");
      },
    },
    footer: {
      label: "▁ Footer", w: 1280, h: 120, text: "© 2026 Company",
      place(el, W, H) { el.w = W; el.x = 0; el.y = H - el.h; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#2b2f3a" : el.color, op, "none", 0);
        label(g, el.w / 2, el.h / 2 + 5, el.text || "© 2026 Company", el.color === "#ffffff" || !el.color ? "#c4c9d2" : ink(el, "#4a4f59"), 13, "middle");
      },
    },
    sidebar: {
      label: "▎Sidebar", w: 240, h: 800, text: "Menu 1,Menu 2,Menu 3",
      place(el, W, H) { el.h = H; el.x = 0; el.y = 0; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#f5f6f8" : el.color, op, "#e2e5ea", 0);
        const items = (el.text || "Menu").split(",").map(s => s.trim()).filter(Boolean);
        items.forEach((it, i) => {
          const ly = 24 + i * 40;
          if (ly > el.h - 12) return;
          label(g, 16, ly + 5, it, ink(el, "#4a4f59"), 14, "start");
          line(g, 8, ly + 20, el.w - 8, ly + 20, "#e3e3e3");
        });
      },
    },
    section: {
      label: "▭ Section", w: 960, h: 300, text: "Section", textPos: "tl", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#fdfdfd" : el.color, op, "#c4c9d2", 4);
        if (el.text) { const s = 13, p = textXY(el, s); label(g, p.x, p.y, el.text, ink(el, "#8a8f99"), s, p.anchor, 600); }
      },
    },
    card: {
      label: "▢ Card", w: 280, h: 200, text: "", textPos: "tl",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 2, 3, el.w, el.h, "#00000018", op, "none", 10);   // soft shadow / 阴影
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#ffffff" : el.color, op, "#e2e5ea", 10);
        if (el.text) { const s = 14, p = textXY(el, s); label(g, p.x, p.y, el.text, ink(el, "#1d2330"), s, p.anchor, 600); }
      },
    },
    list: {
      label: "☰ List", w: 300, h: 220, text: "Item",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 6);
        const rows = Math.max(2, Math.floor(el.h / 44));
        for (let i = 1; i < rows; i++) { const ly = i * (el.h / rows); line(g, 0, ly, el.w, ly, "#e3e3e3"); }
        for (let i = 0; i < rows; i++) {
          const ly = i * (el.h / rows) + (el.h / rows) / 2 + 4;
          label(g, 14, ly, (el.text || "Item") + " " + (i + 1), ink(el, "#4a4f59"), 13, "start");
        }
      },
    },
    table: {
      label: "⊞ Table", w: 480, h: 220, text: "Col A,Col B,Col C",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 4);
        const headH = 32;
        rect(g, 0, 0, el.w, headH, "#f0f2f5", op, "#3a3d47", 4);
        const cols = (el.text || "Col").split(",").map(s => s.trim()).filter(Boolean);
        const n = Math.max(1, cols.length);
        cols.forEach((c, i) => {
          const cx = (i + 0.5) * (el.w / n);
          label(g, cx, headH / 2 + 5, c, "#1d2330", 13, "middle", 600);
        });
        for (let i = 1; i < n; i++) line(g, i * (el.w / n), 0, i * (el.w / n), el.h, "#e3e3e3");
        const rows = Math.max(1, Math.floor((el.h - headH) / 36));
        for (let i = 1; i <= rows; i++) {
          const ly = headH + i * ((el.h - headH) / rows);
          if (ly < el.h - 2) line(g, 0, ly, el.w, ly, "#e3e3e3");
        }
      },
    },
    video: {
      label: "▶ Video", w: 320, h: 180, text: "",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#2b2f3a" : el.color, op, "none", 6);
        circle(g, el.w / 2, el.h / 2, Math.min(el.w, el.h) * 0.16, "#ffffff", "none");
        label(g, el.w / 2 + 2, el.h / 2 + 6, "▶", "#2b2f3a", Math.min(el.w, el.h) * 0.18, "middle");
      },
    },
  },
};
