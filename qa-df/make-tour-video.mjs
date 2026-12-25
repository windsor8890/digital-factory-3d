#!/usr/bin/env node
/* ============================================================
   qa-df/make-tour-video.mjs — record an MP4 showcase from the app
   ------------------------------------------------------------
   Sequence:
     1. complete factory (full shell), slow push-in, HUD on
     2. fade to black, switch to cutaway and start the built-in tour
     3. full built-in tour (overview + all zones + pull-up)
     4. fade out

   Labels (`#labels`) stay disabled for the whole take. The HUD and
   data layer stay visible (the data layer is off automatically in
   complete-factory mode, as in the app).

   Usage:
     node qa-df/make-tour-video.mjs \
       --ffmpeg=/path/to/ffmpeg \
       --out=exports/DF-01-2.0-ev-sedan-overview-cutaway-tour-1080p60.mp4

   Requirements: Node 22+, Google Chrome, an ffmpeg binary. The
   screencast uses Chrome DevTools Protocol directly; no npm deps.

   Frames are captured at the app's native 60 fps via Page.startScreencast.
   The capture is timestamp-resampled to a constant 60 fps before encoding,
   so a missed compositor frame becomes a held frame rather than a speed-up.
   ============================================================ */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = argv.find((v) => v.startsWith("--" + name + "="));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = (name) => argv.includes("--" + name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FFMPEG = arg("ffmpeg", process.env.FFMPEG || "ffmpeg");
const FILE = path.resolve(ROOT, arg("file", "digital-factory-3d.html"));
const OUT = path.resolve(ROOT, arg("out", "exports/DF-01-2.0-ev-sedan-overview-cutaway-tour-1080p60.mp4"));
const W = Number(arg("width", "1920"));
const H = Number(arg("height", "1080"));
const FPS = Number(arg("fps", "60"));
const QUALITY = Number(arg("quality", "95"));
const CRF = String(arg("crf", "16"));
const PRESET = arg("preset", "slow");
const KEEP = flag("keep-frames");

/* Intro camera: start wide, then push toward the 2.0 hero view. */
const INTRO_START = { tx: 14, ty: 9.0, tz: 18, azim: -0.82, elev: 0.36, dist: 320, fov: 33 };
const INTRO_END = { tx: 4, ty: 7.0, tz: 26, azim: -0.66, elev: 0.31, dist: 248, fov: 32 };
/* Full-segment timeline, in ms from the recording start. */
const FADE_IN_MS = 900;
const MOVE_START_MS = 1400;
const MOVE_DUR_MS = 7000;
const FADE_OUT_AT_MS = 8900;
const SWITCH_AT_MS = 9650;

if (!fs.existsSync(CHROME)) {
  console.error("Chrome not found: " + CHROME + " (set CHROME_PATH)");
  process.exit(2);
}
if (!fs.existsSync(FILE)) {
  console.error("Input HTML not found: " + FILE);
  process.exit(2);
}

const ffprobe = spawnSync(FFMPEG, ["-version"], { stdio: "ignore" });
if (ffprobe.error || ffprobe.status !== 0) {
  console.error("ffmpeg not runnable: " + FFMPEG + " (set FFMPEG or --ffmpeg=/path/to/ffmpeg)");
  process.exit(2);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}
ensureDir(path.dirname(OUT));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "df-video-chrome-"));
const framesDir = fs.mkdtempSync(path.join(os.tmpdir(), "df-video-frames-"));
const mappedDir = fs.mkdtempSync(path.join(os.tmpdir(), "df-video-mapped-"));
let child = null;
let ws = null;
let exitCode = 0;

