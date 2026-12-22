#!/usr/bin/env node
// ====================================================================
// ui_prompted — read-only MCP server (stdio, zero dependencies, Node 18+)
// 只读 MCP 服务器：把 "🤖 For AI" 下载的 zip 提供给 agent。
//
//   node mcp_server.mjs <package.zip | extracted folder | folder with downloaded packages>
//
// The package is re-read on every call, so a new export is picked up without a restart.
// Given a folder such as ~/Downloads, the newest *-ui-for-ai*.zip in it is used.
// 每次调用都重新读取；给目录时取其中最新的 *-ui-for-ai*.zip。
// ====================================================================
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import readline from "node:readline";
import { inflateRawSync } from "node:zlib";

const FORMAT = "ui_prompted-agent", VERSION = 1;
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_ENTRY = 64 * 1024 * 1024;

const arg = process.argv[2];
if (!arg || arg === "-h" || arg === "--help") {
  console.error("Usage: node mcp_server.mjs <package.zip | extracted folder | folder with downloaded packages>");
  process.exit(arg ? 0 : 2);
}
const SOURCE = path.resolve(arg.replace(/^~(?=$|\/)/, os.homedir()));

// ---- package access / 读取包 ----
function openPackage() {
  let file = SOURCE;
  if (!fs.existsSync(file)) throw new Error("Not found: " + arg);
  if (fs.statSync(file).isDirectory()) {
    if (fs.existsSync(path.join(file, "ui.json"))) return folderPackage(file);
    const zips = fs.readdirSync(file).filter(f => /-ui-for-ai.*\.zip$/i.test(f))
      .map(f => path.join(file, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    if (!zips.length) throw new Error("No ui.json and no *-ui-for-ai*.zip in " + arg);
    file = zips[0];
  }
  return zipPackage(file);
}
function folderPackage(dir) {
  const root = fs.realpathSync(dir);
  return { label: path.basename(dir), read(name) {
    const p = path.resolve(root, name);
    if (!fs.existsSync(p)) throw new Error("Missing in package: " + name);
    if (!fs.realpathSync(p).startsWith(root + path.sep)) throw new Error("Path outside the package: " + name);
    return fs.readFileSync(p);
  } };
}
function zipPackage(file) {
  const b = fs.readFileSync(file);
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Not a zip file: " + path.basename(file));
  const entries = new Map();
  for (let i = 0, p = b.readUInt32LE(e + 16), n = b.readUInt16LE(e + 10); i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error("Damaged zip: " + path.basename(file));
    const nl = b.readUInt16LE(p + 28);
    entries.set(b.toString("utf8", p + 46, p + 46 + nl), { method: b.readUInt16LE(p + 10), size: b.readUInt32LE(p + 20), at: b.readUInt32LE(p + 42) });
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return { label: path.basename(file), read(name) {
    const x = entries.get(name);
    if (!x) throw new Error("Missing in package: " + name);
    const s = x.at + 30 + b.readUInt16LE(x.at + 26) + b.readUInt16LE(x.at + 28), data = b.subarray(s, s + x.size);
    if (x.method === 0) return data;
    if (x.method === 8) return inflateRawSync(data, { maxOutputLength: MAX_ENTRY });   // re-zipped by another tool
    throw new Error("Unsupported zip compression in " + name);
  } };
}
function load() {
  const pkg = openPackage(), ui = JSON.parse(pkg.read("ui.json").toString("utf8"));
  if (ui.format !== FORMAT) throw new Error("Not a ui_prompted AI export (use the 🤖 For AI button)");
  if (ui.version !== VERSION) throw new Error(`Export version ${ui.version} is not supported (this server reads ${VERSION})`);
  return { pkg, ui };
}
function pickPages(ui, want) {
  if (want == null) return ui.pages;
  const p = ui.pages.filter(x => x.name === want || x.id === want);
  if (!p.length) throw new Error(`No page "${want}". Pages: ${ui.pages.map(x => x.name).join(", ")}`);
  return p;
}

// ---- tools / 工具 ----
const pageArg = { type: "string", description: "Page name or id." };
const annotations = { readOnlyHint: true, openWorldHint: false };
const TOOLS = {
  get_tree: {
    description: "Get the UI design as a structure tree (source of truth): elements with semantic names, nesting, text, states, intent, and fixed/flexible constraints. Read `guide` in the result first. Omit page for all pages.",
    inputSchema: { type: "object", properties: { page: { ...pageArg, description: "Page name or id. Omit for all pages." } }, additionalProperties: false },
    run({ page }) { const { pkg, ui } = load(); return json({ source: pkg.label, ...ui, pages: pickPages(ui, page), allPages: ui.pages.map(p => p.name) }); },
  },
  get_screenshot: {
    description: "Get a page as a PNG. It shows the intended look only; the tree is the source of truth. labeled=true outlines each element with its id from the tree. Omit page for the entry page.",
    inputSchema: { type: "object", properties: { page: pageArg, labeled: { type: "boolean", description: "Draw element ids. Default false." } }, additionalProperties: false },
    run({ page, labeled }) {
      const { pkg, ui } = load(), p = pickPages(ui, page ?? ui.entryPage ?? ui.pages[0]?.name)[0];
      const file = p?.screenshots?.[labeled ? "labeled" : "clean"];
      if (!file) throw new Error("This export has no screenshots; use Download package");
      return [{ type: "text", text: `${p.name} (${p.canvas.w}×${p.canvas.h})` }, { type: "image", mimeType: "image/png", data: pkg.read(file).toString("base64") }];
    },
  },
  get_annotations: {
    description: "Get only what the picture cannot show: intent notes, states to implement, fixed constraints, links, and page memos. Omit page for all pages.",
    inputSchema: { type: "object", properties: { page: { ...pageArg, description: "Page name or id. Omit for all pages." } }, additionalProperties: false },
    run({ page }) {
      const { pkg, ui } = load();
      return json({ source: pkg.label, guide: ui.guide, pages: pickPages(ui, page).map(p => {
        const elements = [];
        (function walk(ns) { ns.forEach(n => {
          if (n.intent || n.states || n.linkTo || n.constraint === "fixed")
            elements.push({ id: n.id, name: n.name, type: n.type, constraint: n.constraint, intent: n.intent, states: n.states, linkTo: n.linkTo });
          walk(n.children || []);
        }); })(p.elements);
        return { name: p.name, memos: p.memos || [], elements };
      }) });
    },
  },
};
function json(o) { return [{ type: "text", text: JSON.stringify(o, null, 2) }]; }
function checkArgs(tool, a) {
  if (a === null || typeof a !== "object" || Array.isArray(a)) throw new Error("arguments must be an object");
  for (const [k, v] of Object.entries(a)) {
    const s = Object.hasOwn(tool.inputSchema.properties, k) && tool.inputSchema.properties[k];
    if (!s) throw new Error("Unknown argument: " + k);
    if (typeof v !== s.type) throw new Error(`${k} must be a ${s.type}`);
  }
}

// ---- JSON-RPC over stdio (one message per line) ----
// stdout carries protocol messages only; log to stderr. stdout 只输出协议消息。
const send = m => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
readline.createInterface({ input: process.stdin }).on("line", line => {
  if (!line.trim()) return;
  let m;
  try { m = JSON.parse(line); } catch { send({ id: null, error: { code: -32700, message: "Parse error" } }); return; }
  if (!m || typeof m !== "object" || typeof m.method !== "string") {
    if (!m || typeof m !== "object" || !("result" in m || "error" in m)) send({ id: m?.id ?? null, error: { code: -32600, message: "Invalid request" } });
    return;
  }
  if (m.id === undefined) return;                       // notification / 通知，无需回应
  const { id, method, params = {} } = m;
  if (method === "initialize") {
    send({ id, result: {
      protocolVersion: PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
      capabilities: { tools: {} }, serverInfo: { name: "ui_prompted", version: "1.0.0" },
      instructions: "A UI sketch to implement. Start with get_tree, look at get_screenshot, then follow constraint=fixed and implement every listed state.",
    } });
  } else if (method === "ping") send({ id, result: {} });
  else if (method === "tools/list") {
    send({ id, result: { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema, annotations })) } });
  } else if (method === "tools/call") {
    const t = Object.hasOwn(TOOLS, params?.name) && TOOLS[params.name];
    if (!t) { send({ id, error: { code: -32602, message: "Unknown tool: " + params?.name } }); return; }
    try { const a = params.arguments ?? {}; checkArgs(t, a); send({ id, result: { content: t.run(a) } }); }
    catch (err) { send({ id, result: { isError: true, content: [{ type: "text", text: err.message }] } }); }
  } else send({ id, error: { code: -32601, message: "Method not found: " + method } });
});
