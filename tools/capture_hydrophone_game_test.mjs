#!/usr/bin/env node
/**
 * H-28 hydrophone in-game integration test capture helper.
 *
 * Dev-only. Uses the installed Chrome (or Edge) in headless mode through the
 * built-in DevTools protocol and Node's built-in WebSocket/fetch. No npm
 * dependency is added and no repository source is modified.
 *
 * Usage (with the dev server already running on 127.0.0.1:3000):
 *   node tools/capture_hydrophone_game_test.mjs
 *   node tools/capture_hydrophone_game_test.mjs --only=env-hero,guard-env
 *   node tools/capture_hydrophone_game_test.mjs --wip            (writes _wip_ files)
 *
 * Environment:
 *   HYDROPHONE_TEST_URL  default http://127.0.0.1:3000/dev/hydrophone
 *   CHROME_PATH          optional explicit browser executable
 *   HYDROPHONE_CAPTURE_DSF  device scale factor (default 1.5)
 */

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const ROUTE = process.env.HYDROPHONE_TEST_URL || "http://127.0.0.1:3000/dev/hydrophone";
const OUT_DIR = path.resolve("tools/renders/game_test");
const EVIDENCE_PATH = path.resolve("tools/hydrophone_game_integration_evidence.json");
const args = process.argv.slice(2);
const onlyArg = args.find((arg) => arg.startsWith("--only="));
const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").filter(Boolean)) : null;
const wip = args.includes("--wip");
const dsfArg = args.find((arg) => arg.startsWith("--dsf="));
const deviceScaleFactor = Number(dsfArg?.slice("--dsf=".length) ?? process.env.HYDROPHONE_CAPTURE_DSF ?? 1.5);
const CSS_VIEWPORT = { width: 1600, height: 900 };
const READY_TIMEOUT_MS = 150000;
const SHOT_TIMEOUT_MS = 45000;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const SHOTS_TO_CAPTURE = [
  { id: "env-hero", file: "environment_lighting_hero.png", lighting: "environment", required: true },
  { id: "flashlight-hero", file: "flashlight_hero.png", lighting: "flashlight", required: true },
  { id: "gameplay-1.5m", file: "gameplay_distance_1_5m.png", lighting: "environment", required: true },
  { id: "guard-env", file: "acoustic_guard_closeup.png", lighting: "environment", required: true },
  { id: "connector-env", file: "connector_cable_closeup.png", lighting: "environment", required: true },
  { id: "gameplay-1m", file: "gameplay_distance_1m.png", lighting: "environment", required: false },
  { id: "gameplay-2.5m", file: "gameplay_distance_2_5m.png", lighting: "environment", required: false },
  { id: "gameplay-1.5m-torch", file: "flashlight_gameplay_distance_1_5m.png", lighting: "flashlight", required: false },
  { id: "guard-torch", file: "flashlight_acoustic_guard_closeup.png", lighting: "flashlight", required: false },
  { id: "connector-torch", file: "flashlight_connector_cable_closeup.png", lighting: "flashlight", required: false },
  { id: "nameplate", file: "nameplate_closeup.png", lighting: "environment", required: false },
  { id: "orientation-acoustic", file: "orientation_acoustic_end.png", lighting: "environment", required: false },
  { id: "orientation-top", file: "orientation_top_three_quarter.png", lighting: "environment", required: false },
  { id: "orientation-connector", file: "orientation_connector_end.png", lighting: "environment", required: false },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBrowser() {
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) throw new Error(`No Chrome/Edge executable found. Checked: ${CHROME_CANDIDATES.join(", ")}`);
  return found;
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForJson(url, timeoutMs = 20000) {
  const started = Date.now();
  let lastError = "no response";
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}: ${lastError}`);
}

function createCdpClient(wsUrl) {
  const socket = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  const opened = new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener("error", (event) => reject(new Error(`CDP socket error: ${String(event?.message ?? event)}`)), { once: true });
  });

  socket.addEventListener("message", (event) => {
    let message;
    try {
      message = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message}`));
      else entry.resolve(message.result ?? {});
      return;
    }
    const handlers = listeners.get(message.method);
    if (handlers) for (const handler of handlers) handler(message.params ?? {});
  });

  return {
    opened,
    send(method, params = {}) {
      const id = nextId;
      nextId += 1;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject, method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    on(method, handler) {
      const handlers = listeners.get(method) ?? [];
      handlers.push(handler);
      listeners.set(method, handlers);
    },
    close() {
      try {
        socket.close();
      } catch {
        // already closed
      }
    },
  };
}