/* In-page director. Self-contained because it is serialised into Runtime.evaluate. */
function installDirector(start, end) {
  const app = window.__APP__;
  if (!app || !app.tour || !app.setShell) throw new Error("__APP__ not ready");
  const fade = document.createElement("div");
  fade.id = "recFade";
  fade.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;background:#000;z-index:2147483647;pointer-events:none;opacity:1;transition:none;";
  document.body.appendChild(fade);
  app.applyGoal(start, true);
  app.setLabels(false);

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerpPose = (a, b, t) => ({
    tx: a.tx + (b.tx - a.tx) * t,
    ty: a.ty + (b.ty - a.ty) * t,
    tz: a.tz + (b.tz - a.tz) * t,
    azim: a.azim + (b.azim - a.azim) * t,
    elev: a.elev + (b.elev - a.elev) * t,
    dist: a.dist + (b.dist - a.dist) * t,
    fov: a.fov + (b.fov - a.fov) * t,
  });
  const fadeTo = (opacity, ms) => {
    fade.style.transition = "opacity " + ms + "ms " + (ms >= 1500 ? "linear" : "ease");
    fade.style.opacity = String(opacity);
  };

  let started = false;
  let t0 = 0;
  let raf = 0;
  let switched = false;
  window.__REC_DONE__ = false;
  window.__REC_STATE__ = { switched: false, labels: null, data: null, tour: null };

  function camLoop(now) {
    if (!started) return;
    const t = now - t0;
    const u = Math.max(0, Math.min(1, (t - 1400) / 7000));
    if (u > 0) app.applyGoal(lerpPose(start, end, ease(u)), false);
    if (u < 1) raf = requestAnimationFrame(camLoop);
  }

  function startTourScene() {
    switched = true;
    app.setShell("cutaway");
    app.setLabels(false);
    app.setData(true);
    app.tour.start();
    window.__REC_STATE__ = {
      switched: true,
      labels: document.getElementById("btnLabels") ? document.getElementById("btnLabels").classList.contains("on") : null,
      data: document.getElementById("btnData") ? document.getElementById("btnData").classList.contains("on") : null,
      tour: app.tour.isOn(),
      labelsDisplay: getComputedStyle(document.getElementById("labels")).display,
    };
    fadeTo(0, 900);
    const total = app.tour.total;
    const iv = setInterval(() => {
      if (!app.tour.isOn()) return;
      if (app.tour.elapsed() >= total - 1.6) {
        clearInterval(iv);
        fadeTo(1, 1600);
        setTimeout(() => {
          window.__REC_DONE__ = true;
        }, 1800);
      }
    }, 40);
  }

  window.__REC_START__ = () => {
    started = true;
    t0 = performance.now();
    requestAnimationFrame(camLoop);
    fadeTo(0, 900);
    setTimeout(() => fadeTo(1, 700), 8900);
    setTimeout(startTourScene, 9650);
  };
}

