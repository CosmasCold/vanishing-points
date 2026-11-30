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

const setupLogging = `async () => {
  if (!window.__voronLog) {
    window.__voronLog = [];
    const origError = console.error.bind(console);
    const origWarn = console.warn.bind(console);
    console.error = (...args) => { window.__voronLog.push("E:" + args.map(String).join(" ").slice(0, 400)); origError(...args); };
    console.warn = (...args) => { window.__voronLog.push("W:" + args.map(String).join(" ").slice(0, 400)); origWarn(...args); };
    window.addEventListener("error", (e) => window.__voronLog.push("ERR:" + String(e.message).slice(0, 300)));
  }
  return true;
}`;

const capture = (shot) => `async () => {
  const shot = ${JSON.stringify(shot)};
  const scene = window.__voronScene;
  scene.environmentIntensity = 0;
  const flashlight = scene.userData.investigatorFlashlight;
  const saved = flashlight ? { intensity: flashlight.intensity, distance: flashlight.distance, angle: flashlight.angle, penumbra: flashlight.penumbra } : null;
  if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(shot.torch !== false);
  // Diagnostics: widen the torch so inspection shots are readable. Gameplay
  // brightness is untouched between captures.
  if (flashlight && shot.torchBright) {
    flashlight.intensity = 1400;
    flashlight.distance = 160;
    flashlight.angle = 0.72;
    flashlight.penumbra = 0.95;
  }
  let diagLamp = null;
  if (shot.mode === "photo" && flashlight) {
    diagLamp = flashlight.clone();
    diagLamp.intensity = 1600;
    diagLamp.distance = 90;
    diagLamp.angle = 0.9;
    diagLamp.penumbra = 1;
    diagLamp.castShadow = false;
    diagLamp.position.set(shot.position[0], shot.position[1] + 2.5, shot.position[2]);
    const target = flashlight.target.clone();
    target.position.set(shot.target[0], shot.target[1], shot.target[2]);
    scene.add(target);
    diagLamp.target = target;
    scene.add(diagLamp);
  }

  if (shot.mode === "photo") {
    window.__voronCamera.photo(shot.position, shot.target, shot.fov ?? 50);
  } else {
    const h = window.__voronForest.terrainHeight(shot.x, shot.z);
    window.__voronCamera.teleport(shot.x, h + (shot.eye ?? 1.7), shot.z, shot.yaw, shot.pitch ?? 0, h);
  }
  await new Promise(r => setTimeout(r, shot.breath ? 300 : 2200));
  if (shot.breath && window.__triggerColdBreath) {
    window.__triggerColdBreath();
    await new Promise(r => setTimeout(r, 650));
  }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const gl = window.__voronGl;
  if (shot.mode === "photo") window.__voronCamera.photo(shot.position, shot.target, shot.fov ?? 50);
  await new Promise(r => requestAnimationFrame(r));
  if (diagLamp) { scene.remove(diagLamp); scene.remove(diagLamp.target); }
  if (flashlight && saved) { flashlight.intensity = saved.intensity; flashlight.distance = saved.distance; flashlight.angle = saved.angle; flashlight.penumbra = saved.penumbra; }
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = Math.round((source.height / source.width) * 960);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1],
    stats: window.__voronCamera.stats() };
}`;

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(setupLogging, 2));
  console.log("enter", JSON.stringify(parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return { camera: Boolean(window.__voronCamera), forest: Boolean(window.__voronForest) };
  }`, 2))));
  await new Promise(r => setTimeout(r, 9000));

  // Pick real trees and puddles from the live placements.
  const picks = parse(await client.evaluateScript(`async () => {
    const p = window.__voronForest.placements();
    const core = p.filter(t => t.zone === "core" && t.prototype === "fir");
    const near = core.find(t => Math.hypot(t.x + 24, t.z - 56) < 6) || core[0];
    const pine = p.filter(t => t.prototype === "pine").sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    return { fir: near, pine };
  }`, 2));

  const fir = picks.fir;
  const pine = picks.pine;

  const shots = [
    { name: "01-fir-contact", mode: "teleport", x: fir.x + 0.6, z: fir.z + 4.6, yaw: 0.05, pitch: -0.34, torch: true, torchBright: true },
    { name: "02-fir-contact-lit", mode: "teleport", x: fir.x + 0.6, z: fir.z + 5.4, yaw: 0.05, pitch: -0.28, torch: true, torchBright: true },
    { name: "03-pine-contact", mode: "photo", position: [pine.x + 8, 3.4, pine.z + 8], target: [pine.x, 0.8, pine.z], fov: 46 },
    { name: "04-building-foundations", mode: "teleport", x: -92, z: 60, yaw: 2.6, pitch: -0.2, torch: true, torchBright: true },
    { name: "05-fence-posts", mode: "teleport", x: -196, z: 150, yaw: -1.35, pitch: -0.25, torch: true, torchBright: true },
    { name: "06-radar-foundations", mode: "teleport", x: -30, z: -150, yaw: 0.2, pitch: -0.12, torch: true, torchBright: true },
    { name: "07-damp-soil", mode: "teleport", x: -60, z: 30, yaw: 0.7, pitch: -0.75, torch: true, torchBright: true },
    { name: "08-roadside-drainage", mode: "teleport", x: 9.5, z: 120, yaw: -0.5, pitch: -0.4, torch: true, torchBright: true },
    { name: "09-asphalt-wet-dry", mode: "teleport", x: 0, z: 100, yaw: 0, pitch: -0.55, torch: true, torchBright: true },
    { name: "11-breath", mode: "teleport", x: 0, z: 205, yaw: 0, pitch: -0.05, torch: true, torchBright: true, breath: true },
    { name: "12-wide", mode: "teleport", x: 20, z: 235, yaw: 0.55, pitch: 0.04, torch: true, torchBright: true },
    { name: "13-wide-plain", mode: "teleport", x: 6, z: 216, yaw: 0.15, pitch: 0.02, torch: true },
  ];

  for (const shot of shots) {
    const out = parse(await client.evaluateScript(capture(shot), 2));
    writeFileSync(`logs/voron-realism-${shot.name}.jpg`, Buffer.from(out.jpeg, "base64"));
    console.log(shot.name, JSON.stringify({ pos: out.stats.position.map(v => +v.toFixed(1)), region: out.stats.region, programs: out.stats.programs }));
  }

  const log = parse(await client.evaluateScript(`async () => ({
    errors: (window.__voronLog || []).filter(l => l.startsWith("E:") || l.startsWith("ERR:")).slice(0, 20),
    warnings: (window.__voronLog || []).filter(l => l.startsWith("W:")).filter(l => /shader|program|THREE/i.test(l)).slice(0, 12),
    programs: window.__voronCamera.stats().programs,
  })`, 2));
  console.log("console", JSON.stringify(log, null, 1));
} finally {
  client.close();
}
