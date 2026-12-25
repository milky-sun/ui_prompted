#!/usr/bin/env node
// Runs every test in parallel (about 10 s). No dependencies; needs Node 22+ and a Chromium-based browser.
//   node tests/run.mjs            CHROME=/path/to/chrome to choose the browser
// 用临时浏览器配置运行，不会碰到你自己的浏览器数据。
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { testMcp } from "./mcp.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error("No browser found; set CHROME"); process.exit(2); }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ui_prompted-test-"));

// local server that lists what was requested from it: /log returns the list / 记录收到的请求，用于确认导入时不访问网络
const hits = [], net = http.createServer((q, a) => { a.setHeader("Access-Control-Allow-Origin", "*"); if (q.url === "/log") a.end(JSON.stringify(hits)); else { hits.push(q.url); a.end(); } });
await new Promise(r => net.listen(0, "127.0.0.1", r));

async function inBrowser(page, script) {
  new vm.Script(fs.readFileSync(path.join(HERE, script + ".js"), "utf8"), { filename: script + ".js" });   // fail fast on a syntax error
  const key = `${page}.${script}`, html = path.join(TMP, key + ".html");
  fs.writeFileSync(html, fs.readFileSync(path.join(ROOT, page + ".html"), "utf8").replace("<head>", () => `<head><base href="${pathToFileURL(ROOT)}/"><script>window.TEST_NET="http://127.0.0.1:${net.address().port}"</script>`)
    .replace("</body>", () => `<script src="${pathToFileURL(path.join(HERE, script + ".js"))}"></script></body>`));
  const c = spawn(CHROME, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", "--remote-debugging-port=0", "--user-data-dir=" + path.join(TMP, key), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise(r => c.on("close", r));
  try {
    const ws = await new Promise((res, rej) => { let b = ""; c.stderr.on("data", d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) res(m[0]); }); setTimeout(() => rej(new Error("browser did not start")), 20000).unref(); });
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
  } finally { c.kill(); await closed; }
}
let failed = 0;
const show = (name, out) => { const f = out.filter(l => !l.startsWith("PASS")); failed += f.length + (out.length ? 0 : 1); console.log(`${name}: ${out.length - f.length} passed, ${f.length} failed`); f.forEach(l => console.log("  " + l)); };
try {
  const jobs = ["mobile_design", "webpage_design"].flatMap(p => ["app", "export", "edits"].map(s => [p, s])).concat([["index", "index"], ["webpage_design", "import"]]);
  await Promise.all(jobs.map(async ([p, s]) => {
    const r = await inBrowser(p, s).catch(e => ({ out: ["FAIL " + e.message] })); show(`${p} ${s}`, r.out);
    if (p === "webpage_design" && s === "export") show("mcp", r.zip ? await testMcp(Buffer.from(r.zip, "base64"), TMP) : ["FAIL no package to test"]);
  }));
} finally { net.close(); net.closeAllConnections(); fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
console.log(failed ? `${failed} FAILED` : "All passed");
process.exit(failed ? 1 : 0);
