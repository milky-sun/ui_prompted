#!/usr/bin/env node
// What a change does to Import HTML: the same pages go through index.html of an earlier commit and of now, and the differences are listed,
// boxes first. A difference is not a fault; look at each and decide. 比较改动前后的导入结果，先列出框的差异；有差异不等于有错，要逐条判断
//   node tests/compare_import.mjs [COMMIT] [PAGE.html ...]     COMMIT: default HEAD, 0175904 or later. Pages: saved ones with their CSS inside, added to import_samples.mjs
// Exit code: 0 no difference, 1 differences, 2 it could not compare.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isCurrent } from "../build.mjs";
import { TMP, cleanUp, limit, stopped, withTab } from "./browser.mjs";
import { samples } from "./import_samples.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const progress = {};   // for the message when the time is up / 超时时说明停在哪里
async function results(name, html, pages) {
  progress[name] = "starting";
  const file = path.join(TMP, name + ".html"); fs.writeFileSync(file, html);
  return withTab(name, async (send, value) => {
    await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: pathToFileURL(file).href + "#webpage" });
    const until = async (e, each) => { while (!await value(e)) { await each?.(); await new Promise(r => setTimeout(r, 100)); } };   // ended by the limit
    await until('document.readyState === "complete" && typeof loadPart === "function"');
    await value(`loadPart("html_import"); window.GOT = []; window.DONE = false; (async () => {
      for (const html of ${JSON.stringify(pages).replace(/</g, "\\u003c")}) {
        const f = new File([html], "a.html", { type: "text/html" });
        try { const r = await HtmlImport.importHtmlFiles([f], { canvasW: 1280, htmlFile: f }); GOT.push({ pages: r.pages.map(p => ({ name: p.name, w: p.suggestedW, h: p.suggestedH, elements: p.elements })), warnings: r.warnings }); }
        catch (e) { GOT.push({ pages: [], warnings: ["FAILED: " + e.message] }); }
      }
      DONE = true; })(); 0`);
    await until("DONE", async () => { progress[name] = await value("GOT.length + ' pages done'"); });
    return JSON.parse(await value("JSON.stringify(GOT)"));
  });
}

const BOX = ["x", "y", "w", "h"], says = (e) => `${e.type} ${JSON.stringify(String(e.text || "").slice(0, 40))}`, where = (e) => `at ${BOX.slice(0, 2).map(k => Math.round(e[k]))}, ${BOX.slice(2).map(k => Math.round(e[k])).join(" x ")}`;
const show = (v) => typeof v === "number" ? String(Math.round(v * 100) / 100) : JSON.stringify(v);
function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h / (a.w * a.h + b.w * b.h - w * h) : 0;
}
// two lists of elements → { boxes: [...], rest: [...] } in words / 两组元素的差异，用文字列出
function differences(before, now) {
  const boxes = [], rest = [], left = now.map((e, i) => i), pairs = [];
  const keys = (e) => Object.keys(e).filter(k => k !== "groupKey").sort(), same = (a, b) => JSON.stringify(a, keys(a)) === JSON.stringify(b, keys(b));
  let old = before.map((e, i) => i);
  // the best pairs of all first, so that no element takes the partner of another / 先配最合适的，避免抢走别人的对应元素
  const pairUp = (fits) => {
    old.flatMap(i => left.map(j => [fits(before[i], now[j]), i, j])).filter(p => p[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]).forEach(([, i, j]) => {
      if (old.includes(i) && left.includes(j)) { pairs.push([i, j]); old = old.filter(k => k !== i); left.splice(left.indexOf(j), 1); }
    });
  };
  const near = (a, b) => 1 / (1 + Math.hypot(a.x - b.x, a.y - b.y));
  pairUp((a, b) => same(a, b) ? 1 : 0);
  pairUp((a, b) => a.type === b.type && a.text === b.text && overlap(a, b) > .3 ? overlap(a, b) : 0);
  pairUp((a, b) => a.type === b.type && overlap(a, b) > .3 ? overlap(a, b) : 0);
  pairUp((a, b) => overlap(a, b) > .7 ? overlap(a, b) : 0);
  pairUp((a, b) => a.type === b.type && a.text === b.text && (a.text || a.w === b.w && a.h === b.h) ? near(a, b) : 0);   // moved away / 移到别处
  old.forEach(i => boxes.push(`gone     ${says(before[i])} ${where(before[i])}`));
  left.forEach(j => boxes.push(`new      ${says(now[j])} ${where(now[j])}`));
  pairs.sort((a, b) => a[0] - b[0]).forEach(([i, j]) => {
    const a = before[i], b = now[j], changed = [...new Set([...keys(a), ...keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])), say = (ks) => ks.map(k => `${k} ${show(a[k])} -> ${show(b[k])}`).join(", ");
    const placed = changed.filter(k => BOX.includes(k) || k === "type"), other = changed.filter(k => !placed.includes(k));
    if (placed.length) boxes.push(`changed  ${says(a)} ${where(a)}: ${say(placed)}`);
    if (other.length) rest.push(`changed  ${says(a)} ${where(a)}: ${say(other)}`);
  });
  if (pairs.some(([, j], n) => n && j < pairs[n - 1][1])) boxes.push("order    the elements lie over each other in another order");
  const to = new Map(), from = new Map(), one = (m, k, v) => m.has(k) ? m.get(k) === v : (m.set(k, v), true);
  if (!pairs.every(([i, j]) => { const a = before[i].groupKey ?? null, b = now[j].groupKey ?? null; return a === null || b === null ? a === b : one(to, a, b) & one(from, b, a); })) rest.push("groups   the elements are grouped in another way");
  return { boxes, rest };
}

