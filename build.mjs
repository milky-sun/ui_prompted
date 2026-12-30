#!/usr/bin/env node
// Builds index.html, the whole tool in one file, from src/. No dependencies.
// 从 src/ 生成 index.html（整个工具就是这一个文件），无依赖。
//   node build.mjs            write index.html
//   node build.mjs --check    exit 1 if index.html is not what src/ gives
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(ROOT, "index.html");
const read = (f) => fs.readFileSync(path.join(ROOT, "src", f), "utf8").replace(/\n?$/, "\n");      // a last line without its end would swallow the next file / 末行无换行会吞掉下一个文件的首行
const engine = fs.readdirSync(path.join(ROOT, "src/engine")).filter(f => f.endsWith(".js")).sort().map(f => "engine/" + f);

// Each part runs as one script, when boot.js or the engine asks for it (loadPart). The files of a part are joined in this order.
// 每个部分作为一段脚本，由 boot.js 或引擎在需要时执行；同一部分的文件按此顺序拼接
const PARTS = {
  entry: ["entry/entry.js"],
  mobile: ["config/mobile.js"],
  webpage: ["config/webpage.js"],
  engine,
  agent: ["features/agent_diff.js", "features/agent_export.js"],
  html_import: ["features/html_import.js", "features/html_import_ui.js"],
};
const VIEWS = { entry: ["entry/entry.css", "entry/entry.html"], design: ["design/design.css", "design/design.html"] };

// Inside <script> the browser looks for these three; "<" becomes "<@" there and boot.js turns it back.
// 浏览器会在 <script> 里识别这三种写法；"<" 写成 "<@"，由 boot.js 还原
const TAG = /<(?=!--|\/?script)/gi;
function part([name, files]) {
  const text = files.map(read).join("");
  if (text.includes("<@")) throw new Error(`${name}: "<@" is reserved for the build`);
  return `<script type="text/plain" data-part="${name}">\n${text.replace(TAG, "<@")}</script>`;
}
function view([name, [css, html]]) {
  const style = read(css), body = read(html);
  if (/<\/style/i.test(style) || /<\/?(template|script)/i.test(body)) throw new Error(`${name}: a tag that ends the view early`);
  return `<template id="view-${name}">\n<style>\n${style}</style>\n${body}</template>`;
}
// What would only show when the page runs: a file nobody uses, a name declared by two parts of one view
// 提前发现运行时才会暴露的问题：没有用到的文件、同一视图的两个部分声明了同名变量
function check() {
  const used = new Set(["shell.html", "boot.js", ...Object.values(PARTS).flat(), ...Object.values(VIEWS).flat()]);
  const extra = fs.readdirSync(path.join(ROOT, "src"), { recursive: true, withFileTypes: true }).filter(d => d.isFile() && !d.name.startsWith("."))
    .map(d => path.relative(path.join(ROOT, "src"), path.join(d.parentPath, d.name)).split(path.sep).join("/")).filter(f => !used.has(f));
  if (extra.length) throw new Error("not used by the build, add to PARTS or remove: " + extra.join(", "));
  for (const f of ["boot.js", ...Object.values(PARTS).flat()]) new vm.Script(read(f), { filename: f });
  for (const v of ["mobile", "webpage"]) new vm.Script([v, "engine", "agent", "html_import"].flatMap(p => PARTS[p]).map(read).join(""), { filename: "all parts of " + v });
}
export function build() {
  check();
  const boot = read("boot.js"), fill = { views: Object.entries(VIEWS).map(view).join("\n"), parts: Object.entries(PARTS).map(part).join("\n"), boot };
  if (boot.search(TAG) >= 0) throw new Error("boot.js: a tag that ends the script early");
  return read("shell.html").replace(/<!-- @(\w+) -->/g, (_, k) => fill[k]);
}
export const isCurrent = () => fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === build();

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    if (!isCurrent()) { console.error("index.html does not match src/: run  node build.mjs"); process.exit(1); }
  } else {
    fs.writeFileSync(OUT, build());
    console.log(`index.html: ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
  }
}
