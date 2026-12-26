// MCP server over stdio. testMcp(zipBuffer, tmpDir) → ["PASS …", "FAIL …"]
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// running servers; the runner stops the ones that hang / 正在运行的 server，卡死时由 run.mjs 停止
export const servers = new Set();
const start = (args, opt) => { const c = spawn(process.execPath, args, opt); servers.add(c); c.on("exit", () => servers.delete(c)); return c; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), SERVER = path.join(ROOT, "mcp_server.mjs");
async function run(args, msgs) {
  const c = start([SERVER, ...args], { stdio: ["pipe", "pipe", "inherit"] });
  let o = ""; c.stdout.on("data", d => o += d);
  msgs.forEach(m => c.stdin.write((typeof m === "string" ? m : JSON.stringify({ jsonrpc: "2.0", ...m })) + "\n")); c.stdin.end();
  await new Promise(r => c.on("close", r));
  return o.trim().split("\n").filter(Boolean).map(l => JSON.parse(l));
}
const call = (id, name, a) => ({ id, method: "tools/call", params: { name, arguments: a } });
const text = m => JSON.parse(m.result.content[0].text), isErr = (m, re) => m.result?.isError && re.test(m.result.content[0].text);
export async function testMcp(zip, tmp) {
  const out = [], ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + JSON.stringify(x)?.slice(0, 500)));
  const dl = path.join(tmp, "dl"), pkg = path.join(tmp, "pkg"), evil = path.join(tmp, "evil"), example = path.join(ROOT, "examples/login/export");
  [dl, evil].forEach(d => fs.mkdirSync(d)); fs.cpSync(example, pkg, { recursive: true });
  const z = path.join(dl, "web-ui-for-ai.zip"); fs.writeFileSync(z, zip);
  await Promise.all([[z, 3], [example, 2]].map(async ([src, pages]) => {
    const n = path.basename(src), r = await run([src], [{ id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }, { method: "notifications/initialized" }, { id: 2, method: "tools/list" },
      call(3, "get_tree", {}), call(4, "get_screenshot", {}), call(5, "get_screenshot", { labeled: true }), call(6, "get_annotations", {})]);
    const png = m => Buffer.from(m.result.content[1].data, "base64").subarray(1, 4).toString() === "PNG";
    ok(n + ": replies to requests only", r.length === 6, r.length); ok(n + ": protocol version", r[0].result.protocolVersion === "2025-06-18");
    ok(n + ": read-only tools by default", r[1].result.tools.map(t => t.name).join() === "get_tree,get_changes,get_screenshot,get_annotations" && r[1].result.tools.every(t => t.annotations.readOnlyHint));
    ok(n + ": tree", text(r[2]).pages.length === pages && /^[0-9a-f]{16}$/.test(text(r[2]).revision)); ok(n + ": screenshots", png(r[3]) && png(r[4]) && r[3].result.content[1].data !== r[4].result.content[1].data);
    ok(n + ": annotations", text(r[5]).pages[0].elements.some(e => e.constraint === "fixed"));
  }));
  fs.writeFileSync(path.join(evil, "ui.json"), JSON.stringify({ format: "ui_prompted-agent", version: 1, pages: [{ id: "p1", name: "X", canvas: { w: 1, h: 1 }, screenshots: { clean: "../dl/web-ui-for-ai.zip" }, elements: [] }] }));
  let r = await run([evil], [call(1, "get_screenshot", {})]); ok("path outside the package refused", isErr(r[0], /outside/), r);
  r = await run([path.join(tmp, "nope")], [call(1, "get_tree", {}), call(2, "zzz", {}), call(3, "get_tree", { page: 5 }), call(4, "get_tree", { toString: 1 }), { id: 5, method: "nope" }, "{bad", "5", { id: 6, method: "ping" }, call(7, "get_changes", {}), call(8, "propose_edit", {})]);
  ok("errors handled", r.length === 10 && r[0].result.isError && r[1].error.code === -32602 && r[2].result.isError && r[3].result.isError && r[4].error.code === -32601 && r[5].error.code === -32700 && r[6].error.code === -32600 && r[7].result && isErr(r[8], /Missing/) && r[9].error.code === -32602, r);

  // proposals: the package itself must not change
  const uiFile = path.join(pkg, "ui.json"), orig = fs.readFileSync(uiFile, "utf8"), rev = JSON.parse(orig).revision, editsPath = path.join(pkg, `ui-edits-${rev}.json`);
  const edit = (id, set, name = "login-button", page = "Login") => call(id, "propose_edit", { page, name, set });
  r = await run(["--allow-edits", pkg], [{ id: 0, method: "tools/list" }, edit(1, { text: "Sign in", box: { w: 300 } }), edit(2, { text: "Enter", box: { h: 52 } }), edit(3, { x: 1 }), edit(4, { color: "red" }), edit(5, { text: "a" }, "nope"), edit(6, {}), edit(7, { linkTo: null }, "login-button")]);
  const saved = JSON.parse(fs.readFileSync(editsPath, "utf8")), e = saved.edits[0];
  ok("propose_edit listed as a write tool", r[0].result.tools.at(-1).name === "propose_edit" && !r[0].result.tools.at(-1).annotations.readOnlyHint);
  ok("edits add up, `was` keeps the original", saved.edits.length === 1 && e.set.text === "Enter" && e.was.text === "Log in" && e.set.box.w === 300 && e.set.box.h === 52 && e.was.box.w === 296 && e.set.linkTo === null && e.was.linkTo === "Home", saved);
  ok("bad edits refused", [3, 4, 5, 6].every(i => r[i].result.isError), r); ok("package untouched, no temp files", fs.readFileSync(uiFile, "utf8") === orig && !fs.readdirSync(pkg).some(f => f.endsWith(".tmp")));

  // changes: revision remembered by a running server, and found again in the downloads folder
  const next = JSON.parse(orig); next.pages[0].elements.find(x => x.name === "login-button").text = "Go"; fs.writeFileSync(uiFile, JSON.stringify(next));
  r = await run([pkg], [call(1, "get_changes", { since: rev })]); ok("unknown revision explained", isErr(r[0], /get_tree/), r);
  const c = start([SERVER, pkg]); let buf = ""; const wait = () => new Promise(res => c.stdout.on("data", function f(d) { buf += d; if (buf.endsWith("\n")) { c.stdout.off("data", f); const m = JSON.parse(buf); buf = ""; res(m); } }));
  let w = wait(); c.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...call(1, "get_tree", {}) }) + "\n"); const rev2 = text(await w).revision; fs.writeFileSync(uiFile, orig);
  w = wait(); c.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...call(2, "get_changes", { since: rev2 }) }) + "\n"); const d = text(await w); c.stdin.end();
  ok("get_changes returns only the change", d.to === rev && d.changedPages.length === 1 && d.changedPages[0].changed.length === 1 && d.changedPages[0].changed[0].changes.text.to === "Log in", d);
  const newer = path.join(dl, "web-ui-for-ai (1).zip"); fs.writeFileSync(newer, zip); fs.utimesSync(z, 1, 1);
  const rz = text((await run([z], [call(1, "get_tree", {})]))[0]).revision; r = await run([dl], [call(1, "get_changes", { since: rz })]);
  ok("newest zip used, older revision found in the folder", text(r[0]).source === "web-ui-for-ai (1).zip" && text(r[0]).unchanged === true, r);
  return out;
}
