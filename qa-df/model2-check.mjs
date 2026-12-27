#!/usr/bin/env node
/* ============================================================
   qa-df/model2-check.mjs — dependency-free model 2.0 browser check (archived 2.0)
   ------------------------------------------------------------
   Uses Chrome's DevTools protocol directly (Node 22+).
   It does not install or import npm packages.

   Usage:
     node qa-df/model2-check.mjs
     node qa-df/model2-check.mjs --file=exports/archive/DF-01-2.0-digital-factory.html --screens=1
     node qa-df/model2-check.mjs --gpu=1        # hardware ANGLE (faster on Mac)
     CHROME_PATH="/path/to/chrome" node qa-df/model2-check.mjs

   Writes qa-df/model2-report.json and PNGs into qa-df/ (gitignored).
   Checks: default complete-factory landing, boot/console, offline requests,
   model manifest, close-detail groups, progressive car stages, shell mode
   switching (cutaway/full), focus anchors, close-detail hiding, and the
   ?station= inspection deep link.
   ============================================================ */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = args.find((a) => a.startsWith("--" + name + "="));
  return hit ? hit.slice(name.length + 3) : fallback;
};
/* Current 2.0 (EV sedan revision) moved the live artifact to digital-factory-3d.html. This legacy
   check now defaults to the archived 2.0 page in exports/archive/. */
const FILE = arg("file", "exports/archive/DF-01-2.0-digital-factory.html");
const SCREENS = arg("screens", "1") !== "0";
const GPU = arg("gpu", "0") === "1";
const OUT = HERE;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

async function launchChrome() {
  const exe = chromePath();
  if (!exe) throw new Error("Chrome not found. Set CHROME_PATH.");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "df-model2-qa-"));
  const stderr = [];
  const child = spawn(exe, [
    "--headless=new", "--remote-debugging-port=0", "--remote-allow-origins=*",
    "--user-data-dir=" + profile, "--window-size=1440,900",
    ...(GPU ? [] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
    "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    "--disable-background-networking", "--disable-component-update",
    "--disable-dev-shm-usage", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  child.stderr.on("data", (b) => { if (stderr.length < 40) stderr.push(String(b)); });
  let port = 0;
  for (let i = 0; i < 160; i++) {
    const active = path.join(profile, "DevToolsActivePort");
    if (fs.existsSync(active)) {
      const lines = fs.readFileSync(active, "utf8").trim().split(/\r?\n/);
      if (lines[0] && Number(lines[0])) { port = Number(lines[0]); break; }
    }
    if (child.exitCode !== null) break;
    await sleep(125);
  }
  if (!port) {
    try { child.kill("SIGKILL"); } catch (_) {}
    throw new Error("Chrome DevTools port not available.\n" + stderr.join("").slice(-1200));
  }
  return { child, profile, port };
}

async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = list.find((t) => t.type === "page");
  if (!target) throw new Error("No page target");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  let seq = 0;
  const events = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    events.push(m);
  };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, (m) => m.error ? reject(new Error(method + ": " + JSON.stringify(m.error))) : resolve(m));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = false) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise });
    if (r.result.exceptionDetails) throw new Error("JS exception: " + JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  };
  return { ws, send, evaluate, events };
}

async function openPage(conn, url) {
  await conn.send("Page.enable");
  await conn.send("Runtime.enable");
  await conn.send("Network.enable");
  await conn.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await conn.send("Page.navigate", { url });
  let ready = false;
  for (let i = 0; i < 180; i++) {
    try {
      ready = await conn.evaluate("window.__READY__ === true");
      if (ready) break;
    } catch (_) {}
    await sleep(400);
  }
  return ready;
}

async function screenshot(conn, name) {
  const shot = await conn.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(shot.result.data, "base64"));
}

