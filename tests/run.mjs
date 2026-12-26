#!/usr/bin/env node
// Runs every test in parallel (about 10 s). No dependencies; needs Node 22+ and a Chromium-based browser.
//   node tests/run.mjs            CHROME=/path/to/chrome to choose the browser, TEST_LIMIT=seconds (default 50)
// 用临时浏览器配置运行，不会碰到你自己的浏览器数据。
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { servers, testMcp } from "./mcp.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error("No browser found; set CHROME"); process.exit(2); }

// local server that lists what was requested from it: /log returns the list / 记录收到的请求，用于确认导入时不访问网络
const hits = [], net = http.createServer((q, a) => { a.setHeader("Access-Control-Allow-Origin", "*"); if (q.url === "/log") a.end(JSON.stringify(hits)); else { hits.push(q.url); a.end(); } });
// Nothing waits longer than the limit (a page can hang), and the temporary folder goes also when the run is stopped.
// 任何等待都不超过时限（页面可能卡死）；中途停止时也会删除临时文件夹。
const LIMIT = (+process.env.TEST_LIMIT || 50) * 1000, browsers = new Set();
const limit = new Promise((_, rej) => setTimeout(() => rej(new Error(`not finished after ${LIMIT / 1000} s`)), LIMIT).unref());
limit.catch(() => {});
async function cleanUp() {
  const open = [...browsers]; open.forEach(b => b.c.kill("SIGKILL")); servers.forEach(c => c.kill("SIGKILL"));
  await Promise.race([Promise.all(open.map(b => b.closed)), new Promise(r => setTimeout(r, 3000))]);
  net.close(); net.closeAllConnections();
  fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
let stopping = false;
for (const [sig, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) process.on(sig, async () => {
  if (stopping) return;
  stopping = true;
  try { await cleanUp(); } finally { process.exit(code); }
});

// only now, with the handlers in place / 必须在信号处理登记之后再创建
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ui_prompted-test-"));
await new Promise(r => net.listen(0, "127.0.0.1", r));

async function inBrowser(page, script) {
  new vm.Script(fs.readFileSync(path.join(HERE, script + ".js"), "utf8"), { filename: script + ".js" });   // fail fast on a syntax error
  const key = `${page}.${script}`, html = path.join(TMP, key + ".html");
  fs.writeFileSync(html, fs.readFileSync(path.join(ROOT, page + ".html"), "utf8").replace("<head>", () => `<head><base href="${pathToFileURL(ROOT)}/"><script>window.TEST_NET="http://127.0.0.1:${net.address().port}"</script>`)
    .replace("</body>", () => `<script src="${pathToFileURL(path.join(HERE, script + ".js"))}"></script></body>`));
  const c = spawn(CHROME, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", "--remote-debugging-port=0", "--user-data-dir=" + path.join(TMP, key), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise(r => c.on("close", r)), b = { c, closed };
  browsers.add(b); closed.then(() => browsers.delete(b));
  try {
    const ws = await new Promise((res, rej) => { let t = ""; c.stderr.on("data", d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) res(m[0]); }); setTimeout(() => rej(new Error("browser did not start")), 20000).unref(); });
    const tab = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find(t => t.type === "page");
    const s = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
    let n = 0; const wait = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id); };
    const send = (method, params) => new Promise(r => { wait.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); });
    await send("Page.navigate", { url: pathToFileURL(html).href });
    for (let i = 0; i < 200; i++) {
      const v = (await send("Runtime.evaluate", { expression: 'document.querySelector("#RESULT")?.textContent || ""', returnByValue: true })).result?.result?.value;
      if (v) { s.close(); return JSON.parse(v); }
      await new Promise(r => setTimeout(r, 150));
    }
    return { out: ["FAIL no result after 30 s"] };
  } finally { c.kill(); await Promise.race([closed, new Promise(r => setTimeout(r, 3000).unref())]); }
}
let failed = 0;
const show = (name, out) => { const f = out.filter(l => !l.startsWith("PASS")); failed += f.length + (out.length ? 0 : 1); console.log(`${name}: ${out.length - f.length} passed, ${f.length} failed`); f.forEach(l => console.log("  " + l)); };
try {
  const jobs = ["mobile_design", "webpage_design"].flatMap(p => ["app", "export", "edits"].map(s => [p, s])).concat([["index", "index"], ["webpage_design", "import"]]);
  await Promise.all(jobs.map(async ([p, s]) => {
    const r = await Promise.race([inBrowser(p, s), limit]).catch(e => ({ out: ["FAIL " + e.message] })); show(`${p} ${s}`, r.out);
    if (p === "webpage_design" && s === "export") show("mcp", r.zip ? await Promise.race([testMcp(Buffer.from(r.zip, "base64"), TMP), limit]).catch(e => ["FAIL " + e.message]) : ["FAIL no package to test"]);
  }));
} finally { if (!stopping) await cleanUp(); }
if (stopping) await new Promise(() => {});   // the signal handler ends the process / 由信号处理结束进程
console.log(failed ? `${failed} FAILED` : "All passed");
process.exit(failed ? 1 : 0);
