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
  scene.environmentIntensity = shot.ambient ?? 0;
  const flashlight = scene.userData.investigatorFlashlight;
  const saved = flashlight ? { intensity: flashlight.intensity, distance: flashlight.distance, angle: flashlight.angle, penumbra: flashlight.penumbra } : null;
  if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(shot.torch !== false);
  if (flashlight && shot.torchBright) {
    flashlight.intensity = 1300; flashlight.distance = 150; flashlight.angle = 0.8; flashlight.penumbra = 0.95;
  }
  if (shot.mode === "photo") {
    window.__voronCamera.photo(shot.position, shot.target, shot.fov ?? 50);
  } else {
    const h = window.__voronForest.terrainHeight(shot.x, shot.z);
    window.__voronCamera.teleport(shot.x, h + (shot.eye ?? 1.7), shot.z, shot.yaw, shot.pitch ?? 0, h);
  }
  await new Promise(r => setTimeout(r, 2600));
  if (shot.mode === "photo") window.__voronCamera.photo(shot.position, shot.target, shot.fov ?? 50);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const gl = window.__voronGl;
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = Math.round((source.height / source.width) * 960);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  if (flashlight && saved) { flashlight.intensity = saved.intensity; flashlight.distance = saved.distance; flashlight.angle = saved.angle; flashlight.penumbra = saved.penumbra; }
  scene.environmentIntensity = 0;
  return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1],
    stats: window.__voronCamera.stats(), perf: window.__voronGetPerfSnapshot?.() ?? null,
    grass: window.__voronDryGrass ? { blades: window.__voronDryGrass.blades, interior: window.__voronDryGrass.interior, exterior: window.__voronDryGrass.exterior, chunks: window.__voronDryGrass.chunks, triangles: window.__voronDryGrass.triangles } : null };
}`;

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(`async () => {
    window.__voronLog = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__voronLog.push("E:" + a.map(String).join(" ").slice(0, 400)); orig(...a); };
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 14000));

  const shots = [
    { name: "g01-wide-interior", mode: "teleport", x: 3, z: 60, yaw: -1.5, pitch: 0.06, torch: false, ambient: 38 },
    { name: "g01b-wide-radar-field", mode: "teleport", x: 150, z: -95, yaw: 0.6, pitch: 0.03, torch: false, ambient: 38 },
    { name: "g02-roadside", mode: "teleport", x: 6.2, z: 150, yaw: 0.35, pitch: -0.3, torch: true, torchBright: true },
    { name: "g03-building-overgrown", mode: "teleport", x: -87, z: 76, yaw: -2.4, pitch: -0.3, torch: true, torchBright: true },
    { name: "g04-radar-foundations", mode: "teleport", x: -30, z: -150, yaw: 0.2, pitch: -0.14, torch: true, torchBright: true },
    { name: "g05-interior-fence", mode: "teleport", x: 40, z: -190, yaw: 0, pitch: -0.15, torch: true, torchBright: true },
    { name: "g06-exterior-fence", mode: "teleport", x: 40, z: 238, yaw: 0, pitch: -0.2, torch: true, torchBright: true },
    { name: "g07-transition", mode: "teleport", x: 60, z: 244, yaw: 0.1, pitch: -0.3, torch: false, ambient: 34 },
    { name: "g08-closeup", mode: "teleport", x: -60, z: 41.5, yaw: 0.75, pitch: -0.5, eye: 0.95, torch: true, torchBright: true },
    { name: "g09-roadside-shoulder", mode: "teleport", x: -6.2, z: 140, yaw: -0.12, pitch: -0.26, torch: true, torchBright: true },
  ];

  for (const shot of shots) {
    const out = parse(await client.evaluateScript(capture(shot), 2));
    writeFileSync(`logs/voron-${shot.name}.jpg`, Buffer.from(out.jpeg, "base64"));
    console.log(shot.name, JSON.stringify({ perf: out.perf && { draws: out.perf.drawCalls, tris: out.perf.triangles, programs: out.perf.programs, ms: out.perf.medianMs }, grass: out.grass }));
  }

  const log = parse(await client.evaluateScript(`async () => ({
    errors: (window.__voronLog || []).filter(l => l.startsWith("E:")).slice(0, 10),
    programs: window.__voronGl?.info.programs?.length ?? -1,
  })`, 2));
  console.log("log", JSON.stringify(log));
} finally {
  client.close();
}
