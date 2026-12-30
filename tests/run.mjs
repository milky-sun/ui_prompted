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
import { isCurrent } from "../build.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && fs.existsSync(p));
// The tests run the built file, so it must be what src/ gives. 测试的对象是生成的文件，必须与 src/ 一致
if (!isCurrent()) { console.error("index.html does not match src/: run  node build.mjs"); process.exit(1); }
if (!CHROME) { console.error("No browser found; set CHROME"); process.exit(2); }

// local server that lists what was requested from it: /log returns the list / 记录收到的请求，用于确认导入时不访问网络
const hits = [], net = http.createServer((q, a) => { a.setHeader("Access-Control-Allow-Origin", "*"); if (q.url === "/log") a.end(JSON.stringify(hits)); else { hits.push(q.url); a.end(); } });
// Nothing waits longer than the limit (a page can hang), and the temporary folder goes also when the run is stopped.
// 任何等待都不超过时限（页面可能卡死）；中途停止时也会删除临时文件夹。
const LIMIT = (+process.env.TEST_LIMIT || 80) * 1000, browsers = new Set();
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

// One browser with one tab; use(send, on) works in it over the DevTools protocol. 一个浏览器一个标签页，通过 DevTools 协议操作
async function withTab(key, use) {
  const c = spawn(CHROME, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", "--remote-debugging-port=0", "--user-data-dir=" + path.join(TMP, key), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise(r => c.on("close", r)), b = { c, closed };
  browsers.add(b); closed.then(() => browsers.delete(b));
  try {
    const ws = await new Promise((res, rej) => { let t = ""; c.stderr.on("data", d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) res(m[0]); }); setTimeout(() => rej(new Error("browser did not start")), 20000).unref(); });
    const tab = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find(t => t.type === "page");
    const s = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
    let n = 0; const wait = new Map(), seen = []; s.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else seen.push(m); };
    const send = (method, params) => new Promise(r => { wait.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); });
    const value = async (expression) => { const r = (await send("Runtime.evaluate", { expression, returnByValue: true })).result; if (r?.exceptionDetails) throw new Error(expression.slice(0, 100) + ": " + r.exceptionDetails.exception?.description); return r?.result?.value; };
    try { return await use(send, value, seen); } finally { s.close(); }
  } finally { c.kill(); await Promise.race([closed, new Promise(r => setTimeout(r, 3000).unref())]); }
}
// a test script inside the page; view = "" is the entry. The features are loaded first, because the scripts call their functions
// 在页面里运行测试脚本；view 为空表示入口页。脚本会直接调用功能函数，所以先加载
async function inBrowser(view, script) {
  new vm.Script(fs.readFileSync(path.join(HERE, script + ".js"), "utf8"), { filename: script + ".js" });   // fail fast on a syntax error
  const key = `${view || "entry"}.${script}`, file = path.join(TMP, key + ".html"), built = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), end = built.lastIndexOf("</body>");
  const parts = view ? ["agent", ...(view === "webpage" ? ["html_import"] : [])] : [];
  fs.writeFileSync(file, built.slice(0, end).replace("<head>", () => `<head><script>window.TEST_NET="http://127.0.0.1:${net.address().port}"</script>`)
    + `<script>${parts.map(p => `loadPart("${p}");`).join("")}</script><script src="${pathToFileURL(path.join(HERE, script + ".js"))}"></script>` + built.slice(end));
  return withTab(key, async (send, value) => {
    await send("Page.navigate", { url: pathToFileURL(file).href + (view && "#" + view) });
    for (let i = 0; i < 500; i++) {   // a busy machine needs more than 30 s for the import tests / 机器繁忙时导入测试超过 30 秒
      const v = await value('document.querySelector("#RESULT")?.textContent || ""');
      if (v) return JSON.parse(v);
      await new Promise(r => setTimeout(r, 150));
    }
    return { out: ["FAIL no result after 75 s"] };
  });
}
// The built file as it is, alone in a folder: both views, data saved earlier, and features that wait for their first use
// 生成的文件原样单独放在一个文件夹：两个视图、以前保存的数据、首次使用才执行的功能
async function alone() {
  const dir = path.join(TMP, "alone"), file = path.join(dir, "ui.html"), out = [], ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + JSON.stringify(x)));
  fs.mkdirSync(dir); fs.copyFileSync(path.join(ROOT, "index.html"), file);
  await withTab("alone-profile", async (send, value, seen) => {
    const until = async (e) => { for (let i = 0; i < 60; i++) { if (await value(e)) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
    const click = (q) => value(`document.querySelector(${JSON.stringify(q)}).click()`), type = (n) => value(`typeof ${n}`), menu = () => value('[...document.querySelectorAll(".popmenu button")].map(b => b.textContent).join()');
    await send("Network.enable"); await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: pathToFileURL(file).href });
    ok("entry is shown", await until('document.querySelectorAll("a.card").length === 2'));
    ok("entry: nothing else runs", await type("project") === "undefined" && await type("APP_CONFIG") === "undefined");
    // as saved by the earlier separate pages, the mobile one under its oldest key / 以前分开的页面保存的数据，手机端用最旧的键
    const saved = (name) => JSON.stringify({ pages: [{ id: "p1", name, isHome: true, canvasW: 360, canvasH: 720, elements: [{ id: "e2", type: "button", x: 10, y: 10, w: 90, h: 40, text: "Kept" }], memos: [] }], activePageId: "p1", seq: 2 });
    await value(`localStorage.setItem("easy-xml-project-v1", ${JSON.stringify(saved("Phone"))}); localStorage.setItem("ui_prompted-web-project-v1", ${JSON.stringify(saved("Site"))})`);
    for (const [view, name, key, frame] of [["mobile", "Phone", "ui_prompted-project-v1", "frame-phone"], ["webpage", "Site", "ui_prompted-web-project-v1", "frame-browser"]]) {
      await until('document.querySelectorAll("a.card").length === 2'); await click(`a.card[href="#${view}"]`);
      ok(view + ": opens from its card", await until('typeof project === "object" && !!document.querySelector("#canvas [data-id], #elLayer > *")'), await value("document.body.innerHTML.slice(0, 200)"));
      ok(view + ": the saved sketch is there", await value('project.pages[0].name + project.pages[0].elements[0].text') === name + "Kept" && await value('document.querySelector("#frame").className') === frame);
      // with a real mouse: the canvas captures the pointer and draws the element anew between the two clicks / 真实鼠标输入
      const at = async (q) => JSON.parse(await value(`(() => { const r = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`));
      const mouse = async ([x, y], button, ...counts) => { for (const clickCount of counts) for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mousePressed" ? 1 + (button === "right") : 0, clickCount }); };
      const press = async (key, code) => { for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: code }); }, editing = () => value('document.activeElement.className === "inline-edit"'), text = () => value("project.pages[0].elements[0].text");
      await mouse(await at("#elLayer .el"), "left", 1, 2); ok(view + ": a double click edits the text", await editing());
      await send("Input.insertText", { text: "New" }); await press("Enter", 13); ok(view + ": and keeps it", await text() === "New" && !await editing(), await text());
      await mouse(await at("#elLayer .el"), "left", 1, 2); await send("Input.insertText", { text: "No" }); await press("Escape", 27); ok(view + ": Escape gives it back", await text() === "New" && await value("undoStack.length") === 1, [await text(), await value("undoStack.length")]);
      await value("undo()"); ok(view + ": one undo takes the edit back", await text() === "Kept", await text());
      // a click and at once a drag, or a selection by a frame that ends on the element, is no double click / 单击后立即拖动或框选，不算双击
      const drag = async (from, to) => { const go = (type, [x, y], buttons, clickCount) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount }); await mouse(from, "left", 1); await go("mousePressed", from, 1, 2); await go("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 1, 0); await go("mouseMoved", to, 1, 0); await go("mouseReleased", to, 0, 2); };
      const [ex, ey] = await at("#elLayer .el"), x0 = await value("project.pages[0].elements[0].x");
      await drag([ex, ey], [ex + 60, ey + 40]); ok(view + ": a click and then a drag moves the element and opens nothing", !await editing() && await value("project.pages[0].elements[0].x") > x0); await value("undo()");
      await drag([ex + 150, ey + 90], [ex, ey]); ok(view + ": a click and then a frame selects and opens nothing", !await editing() && await value("selection.ids.length") === 1, await value("selection.ids.length"));
      // the panel is used while the text is edited: the first press counts / 编辑文字时操作属性面板，第一次按下就有效
      const edit = async (t) => { await mouse(await at("#elLayer .el"), "left", 1, 2); await send("Input.insertText", { text: t }); };
      await value("clearSel(); render(); undoStack.length = 0"); await edit("P1"); await mouse(await at("#pNote"), "left", 1); await send("Input.insertText", { text: "hint" });
      ok(view + ": the note takes the first press while the text is edited", await value("project.pages[0].elements[0].note") === "hint" && await text() === "P1" && await value('document.querySelector("#pText").value') === "P1" && !await editing(), await value("JSON.stringify(project.pages[0].elements[0])"));
      await value("undo()"); ok(view + ": the note and the text are two steps to undo", await text() === "P1" && !await value("project.pages[0].elements[0].note"), await text()); await value("undo()"); ok(view + ": then the text", await text() === "Kept", await text());
      await edit("P2"); await value('document.querySelector("#pDelete").scrollIntoView()'); await mouse(await at("#pDelete"), "left", 1); ok(view + ": Delete takes the first press while the text is edited", await value("project.pages[0].elements.length") === 0); await value("undo()"); ok(view + ": undo brings the edited element back", await text() === "P2", await value("project.pages[0].elements.length")); await value("undo()");
      // controls that change with the press itself: every press is one step, and the undo key works while they have the focus
      // 按下即改变的控件：每次按下是一步，且控件持有焦点时撤销键仍有效
      const undoKey = async () => { for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "z", code: "KeyZ", windowsVirtualKeyCode: 90, modifiers: 4 }); };
      const one = (k) => value(`project.pages[0].elements[0].${k}`), pick = () => value('setSel("el", [project.pages[0].elements[0].id]); render(); document.querySelector("#pOp").scrollIntoView({ block: "center" }); undoStack.length'), track = async (part) => JSON.parse(await value(`(() => { const r = document.querySelector("#pOp").getBoundingClientRect(); return JSON.stringify([r.x + r.width * ${part}, r.y + r.height / 2]); })()`));
      const op0 = await one("opacity"), n0 = await pick();
      await mouse(await track(.25), "left", 1); const op1 = await one("opacity"); await undoKey(); ok(view + ": Opacity: one press, one undo", op1 < .5 && await one("opacity") === op0 && await value("undoStack.length") === n0, [op0, op1, await one("opacity"), await value("undoStack.length") - n0]);
      await pick(); await mouse(await track(.25), "left", 1); await mouse(await track(.75), "left", 1); await undoKey(); ok(view + ": Opacity: a second press is a step of its own", await one("opacity") === op1, await one("opacity")); await value("undo()");
      await pick(); { const [x, y] = await track(.25), go = (type, x, buttons) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 }); await go("mousePressed", x, 1); for (const d of [10, 20, 30]) await go("mouseMoved", x + d, 1); await go("mouseReleased", x + 30, 0); } ok(view + ": Opacity: a drag is one step", await one("opacity") > op1 && await value("undoStack.length") === n0 + 1, await value("undoStack.length") - n0); await undoKey(); ok(view + ": Opacity: undone as a whole", await one("opacity") === op0, await one("opacity"));
      await mouse(await at("#elLayer .el"), "left", 1, 2); await value('document.querySelector("#pOp").scrollIntoView({ block: "center" })'); await mouse(await track(.25), "left", 1); ok(view + ": Opacity: pressed while the text is edited", await one("opacity") === op1 && await value("undoStack.length") === n0 + 1, await value("undoStack.length") - n0); await undoKey(); ok(view + ": and undone", await one("opacity") === op0, await one("opacity"));
      await pick(); await value('document.querySelector("[data-state]").scrollIntoView({ block: "center" })'); await mouse(await at("[data-state]"), "left", 1); await mouse(await at("[data-state]"), "left", 1); ok(view + ": a box ticked and cleared is two steps", await value("undoStack.length") === n0 + 2, await value("undoStack.length") - n0); await undoKey(); ok(view + ": the undo key works on a box", await one("states.length") === 1, await one("states.length")); await value("undo()");
      await pick(); await mouse(await at("#opacity"), "left", 1); await mouse(await at("#opacity"), "left", 1); const [tx, ty] = await at("#opacity"); await mouse([tx - 15, ty], "left", 1); ok(view + ": toolbar Opacity: every press that changes is one step", await value("undoStack.length") === n0 + 2, await value("undoStack.length") - n0); await undoKey(); await value('setSel("el", [project.pages[0].elements[0].id]); render()'); await undoKey(); ok(view + ": toolbar Opacity: undone", await one("opacity") === op0, await one("opacity"));
      // a number typed and not yet confirmed, then another control: two steps / 输入数字未确认就按另一控件：两步
      const fill = async (q, t) => { await value(`document.querySelector("${q}").scrollIntoView({ block: "center" })`); await mouse(await at(q), "left", 1); await value(`document.querySelector("${q}").select()`); await send("Input.insertText", { text: t }); };
      const xs = await one("x");
      for (const [what, where, undone] of [["a box", () => at("[data-state]"), async () => await one("states.length") === 0], ["Opacity", () => track(.25), async () => await one("opacity") === op0], ["toolbar Opacity", () => at("#opacity"), async () => await one("opacity") === op0]]) {
        await pick(); await fill("#pX", "55"); await mouse(await where(), "left", 1); const did = !await undone(), n = await value("undoStack.length") - n0; await undoKey();
        ok(view + ": X typed, then " + what + ": undone one by one", did && n === 2 && await one("x") === 55 && await undone(), [did, n, await one("x")]); await value("undo()"); ok(view + ": and then X, after " + what, await one("x") === xs && await value("undoStack.length") === n0, await one("x"));
      }
      await pick(); await fill("#pNote", "abc"); await mouse(await at("#pConstraint"), "left", 1); await press("Escape", 27); ok(view + ": a list opened after a note adds no step", await value("undoStack.length") === n0 + 1, await value("undoStack.length") - n0); await value("undo()");
      await value("clearSel(); render()"); const cw0 = await value("project.pages[0].canvasW"); await fill("#cpW", "777"); await mouse(await at("#opacity"), "left", 1); ok(view + ": the canvas width typed before a press is kept", await value("project.pages[0].canvasW") === 777 && await value("undoStack.length") === n0 + 1, [await value("project.pages[0].canvasW"), await value("undoStack.length") - n0]); await value("undo()"); ok(view + ": and undone", await value("project.pages[0].canvasW") === cw0);
      await pick(); await value('document.querySelector("#pConstraint").focus()'); const x1 = await one("x"); await press("ArrowRight", 39); ok(view + ": arrow keys in a list do not move the element", await one("x") === x1, await one("x")); await value("document.activeElement.blur()"); await press("ArrowRight", 39); ok(view + ": arrow keys still move it otherwise", await one("x") === x1 + 1, await one("x")); await value("undo(); if (project.pages[0].elements[0].constraint !== 'flexible') undo()");
      await mouse(await at("#elLayer .el"), "right", 1); ok(view + ": a right click opens the menu of the element", /Duplicate/.test(await menu()), await menu()); await press("Escape", 27);
      await value('project.pages[0].memos.push({ id: "m9", x: 10, y: 10, w: 180, h: 70, text: "over it" }); render()'); await mouse(await at("#memoLayer .memo-card"), "left", 1, 2); ok(view + ": a memo in front is not looked through", !await editing()); await value("project.pages[0].memos = []; clearSel(); render()");
      ok(view + ": features have not run", await type("AgentDiff") === "undefined" && await type("HtmlImport") === "undefined" && await value('!document.querySelector("#htmlFiles")'));
      await click('[data-act="agent"]'); ok(view + ": For AI runs at the first click", await type("AgentDiff") === "object" && /Download package/.test(await menu()), await menu());
      ok(view + ": and only that", await type("HtmlImport") === "undefined");
      if (view === "webpage") { await click("#importHtmlBtn"); ok("webpage: Import HTML runs at the first click", await type("HtmlImport") === "object" && /Select files.*Select a folder/.test(await menu()), await menu()); await click("#importHtmlBtn"); ok("webpage: and once", await value('document.querySelectorAll("#htmlFiles").length') === 1); }
      else ok("mobile: no Import HTML", await value('!document.querySelector("#importHtmlBtn")'));
      await value('project.pages[0].name += "!"; saveNow()'); ok(view + ": is saved under its key", (await value(`localStorage.getItem("${key}")`) || "").includes(name + "!"));
      await value("history.back()"); ok(view + ": Back shows the entry with what was saved", await until(`document.querySelectorAll("a.card").length === 2 && document.body.textContent.includes("${name}!")`));
    }
    const asked = seen.filter(m => m.method === "Network.requestWillBeSent").map(m => m.params.request.url).filter(u => !u.startsWith("data:") && u.split("#")[0] !== pathToFileURL(file).href);
    ok("no other file is asked for", !asked.length, asked);
    const errors = seen.filter(m => m.method === "Runtime.exceptionThrown").map(m => m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); ok("no errors", !errors.length, errors);
  });
  return { out };
}
let failed = 0;
const show = (name, out) => { const f = out.filter(l => !l.startsWith("PASS")); failed += f.length + (out.length ? 0 : 1); console.log(`${name}: ${out.length - f.length} passed, ${f.length} failed`); f.forEach(l => console.log("  " + l)); };
try {
  const jobs = ["mobile", "webpage"].flatMap(p => ["app", "export", "edits"].map(s => [p, s])).concat([["", "index"], ["webpage", "import"], ["alone", ""]]);
  await Promise.all(jobs.map(async ([p, s]) => {
    const r = await Promise.race([p === "alone" ? alone() : inBrowser(p, s), limit]).catch(e => ({ out: ["FAIL " + e.message] })); show(`${p || "entry"} ${s}`.trim(), r.out);
    if (p === "webpage" && s === "export") show("mcp", r.zip ? await Promise.race([testMcp(Buffer.from(r.zip, "base64"), TMP), limit]).catch(e => ["FAIL " + e.message]) : ["FAIL no package to test"]);
  }));
} finally { if (!stopping) await cleanUp(); }
if (stopping) await new Promise(() => {});   // the signal handler ends the process / 由信号处理结束进程
console.log(failed ? `${failed} FAILED` : "All passed");
process.exit(failed ? 1 : 0);
