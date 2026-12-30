"use strict";
// ====================================================================
// Mobile config / 手机端配置 — read by boot.js and the engine, which runs after it
// ====================================================================
window.APP_CONFIG = {
  shell: { title: "ui_prompted · Mobile UI Sketch", frame: "frame-phone", maxCanvasW: 2000, hint: "COLLAPSED · tap ▼ to expand" },   // read by boot.js
  storeKey: "ui_prompted-project-v1",
  storeKeyLegacy: "easy-xml-project-v1",   // pre-rename key; read once for migration
  prefsKey: "ui_prompted-prefs-v1",   // gitleaks:allow (name of a storage key, no secret; user 2026-12-30)
  prefsKeyLegacy: "easy-xml-prefs-v1",
  targets: ["Android", "iOS", "Web", "Desktop", "Mobile (generic)"],
  defaultTarget: "Android",
  defaultCanvas: { w: 360, h: 720 },
  canvasPresets: [
    { label: "Phone 360×720",    w: 360,  h: 720 },
    { label: "Phone 360×800",    w: 360,  h: 800 },
    { label: "Phone L 412×915",  w: 412,  h: 915 },
    { label: "Compact 320×568",  w: 320,  h: 568 },
    { label: "Tablet 800×1280",  w: 800,  h: 1280 },
    { label: "Web 1280×800",     w: 1280, h: 800 },
    { label: "Desktop 1440×900", w: 1440, h: 900 },
  ],
  agentFilename: "mobile-ui-for-ai.zip",
  mdFilename: "android-ui.md",
  jsonFilename: "ui_prompted-project.json",
  palette: [
    { label: "Basic",      types: ["text", "rect", "image", "icon", "divider"] },
    { label: "Form",       types: ["button", "textfield", "select", "checkbox", "radio", "toggle"] },
    { label: "Components", types: ["card", "list", "tabs", "topbar", "bottombar", "fab", "include"] },
    { label: "Overlay",    types: ["dialog", "sheet", "toast"] },
  ],
  // page skeletons; coordinates derive from the canvas size / 页面骨架，坐标按画布尺寸计算
  templates: [
    { label: "🔑 Login", name: "Login", build(W, H) {
      const x = 32, w = W - 64, y = Math.round(H * 0.16);
      return [
        { type: "image", name: "app-logo", x: W / 2 - 40, y, w: 80, h: 80, text: "Logo" },
        { type: "text", name: "welcome-text", x, y: y + 104, w, h: 32, text: "Welcome back", textPos: "mc" },
        { type: "textfield", name: "email-field", x, y: y + 164, w, h: 48, text: "Email", states: ["error"] },
        { type: "textfield", name: "password-field", x, y: y + 226, w, h: 48, text: "Password", states: ["error"] },
        { type: "button", name: "login-button", x, y: y + 298, w, h: 48, text: "Log in", color: "#5b9dff", states: ["loading", "disabled"], note: "Primary action; disabled until both fields are filled" },
      ];
    } },
    { label: "☰ List", name: "List", build(W, H) {
      return [
        { type: "topbar", name: "top-bar", x: 0, y: 0, w: W, h: 56, text: "Items" },
        { type: "textfield", name: "search-field", x: 16, y: 72, w: W - 32, h: 44, text: "Search..." },
        { type: "list", name: "item-list", x: 16, y: 132, w: W - 32, h: H - 208, states: ["empty", "loading", "error"] },
        { type: "bottombar", name: "bottom-nav", x: 0, y: H - 60, w: W, h: 60 },
        { type: "fab", name: "add-button", x: W - 72, y: H - 132, note: "Opens the create screen" },
      ];
    } },
    { label: "📄 Detail", name: "Detail", build(W, H) {
      const w = W - 32;
      return [
        { type: "topbar", name: "top-bar", x: 0, y: 0, w: W, h: 56, text: "Detail" },
        { type: "image", name: "cover-image", x: 0, y: 56, w: W, h: 200, states: ["loading", "error"] },
        { type: "text", name: "item-title", x: 16, y: 272, w, h: 32, text: "Item title" },
        { type: "card", name: "description-card", x: 16, y: 320, w, h: Math.max(100, H - 412), text: "Description", states: ["loading"] },
        { type: "button", name: "primary-action", x: 16, y: H - 68, w, h: 48, text: "Continue", color: "#5b9dff", states: ["loading", "disabled"] },
      ];
    } },
    { label: "⚙ Settings", name: "Settings", build(W, H) {
      const rows = ["Notifications", "Dark mode", "Location"];
      return [
        { type: "topbar", name: "top-bar", x: 0, y: 0, w: W, h: 56, text: "Settings" },
        ...rows.flatMap((t, i) => {
          const key = t.toLowerCase().replace(/\s+/g, "-"), y = 76 + i * 60;
          return [
            { type: "text", name: key + "-label", x: 16, y: y + 8, w: W - 100, h: 28, text: t },
            { type: "toggle", name: key + "-toggle", x: W - 68, y: y + 7 },
            { type: "divider", name: key + "-divider", x: 16, y: y + 50, w: W - 32, h: 1 },
          ];
        }),
        { type: "button", name: "logout-button", x: 16, y: 280, w: W - 32, h: 46, text: "Log out", note: "Asks for confirmation in a dialog" },
      ];
    } },
  ],
  // Each type: defaults (w/h/text/color), optional textPos / posPicker / place(),
  // and draw(g, el) using engine helpers rect/label/line/circle/textXY.
  // 每个类型：默认值，及可选 textPos / posPicker / place()，draw 使用引擎辅助函数。
  types: {
    text: {
      label: "T Text", w: 160, h: 28, text: "Text", color: "#1d2330", fade: true, textPos: "ml",
      draw(g, el) {
        // plain text label, no box / 纯文本，无边框
        const s = Math.min(Math.max(el.h * 0.7, 12), 28), p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Text", el.color || "#1d2330", s, p.anchor);
      },
    },
    rect: {
      label: "▭ Frame", w: 200, h: 130, text: "", textPos: "tl", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 8);
        if (el.text) { const s = 14, p = textXY(el, s); label(g, p.x, p.y, el.text, ink(el, "#1d2330"), s, p.anchor); }
      },
    },
    image: {
      label: "🖼 Image", w: 200, h: 140, text: "", color: "#eef0f3",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color || "#eef0f3", op, "#c4c9d2", 8);
        line(g, 0, 0, el.w, el.h, "#c4c9d2"); line(g, el.w, 0, 0, el.h, "#c4c9d2");
        label(g, el.w / 2, el.h / 2 + 6, el.text || "🖼", ink(el, "#8a8f99"), 16, "middle");
      },
    },
    icon: {
      label: "★ Icon", w: 44, h: 44, text: "★", color: "#1d2330", fade: true,
      draw(g, el) {
        const s = Math.min(el.w, el.h) * 0.82;
        label(g, el.w / 2, el.h / 2 + s * 0.35, el.text || "★", el.color || "#1d2330", s, "middle");
      },
    },
    button: {
      label: "▢ Button", w: 140, h: 46, text: "Button", textPos: "mc", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 22);
        const s = 15, p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Button", ink(el, "#1d2330"), s, p.anchor, 600);
      },
    },
    textfield: {
      label: "▭ Textfield", w: 240, h: 46, text: "Input...", textPos: "ml", posPicker: true,
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 6);
        const s = 14, p = textXY(el, s);
        label(g, p.x, p.y, el.text || "Input...", ink(el, el.text ? "#444" : "#8a8f99"), s, p.anchor);
      },
    },
    toggle: {
      label: "◑ Toggle", w: 52, h: 30, text: "", color: "#5b9dff",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        const rr = el.h / 2;
        rect(g, 0, 0, el.w, el.h, el.color || "#5b9dff", op, "none", rr);   // "on" track
        circle(g, el.w - rr, rr, rr - 3, "#fff", "none");                   // knob right
      },
    },
    divider: {
      label: "— Divider", w: 240, h: 2, text: "", color: "#d0d0d0",
      place(el, W, H, x, y) { el.w = Math.min(W, 240); el.x = clamp(x - el.w / 2, 0, W - el.w); },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, Math.max(1, el.h), el.color || "#d0d0d0", op, "none", 0);
      },
    },
    card: {
      label: "▢ Card", w: 240, h: 160, text: "", textPos: "tl",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 2, 3, el.w, el.h, "#00000018", op, "none", 12);   // soft shadow / 阴影
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#ffffff" : el.color, op, "#e2e5ea", 12);
        if (el.text) { const s = 14, p = textXY(el, s); label(g, p.x, p.y, el.text, ink(el, "#1d2330"), s, p.anchor, 600); }
      },
    },
    list: {
      label: "☰ List", w: 260, h: 220, text: "Item",
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 8);
        const rows = Math.max(2, Math.floor(el.h / 44));
        for (let i = 1; i < rows; i++) { const ly = i * (el.h / rows); line(g, 0, ly, el.w, ly, "#e3e3e3"); }
        for (let i = 0; i < rows; i++) {
          const ly = i * (el.h / rows) + (el.h / rows) / 2 + 4;
          label(g, 14, ly, (el.text || "Item") + " " + (i + 1), ink(el, "#4a4f59"), 13, "start");
        }
      },
    },
    topbar: {
      label: "▔ Top Bar", w: 360, h: 56, text: "Title",
      place(el, W, H) { el.w = W; el.x = 0; el.y = 0; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#5b9dff" : el.color, op, "none", 0);
        label(g, 16, el.h / 2 + 6, "≡", "#fff", 20, "start");
        label(g, 46, el.h / 2 + 5, el.text || "Title", "#fff", 16, "start", 600);
        label(g, el.w - 16, el.h / 2 + 6, "⋮", "#fff", 20, "end");
      },
    },
    bottombar: {
      label: "▁ Bottom Bar", w: 360, h: 60, text: "Home,Search,Profile",
      place(el, W, H) { el.w = W; el.x = 0; el.y = H - el.h; },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color === "#ffffff" || !el.color ? "#ffffff" : el.color, op, "#e2e5ea", 0);
        const items = (el.text || "Tab").split(",").map(s => s.trim()).filter(Boolean);
        const n = Math.max(1, items.length);
        items.forEach((it, i) => {
          const cx = (i + 0.5) * (el.w / n);
          circle(g, cx, el.h * 0.32, 8, i === 0 ? "#5b9dff" : "#b9bfca", "none");
          label(g, cx, el.h * 0.78, it, ink(el, i === 0 ? "#5b9dff" : "#8a8f99"), 11, "middle");
        });
      },
    },
    sheet: {
      label: "▂ Bottom Sheet", w: 360, h: 260, text: "Sheet title",
      place(el, W, H) { el.w = W; el.x = 0; el.y = Math.max(0, H - el.h); },
      draw(g, el) {
        const op = el.opacity != null ? el.opacity : 1;
        rect(g, 0, 0, el.w, el.h, el.color, op, "#c4c9d2", 16);
        rect(g, el.w / 2 - 18, 9, 36, 4, "#c4c9d2", op, "none", 2);   // drag handle / 拖拽条
        label(g, 20, 42, el.text || "Sheet title", ink(el, "#1d2330"), 16, "start", 700);
      },
    },
    fab: {
      label: "＋ FAB", w: 56, h: 56, text: "＋", color: "#5b9dff", fade: true,
      place(el, W, H) { el.x = clamp(W - el.w - 16, 0, W - el.w); el.y = clamp(H - el.h - 16, 0, H - el.h); },
      draw(g, el) {
        const rr = Math.min(el.w, el.h) / 2;
        circle(g, el.w / 2, el.h / 2, rr, el.color || "#5b9dff", "none");
        // white as usual, dark only where white could not be seen / 通常为白色，只有看不清时才用深色
        const pale = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(el.color || "") && 1.05 / luminance(el.color, 1) < 1.6;
        label(g, el.w / 2, el.h / 2 + 8, el.text || "＋", pale ? "#1d2330" : "#ffffff", rr, "middle", 600);
      },
    },
  },
};
