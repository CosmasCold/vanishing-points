import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

/** Continuous first-person traversal across the Archive, driven through the
 * shared camera controller. Records frame timing, frame luminance, draw calls
 * and linked program count at each sample so lighting discontinuities, shadow
 * popping and runtime shader compilation show up as data.
 *
 *   node scripts/performance/archive-lighting-traversal.mjs <outDir>
 */
const outDir = process.argv[2] || "artifacts/captures/archive-realism/archive-traversal";
const base = process.env.ARCHIVE_URL || "http://127.0.0.1:3000/";

const RUNS = [
  { id: "carrel-to-repository", from: [0.0, 1.75, 2.0], yaw: Math.PI, seconds: 9 },
  { id: "repository-across", from: [-2.6, 1.75, 7.4], yaw: Math.PI, seconds: 9 },
  { id: "corridor-east", from: [4.9, 1.75, 11.45], yaw: -Math.PI / 2, seconds: 12 },
  { id: "corridor-west", from: [-4.9, 1.75, 8.55], yaw: Math.PI / 2, seconds: 12 },
  { id: "carrel-perimeter", from: [2.6, 1.75, 4.9], yaw: Math.PI * 0.62, seconds: 7 },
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

const sample = `async () => {
  const gl = window.__archiveGl;
  const ctx = gl.getContext();
  const w = 64, h = 36;
  const buf = new Uint8Array(w * h * 4);
  // Downsampled read of the live drawing buffer, inside a frame.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
  let luma = 0;
  for (let i = 0; i < buf.length; i += 4) luma += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
  const c = window.__archiveCameraControls;
  const p = c?.getPosition?.();
  return {
    luma: +(luma / (w * h)).toFixed(2),
    x: p ? +p.x.toFixed(2) : null,
    z: p ? +p.z.toFixed(2) : null,
    programs: gl.info?.programs?.length ?? null,
    errors: window.__shotErrors?.slice(-2) ?? [],
  };
}`;

const walk = (run) => `async () => {
  const run = ${JSON.stringify(run)};
  const c = window.__archiveCameraControls;
  if (!c) return { error: "no camera controls" };
  if (window.__archiveFlashlight) window.dispatchEvent(new CustomEvent("archive:toggle-flashlight", { detail: { on: false } }));
  c.setKeys({ KeyW: false, ShiftLeft: false, KeyC: false });
  c.teleport(run.from[0], run.from[1], run.from[2], run.yaw, 0, 0);
  await new Promise(r => setTimeout(r, 900));
  const samples = [];
  const frames = [];
  let last = performance.now();
  let elapsed = 0;
  c.setKeys({ KeyW: true });
  for (let i = 0; i < run.seconds * 60; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    frames.push(now - last);
    last = now;
    elapsed += 1 / 60;
    if (i % 45 === 0) {
      const gl = window.__archiveGl;
      const ctx = gl.getContext();
      const w = gl.domElement.width, h = gl.domElement.height;
      const buf = new Uint8Array(w * h * 4);
      // Whole-frame read: a smaller readPixels is a crop of the buffer corner,
      // not a downscale, and reports the wrong scene luminance.
      ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
      let luma = 0;
      for (let k = 0; k < buf.length; k += 4) luma += 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2];
      const p = c.getPosition();
      samples.push({ t: +elapsed.toFixed(2), luma: +(luma / (w * h)).toFixed(1), x: +p.x.toFixed(2), z: +p.z.toFixed(2), calls: gl.info?.render?.calls ?? null });
    }
  }
  c.setKeys({ KeyW: false });
  const sorted = [...frames].sort((a, b) => a - b);
  const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
  const p = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  return {
    samples,
    fps: +(1000 / avg).toFixed(1),
    p95Ms: +p(0.95).toFixed(2),
    maxMs: +p(1).toFixed(2),
    programs: window.__archiveGl?.info?.programs?.length ?? null,
  };
}`;

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  await client.newPage(base);
  await new Promise((r) => setTimeout(r, 3000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 150 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__shotErrors = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__shotErrors.push(a.map(String).join(" ").slice(0, 200)); orig(...a); };
    window.__gameStore.getState().returnToArchive?.();
    return true;
  }`, 2));
  let ready = false;
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (parse(await client.evaluateScript(`async () => Boolean(window.__archiveReady)`, 2))) { ready = true; break; }
  }
  console.log("ready", ready);
  await new Promise((r) => setTimeout(r, 4000));
  const report = { runs: [], startPrograms: parse(await client.evaluateScript(`async () => window.__archiveGl?.info?.programs?.length ?? null`, 2)) };
  for (const run of RUNS) {
    const result = parse(await client.evaluateScript(walk(run), 2));
    if (result.error) { console.log(run.id, result.error); continue; }
    report.runs.push({ id: run.id, ...result });
    console.log(run.id, JSON.stringify({
      fps: result.fps, p95: result.p95Ms, max: result.maxMs, programs: result.programs,
      luma: result.samples.map((s) => s.luma).join(" "),
    }));
    parse(await client.takeScreenshot(join(outDir, `traverse-${run.id}.png`)));
  }
  report.errors = parse(await client.evaluateScript(`async () => window.__shotErrors?.slice(0, 10) ?? []`, 2));
  writeFileSync(join(outDir, "traversal-summary.json"), JSON.stringify(report, null, 2));
  console.log("errors", JSON.stringify(report.errors));
} finally {
  client.close();
}
