// Shared refractive rain system verification: camera lens, tablet display and
// physical tablet body in St Elmo (case-01) and St Kilda (case-15), tablet
// brightness, and St Kilda fog removal.
// Usage: start `npm run dev` first, then
//   node scripts/verification/st-kilda-screen-tablet-rain-browser.mjs
// Output: artifacts/captures/verification/case15-shared-refractive-rain/
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case15-shared-refractive-rain",
);
mkdirSync(OUT_DIR, { recursive: true });

const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const payloadText = (res) =>
  (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pageId = null;
const results = {
  shots: {},
  rain: {},
  tablet: {},
  fog: {},
  memory: {},
  consoleErrors: "",
};

async function evaluate(fn, label = "eval") {
  const source = String(fn).trim().replace(/\)\s*\(\s*\)$/, ")");
  const res = await client.callTool("evaluate_script", {
    function: source,
    pageId,
    waitForStableDom: false,
  });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 900)}`);
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    if (start === -1) return body.trim();
    try {
      return JSON.parse(body.slice(start));
    } catch {
      return body.trim();
    }
  }
}

async function waitFor(expr, timeoutMs = 60000, interval = 400) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const v = await evaluate(`(() => (${expr}))()`, "waitFor");
      if (v) return v;
    } catch {
      /* transient evaluation during scene swap */
    }
    await sleep(interval);
  }
  return null;
}

async function shot(name) {
  const filePath = resolve(OUT_DIR, `${name}.png`);
  const res = await client.takeScreenshot(filePath, pageId);
  if (res?.isError) throw new Error(`screenshot ${name}: ${payloadText(res).slice(0, 400)}`);
  results.shots[name] = filePath;
  console.log(`SHOT  ${name}`);
}

async function mem(label) {
  const m = await evaluate(
    `(() => {
      const e = performance.memory ?? null;
      const s = window.__stKilda?.stats?.() ?? null;
      const gl = window.__sharedComposer ? null : null;
      return {
        usedJSHeapMB: e ? +(e.usedJSHeapSize / 1048576).toFixed(1) : null,
        totalJSHeapMB: e ? +(e.totalJSHeapSize / 1048576).toFixed(1) : null,
        stKildaStats: s ? { geometries: s.geometries, textures: s.textures, triangles: s.triangles } : null,
        rendererInfo: window.__stKilda?.scene ? null : null,
      };
    })()`,
    `mem-${label}`,
  );
  results.memory[label] = m;
  console.log(`MEM ${label}`, JSON.stringify(m));
}

const KEY_M = `(() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true }));
  window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyM", key: "m", bubbles: true }));
  return true;
})()`;

async function setFlashlight(on) {
  await evaluate(
    `(() => {
      if (Boolean(window.__stElmoFlashlightOn) === ${on ? "true" : "false"}) return true;
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF", key: "f", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyF", key: "f", bubbles: true }));
      return true;
    })()`,
    "flashlight",
  );
  await sleep(500);
  return evaluate(`(() => Boolean(window.__stElmoFlashlightOn))()`, "flashlight-state");
}

async function openTablet() {
  await evaluate(
    `(() => { window.__vpInputManager?.setContext("EXPLORATION"); return true; })()`,
    "tablet-open-context",
  );
  await evaluate(KEY_M, "tablet-open-key");
  const opened = await waitFor(
    `!!window.__tabletPresenter && window.__tabletPresenter().phase === "open"`,
    15000,
  );
  if (!opened) throw new Error("tablet did not open");
  await waitFor(
    `window.__tabletPresenter().droplets && window.__tabletPresenter().droplets.exposure > 0.45`,
    14000,
  );
  await sleep(900);
}

async function closeTablet() {
  await evaluate(KEY_M, "tablet-close-key");
  const closed = await waitFor(`!window.__tabletPresenter`, 10000);
  if (!closed) throw new Error("tablet did not close");
  await sleep(800);
}

const tabletState = () =>
  evaluate(
    `(() => {
      const p = window.__tabletPresenter ? window.__tabletPresenter() : null;
      return p ? {
        phase: p.phase,
        droplets: p.droplets,
        tilt: p.tilt,
        screen: p.screen,
        displayApp: p.display?.app,
      } : null;
    })()`,
    "tablet-state",
  );

const rainState = () =>
  evaluate(
    `(() => {
      const r = window.__cameraRainDroplets ?? null;
      if (!r) return null;
      return {
        system: r.system, exposure: r.exposure, wetLens: r.wetLens,
        intensity: r.intensity, refraction: r.refraction, speed: r.speed,
        debugMode: r.debugMode, gravity: r.gravity,
      };
    })()`,
    "rain-state",
  );

async function setCameraDebug(mode) {
  await evaluate(`(() => { window.__cameraRainDroplets?.setDebugMode?.(${mode}); return true; })()`, "cam-debug");
  await sleep(350);
}

try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  const booted = await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000);
  console.log("booted", Boolean(booted));
  await mem("boot");

  await evaluate(
    `(() => {
      window.__vpAdapterScene = null;
      window.addEventListener("vp:scene-ready", (event) => {
        if (event.detail?.sceneKey) window.__vpAdapterScene = event.detail.sceneKey;
      });
      return true;
    })()`,
    "scene-listener",
  );

  // ============================================================ St Kilda
  await evaluate(
    `(() => { window.__gameStore.getState().setCase("case-15", "case-15-arrival"); return true; })()`,
    "load-case15",
  );
  const skReady = await waitFor(
    `!!window.__stKilda?.getPose && window.__vpAdapterScene === "case-15-arrival" && !!window.__cameraRainDroplets`,
    120000,
  );
  console.log("st kilda ready", Boolean(skReady));
  await sleep(2500);
  await mem("st_kilda_first");

  const skPose = async (x, z, yaw, pitch = 0) => {
    await evaluate(
      `(() => { window.__vpInputManager?.setContext("EXPLORATION"); window.__stKilda.pose(${x}, ${z}, ${yaw}, ${pitch}); return true; })()`,
      "sk-pose",
    );
    await sleep(700);
  };

  results.fog.stKilda = await evaluate(
    `(() => {
      const scene = window.__stKilda?.scene;
      let fogLike = 0;
      let fogUniforms = 0;
      const names = [];
      scene?.traverse?.((o) => {
        if (/fog|mist/i.test(o.name || "")) { fogLike++; if (names.length < 12) names.push(o.name); }
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          if (m?.uniforms?.uFogDensity || m?.uniforms?.uFogColor) fogUniforms++;
        }
      });
      return {
        sceneFog: scene?.fog ? { type: scene.fog.type, density: scene.fog.density, color: scene.fog.color?.getHexString?.() } : null,
        fogNamedObjects: fogLike,
        fogNamedSample: names,
        materialsWithFogUniforms: fogUniforms,
      };
    })()`,
    "st-kilda-fog-audit",
  );
  console.log("FOG STKILDA", JSON.stringify(results.fog.stKilda));

  // --- St Kilda camera lens rain, flashlight on for a readable night view.
  await setFlashlight(true);
  await skPose(-20, 0, -Math.PI / 2, -0.06);
  await sleep(6500);
  results.rain.stKilda = await rainState();
  console.log("RAIN STKILDA", JSON.stringify(results.rain.stKilda));
  await shot("02-camera-st-kilda-heavy-rain");
  await shot("_cam-kilda-micro");

  await setCameraDebug(1);
  await shot("_debug-camera-normals-trail-st-kilda");
  await setCameraDebug(2);
  await shot("_debug-camera-layers-st-kilda");
  await setCameraDebug(0);

  // Micro-droplet / runner frames at a different animation time.
  await sleep(2600);
  await shot("_cam-kilda-runners");

  // Camera turning influences runoff gravity direction (inertial lag).
  const gravityTurn = await evaluate(
    `(() => new Promise((resolve) => {
      const before = window.__cameraRainDroplets?.gravity ? [...window.__cameraRainDroplets.gravity] : null;
      let yaw = -Math.PI / 2;
      const timer = setInterval(() => {
        yaw += 0.035;
        window.__stKilda.pose(-20, 0, yaw, -0.06);
      }, 30);
      setTimeout(() => {
        const during = window.__cameraRainDroplets?.gravity ? [...window.__cameraRainDroplets.gravity] : null;
        clearInterval(timer);
        resolve({ before, during });
      }, 1400);
    }))`,
    "turn-gravity",
  );
  results.rain.turnGravity = gravityTurn;
  console.log("TURN GRAVITY", JSON.stringify(gravityTurn));
  await shot("_cam-kilda-turn");
  await skPose(-20, 0, -Math.PI / 2, -0.06);

  // Sheltered / indoor clearing (inside a village house pad).
  const shelter = await evaluate(
    `(() => {
      const pads = window.__stKilda?.pads ?? [];
      const pad = pads.find((p) => String(p.id).startsWith("house")) ?? pads[0];
      if (!pad) return null;
      window.__stKilda.pose(pad.x, pad.z, -Math.PI / 2, -0.04);
      return { id: pad.id, x: pad.x, z: pad.z, datum: pad.datum };
    })()`,
    "sk-shelter",
  );
  results.rain.shelterPose = shelter;
  const shelterSamples = [];
  for (let i = 0; i < 9; i++) {
    await sleep(1000);
    const st = await rainState();
    shelterSamples.push({ t: i + 1, dry: st?.exposure ?? null, wetLens: st?.wetLens ?? null });
    if (i === 1) await shot("_cam-kilda-shelter-2s");
  }
  results.rain.shelteredClearing = shelterSamples;
  console.log("SHELTER CLEARING", JSON.stringify(shelterSamples));
  await shot("_cam-kilda-shelter-9s");
  await skPose(-20, 0, -Math.PI / 2, -0.04);
  await sleep(3500);

  // --- St Kilda tablet raised: display + full body rain.
  await openTablet();
  results.tablet.stKilda = await tabletState();
  console.log("TABLET STKILDA", JSON.stringify(results.tablet.stKilda));
  await shot("12-tablet-st-kilda-raised");
  const camDuringTablet = await rainState();
  results.rain.duringTabletStKilda = camDuringTablet;
  console.log("CAMERA DURING TABLET", JSON.stringify(camDuringTablet));

  await evaluate(`(() => { window.__tabletPresenter()?.setDebugMode?.(1); return true; })()`, "tablet-debug");
  await sleep(450);
  await shot("_debug-tablet-normals-trail-st-kilda");
  await evaluate(`(() => { window.__tabletPresenter()?.setDebugMode?.(2); return true; })()`, "tablet-debug");
  await sleep(450);
  await shot("_debug-tablet-layers-st-kilda");
  await evaluate(`(() => { window.__tabletPresenter()?.setDebugMode?.(0); return true; })()`, "tablet-debug");
  await sleep(450);

  // Orientation change: gravity local vector follows the tilted tablet.
  const beforeTilt = await tabletState();
  await evaluate(
    `(() => { window.__tabletPresenter.setTilt(-0.38, 0.12, -0.22); return true; })()`,
    "tilt-up",
  );
  await sleep(2200);
  const tilted = await tabletState();
  results.tablet.tiltStKilda = {
    beforeGravity: beforeTilt?.droplets?.gravityLocal ?? null,
    afterGravity: tilted?.droplets?.gravityLocal ?? null,
    beforeExposure: beforeTilt?.droplets?.exposure ?? null,
    afterExposure: tilted?.droplets?.exposure ?? null,
  };
  console.log("TILT STKILDA", JSON.stringify(results.tablet.tiltStKilda));
  await shot("15-tablet-orientation-changed");
  await shot("21-tablet-side-view");

  // Sheltered clearing while the tablet stays raised.
  const tabletClearing = [];
  await evaluate(
    `(() => {
      const pads = window.__stKilda?.pads ?? [];
      const pad = pads.find((p) => String(p.id).startsWith("house")) ?? pads[0];
      window.__stKilda.pose(pad.x, pad.z, -Math.PI / 2, -0.04);
      return true;
    })()`,
    "tablet-shelter-pose",
  );
  for (let i = 0; i < 10; i++) {
    await sleep(1000);
    const st = await tabletState();
    tabletClearing.push({ t: i + 1, exposure: st?.droplets?.exposure ?? null });
    if (i === 2) await shot("_tablet-shelter-3s");
  }
  results.tablet.shelteredClearing = tabletClearing;
  console.log("TABLET CLEARING", JSON.stringify(tabletClearing));
  await shot("_tablet-shelter-10s");

  await evaluate(`(() => { window.__tabletPresenter.setTilt(0, 0, 0); return true; })()`, "tilt-reset");
  await closeTablet();

  // St Kilda lowered: presenter gone, camera rain restored.
  results.tablet.lowered = await evaluate(
    `(() => ({ presenterPresent: !!window.__tabletPresenter, overlayFlag: !!window.__tabletOverlayOpen }))()`,
    "tablet-lowered",
  );
  console.log("LOWERED", JSON.stringify(results.tablet.lowered));
  await skPose(-20, 0, -Math.PI / 2, -0.04);
  await sleep(2200);
  await shot("16-tablet-lowered");
  await mem("st_kilda_after_journey");

  // ============================================================ St Elmo
  await evaluate(
    `(() => { window.__gameStore.getState().setCase("case-01", "case-01-arrival"); return true; })()`,
    "load-case01",
  );
  const elmoReady = await waitFor(
    `!!window.__stElmoCameraControls && window.__vpAdapterScene === "case-01-arrival" && !!window.__cameraRainDroplets`,
    150000,
  );
  console.log("st elmo ready", Boolean(elmoReady));
  await sleep(6000);
  await mem("st_elmo");

  results.fog.stElmo = await evaluate(
    `(() => {
      const scene = window.__stElmoScene;
      const fog = scene?.fog;
      return fog ? { type: fog.type, density: fog.density, color: fog.color?.getHexString?.() } : null;
    })()`,
    "st-elmo-fog-audit",
  );
  console.log("FOG STELMO", JSON.stringify(results.fog.stElmo));

  await setFlashlight(true);
  const spawn = await evaluate(
    `(() => {
      const c = window.__stElmoCameraControls;
      const p = c?.getCameraPosition ? c.getCameraPosition() : null;
      return p ? { x: p.x, y: p.y, z: p.z } : null;
    })()`,
    "elmo-spawn",
  );
  results.rain.stElmoSpawn = spawn;
  const ex = spawn?.x ?? 0;
  const ey = spawn?.y ?? 2;
  const ez = spawn?.z ?? 0;
  await evaluate(
    `(() => { window.__stElmoCameraControls.teleport(${ex}, ${ey}, ${ez}, Math.PI, 0.06); return true; })()`,
    "st-elmo-pose",
  );
  await sleep(7000);
  results.rain.stElmo = await rainState();
  console.log("RAIN STELMO", JSON.stringify(results.rain.stElmo));
  await shot("01-camera-st-elmo-heavy-rain");
  await shot("_cam-elmo-micro");

  await setCameraDebug(1);
  await shot("_debug-camera-normals-trail-st-elmo");
  await setCameraDebug(2);
  await shot("_debug-camera-layers-st-elmo");
  await setCameraDebug(0);
  await sleep(2600);
  await shot("_cam-elmo-runners");

  // Camera turning in St Elmo.
  const elmoTurn = await evaluate(
    `(() => new Promise((resolve) => {
      const before = window.__cameraRainDroplets?.gravity ? [...window.__cameraRainDroplets.gravity] : null;
      let yaw = Math.PI;
      const timer = setInterval(() => {
        yaw += 0.035;
        window.__stElmoCameraControls.teleport(${ex}, ${ey}, ${ez}, yaw, 0.06);
      }, 30);
      setTimeout(() => {
        const during = window.__cameraRainDroplets?.gravity ? [...window.__cameraRainDroplets.gravity] : null;
        clearInterval(timer);
        resolve({ before, during });
      }, 1400);
    }))`,
    "elmo-turn-gravity",
  );
  results.rain.turnGravityElmo = elmoTurn;
  console.log("TURN GRAVITY ELMO", JSON.stringify(elmoTurn));
  await shot("_cam-elmo-turn");
  await evaluate(
    `(() => { window.__stElmoCameraControls.teleport(${ex}, ${ey}, ${ez}, Math.PI, 0.06); return true; })()`,
    "st-elmo-pose-back",
  );

  // St Elmo interior clearing via existing interior flag.
  await evaluate(`(() => { window.__stElmoIsInterior = true; return true; })()`, "elmo-interior");
  const elmoClearing = [];
  for (let i = 0; i < 9; i++) {
    await sleep(1000);
    const st = await rainState();
    elmoClearing.push({ t: i + 1, dry: st?.exposure ?? null });
    if (i === 1) await shot("_cam-elmo-interior-2s");
  }
  results.rain.stElmoInteriorClearing = elmoClearing;
  console.log("ELMO INTERIOR CLEARING", JSON.stringify(elmoClearing));
  await shot("_cam-elmo-interior-9s");
  await sleep(2500);
  await evaluate(`(() => { window.__stElmoIsInterior = false; return true; })()`, "elmo-exterior");
  await sleep(5500);

  // St Elmo tablet raised.
  await openTablet();
  results.tablet.stElmo = await tabletState();
  console.log("TABLET STELMO", JSON.stringify(results.tablet.stElmo));
  results.rain.duringTabletStElmo = await rainState();
  await shot("11-tablet-st-elmo-raised");

  await evaluate(
    `(() => { window.__tabletPresenter.setTilt(-0.38, 0.12, -0.22); return true; })()`,
    "tilt-up",
  );
  await sleep(2200);
  results.tablet.tiltStElmo = await tabletState();
  await shot("_tablet-st-elmo-tilted");
  await evaluate(`(() => { window.__tabletPresenter.setTilt(0, 0, 0); return true; })()`, "tilt-reset");
  await closeTablet();

  // St Elmo fog / weather comparison view (unchanged scene).
  await sleep(1000);
  await shot("_regression-st-elmo-fog-weather");

  // ============================================================ Archive
  await evaluate(
    `(() => { const s = window.__gameStore.getState(); s.clearCase(); s.setPhase("archive"); return true; })()`,
    "load-archive",
  );
  const archiveReady = await waitFor(
    `window.__gameStore.getState().session.phase === "archive" && !!window.__archiveCameraControls && window.__archiveReady !== false`,
    120000,
  );
  console.log("archive ready", Boolean(archiveReady));
  await waitFor(`window.__archiveReady === true`, 60000).catch(() => null);
  await sleep(4500);
  await mem("archive");
  await shot("_regression-archive");

  await openTablet();
  results.tablet.archive = await tabletState();
  console.log("TABLET ARCHIVE", JSON.stringify(results.tablet.archive));
  await shot("_archive-tablet-no-rain");
  await closeTablet();

  // Repeated case entry/exit: re-enter St Kilda and check resources.
  await evaluate(
    `(() => { window.__gameStore.getState().setCase("case-15", "case-15-arrival"); return true; })()`,
    "reload-case15",
  );
  const skSecond = await waitFor(
    `window.__vpAdapterScene === "case-15-arrival" && !!window.__stKilda?.stats && !!window.__cameraRainDroplets`,
    120000,
  );
  console.log("st kilda second entry", Boolean(skSecond));
  await sleep(4000);
  await mem("st_kilda_second_entry");

  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  const logText = payloadText(logs);
  results.consoleErrors = logText.slice(0, 6000);
  console.log("CONSOLE ERRORS:", logText.slice(0, 3000) || "(none)");
} catch (err) {
  results.error = err?.message ?? String(err);
  console.error("ERROR", results.error);
} finally {
  writeFileSync(resolve(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));
  client.close();
  process.exit(results.error ? 1 : 0);
}
