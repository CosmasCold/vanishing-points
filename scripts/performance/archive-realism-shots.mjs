import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

/** Deterministic Archive capture harness. Fixed viewport, fixed poses, fixed
 * exposure and flashlight state, native canvas resolution. Usage:
 *   node scripts/performance/archive-realism-shots.mjs <outDir> [label] */
const outDir = process.argv[2] || "artifacts/captures/archive-realism/archive-before";
const label = process.argv[3] || "shot";
const base = process.env.ARCHIVE_URL || "http://127.0.0.1:3000/";

const POSES = [
  { id: "carrel-window", pos: [-1.4, 1.75, 2.9], yaw: -Math.PI / 2, pitch: -0.02 },
  { id: "carrel-desk", pos: [0.2, 1.75, 1.3], yaw: Math.PI, pitch: -0.12 },
  { id: "carrel-desk-bookshelf", pos: [0.8, 1.55, 2.0], yaw: Math.PI * 0.72, pitch: -0.08 },
  { id: "carrel-desk-close", pos: [0.0, 1.28, 1.05], yaw: Math.PI, pitch: -0.38 },
  { id: "carrel-window-glass", pos: [0.0, 1.75, 2.35], yaw: 0, pitch: 0.02 },
  { id: "carrel-window-torch", pos: [0.0, 1.75, 2.35], yaw: 0, pitch: 0.02, torch: true },
  { id: "carrel-glass", pos: [0.7, 1.72, 3.85], yaw: -Math.PI / 2, pitch: -0.04 },
  { id: "carrel-wood", pos: [1.35, 1.35, 3.55], yaw: -Math.PI / 2 - 0.5, pitch: -0.22 },
  { id: "carrel-sconce", pos: [-0.6, 1.75, 4.3], yaw: Math.PI * 0.94, pitch: 0.06 },
  { id: "repository", pos: [0.0, 1.75, 8.6], yaw: Math.PI, pitch: -0.03 },
  { id: "repository-toward-carrel", pos: [0.0, 1.75, 8.8], yaw: 0, pitch: -0.03 },
  { id: "repository-doors", pos: [0.0, 1.75, 12.6], yaw: 0, pitch: -0.02 },
  { id: "corridor-east", pos: [5.2, 1.75, 11.45], yaw: -Math.PI / 2, pitch: -0.01 },
  { id: "corridor-west", pos: [-5.2, 1.75, 8.55], yaw: Math.PI / 2, pitch: -0.01 },
  { id: "corridor-panel-close", pos: [2.8, 1.55, 11.2], yaw: Math.PI / 2, pitch: -0.06 },
  { id: "panel-close", pos: [-1.55, 1.55, 4.2], yaw: Math.PI / 2, pitch: -0.04 },
  { id: "floor-close", pos: [0.0, 1.15, 3.2], yaw: Math.PI * 0.75, pitch: -0.72 },
  { id: "records-room", pos: [18.4, 1.75, -4.6], yaw: Math.PI, pitch: -0.02 },
  { id: "stairwell", pos: [22.4, 1.75, 20.6], yaw: Math.PI, pitch: 0.02 },
];

const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1280x720",
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const capture = (pose) => `async () => {
  const pose = ${JSON.stringify(pose)};
  const controls = window.__archiveCameraControls;
  if (!controls) return { error: "no camera controls" };
  if (window.__archiveFlashlight) window.dispatchEvent(new CustomEvent("archive:toggle-flashlight", { detail: { on: pose.torch === true } }));
  controls.teleport(pose.pos[0], pose.pos[1], pose.pos[2], pose.yaw, pose.pitch, 0);
  await new Promise(r => setTimeout(r, 1400));
  controls.teleport(pose.pos[0], pose.pos[1], pose.pos[2], pose.yaw, pose.pitch, 0);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  await new Promise(r => setTimeout(r, 260));
  const gl = window.__archiveGl;
  const scene = window.__archiveScene;
  // Read the drawing buffer inside a frame, after R3F has drawn. Headless page
  // screenshots do not composite this canvas and it has no preserveDrawingBuffer.
  const frame = await new Promise((resolve) => {
   setTimeout(() => resolve({ error: "capture timeout" }), 20000);
   requestAnimationFrame(() => {
    try {
    const gl = window.__archiveGl;
    const ctx = gl.getContext();
    const w = gl.domElement.width, h = gl.domElement.height;
    const buf = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
    const out = document.createElement("canvas"); out.width = w; out.height = h;
    const octx = out.getContext("2d");
    const img = octx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    octx.putImageData(img, 0, 0);
    let luma = 0;
    for (let i = 0; i < buf.length; i += 4) luma += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
    resolve({ png: out.toDataURL("image/png").split(",")[1], w, h, mean: +(luma / (w * h)).toFixed(1) });
    } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
   });
  });
  const { png, w, h, mean: meanLuma } = frame;
  let stats = null;
  try {
    const snap = window.__archiveGetPerfSnapshot?.();
    stats = snap ? { ...snap, ...(snap.stats ?? {}) } : null;
    if (stats) { delete stats.history; delete stats.frameTimes; }
  } catch {}
  const cam = controls.getCamera?.();
  const THREE = window.__archiveThree;
  const ray = {};
  if (cam && THREE) {
    const rc = new THREE.Raycaster();
    for (const [dx, dy, dz] of [[0,0,-1],[0,-1,0],[1,0,0],[-1,0,0]]) {
      const dir = new THREE.Vector3(dx,dy,dz).applyQuaternion(cam.quaternion).normalize();
      rc.set(cam.getWorldPosition(new THREE.Vector3()), dir);
      const hit = rc.intersectObjects(scene.children, true).find(h => h.object.isMesh);
      ray[dx + "," + dy + "," + dz] = hit ? { d: +hit.distance.toFixed(2), n: hit.object.name || hit.object.parent?.name || "?" } : null;
    }
  }
  const lights = [];
  scene?.traverse?.((o) => { if (o.isLight) lights.push({ t: o.type, i: +o.intensity.toFixed(3) }); });
  return {
    width: w,
    height: h,
    png,
    meanLuma,
    stats,
    lightCount: lights.length,
    camPos: cam ? cam.position.toArray().map(v => +v.toFixed(2)) : null,
    camRot: cam ? cam.rotation.toArray().slice(0,3).map(v => +v.toFixed(2)) : null,
    ray,
    lights: lights.slice(0, 60),
    programs: gl.info?.programs?.length ?? null,
  };
}`;

