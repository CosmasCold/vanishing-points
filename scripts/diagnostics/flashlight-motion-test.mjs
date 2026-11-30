import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=800x600", "--no-usage-statistics", "--no-performance-crux"]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const sample = (frames, keys) => `async () => {
  const flashlight = window.__voronScene.userData.investigatorFlashlight;
  const target = flashlight.target;
  const cam = window.__voronCamera.getActiveCamera ? window.__voronCamera.getActiveCamera() : null;
  const scene = window.__voronScene;
  let camera = null;
  scene.traverse(o => { if (!camera && o.isPerspectiveCamera) camera = o; });
  const dir = new (flashlight.position.constructor)();
  const tpos = new (flashlight.position.constructor)();
  const lpos = new (flashlight.position.constructor)();
  const q = [];
  const dirs = [];
  const camQ = camera.quaternion.clone();
  let camDev = 0;
  let steps = 0;
  const startSteps = window.__voronLocomotionSteps ? window.__voronLocomotionSteps() : null;
  const press = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code.replace("Key","").toLowerCase(), bubbles: true }));
  if (${JSON.stringify(keys)}.length) for (const code of ${JSON.stringify(keys)}) press(code, "keydown");
  for (let i = 0; i < ${frames}; i++) {
    await new Promise(r => requestAnimationFrame(r));
    flashlight.getWorldPosition(lpos);
    target.getWorldPosition(tpos);
    dir.copy(tpos).sub(lpos).normalize();
    dirs.push([dir.x, dir.y, dir.z]);
    camDev = Math.max(camDev, camera.quaternion.angleTo(camQ));
  }
  if (${JSON.stringify(keys)}.length) for (const code of ${JSON.stringify(keys)}) press(code, "keyup");
  return { dirs, camDevDeg: camDev * 180 / Math.PI };
}`;

function stats(dirs) {
  let mx = 0, my = 0, mz = 0;
  for (const d of dirs) { mx += d[0]; my += d[1]; mz += d[2]; }
  const n = dirs.length;
  mx /= n; my /= n; mz /= n;
  const len = Math.hypot(mx, my, mz) || 1;
  mx /= len; my /= len; mz /= len;
  let peak = 0, jump = 0, prev = null;
  for (const d of dirs) {
    const dot = Math.max(-1, Math.min(1, d[0] * mx + d[1] * my + d[2] * mz));
    peak = Math.max(peak, Math.acos(dot));
    if (prev) {
      const dot2 = Math.max(-1, Math.min(1, d[0] * prev[0] + d[1] * prev[1] + d[2] * prev[2]));
      jump = Math.max(jump, Math.acos(dot2));
    }
    prev = d;
  }
  return { peakDeg: +(peak * 180 / Math.PI).toFixed(3), maxStepDeg: +(jump * 180 / Math.PI).toFixed(3) };
}

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 14000));
  parse(await client.evaluateScript(`async () => {
    window.__setFlashlightEnabled?.(true);
    window.__voronCamera.teleport(0, 1.9, 100, 0, -0.05, 0);
    await new Promise(r => setTimeout(r, 1500));
    // Expose the shared telemetry so the harness can confirm real stride data.
    const mod = window.__voronLocomotionState;
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 1500));

  const idle = stats(parse(await client.evaluateScript(sample(180, []), 2)).dirs);
  console.log("idle", JSON.stringify(idle));

  const walk = parse(await client.evaluateScript(sample(200, ["KeyW"]), 2));
  console.log("walk", JSON.stringify(stats(walk.dirs)), "cameraTurnedDeg", walk.camDevDeg.toFixed(2));

  const toggle = parse(await client.evaluateScript(`async () => {
    const flashlight = window.__voronScene.userData.investigatorFlashlight;
    const target = flashlight.target;
    const scene = window.__voronScene;
    let camera = null;
    scene.traverse(o => { if (!camera && o.isPerspectiveCamera) camera = o; });
    const V = flashlight.position.constructor;
    const lpos = new V(), tpos = new V(), dir = new V(), fwd = new V();
    const readOffset = () => {
      flashlight.getWorldPosition(lpos); target.getWorldPosition(tpos);
      dir.copy(tpos).sub(lpos).normalize();
      camera.getWorldDirection(fwd);
      return Math.acos(Math.min(1, Math.max(-1, dir.dot(fwd)))) * 180 / Math.PI;
    };
    const before = readOffset();
    window.__setFlashlightEnabled?.(false);
    // Let the existing stow animation finish, then watch the controller alone.
    for (let i = 0; i < 120; i++) await new Promise(r => requestAnimationFrame(r));
    const stowed = readOffset();
    const samples = [];
    for (let i = 0; i < 90; i++) { await new Promise(r => requestAnimationFrame(r)); samples.push(readOffset()); }
    const settled = samples[samples.length - 1];
    let worstJump = 0;
    for (let i = 1; i < samples.length; i++) worstJump = Math.max(worstJump, Math.abs(samples[i] - samples[i - 1]));
    window.__setFlashlightEnabled?.(true);
    const after = [];
    for (let i = 0; i < 60; i++) { await new Promise(r => requestAnimationFrame(r)); after.push(readOffset()); }
    let onJump = 0;
    for (let i = 1; i < after.length; i++) onJump = Math.max(onJump, Math.abs(after[i] - after[i - 1]));
    return { offsetBeforeDeg: +before.toFixed(3), stowedOffsetDeg: +stowed.toFixed(3), settledDriftDeg: +Math.abs(settled - stowed).toFixed(4), maxStepOffDeg: +worstJump.toFixed(4), onJumpDeg: +onJump.toFixed(4) };
  }`, 2));
  console.log("toggle", JSON.stringify(toggle));
} finally {
  client.close();
}
