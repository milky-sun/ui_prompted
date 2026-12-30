// A temporary browser for run.mjs and compare_import.mjs. It never touches the data of your own browser.
// 供 run.mjs 与 compare_import.mjs 使用的临时浏览器，不会碰到你自己的浏览器数据
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error("No browser found; set CHROME"); process.exit(2); }

// Nothing waits longer than the limit (a page can hang), and the temporary folder goes also when the run is stopped.
// 任何等待都不超过时限（页面可能卡死）；中途停止时也会删除临时文件夹。
const LIMIT = (+process.env.TEST_LIMIT || 80) * 1000, browsers = new Set(), others = [];
export const limit = new Promise((_, rej) => setTimeout(() => rej(new Error(`not finished after ${LIMIT / 1000} s`)), LIMIT));   // keeps Node alive until then / 在此之前不让 Node 自行退出
limit.catch(() => {});
export const onCleanUp = (f) => others.push(f);
let stopping = false;
async function clean() {
  const open = [...browsers]; open.forEach(b => b.c.kill("SIGKILL")); others.forEach(f => f());
  await Promise.race([Promise.all(open.map(b => b.closed)), new Promise(r => setTimeout(r, 3000))]);
  fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
export async function cleanUp() { if (!stopping) await clean(); }
// waits for ever when a signal is ending the process / 信号正在结束进程时一直等待
export async function stopped() { if (stopping) await new Promise(() => {}); }
for (const [sig, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) process.on(sig, async () => {
  if (stopping) return;
  stopping = true;
  try { await clean(); } finally { process.exit(code); }
});

// only now, with the handlers in place / 必须在信号处理登记之后再创建
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ui_prompted-test-"));
process.on("exit", () => fs.rmSync(TMP, { recursive: true, force: true }));   // also when a check ends the run early / 提前结束时也删除

// One browser with one tab; use(send, on) works in it over the DevTools protocol. 一个浏览器一个标签页，通过 DevTools 协议操作
export async function withTab(key, use) {
  const c = spawn(CHROME, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", "--remote-debugging-port=0", "--user-data-dir=" + path.join(TMP, key), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise(r => c.on("close", r)), b = { c, closed };
  browsers.add(b); closed.then(() => browsers.delete(b));
  const ended = closed.then(() => { throw new Error("the browser ended"); }); ended.catch(() => {});
  try {
    const ws = await Promise.race([ended, new Promise((res, rej) => { let t = ""; c.stderr.on("data", d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) res(m[0]); }); setTimeout(() => rej(new Error("browser did not start")), 20000).unref(); })]);
    const tab = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find(t => t.type === "page");
    const s = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
    let n = 0; const wait = new Map(), seen = []; s.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else seen.push(m); };
    const send = (method, params) => new Promise(r => { wait.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); });
    const value = async (expression) => { const r = (await send("Runtime.evaluate", { expression, returnByValue: true })).result; if (r?.exceptionDetails) throw new Error(expression.slice(0, 100) + ": " + r.exceptionDetails.exception?.description); return r?.result?.value; };
    try { return await Promise.race([ended, use(send, value, seen)]); } finally { s.close(); }
  } finally { c.kill(); await Promise.race([closed, new Promise(r => setTimeout(r, 3000).unref())]); }
}