async function main() {
  const chromeArgs = [
    "--headless=new",
    "--remote-debugging-port=0",
    "--remote-allow-origins=*",
    "--user-data-dir=" + profile,
    "--window-size=" + W + "," + H,
    ...(process.platform === "darwin" ? ["--use-angle=metal"] : []),
    "--force-device-scale-factor=1",
    "--force-color-profile=srgb",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "about:blank",
  ];
  child = spawn(CHROME, chromeArgs, { stdio: "ignore" });

  let port = 0;
  for (let i = 0; i < 160; i++) {
    const f = path.join(profile, "DevToolsActivePort");
    if (fs.existsSync(f)) {
      port = Number(fs.readFileSync(f, "utf8").split(/\r?\n/)[0]);
      if (port) break;
    }
    await sleep(125);
  }
  if (!port) throw new Error("Chrome did not expose a DevTools port");

  const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("No page target");
  ws = new WebSocket(target.webSocketDebuggerUrl);

  const pending = new Map();
  const frames = [];
  let frameIndex = 0;
  let writeChain = Promise.resolve();
  let writeError = null;
  const consoleErrors = [];
  const exceptions = [];
  let send = null;
  let pendingSeq = 0;

  ws.onmessage = (ev) => {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(JSON.stringify(m.error)));
      else resolve(m);
      return;
    }
    if (m.method === "Page.screencastFrame") {
      const meta = m.params.metadata || {};
      const ts = Number(meta.timestamp) || Date.now() / 1000;
      const idx = frameIndex++;
      const file = path.join(framesDir, "frame_" + String(idx).padStart(6, "0") + ".jpg");
      frames.push({ idx, ts, file });
      const buf = Buffer.from(m.params.data, "base64");
      writeChain = writeChain.then(() => fs.promises.writeFile(file, buf)).catch((e) => { writeError = e; });
      if (send) send("Page.screencastFrameAck", { sessionId: m.params.sessionId }).catch(() => {});
      return;
    }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      consoleErrors.push(m.params.args.map((a) => a.value || a.description || "").join(" "));
    } else if (m.method === "Runtime.exceptionThrown") {
      exceptions.push(m.params.exceptionDetails.text + " " + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || ""));
    }
  };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++pendingSeq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  const evalv = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) {
      throw new Error("page eval failed: " + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text));
    }
    return r.result && r.result.result ? r.result.result.value : undefined;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  const url = pathToFileURL(FILE).href + "?instant=1&still=1&nolabels=1&shell=full";
  console.log("loading " + url);
  await send("Page.navigate", { url });

  let ready = false;
  for (let i = 0; i < 160; i++) {
    try { ready = await evalv("window.__READY__ === true"); } catch { /* page may still be navigating */ }
    if (ready) break;
    await sleep(250);
  }
  if (!ready) throw new Error("app never became ready");
  await sleep(3000); // let the HUD reveal animations finish

  const state0 = await evalv(`(() => ({
    shell: __APP__.getShell(),
    labels: getComputedStyle(document.getElementById('labels')).display,
    labelsOn: document.getElementById('btnLabels').classList.contains('on'),
    dataOn: document.getElementById('btnData').classList.contains('on'),
    ready: window.__READY__ === true,
  }))()`);
  console.log("initial", JSON.stringify(state0));

  await evalv("(" + installDirector.toString() + ")(" + JSON.stringify(INTRO_START) + "," + JSON.stringify(INTRO_END) + ")");
  await sleep(450);

  await send("Page.startScreencast", { format: "jpeg", quality: QUALITY, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  console.log("recording...");
  const wall0 = Date.now();
  for (let i = 0; i < 80 && frames.length === 0; i++) await sleep(50);
  await sleep(250);
  await evalv("window.__REC_START__()");

  const timeoutMs = 125000;
  while (Date.now() - wall0 < timeoutMs) {
    let done = false;
    try { done = await evalv("window.__REC_DONE__ === true"); } catch { /* ignore transient eval */ }
    if (done) break;
    await sleep(100);
  }
  let done = false;
  try { done = await evalv("window.__REC_DONE__ === true"); } catch { /* ignore */ }
  if (!done) throw new Error("recording timeline did not finish within " + timeoutMs + "ms");

  await sleep(500);
  await send("Page.stopScreencast");
  await sleep(150);
  await writeChain;
  if (writeError) throw writeError;

  const state1 = await evalv("window.__REC_STATE__ || null");
  const labels1 = await evalv("document.getElementById('btnLabels') ? document.getElementById('btnLabels').classList.contains('on') : null");
  console.log("switched", JSON.stringify(state1));
  console.log("labels after switch:", labels1);
  console.log("frames", frames.length, "wall", ((Date.now() - wall0) / 1000).toFixed(2) + "s");
  if (consoleErrors.length || exceptions.length) {
    console.error("page errors:", consoleErrors.slice(0, 8), exceptions.slice(0, 8));
    throw new Error("page reported runtime errors during recording");
  }

  ws.close();
  ws = null;
  try { child.kill("SIGKILL"); } catch { /* already gone */ }
  child = null;

  if (!frames.length) throw new Error("no screencast frames were received");
  const deltas = [];
  for (let i = 1; i < frames.length; i++) deltas.push(frames[i].ts - frames[i - 1].ts);
  const sorted = deltas.slice().sort((a, b) => a - b);
  const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0;
  const p99 = sorted[Math.floor(sorted.length * 0.99)] || 0;
  const longest = sorted[sorted.length - 1] || 0;
  const dropped = deltas.filter((d) => d > 1.6 / FPS).length;
  console.log("frame cadence: p50=" + p50.toFixed(4) + "s p99=" + p99.toFixed(4) + "s max=" + longest.toFixed(4) + "s gaps=" + dropped);

  const srcStart = frames[0].ts;
  const srcEnd = frames[frames.length - 1].ts;
  const srcSpan = srcEnd - srcStart;
  const outCount = Math.max(1, Math.round(srcSpan * FPS) + 1);
  console.log("source span " + srcSpan.toFixed(3) + "s -> " + outCount + " frames at " + FPS + "fps");
  let si = 0;
  for (let k = 0; k < outCount; k++) {
    const target = srcStart + k / FPS;
    while (si + 1 < frames.length && frames[si + 1].ts <= target + 0.0002) si++;
    const dst = path.join(mappedDir, "frame_" + String(k).padStart(6, "0") + ".jpg");
    try { fs.linkSync(frames[si].file, dst); } catch { fs.copyFileSync(frames[si].file, dst); }
  }

  console.log("encoding " + OUT);
  const ffArgs = [
    "-y", "-hide_banner", "-loglevel", "warning",
    "-framerate", String(FPS), "-start_number", "0", "-i", path.join(mappedDir, "frame_%06d.jpg"),
    "-c:v", "libx264", "-preset", PRESET, "-crf", CRF,
    "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2",
    "-g", String(Math.round(FPS * 2)),
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-movflags", "+faststart", "-an",
    "-metadata", "title=DF-01 Digital Factory Twin 2.0 - Overview to Cutaway to Tour",
    OUT,
  ];
  const enc = spawnSync(FFMPEG, ffArgs, { stdio: "inherit" });
  if (enc.error) throw enc.error;
  if (enc.status !== 0) throw new Error("ffmpeg exited with " + enc.status);

  const size = fs.statSync(OUT).size;
  console.log("done: " + OUT);
  console.log("size " + (size / 1048576).toFixed(1) + " MiB, duration ~" + (outCount / FPS).toFixed(1) + "s, " + W + "x" + H + " @" + FPS + "fps");
  if (KEEP) console.log("frames kept in " + framesDir + " and " + mappedDir);
}

try {
  await main();
} catch (e) {
  console.error(e && e.stack || e);
  exitCode = 1;
} finally {
  try { if (ws) ws.close(); } catch { /* ignore */ }
  try { if (child) child.kill("SIGKILL"); } catch { /* ignore */ }
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  if (!KEEP) {
    try { fs.rmSync(framesDir, { recursive: true, force: true }); } catch { /* ignore */ }
    try { fs.rmSync(mappedDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  process.exit(exitCode);
}
