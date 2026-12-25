#!/usr/bin/env node
/* ============================================================
   qa-df/ev-sedan-check.mjs — dependency-free model 2.0 browser check
   ------------------------------------------------------------
   Uses Chrome's DevTools protocol directly (Node 22+).
   It does not install or import npm packages.

   Usage:
     node qa-df/ev-sedan-check.mjs
     node qa-df/ev-sedan-check.mjs --file=digital-factory-3d.html --screens=1
     node qa-df/ev-sedan-check.mjs --gpu=1        # hardware ANGLE (faster on Mac)
     CHROME_PATH="/path/to/chrome" node qa-df/ev-sedan-check.mjs

   Writes qa-df/ev-sedan-report.json and PNGs into qa-df/ (gitignored).
   Checks: 2.0 default cutaway landing (labels off, 7 zones), EV sedan
   station/zone layout, progressive car stages, shell mode switching,
   full-factory URL, labels opt-in, focus anchors, close-detail hiding,
   ?station= deep link, offline requests and runtime errors.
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
const FILE = arg("file", "digital-factory-3d.html");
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "df-ev-sedan-qa-"));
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
    const overviewReady = await openPage(conn, base + "?instant=1&still=1&lq=1&shell=cutaway");
    check("boot ready", overviewReady);
    await sleep(1900);
    const state = await conn.evaluate(`(() => {
      const st = __APP__.SIM.stations;
      const idZone = Object.fromEntries(st.map((s) => [s.id, s.zone]));
      return {
        metrics: window.__METRICS__ || null,
        summary: window.KIT2 ? KIT2.summary() : null,
        shellKeys: window.FACTORY_SHELL ? Object.keys(window.FACTORY_SHELL).sort() : [],
        shellMode: window.__APP__ && __APP__.getShell ? __APP__.getShell() : null,
        apiMode: window.FACTORY_SHELL ? window.FACTORY_SHELL.getMode() : null,
        goal: window.__APP__ ? {
          tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz,
          azim: __APP__.goal.azim, elev: __APP__.goal.elev, dist: __APP__.goal.dist,
        } : null,
        err: (document.getElementById('err') || {}).textContent || '',
        stations: st.length,
        ids: st.map((s) => s.id),
        idZone,
        oldPress: st.filter((s) => /^PR-/.test(s.id)).map((s) => s.id),
        emptyProdZones: ["Z01","Z02","Z03","Z04","Z05","Z06","Z07"].filter((z) => !st.some((s) => s.zone === z)),
        anchors: window.__APP__ && window.KIT2 ? st.reduce((n, s) => {
          const m = KIT2.forStation(s.id);
          return n + (m && m.anchors && m.anchors.focus ? 1 : 0);
        }, 0) : 0,
        labelsDisplay: getComputedStyle(document.getElementById('labels')).display,
        labelsShown: document.querySelectorAll('#labels .df-lbl.show').length,
        labelsBtnOn: !!(document.getElementById('btnLabels') && document.getElementById('btnLabels').classList.contains('on')),
        dataBtnOn: !!(document.getElementById('btnData') && document.getElementById('btnData').classList.contains('on')),
        visibleDetails: window.KIT2 ? KIT2.details.filter((d) => d.visible).length : 0,
        carStages: (() => {
          const seen = new Set(); let n = 0;
          __APP__.getScene().traverse((o) => {
            if (!o.isGroup || o.name !== "asmCar") return;
            n++;
            const m = o.children.find((c) => c.geometry && /asmCarStage/.test(c.geometry.name));
            if (m) seen.add(m.geometry.name);
          });
          return { count: n, distinct: seen.size };
        })(),
        carMeshBad: (() => {
          let bad = 0;
          __APP__.getScene().traverse((o) => {
            if (!o.isGroup || o.name !== "asmCar") return;
            if (o.children.filter((c) => c.isMesh).length !== 2) bad++;
          });
          return bad;
        })(),
        stageNames: (() => {
          const m = window.KIT2 ? KIT2.forStation("AS-01") : null;
          return m && m.parts && m.parts.progressiveCars ? m.parts.progressiveCars.stageNames : null;
        })(),
        zoneRail: [...document.querySelectorAll('#zoneList li .zh')].map((e) => e.textContent.trim()),
        zoneCodes: [...document.querySelectorAll('#zoneList li .idx')].map((e) => e.textContent.replace(/\\D/g, '')),
        dockViews: [...document.querySelectorAll('#views button')].map((e) => e.dataset.view),
        energyBars: document.querySelectorAll('#energyBars i').length,
        railHead: (document.querySelector('.rail-head em') || {}).textContent || '',
        title: document.title,
        brand: (document.querySelector('.brand-sub') || {}).textContent || '',
        h1: (document.querySelector('.brand h1') || {}).textContent || '',
        shellLabel: (document.getElementById('btnShell') || {}).textContent || '',
        shellPressed: (document.getElementById('btnShell') || {}).getAttribute ? document.getElementById('btnShell').getAttribute('aria-pressed') : null,
        zoneRailDisplay: getComputedStyle(document.getElementById('zoneRail')).display,
        canvas: !!document.getElementById('stage'),
      };
    })()`);
    report.state = state;
    const required = {
      "ASRS-01": "Z01", "ASRS-02": "Z01", "ASRS-03": "Z01", "DOCK-IN": "Z01", "AGV-01": "Z01",
      "GP-01": "Z02", "GP-02": "Z02", "ST-01": "Z02", "XF-01": "Z02",
      "WB-01": "Z03", "WB-02": "Z03", "WB-03": "Z03", "WB-04": "Z03",
      "PT-01": "Z04", "OV-01": "Z04",
      "BP-01": "Z05", "BP-02": "Z05", "BP-03": "Z05", "DU-01": "Z05",
      "AS-01": "Z06", "AS-02": "Z06", "OC-01": "Z06",
      "EOL-01": "Z07", "CHG-01": "Z07", "DOCK-OUT": "Z07",
    };
    const missing = Object.entries(required).filter(([id, z]) => state.idZone[id] !== z);
    const expectedStages = ["BIW SHELL", "STRUCTURAL PACK", "DRIVE UNIT", "TORQUE", "CLOSURES", "GLASS ROOF", "INTERIOR", "FLUID FILL", "WHEELS", "TRIM", "INSPECT", "CHARGE", "COMPLETE"];
    const stageNames = state.stageNames || [];
    const missingStages = expectedStages.filter((n) => !stageNames.includes(n));

    check("no page errors", !state.err, state.err.slice(0, 300));
    check("new process stations are in their zones", missing.length === 0, JSON.stringify(missing.slice(0, 6)));
    check("old PR press stations are retired", state.oldPress.length === 0, state.oldPress.join(","));
    check("all seven production zones are populated", state.emptyProdZones.length === 0, state.emptyProdZones.join(","));
    check("scene has 25 stations", (state.stations || 0) === 25, "stations=" + state.stations);
    check("semantic models registered", !!state.summary && state.summary.models === 26, state.summary && state.summary.models);
    check("close detail groups registered", !!state.summary && state.summary.closeGroups === 34, state.summary && state.summary.closeGroups);
    check("all stations have focus anchors", state.anchors >= state.stations, state.anchors + "/" + state.stations);
    check("all 16 line cars use progressive stages", state.carStages && state.carStages.count === 16 && state.carStages.distinct >= 8,
      JSON.stringify(state.carStages));
    check("all line cars keep 2 meshes each", state.carMeshBad === 0, "bad=" + state.carMeshBad);
    check("EV sedan assembly stages are the EV flow", stageNames.length === 14 && missingStages.length === 0,
      JSON.stringify({ count: stageNames.length, missing: missingStages, names: stageNames }));
    check("shell API available", state.shellKeys.length >= 7 && state.shellMode === "cutaway" && state.apiMode === "cutaway", JSON.stringify(state.shellKeys));
    check("seven-zone HUD is wired", state.zoneRail.length === 7 && state.zoneCodes.join(",") === "01,02,03,04,05,06,07" &&
      state.energyBars === 7 && state.dockViews.length === 8 && state.railHead.includes("07"),
      JSON.stringify({ zones: state.zoneRail, codes: state.zoneCodes, bars: state.energyBars, dock: state.dockViews, head: state.railHead }));
    check("zone names expose the 2.0 process", ["电芯与材料立库", "一体化压铸与冲压", "电池与电驱", "检测超充发运"].every((n) => state.zoneRail.includes(n)), JSON.stringify(state.zoneRail));
    check("2.0 / EV SEDAN brand is present", /2\.0/.test(state.title || "") && /DF-01 2\.0/.test(state.brand || "") && /纯电轿车/.test(state.brand || ""),
      JSON.stringify({ title: state.title, brand: state.brand }));
    check("cutaway overview has labels off and data on", state.labelsBtnOn === false && state.dataBtnOn === true && state.labelsShown === 0,
      JSON.stringify({ labelsOff: !state.labelsBtnOn, dataOn: state.dataBtnOn, labelsShown: state.labelsShown }));
    if (SCREENS) {
      await screenshot(conn, "ev-sedan-overview.png");
      report.screenshots.push("ev-sedan-overview.png");
    }

    // Toggle the shell in-place as a user would, without needing a reload.
    await conn.evaluate("document.getElementById('btnShell').click()");
    await sleep(650);
    const full = await conn.evaluate(`(() => ({
      mode: window.__APP__.getShell(),
      apiMode: window.FACTORY_SHELL.getMode(),
      button: document.getElementById('btnShell') && document.getElementById('btnShell').classList.contains('on'),
      label: (document.getElementById('btnShell') || {}).textContent || '',
      pressed: document.getElementById('btnShell') && document.getElementById('btnShell').getAttribute('aria-pressed'),
      labels: getComputedStyle(document.getElementById('labels')).display,
      zoneRail: getComputedStyle(document.getElementById('zoneRail')).display,
      dataBtn: getComputedStyle(document.getElementById('btnData')).pointerEvents,
      labelsBtn: getComputedStyle(document.getElementById('btnLabels')).pointerEvents,
      groupVisible: !!(window.FACTORY_SHELL.group && window.FACTORY_SHELL.group.visible),
    }))()`);
    report.fullShell = full;
    check("full-shell button opens complete factory", full.mode === "full" && full.apiMode === "full" && /剖切/.test(full.label) && full.pressed === "true" && full.groupVisible === true, JSON.stringify(full));
    check("full shell hides labels and zone rail", full.labels === "none" && full.zoneRail === "none" && full.dataBtn === "none" && full.labelsBtn === "none", JSON.stringify(full));
    if (SCREENS) {
      await screenshot(conn, "ev-sedan-full-shell.png");
      report.screenshots.push("ev-sedan-full-shell.png");
    }
    await conn.evaluate("document.getElementById('btnShell').click()");
    await sleep(550);
    const cut = await conn.evaluate(`(() => ({
      mode: window.__APP__.getShell(),
      label: (document.getElementById('btnShell') || {}).textContent || '',
      pressed: document.getElementById('btnShell') && document.getElementById('btnShell').getAttribute('aria-pressed'),
      labels: getComputedStyle(document.getElementById('labels')).display,
      labelsShown: document.querySelectorAll('#labels .df-lbl.show').length,
      labelsBtnOn: document.getElementById('btnLabels') && document.getElementById('btnLabels').classList.contains('on'),
      dataBtnOn: document.getElementById('btnData') && document.getElementById('btnData').classList.contains('on'),
      zoneRail: getComputedStyle(document.getElementById('zoneRail')).display,
      goal: { tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz, azim: __APP__.goal.azim, elev: __APP__.goal.elev, dist: __APP__.goal.dist },
    }))()`);
    report.cutawayBack = cut;
    check("full-shell button returns to cutaway", cut.mode === "cutaway" && /完整/.test(cut.label) && cut.pressed === "false" && cut.zoneRail !== "none", JSON.stringify(cut));
    check("cutaway restore keeps labels off and data on", cut.labelsBtnOn === false && cut.dataBtnOn === true && cut.labelsShown === 0, JSON.stringify(cut));
    const g0 = state.goal, g1 = cut.goal;
    const restored = g0 && g1 && ["tx", "ty", "tz", "azim", "elev", "dist"].every((k) => Math.abs(g0[k] - g1[k]) < 0.001);
    check("full-shell exit restores the cutaway goal", restored, JSON.stringify({ before: g0, after: g1 }));

    // Anchor sanity: every registered focus pose must be a real close pose.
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

    // Full-shell URL entry.
    const fullReady = await openPage(conn, base + "?instant=1&still=1&lq=1&shell=full");
    await sleep(1700);
    check("shell=full URL boots", fullReady);
    const urlFull = await conn.evaluate(`(() => ({
      shell: window.__APP__ && window.__APP__.getShell(),
      api: window.FACTORY_SHELL && window.FACTORY_SHELL.getMode(),
      labels: getComputedStyle(document.getElementById('labels')).display,
      zoneRail: getComputedStyle(document.getElementById('zoneRail')).display,
      camDist: window.__APP__.cam.dist,
      exteriorDist: window.FACTORY_SHELL && window.FACTORY_SHELL.exteriorView ? window.FACTORY_SHELL.exteriorView.dist : null,
    }))()`);
    report.urlFull = urlFull;
    check("shell=full URL opens exterior", urlFull.shell === "full" && urlFull.api === "full" && urlFull.labels === "none" && urlFull.zoneRail === "none", JSON.stringify(urlFull));

    // Plain entry: 2.0 opens on the new cutaway factory with no label layer.
    const landingReady = await openPage(conn, base + "?instant=1&still=1&lq=1");
    await sleep(1900);
    check("default landing boots", landingReady);
    const landing = await conn.evaluate(`(() => ({
      shell: window.__APP__ && window.__APP__.getShell(),
      api: window.FACTORY_SHELL && window.FACTORY_SHELL.getMode(),
      labelsBtnOn: document.getElementById('btnLabels') && document.getElementById('btnLabels').classList.contains('on'),
      labelsShown: document.querySelectorAll('#labels .df-lbl.show').length,
      dataBtnOn: document.getElementById('btnData') && document.getElementById('btnData').classList.contains('on'),
      dataBtnPointer: getComputedStyle(document.getElementById('btnData')).pointerEvents,
      zoneRail: getComputedStyle(document.getElementById('zoneRail')).display,
      zoneCount: document.querySelectorAll('#zoneList li').length,
      shellLabel: (document.getElementById('btnShell') || {}).textContent || '',
      shellPressed: (document.getElementById('btnShell') || {}).getAttribute ? document.getElementById('btnShell').getAttribute('aria-pressed') : null,
      view: (document.getElementById('viewName') || {}).textContent || '',
      title: document.title,
    }))()`);
    report.landing = landing;
    check("default landing opens the 2.0 cutaway factory",
      landing.shell === "cutaway" && landing.api === "cutaway" && landing.labelsBtnOn === false && landing.labelsShown === 0 &&
      landing.dataBtnOn === true && landing.dataBtnPointer === "auto" && landing.zoneRail !== "none" && landing.zoneCount === 7 &&
      /完整/.test(landing.shellLabel) && landing.shellPressed === "false" && /总览/.test(landing.view),
      JSON.stringify(landing));
    if (SCREENS) {
      await screenshot(conn, "ev-sedan-landing.png");
      report.screenshots.push("ev-sedan-landing.png");
    }

    // Label layer remains available on demand.
    const labelsReady = await openPage(conn, base + "?instant=1&still=1&lq=1&labels=1");
    await sleep(2100);
    check("labels opt-in boots", labelsReady);
    const labelsState = await conn.evaluate(`(() => ({
      labelsBtnOn: document.getElementById('btnLabels') && document.getElementById('btnLabels').classList.contains('on'),
      labelsShown: document.querySelectorAll('#labels .df-lbl.show').length,
      shell: window.__APP__.getShell(),
    }))()`);
    report.labelsOptIn = labelsState;
    check("labels opt-in enables the label layer", labelsState.shell === "cutaway" && labelsState.labelsBtnOn === true && labelsState.labelsShown > 0, JSON.stringify(labelsState));
    if (SCREENS) {
      await screenshot(conn, "ev-sedan-labels.png");
      report.screenshots.push("ev-sedan-labels.png");
    }

    // Close focus: station inspection shows the EV sedan assembly area.
    const closeReady = await openPage(conn, base + "?instant=1&still=1&lq=1&nolabels=1&hideui=1&nocard=1&view=Z06");
    await sleep(1400);
    check("Z06 assembly view boots", closeReady);
    const close = await conn.evaluate(`(() => {
      const zoneVisible = KIT2.details.filter(d => d.visible).length;
      const before = { dist: __APP__.goal.dist };
      __APP__.focusStation('AS-01');
      const a = KIT2.forStation('AS-01').anchors.focus;
      return { zoneVisible, before, target: { tx: __APP__.goal.tx, ty: __APP__.goal.ty, tz: __APP__.goal.tz, dist: __APP__.goal.dist }, anchor: a };
    })()`);
    report.closeFocus = close;
    check("station focus has a semantic anchor", !!close.anchor, "AS-01 anchor missing");
    check("station focus uses a close anchor", close.before.dist > close.target.dist && close.target.dist <= 26, JSON.stringify(close));
    report.detailVisibility = { overviewVisible: state.visibleDetails, zoneVisible: close.zoneVisible };
    check("close detail hides in overview", state.visibleDetails < close.zoneVisible || close.zoneVisible === 0, "overview=" + state.visibleDetails + " zone=" + close.zoneVisible);
    if (SCREENS) {
      await sleep(900);
      await conn.evaluate("document.getElementById('inspector').style.display='none'");
      await screenshot(conn, "ev-sedan-assembly.png");
      report.screenshots.push("ev-sedan-assembly.png");
    }

    // Station deep link + clean close-up entry.
    const stationReady = await openPage(conn, base + "?station=AS-01&instant=1&still=1&lq=1&nolabels=1&hideui=1&nocard=1");
    await sleep(1400);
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
      await screenshot(conn, "ev-sedan-close-as01.png");
      report.screenshots.push("ev-sedan-close-as01.png");
    }

    const badRequests = conn.events
      .filter((e) => e.method === "Network.requestWillBeSent")
      .map((e) => e.params.request.url)
      .filter((u) => /^https?:/i.test(u));
    report.externalRequests = [...new Set(badRequests)];
    check("no external network requests", report.externalRequests.length === 0, report.externalRequests.join(","));
    const errs = [];
    const warns = [];
    for (const e of conn.events) {
      if (e.method === "Runtime.exceptionThrown") {
        errs.push(e.params.exceptionDetails.text + " " + (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || ""));
      } else if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") {
        errs.push(e.params.args.map((a) => a.value || a.description || "").join(" "));
      } else if (e.method === "Runtime.consoleAPICalled" && e.params.type === "warning") {
        warns.push(e.params.args.map((a) => a.value || a.description || "").join(" "));
      }
    }
    report.consoleErrors = errs;
    report.consoleWarnings = warns;
    check("no uncaught runtime exceptions", errs.length === 0, errs.slice(0, 2).join(" | "));
    check("no NaN geometry warnings", !warns.some((w) => /NaN/i.test(w)), warns.filter((w) => /NaN/i.test(w)).slice(0, 2).join(" | "));
  } finally {
    if (conn && conn.ws) try { conn.ws.close(); } catch (_) {}
    try { chrome.child.kill("SIGKILL"); } catch (_) {}
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch (_) {}
  }
  fs.writeFileSync(path.join(OUT, "ev-sedan-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (report.issues.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