async function main() {
  if (!Number.isFinite(deviceScaleFactor) || deviceScaleFactor <= 0) {
    throw new Error(`Invalid device scale factor: ${String(deviceScaleFactor)}`);
  }
  const browserPath = findBrowser();
  const port = await getFreePort();
  const profileDir = await mkdtemp(path.join(os.tmpdir(), "vp-hydro-game-capture-"));
  const browserArgs = [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--hide-scrollbars",
    "--mute-audio",
    `--window-size=${CSS_VIEWPORT.width},${CSS_VIEWPORT.height}`,
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--disable-features=CalculateNativeWinOcclusion",
    "about:blank",
  ];
  const browser = spawn(browserPath, browserArgs, { stdio: ["ignore", "pipe", "pipe"] });
  let browserLog = "";
  browser.stdout.on("data", (chunk) => { browserLog += String(chunk); });
  browser.stderr.on("data", (chunk) => { browserLog += String(chunk); });

  let cdp = null;
  const consoleErrors = [];
  const consoleWarnings = [];
  const consoleInfo = [];

  try {
    await waitForJson(`http://127.0.0.1:${port}/json/version`, 25000);
    const targetResponse = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
    if (!targetResponse.ok) throw new Error(`Could not create Chrome page target: HTTP ${targetResponse.status}`);
    const target = await targetResponse.json();
    cdp = createCdpClient(target.webSocketDebuggerUrl);
    await cdp.opened;
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: CSS_VIEWPORT.width,
      height: CSS_VIEWPORT.height,
      deviceScaleFactor,
      mobile: false,
    });
    await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });

    cdp.on("Runtime.consoleAPICalled", (params) => {
      const text = (params.args ?? [])
        .map((arg) => arg.value ?? arg.description ?? arg.unserializableValue ?? arg.type ?? "")
        .join(" ");
      const entry = { type: params.type, text };
      if (params.type === "error" || params.type === "assert") consoleErrors.push(entry);
      else if (params.type === "warning") consoleWarnings.push(entry);
      else if (params.type === "log" || params.type === "info") consoleInfo.push(entry);
    });
    cdp.on("Runtime.exceptionThrown", (params) => {
      const description = params.exceptionDetails?.exception?.description
        ?? params.exceptionDetails?.text
        ?? "Uncaught exception";
      consoleErrors.push({ type: "exception", text: description });
    });
    cdp.on("Log.entryAdded", (params) => {
      const entry = params.entry ?? {};
      if (entry.level === "error") consoleErrors.push({ type: "log", text: entry.text ?? "" });
      else if (entry.level === "warning") consoleWarnings.push({ type: "log", text: entry.text ?? "" });
    });

    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Evaluation failed");
      }
      return result.result?.value;
    };

    const waitFor = async (label, probe, timeoutMs, intervalMs = 250) => {
      const started = Date.now();
      let last = null;
      while (Date.now() - started < timeoutMs) {
        try {
          last = await probe();
          if (last && typeof last === "object" ? last.ok : last) return last;
        } catch (error) {
          last = { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
        await sleep(intervalMs);
      }
      throw new Error(`Timed out waiting for ${label} after ${timeoutMs} ms. Last state: ${JSON.stringify(last)}`);
    };

    await cdp.send("Page.navigate", { url: `${ROUTE}?shot=env-hero&hud=0` });

    await waitFor(
      "hydrophone test page ready",
      async () => evaluate(`(() => {
        const canvas = document.querySelector("canvas");
        return {
          ok: Boolean(window.__hydrophoneTest?.ready) &&
              document.documentElement.dataset.hydrophoneReady === "1" &&
              document.documentElement.dataset.hydrophoneSettled === "1",
          ready: Boolean(window.__hydrophoneTest?.ready),
          dataset: { ...document.documentElement.dataset },
          canvas: canvas ? [canvas.width, canvas.height, canvas.clientWidth, canvas.clientHeight] : null,
          bodyText: (document.body?.innerText || "").slice(0, 180),
          testApi: Boolean(window.__hydrophoneTest),
          viewApi: Boolean(window.__hydrophoneTestView),
        };
      })()`),
      READY_TIMEOUT_MS,
      400,
    );

    // Let any late flashlight viewmodel / environment texture uploads finish.
    await sleep(900);

    const gpuInfo = await evaluate(`(() => {
      try {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
        if (!gl) return { available: false };
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          available: true,
          version: gl.getParameter(gl.VERSION),
          renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        };
      } catch (error) {
        return { available: false, error: String(error) };
      }
    })()`);

    await mkdir(OUT_DIR, { recursive: true });
    const prefix = wip ? "_wip_" : "";
    const shotsToRun = only ? SHOTS_TO_CAPTURE.filter((shot) => only.has(shot.id)) : SHOTS_TO_CAPTURE;
    if (shotsToRun.length === 0) throw new Error(`No shots matched --only=${onlyArg ?? ""}`);

    const capturedShots = [];
    for (const shot of shotsToRun) {
      await evaluate(`window.__hydrophoneTestView?.setShot(${JSON.stringify(shot.id)})`);
      await sleep(180);
      await waitFor(
        `shot ${shot.id} settled`,
        async () => evaluate(`(() => {
          const live = window.__hydrophoneTest?.getLiveState?.();
          const lamp = live?.lights?.find((light) => light.name === "test-bay-practical");
          return {
            ok: live?.shotId === ${JSON.stringify(shot.id)} &&
                live?.lighting === ${JSON.stringify(shot.lighting)} &&
                document.documentElement.dataset.hydrophoneSettled === "1" &&
                (${JSON.stringify(shot.lighting)} === "flashlight" ? (live?.flashlight?.intensity ?? 0) > 10 : (lamp?.intensity ?? 0) > 1),
            shotId: live?.shotId,
            lighting: live?.lighting,
            settled: document.documentElement.dataset.hydrophoneSettled,
            torch: live?.flashlight?.intensity,
            lamp: lamp?.intensity,
            camera: live?.camera?.position,
          };
        })()`),
        SHOT_TIMEOUT_MS,
        200,
      );
      await sleep(450);

      const screenshot = await cdp.send("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
        captureBeyondViewport: false,
      });
      const bytes = Buffer.from(screenshot.data, "base64");
      const outputPath = path.join(OUT_DIR, `${prefix}${shot.file}`);
      await writeFile(outputPath, bytes);

      const liveState = await evaluate(`window.__hydrophoneTest?.getLiveState?.()`);
      const viewport = await evaluate(`({ innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio })`);
      capturedShots.push({ ...shot, file: path.basename(outputPath), bytes: bytes.length, viewport, liveState });
      console.log(`captured ${shot.id} -> ${path.basename(outputPath)} (${bytes.length} bytes) camera=${JSON.stringify(liveState?.camera?.position)} lighting=${liveState?.lighting} torch=${liveState?.flashlight?.intensity}`);
    }

    const diagnostics = await evaluate(`window.__hydrophoneTest?.getDiagnostics?.() ?? window.__hydrophoneDiagnostics ?? null`);
    const renderer = await evaluate(`window.__hydrophoneTest?.getLiveState?.()?.renderer ?? null`);
    const framework = await evaluate(`window.__hydrophoneTest?.getLiveState?.()?.framework ?? null`);
    const preview = await evaluate(`({ title: document.title, href: location.href, userAgent: navigator.userAgent, visibility: document.visibilityState })`);

    const dedupe = (entries) => [...new Map(entries.map((entry) => [`${entry.type}|${entry.text}`, entry])).values()];
    const evidence = {
      generatedAt: new Date().toISOString(),
      route: ROUTE,
      captureMethod: "Headless Chrome via DevTools Protocol (Page.captureScreenshot)",
      browser: browserPath,
      viewport: { ...CSS_VIEWPORT, deviceScaleFactor, imagePixels: [Math.round(CSS_VIEWPORT.width * deviceScaleFactor), Math.round(CSS_VIEWPORT.height * deviceScaleFactor)] },
      page: preview,
      gpu: gpuInfo,
      runtimeChecks: diagnostics ? {
        pass: diagnostics.pass,
        passed: diagnostics.passed,
        total: diagnostics.total,
        checks: diagnostics.checks,
        counts: diagnostics.counts,
        dimensions: diagnostics.dimensions,
        notes: diagnostics.notes,
        renderer: diagnostics.renderer,
      } : null,
      diagnostics,
      renderer,
      framework,
      console: {
        errors: dedupe(consoleErrors),
        warnings: dedupe(consoleWarnings),
        notableLogs: dedupe(consoleInfo).filter((entry) => !/\[HMR\]|React DevTools|Fast Refresh/i.test(entry.text)),
      },
      shots: capturedShots,
    };
    const evidencePath = wip ? path.join(os.tmpdir(), "vp-hydro-game-wip-evidence.json") : EVIDENCE_PATH;
    await writeFile(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);

    console.log("--- summary ---");
    console.log(`runtime checks: ${diagnostics?.passed ?? "?"}/${diagnostics?.total ?? "?"} ${diagnostics?.pass ? "PASS" : "FAIL"}`);
    if (diagnostics && !diagnostics.pass) {
      for (const check of diagnostics.checks.filter((entry) => !entry.pass)) {
        console.log(`FAILED ${check.id}: ${check.detail}`);
      }
    }
    console.log(`console errors: ${consoleErrors.length}; console warnings (raw): ${consoleWarnings.length}; deduped warnings: ${dedupe(consoleWarnings).length}`);
    for (const warning of dedupe(consoleWarnings)) console.log(`WARN [${warning.type}] ${warning.text.split("\n").slice(0, 3).join(" | ")}`);
    for (const error of dedupe(consoleErrors)) console.log(`ERROR [${error.type}] ${error.text.split("\n").slice(0, 4).join(" | ")}`);
    console.log(`gpu: ${JSON.stringify(gpuInfo)}`);
    console.log(`evidence: ${evidencePath}`);
    if (consoleErrors.length > 0) process.exitCode = 2;
    if (diagnostics && !diagnostics.pass) process.exitCode = 3;
  } catch (error) {
    console.error(`CAPTURE FAILED: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    if (browserLog.trim()) console.error(`--- browser log (tail) ---\n${browserLog.trim().split("\n").slice(-20).join("\n")}`);
    console.error(`--- console errors ---\n${consoleErrors.map((entry) => `${entry.type}: ${entry.text}`).join("\n")}`);
    console.error(`--- console warnings ---\n${consoleWarnings.map((entry) => `${entry.type}: ${entry.text}`).join("\n")}`);
    process.exitCode = 1;
  } finally {
    cdp?.close();
    if (browser.pid) {
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/PID", String(browser.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        browser.kill("SIGTERM");
      }
    }
    await sleep(500);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        await rm(profileDir, { recursive: true, force: true });
        break;
      } catch {
        await sleep(400);
      }
    }
  }
}

await main();
