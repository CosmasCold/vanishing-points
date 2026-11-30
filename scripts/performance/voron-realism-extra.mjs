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

const capture = (shot) => `async () => {
  const shot = ${JSON.stringify(shot)};
  const scene = window.__voronScene;
  const flashlight = scene.userData.investigatorFlashlight;
  const saved = flashlight ? { intensity: flashlight.intensity, distance: flashlight.distance, angle: flashlight.angle, penumbra: flashlight.penumbra } : null;
  if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(true);
  if (flashlight) { flashlight.intensity = 1500; flashlight.distance = 170; flashlight.angle = 0.7; flashlight.penumbra = 0.95; }
  const h = window.__voronForest.terrainHeight(shot.x, shot.z);
  window.__voronCamera.teleport(shot.x, h + 1.7, shot.z, shot.yaw, shot.pitch, h);
  await new Promise(r => setTimeout(r, 2400));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const gl = window.__voronGl;
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = Math.round((source.height / source.width) * 960);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  if (flashlight && saved) { flashlight.intensity = saved.intensity; flashlight.distance = saved.distance; flashlight.angle = saved.angle; flashlight.penumbra = saved.penumbra; }
  return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1], stats: window.__voronCamera.stats() };
}`;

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

  // Stand outside a real building wall, facing its base.
  const spot = parse(await client.evaluateScript(`async () => {
    const layout = window.__voronForest.layout;
    const target = { x: -92, z: 60 };
    let best = null;
    for (const rect of layout.buildings) {
      const cx = (rect[0] + rect[2]) / 2;
      const cz = (rect[1] + rect[3]) / 2;
      const d = Math.hypot(cx - target.x, cz - target.z);
      if (!best || d < best.d) best = { d, cx, cz, rect };
    }
    return best;
  }`, 2));
  const rect = spot.rect;
  const x0 = Math.min(rect[0], rect[2]), x1 = Math.max(rect[0], rect[2]);
  const z0 = Math.min(rect[1], rect[3]), z1 = Math.max(rect[1], rect[3]);

  const shots = [
    { name: "14-building-base", x: (x0 + x1) / 2, z: z1 + 7.5, yaw: 0, pitch: -0.22 },
    { name: "15-building-corner", x: x0 - 5.5, z: z1 + 5.5, yaw: -0.75, pitch: -0.3 },
    { name: "16-fence-base", x: -208.5, z: 120, yaw: Math.PI / 2, pitch: -0.42 },
  ];
  for (const shot of shots) {
    const out = parse(await client.evaluateScript(capture(shot), 2));
    writeFileSync(`logs/voron-realism-${shot.name}.jpg`, Buffer.from(out.jpeg, "base64"));
    console.log(shot.name, JSON.stringify({ region: out.stats.region, programs: out.stats.programs }));
  }

  // Borovsko regression: switch cases, confirm the bridge still renders.
  const borovsko = parse(await client.evaluateScript(`async () => {
    window.__gameStore?.getState().setCase("case-03", "case-03-arrival");
    await new Promise(r => setTimeout(r, 14000));
    const gl = window.__voronGl;
    const source = gl.domElement;
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = Math.round((source.height / source.width) * 960);
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1],
      errors: (window.__voronLog || []).filter(l => l.startsWith("E:")).slice(0, 10),
      body: document.body.innerText.slice(0, 160) };
  }`, 2));
  if (borovsko.jpeg) writeFileSync("logs/voron-realism-17-borovsko.jpg", Buffer.from(borovsko.jpeg, "base64"));
  console.log("borovsko-switch", JSON.stringify({ errors: borovsko.errors, body: borovsko.body }));
} finally {
  client.close();
}