let code = 2;
try {
  if (!isCurrent()) throw new Error("index.html does not match src/: run  node build.mjs");
  const args = process.argv.slice(2), files = args.filter(a => /\.html?$/i.test(a)), revs = args.filter(a => !files.includes(a));
  if (revs.length > 1) throw new Error("one commit only: " + revs.join(" "));
  const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] });
  let rev; try { rev = git("rev-parse", "--verify", "--short", "--end-of-options", (revs[0] || "HEAD") + "^{commit}").trim().split("\n").pop(); } catch { throw new Error("no such commit: " + revs[0]); }
  const was = git("show", rev + ":index.html");
  if (!was.includes('data-part="html_import"')) throw new Error(`${rev} is older than the single index.html (0175904)`);
  const all = samples.map(([name, body, css = ""]) => [name, `<!DOCTYPE html><html><head><title>t</title><style>body{font:16px sans-serif}${css}</style></head><body>${body}</body></html>`])
    .concat(files.map(f => [f, fs.readFileSync(f, "utf8")]));
  const htmls = all.map(a => a[1]);
  const [before, now] = await Promise.race([Promise.all([results("before", was, htmls), results("now", fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), htmls)]), limit]);
  const found = all.map(([name], i) => {
    const boxes = [], rest = [], b = before[i], n = now[i];
    for (let p = 0; p < Math.max(b.pages.length, n.pages.length); p++) { const x = b.pages[p] || { elements: [] }, y = n.pages[p] || { elements: [] }, d = differences(x.elements, y.elements), at = p ? `(frame ${p}) ` : "";
      if (x.w !== y.w || x.h !== y.h) boxes.push(`${at}page     ${x.w} x ${x.h} -> ${y.w} x ${y.h}`);
      if (x.name !== y.name) rest.push(`${at}page     name ${JSON.stringify(x.name)} -> ${JSON.stringify(y.name)}`);
      boxes.push(...d.boxes.map(l => at + l)); rest.push(...d.rest.map(l => at + l)); }
    const only = (x, y) => { const z = [...y]; return x.filter(w => { const k = z.indexOf(w); if (k >= 0) z.splice(k, 1); return k < 0; }); };
    only(b.warnings, n.warnings).forEach(w => rest.push("warning gone: " + w)); only(n.warnings, b.warnings).forEach(w => rest.push("warning new: " + w));
    return { name, boxes, rest, failed: n.warnings.some(w => w.startsWith("FAILED")) || !n.pages.length };
  });
  const list = found.filter(f => f.boxes.length || f.rest.length || f.failed).sort((a, b) => b.boxes.length - a.boxes.length);
  list.forEach(f => { console.log(`\n${f.name}${f.failed ? " (the import fails now)" : ""}`); f.boxes.forEach(l => console.log("  BOX  " + l)); f.rest.forEach(l => console.log("       " + l)); });
  console.log(`${list.length ? "\n" : ""}${all.length} pages, ${rev} and now: ${list.length} differ, ${list.filter(f => f.boxes.length).length} of them in their boxes`);
  code = list.length ? 1 : 0;
} catch (e) { console.error(String(e.stderr || e.message).trim()); if (/^not finished/.test(e.message)) console.error(progress); } finally { await cleanUp(); }
await stopped();
process.exit(code);