async function main() {
  const file = path.isAbsolute(FILE) ? FILE : path.resolve(ROOT, FILE);
  if (!fs.existsSync(file)) throw new Error("Missing build: " + file);
  const base = pathToFileURL(file).toString();
  const chrome = await launchChrome();
  let conn;
  const report = { file, checks: {}, issues: [], consoleErrors: [], externalRequests: [], screenshots: [] };
  const check = (name, ok, detail) => {
    report.checks[name] = ok ? "PASS" : "FAIL: " + (detail === undefined ? "" : detail);
    if (!ok) report.issues.push(name + (detail === undefined ? "" : " — " + detail));
  };
  try {
    conn = await connect(chrome.port);
    const ready = await openPage(conn, base + "?instant=1&still=1&lq=1&shell=cutaway");
    check("boot ready", ready);
    await sleep(1800);
    const state = await conn.evaluate(`(() => ({
      metrics: window.__METRICS__ || null,
      summary: window.KIT2 ? KIT2.summary() : null,
      shell: !!(window.FACTORY_SHELL && typeof window.FACTORY_SHELL.setMode === "function"),
      shellMode: window.__APP__ && window.__APP__.getShell ? window.__APP__.getShell() : null,
      goal: window.__APP__ ? {
        tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz,
        azim: __APP__.goal.azim, elev: __APP__.goal.elev, dist: __APP__.goal.dist,
      } : null,
      err: (document.getElementById('err') || {}).textContent || '',
      stations: window.__APP__ && window.__APP__.SIM ? __APP__.SIM.stations.length : 0,
      anchors: window.__APP__ && window.__APP__.SIM && window.KIT2 ? __APP__.SIM.stations.reduce((n, s) => {
        const m = KIT2.forStation(s.id);
        return n + (m && m.anchors && m.anchors.focus ? 1 : 0);
      }, 0) : 0,
      labelsDisplay: getComputedStyle(document.getElementById('labels')).display,
      visibleDetails: window.KIT2 ? KIT2.details.filter(d => d.visible).length : 0,
      carStages: (() => {
        const seen = new Set(); let n = 0;
        __APP__.getScene().traverse((o) => {
          if (!o.isGroup || o.name !== "asmCar") return;
          n++;
          const m = o.children.find((c) => c.geometry && /asmCarStage/.test(c.geometry.name));
          if (m) seen.add(m.geometry.name);
        });
        return { count: n, distinct: seen.size, names: [...seen].sort() };
      })(),
      canvas: !!document.getElementById('stage'),
    }))()`);
    report.state = state;
    check("no page errors", !state.err, state.err.slice(0, 300));
    check("scene has stations", (state.stations || 0) >= 21, "stations=" + state.stations);
    check("semantic models registered", !!state.summary && state.summary.models >= 21, state.summary && state.summary.models);
    check("close detail groups registered", !!state.summary && state.summary.closeGroups > 0, state.summary && state.summary.closeGroups);
    check("all stations have focus anchors", state.anchors >= state.stations, state.anchors + "/" + state.stations);
    check("all 16 line cars use progressive stages", state.carStages && state.carStages.count === 16 && state.carStages.distinct >= 8,
      JSON.stringify(state.carStages && { count: state.carStages.count, distinct: state.carStages.distinct }));
    check("shell API available", state.shell);
    check("shell=cutaway URL starts in cutaway", state.shellMode === "cutaway", state.shellMode);
    if (SCREENS) {
      await screenshot(conn, "model2-cutaway.png");
      report.screenshots.push("model2-cutaway.png");
    }

    // Toggle the shell in-place as a user would, without needing a reload.
    if (state.shell) {
      await conn.evaluate("document.getElementById('btnShell').click()");
      await sleep(500);
      const full = await conn.evaluate(`(() => ({
        mode: window.__APP__.getShell(),
        apiMode: window.FACTORY_SHELL.getMode(),
        button: document.getElementById('btnShell') && document.getElementById('btnShell').classList.contains('on'),
        labels: getComputedStyle(document.getElementById('labels')).display,
        groupVisible: !!(window.FACTORY_SHELL.group && window.FACTORY_SHELL.group.visible),
      }))()`);
      report.fullShell = full;
      check("shell toggles to full", full.mode === "full" && full.apiMode === "full", JSON.stringify(full));
      check("full shell hides labels", full.labels === "none", full.labels);
      check("full shell widens the model", full.groupVisible === true, full.groupVisible);
      await conn.evaluate("document.getElementById('btnShell').click()");
      await sleep(400);
      const cut = await conn.evaluate(`(() => ({
        mode: window.__APP__.getShell(),
        labels: getComputedStyle(document.getElementById('labels')).display,
        goal: { tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz, azim: __APP__.goal.azim, elev: __APP__.goal.elev, dist: __APP__.goal.dist },
      }))()`);
      check("shell toggles back to cutaway", cut.mode === "cutaway", cut.mode);
      check("shell exit restores projected labels", cut.labels !== "none", cut.labels);
      const g0 = state.goal, g1 = cut.goal;
      const restored = g0 && g1 && ["tx", "ty", "tz", "azim", "elev", "dist"].every((k) => Math.abs(g0[k] - g1[k]) < 0.001);
      check("shell exit restores the cutaway goal", restored, JSON.stringify({ before: g0, after: g1 }));
    }

    // Anchor sanity (not a visual flight): every registered focus pose must
    // describe a real, close inspection camera.
    const anchors = await conn.evaluate(`(() => {
      const bad = [];
      for (const m of (window.KIT2 ? KIT2.models.values() : [])) {
        const a = m.anchors && m.anchors.focus;
        if (!a) continue;
        if (![a.tx,a.ty,a.tz,a.azim,a.elev,a.dist,a.fov].every(Number.isFinite) || a.dist < 8 || a.dist > 80) bad.push({ id: m.id, a });
      }
      return bad;
    })()`);
    check("focus anchors are valid close poses", anchors.length === 0, JSON.stringify(anchors.slice(0, 4)));

    // Full-shell URL entry (instant camera) and close detail visibility.
    const fullUrl = base + "?instant=1&still=1&lq=1&shell=full";
    const fullReady = await openPage(conn, fullUrl);
    await sleep(1600);
    check("shell=full URL boots", fullReady);
    const urlFull = await conn.evaluate(`(() => ({
      shell: window.__APP__ && window.__APP__.getShell(),
      api: window.FACTORY_SHELL && window.FACTORY_SHELL.getMode(),
      labels: getComputedStyle(document.getElementById('labels')).display,
      camDist: window.__APP__.cam.dist,
      exteriorDist: window.FACTORY_SHELL && window.FACTORY_SHELL.exteriorView ? window.FACTORY_SHELL.exteriorView.dist : null,
    }))()`);
    report.urlFull = urlFull;
    check("shell=full URL opens exterior", urlFull.shell === "full" && urlFull.api === "full" && urlFull.labels === "none", JSON.stringify(urlFull));
    if (SCREENS) {
      await screenshot(conn, "model2-full-shell.png");
      report.screenshots.push("model2-full-shell.png");
    }

    // The plain entry (what a user sees when opening the file) must show the
    // new complete-factory landing view, not the 1.0 cutaway composition.
    const landingReady = await openPage(conn, base + "?instant=1&still=1&lq=1");
    await sleep(1600);
    check("default landing boots", landingReady);
    const landing = await conn.evaluate(`(() => ({
      shell: window.__APP__ && window.__APP__.getShell(),
      api: window.FACTORY_SHELL && window.FACTORY_SHELL.getMode(),
      labels: getComputedStyle(document.getElementById('labels')).display,
      dataBtn: getComputedStyle(document.getElementById('btnData')).pointerEvents,
      labelsBtn: getComputedStyle(document.getElementById('btnLabels')).pointerEvents,
      shellBtnPressed: document.getElementById('btnShell') && document.getElementById('btnShell').getAttribute('aria-pressed'),
      view: document.getElementById('viewName') && document.getElementById('viewName').textContent,
    }))()`);
    report.landing = landing;
    check("default landing opens complete factory",
      landing.shell === "full" && landing.api === "full" && landing.labels === "none" &&
      landing.dataBtn === "none" && landing.labelsBtn === "none" && landing.shellBtnPressed === "false",
      JSON.stringify(landing));
    if (SCREENS) {
      await screenshot(conn, "model2-landing.png");
      report.screenshots.push("model2-landing.png");
    }

    // Close focus: toggling a station must move the goal to an inspection pose.
    const closeReady = await openPage(conn, base + "?instant=1&still=1&lq=1&nolabels=1&hideui=1&nocard=1&view=Z05");
    await sleep(1200);
    const close = await conn.evaluate(`(() => {
      const zoneVisible = KIT2.details.filter(d => d.visible).length;
      const before = { dist: __APP__.goal.dist };
      __APP__.focusStation('AS-01');
      const a = KIT2.forStation('AS-01').anchors.focus;
      return { zoneVisible, before, target: { tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz, dist: __APP__.goal.dist }, anchor: a };
    })()`);
    report.closeFocus = close;
    check("station focus has a semantic anchor", !!close.anchor, "AS-01 anchor missing");
    check("station focus uses a close anchor", close.before.dist > 30 && close.target.dist <= 26, JSON.stringify(close));

    // The overview must hide close detail, while a zone view reveals it.
    report.detailVisibility = { overviewVisible: state.visibleDetails, zoneVisible: close.zoneVisible };
    check("close detail hides in overview", state.visibleDetails < close.zoneVisible || close.zoneVisible === 0,
      "overview=" + state.visibleDetails + " zone=" + close.zoneVisible);
    if (SCREENS) {
      await sleep(800);
      await screenshot(conn, "model2-z05.png");
      report.screenshots.push("model2-z05.png");
    }

    // Station deep link + clean close-up entry.
    const stationReady = await openPage(conn, base + "?station=AS-01&instant=1&still=1&lq=1&nolabels=1&hideui=1&nocard=1");
    await sleep(1200);
    const stationState = await conn.evaluate(`(() => ({
      ready: !!window.__READY__,
      shell: window.__APP__.getShell(),
      goal: { tz: __APP__.goal.tz, dist: __APP__.goal.dist },
      anchor: KIT2.forStation('AS-01').anchors.focus,
      inspector: document.body.classList.contains('inspecting'),
    }))()`);
    report.stationDeepLink = stationState;
    check("station=AS-01 deep link opens its anchor",
      stationReady && stationState.shell === "cutaway" && stationState.inspector &&
      stationState.anchor && Math.abs(stationState.goal.dist - stationState.anchor.dist) < 1.5,
      JSON.stringify(stationState));
    if (SCREENS) {
      await conn.evaluate("document.getElementById('inspector').style.display='none'");
      await screenshot(conn, "model2-close-as01.png");
      report.screenshots.push("model2-close-as01.png");
    }

    const badRequests = conn.events
      .filter((e) => e.method === "Network.requestWillBeSent")
      .map((e) => e.params.request.url)
      .filter((u) => /^https?:/i.test(u));
    report.externalRequests = [...new Set(badRequests)];
    check("no external network requests", report.externalRequests.length === 0, report.externalRequests.join(","));
    const errs = [];
    for (const e of conn.events) {
      if (e.method === "Runtime.exceptionThrown") {
        errs.push(e.params.exceptionDetails.text + " " + (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || ""));
      } else if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") {
        errs.push(e.params.args.map((a) => a.value || a.description || "").join(" "));
      }
    }
    report.consoleErrors = errs;
    check("no uncaught runtime exceptions", errs.length === 0, errs.slice(0, 2).join(" | "));
  } finally {
    if (conn && conn.ws) try { conn.ws.close(); } catch (_) {}
    try { chrome.child.kill("SIGKILL"); } catch (_) {}
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch (_) {}
  }
  fs.writeFileSync(path.join(OUT, "model2-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (report.issues.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
