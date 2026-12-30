"use strict";
// ====================================================================
// ui_prompted — shared sketch engine / 共享草图引擎
// Page-specific config (element types, presets, storage keys) comes from
// window.APP_CONFIG (src/config/), which runs BEFORE this script. The files of src/engine/ are joined into one script by build.mjs.
// 页面相关配置（元素类型、预设、存储键）由 src/config/ 在本脚本之前定义；src/engine/ 的文件由 build.mjs 拼成一段脚本。
// ====================================================================
const CFG = window.APP_CONFIG;
const STORE_KEY = CFG.storeKey;
const STORE_KEY_LEGACY = CFG.storeKeyLegacy;  // pre-rename key; read once for migration (may be null)

// Element type registry / 元素类型注册表
// include is engine-built-in: it needs project access and drawShapes recursion.
// include 是引擎内置类型：需要访问 project 并递归 drawShapes。
// Types below are shared by all pages; a page shows them by listing them in its palette
// and may override them in CFG.types. 以下为各页共享类型，由各页 palette 决定是否显示。
const TYPES = Object.assign({
  include: { label: "📦 Include", title: "Embed another page as an element", w: 170, h: 130, text: "" },
  select: {
    label: "▾ Select", w: 200, h: 38, text: "Option", textPos: "ml",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 0, 0, el.w, el.h, el.color, op, "#3a3d47", 4);
      const s = 14, p = textXY(el, s);
      label(g, p.x, p.y, el.text || "Option", ink(el, "#444"), s, p.anchor);
      label(g, el.w - 12, el.h / 2 + 5, "▾", ink(el, "#8a8f99"), 14, "end");
    },
  },
  checkbox: {
    label: "☑ Checkbox", w: 160, h: 24, text: "Checkbox",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      const cy = el.h / 2;
      rect(g, 0, cy - 8, 16, 16, el.color, op, "#3a3d47", 3);
      label(g, 8, cy + 5, "✓", ink(el, "#2563eb"), 13, "middle", 700);
      label(g, 24, cy + 5, el.text || "Checkbox", "#1d2330", 14, "start");
    },
  },
  radio: {
    label: "◉ Radio", w: 160, h: 24, text: "Radio", fade: true,
    draw(g, el) {
      const cy = el.h / 2;
      circle(g, 8, cy, 8, el.color, "#3a3d47");
      circle(g, 8, cy, 4, ink(el, "#2563eb"), "none");
      label(g, 24, cy + 5, el.text || "Radio", "#1d2330", 14, "start");
    },
  },
  tabs: {
    label: "⊟ Tabs", title: "Tab strip; comma-separated labels, first one is active", w: 320, h: 44, text: "Tab 1,Tab 2,Tab 3",
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 0, 0, el.w, el.h, el.color, op, "none", 0);
      line(g, 0, el.h, el.w, el.h, "#e2e5ea");
      const items = (el.text || "Tab").split(",").map(s => s.trim()).filter(Boolean);
      const tw = el.w / Math.max(1, items.length);
      items.forEach((it, i) => {
        label(g, (i + 0.5) * tw, el.h / 2 + 5, it, ink(el, i === 0 ? "#2563eb" : "#4a4f59"), 14, "middle", i === 0 ? 600 : 400);
        if (i === 0) rect(g, 0, el.h - 3, tw, 3, "#2563eb", op, "none", 0);
      });
    },
  },
  dialog: {
    label: "❐ Dialog", title: "Modal dialog", w: 320, h: 180, text: "Dialog title",
    place(el, W, H) { el.w = Math.min(el.w, W - 32); el.x = (W - el.w) / 2; el.y = Math.max(0, (H - el.h) / 2); },
    draw(g, el) {
      const op = el.opacity != null ? el.opacity : 1;
      rect(g, 3, 5, el.w, el.h, "#00000030", op, "none", 12);
      rect(g, 0, 0, el.w, el.h, el.color, op, "#c4c9d2", 12);
      label(g, 20, 34, el.text || "Dialog title", ink(el, "#1d2330"), 17, "start", 700);
      label(g, el.w - 18, 32, "✕", ink(el, "#8a8f99"), 14, "end");
      rect(g, 20, 54, el.w - 40, 8, "#e6e8ec", op, "none", 4);
      rect(g, 20, 72, (el.w - 40) * 0.6, 8, "#e6e8ec", op, "none", 4);
      rect(g, el.w - 184, el.h - 50, 76, 34, "#ffffff", op, "#c4c9d2", 6);
      label(g, el.w - 146, el.h - 28, "Cancel", "#4a4f59", 13, "middle");
      rect(g, el.w - 96, el.h - 50, 76, 34, "#2563eb", op, "none", 6);
      label(g, el.w - 58, el.h - 28, "OK", "#ffffff", 13, "middle", 600);
    },
  },
  toast: {
    label: "▬ Toast", title: "Toast / snackbar", w: 300, h: 44, text: "Saved", color: "#2b2f3a",
    place(el, W, H) { el.w = Math.min(el.w, W - 32); el.x = (W - el.w) / 2; el.y = Math.max(0, H - el.h - 80); },
    draw(g, el) {
      rect(g, 0, 0, el.w, el.h, el.color || "#2b2f3a", el.opacity != null ? el.opacity : 1, "none", 8);
      label(g, 16, el.h / 2 + 5, el.text || "Saved", "#ffffff", 14, "start");
    },
  },
}, CFG.types);

// States an element must handle besides its default look. An attribute, not separate elements.
// 元素除默认外还需实现的状态；作为属性而非独立元素。
const STATES = ["empty", "loading", "error", "disabled"];

// Canvas presets / 画面预设
const CANVAS_PRESETS = CFG.canvasPresets;

// target platforms (hint passed to AI) / 目标平台（提示给 AI）
const TARGETS = CFG.targets;

