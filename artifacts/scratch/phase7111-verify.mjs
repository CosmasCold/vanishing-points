import { mkdirSync, writeFileSync } from "node:fs";
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const suffix = process.argv[2] ?? "?fieldDiagnostics&noStream";
const label = process.argv[3] ?? "body";
const outDir = "artifacts/captures/phase7.11.1";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const captureFn = `async () => {
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("webgl2") || canvas.getContext("webgl");
  const shot = await new Promise((resolve) => {
    setTimeout(() => resolve({ error: "frame timeout" }), 15000);
    requestAnimationFrame(() => {
      try {
        const w = canvas.width, h = canvas.height;
        const buf = new Uint8Array(w * h * 4);
        ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
        const out = document.createElement("canvas"); out.width = w; out.height = h;
        const octx = out.getContext("2d");
        const img = octx.createImageData(w, h);
        for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
        octx.putImageData(img, 0, 0);
        let luma = 0;
        for (let i = 0; i < buf.length; i += 4) luma += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
        resolve({ png: out.toDataURL("image/png").split(",")[1], w, h, meanLuma: +(luma / (w * h)).toFixed(2) });
      } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
    });
  });
  let draw = null;
  try {
    const gl = window.__wittenoom.renderer, sc = window.__wittenoom.scene, cam = window.__wittenoom.scene.children.find(o => o.type === "PerspectiveCamera") ?? null;
    if (gl && cam) { const auto = gl.info.autoReset; gl.info.autoReset = false; gl.info.reset(); gl.render(sc, cam); draw = { calls: gl.info.render.calls, triangles: gl.info.render.triangles, programs: gl.info.programs?.length ?? 0 }; gl.info.autoReset = auto; }
  } catch (e) { draw = { error: String(e).slice(0, 120) }; }
  const frames = [];
  let last = performance.now();
  for (let i = 0; i < 60; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.shift();
  const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
  const p = window.__vpTraversal?.player;
  const pose = window.__wittenoom?.stats?.() ?? null;
  return {
    ...shot,
    fps: +(1000 / avg).toFixed(1),
    draw,
    pose,
    player: p ? {
      state: p.state, crouched: p.crouched,
      speed: +Math.hypot(p.velocity.x, p.velocity.z).toFixed(2),
      yaw: +p.yaw.toFixed(2), pitch: +p.pitch.toFixed(2),
      frames: p.frames,
    } : null,
  };
}`;

const setKey = (code, down) => `async () => {
  window.dispatchEvent(new KeyboardEvent("${down ? "keydown" : "keyup"}", { code: "${code}", bubbles: true }));
  return true;
}`;

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  parse(await client.newPage(`http://127.0.0.1:3200/${suffix}`));
  await new Promise((r) => setTimeout(r, 4000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 300 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    return Boolean(window.__gameStore);
  }`, 2));
  const started = Date.now();
  parse(await client.evaluateScript(`async () => { window.__gameStore.getState().setCase("case-04", "case-04-arrival"); return true; }`, 2));

  let ready = false;
  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = parse(await client.evaluateScript(`async () => ({
      frames: window.__vpTraversal?.player?.frames ?? 0,
      body: Boolean(window.__vpPlayerBody),
    })`, 2));
    if (i % 20 === 0) console.log("wait", i, JSON.stringify(st));
    if (st.frames > 0) { ready = true; break; }
  }
  const loadMs = Date.now() - started;
  console.log("load", JSON.stringify({ ready, loadMs }));

  // Let the scene settle, then enable the flashlight so the arms are lit.
  await new Promise((r) => setTimeout(r, 4000));
  await client.evaluateScript(`async () => { window.__wittenoom?.pose(225, -220, Math.PI / 2, 0); return true; }`, 2);
  await new Promise((r) => setTimeout(r, 1500));
  await new Promise((r) => setTimeout(r, 1500));

  const results = [];
  const shots = [
    { id: "idle", setup: [] },
    { id: "walk", setup: [["KeyW", true]], hold: 2200, teardown: [["KeyW", false]] },
    { id: "run", setup: [["KeyW", true], ["ShiftLeft", true]], hold: 2400, teardown: [["KeyW", false], ["ShiftLeft", false]] },
    { id: "crouch-idle", setup: [["KeyC", true]], hold: 1200, teardown: [["KeyC", false]] },
    { id: "crouch-walk", setup: [["KeyW", true]], hold: 2000, teardown: [["KeyW", false]] },
    { id: "turn", setup: [["KeyC", true]], hold: 900, teardown: [["KeyC", false]], pose: true },
    { id: "return-idle", setup: [], hold: 2400 },
  ];

  for (const shot of shots) {
    for (const [code, down] of shot.setup) parse(await client.evaluateScript(setKey(code, down), 2));
    if (shot.pose) {
      parse(await client.evaluateScript(`async () => {
        const w = window.__wittenoom;
        const p = window.__vpTraversal?.player;
        if (w && p) w.pose(p.pose.x + 1.5, p.pose.z + 1.5, p.yaw + 1.2, 0);
        return true;
      }`, 2));
    }
    await new Promise((r) => setTimeout(r, shot.hold ?? 1200));
    const cap = parse(await client.evaluateScript(captureFn, 2));
    if (cap.png) { writeFileSync(`${outDir}/${label}-${shot.id}.png`, Buffer.from(cap.png, "base64")); delete cap.png; }
    console.log(shot.id, JSON.stringify(cap));
    results.push({ id: shot.id, ...cap });
    for (const [code, down] of shot.teardown ?? []) parse(await client.evaluateScript(setKey(code, down), 2));
    await new Promise((r) => setTimeout(r, 900));
  }

  // Cleanup: leave Wittenoom and confirm the rig detached from the camera.
  const cleanup = parse(await client.evaluateScript(`async () => {
    const before = { attached: Boolean(window.__vpPlayerBody), cameraParent: window.__vpPlayerBody?.rig?.parent?.parent?.type ?? null };
    window.__gameStore.getState().setCase("case-01", "case-01-arrival");
    await new Promise(r => setTimeout(r, 2500));
    return { before, after: { exposed: Boolean(window.__vpPlayerBody) } };
  }`, 2));
  console.log("cleanup", JSON.stringify(cleanup));
  writeFileSync(`${outDir}/${label}-summary.json`, JSON.stringify({ loadMs, ready, results, cleanup }, null, 2));
} finally {
  client.close();
}
