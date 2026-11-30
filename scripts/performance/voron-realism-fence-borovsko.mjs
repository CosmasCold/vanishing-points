import { writeFileSync } from "node:fs";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1280x720",
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(`async () => {
    window.__voronLog = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__voronLog.push("E:" + a.map(String).join(" ").slice(0, 300)); orig(...a); };
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 9000));

  const out = parse(await client.evaluateScript(`async () => {
    const layout = window.__voronForest.layout;
    // Longest fence line, sampled at its midpoint.
    let fence = layout.fences[0];
    for (const f of layout.fences) {
      const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      const best = Math.hypot(fence.x1 - fence.x0, fence.z1 - fence.z0);
      if (len > best) fence = f;
    }
    const mx = (fence.x0 + fence.x1) / 2;
    const mz = (fence.z0 + fence.z1) / 2;
    const dx = fence.x1 - fence.x0;
    const dz = fence.z1 - fence.z0;
    const len = Math.hypot(dx, dz);
    // Stand 4 m inside (towards the site centre) and look at the post base.
    const nx = -dz / len;
    const nz = dx / len;
    const sign = (0 - (mx + nx * 4)) * nx + (0 - (mz + nz * 4)) * nz > 0 ? 1 : -1;
    const cx = mx + nx * 4 * sign;
    const cz = mz + nz * 4 * sign;
    const yaw = Math.atan2(-(mx - cx), -(mz - cz));
    const scene = window.__voronScene;
    const flashlight = scene.userData.investigatorFlashlight;
    if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(true);
    if (flashlight) { flashlight.intensity = 1500; flashlight.distance = 170; flashlight.angle = 0.7; flashlight.penumbra = 0.95; }
    const h = window.__voronForest.terrainHeight(cx, cz);
    window.__voronCamera.teleport(cx, h + 1.7, cz, yaw, -0.42, h);
    await new Promise(r => setTimeout(r, 2400));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const gl = window.__voronGl;
    const source = gl.domElement;
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = Math.round((source.height / source.width) * 960);
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1],
      position: [cx, cz], fence: [fence.x0, fence.z0, fence.x1, fence.z1] };
  }`, 2));
  writeFileSync("logs/voron-realism-17-fence-base.jpg", Buffer.from(out.jpeg, "base64"));
  console.log("fence", JSON.stringify({ position: out.position, fence: out.fence }));

  // Borovsko regression: switch case and capture the shared canvas.
  const borovsko = parse(await client.evaluateScript(`async () => {
    window.__gameStore?.getState().setCase("case-03", "case-03-arrival");
    for (let i = 0; i < 200; i++) {
      const c = document.querySelector("canvas");
      if (c && c.width > 100) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 12000));
    const source = document.querySelector("canvas");
    let jpeg = null;
    if (source) {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = Math.round((source.height / source.width) * 960);
      canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
      jpeg = canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
    }
    return { jpeg, errors: (window.__voronLog || []).filter(l => l.startsWith("E:")).slice(0, 8),
      text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 200) };
  }`, 2));
  if (borovsko.jpeg) writeFileSync("logs/voron-realism-18-borovsko.jpg", Buffer.from(borovsko.jpeg, "base64"));
  console.log("borovsko", JSON.stringify({ hasFrame: Boolean(borovsko.jpeg), errors: borovsko.errors, text: borovsko.text }));
} finally {
  client.close();
}