const measure = `async () => {
  // 120-frame average at the current pose; frame-time percentiles for spikes.
  const times = [];
  let last = performance.now();
  for (let i = 0; i < 120; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    times.push(now - last);
    last = now;
  }
  times.shift();
  const sorted = [...times].sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const p = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  return { fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(2), p95Ms: +p(0.95).toFixed(2), maxMs: +p(1).toFixed(2) };
}`;

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  parse(await client.newPage(base));
  await new Promise((r) => setTimeout(r, 3000));
  const entered = parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 150 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__shotErrors = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__shotErrors.push(a.map(String).join(" ").slice(0, 240)); orig(...a); };
    window.__gameStore?.getState?.().returnToArchive?.();
    return { ready: Boolean(window.__archiveReady) };
  }`, 2));
  // Poll from Node: a single long in-page wait exceeds the protocol timeout when
  // the first headless compile of the Archive route is slow.
  let ready = false;
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const state = parse(await client.evaluateScript(`async () => ({ ready: Boolean(window.__archiveReady), stage: window.__archiveLifecycle?.getSnapshot?.().stage })`, 2));
    if (state.ready) { ready = true; break; }
  }
  entered.ready = ready;
  entered.canvas = parse(await client.evaluateScript(`async () => (window.__archiveGl ? [window.__archiveGl.domElement.width, window.__archiveGl.domElement.height] : null)`, 2));
  console.log("enter", JSON.stringify(entered));
  await new Promise((r) => setTimeout(r, 5000));

  const summary = { label, viewport: entered.canvas, poses: [] };
  for (const pose of POSES) {
    let shot = parse(await client.evaluateScript(capture(pose), 2));
    // A frame that submitted almost nothing means the teleport raced a zone
    // transition; re-seat the pose rather than recording a blank image.
    for (let attempt = 0; attempt < 3 && !shot.error && (shot.tris ?? shot.stats?.triangles ?? 0) < 5000; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      shot = parse(await client.evaluateScript(capture(pose), 2));
    }
    if (shot.error) { console.log(pose.id, shot.error); continue; }
    if (!shot.png) { console.log(pose.id, "no png", JSON.stringify(shot).slice(0, 160)); continue; }
    const file = join(outDir, `${label}-${pose.id}.png`);
    writeFileSync(file, Buffer.from(shot.png, "base64"));
    const perf = parse(await client.evaluateScript(measure, 2));
    summary.poses.push({ id: pose.id, file, width: shot.width, height: shot.height, drawCalls: shot.stats?.calls ?? null, triangles: shot.stats?.triangles ?? null, fps: perf.fps, p95Ms: perf.p95Ms, maxMs: perf.maxMs, programs: shot.programs, camPos: shot.camPos, camRot: shot.camRot, ray: shot.ray, lightCount: shot.lightCount, lights: shot.lights });
    console.log(pose.id, JSON.stringify({ meanLuma: shot.meanLuma, tris: shot.stats?.triangles, fps: perf.fps }));
  }
  summary.errors = parse(await client.evaluateScript(`async () => window.__shotErrors?.slice(0, 8) ?? []`, 2));
  writeFileSync(join(outDir, `${label}-summary.json`), JSON.stringify(summary, null, 2));
  console.log("errors", JSON.stringify(summary.errors));
} finally {
  client.close();
}
