import { writeFileSync } from "node:fs";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);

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
  if (flashlight && shot.torchBright) { flashlight.intensity = 1300; flashlight.distance = 150; flashlight.angle = 0.8; flashlight.penumbra = 0.95; }
  const h = window.__voronForest.terrainHeight(shot.x, shot.z);
  window.__voronCamera.teleport(shot.x, h + (shot.eye ?? 1.7), shot.z, shot.yaw, shot.pitch ?? 0, h);
  await new Promise(r => setTimeout(r, 2400));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const gl = window.__voronGl;
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = Math.round((source.height / source.width) * 960);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  if (flashlight && saved) { flashlight.intensity = saved.intensity; flashlight.distance = saved.distance; flashlight.angle = saved.angle; flashlight.penumbra = saved.penumbra; }
  scene.environmentIntensity = 0;
  return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1] };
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
  await new Promise(r => setTimeout(r, 14000));

  const probe = parse(await client.evaluateScript(`async () => {
    const blades = window.__voronDryGrass.blades();
    const band = (x0, x1, z0, z1) => blades.filter(b => b.x >= x0 && b.x <= x1 && b.z >= z0 && b.z <= z1).length;
    return {
      roadside_0_2m: band(-6.5, -4.2, 100, 160) + band(4.2, 6.5, 100, 160),
      roadside_2_8m: band(-12, -6.5, 100, 160) + band(6.5, 12, 100, 160),
      open_field: band(-80, -40, 10, 50),
      near_building: band(-118, -100, 60, 80),
      radar: band(-45, -15, -165, -135),
      scaleMin: blades.reduce((m, b) => Math.min(m, b.scale), 99).toFixed(2),
      scaleMax: blades.reduce((m, b) => Math.max(m, b.scale), 0).toFixed(2),
    };
  }`, 2));
  console.log("probe", JSON.stringify(probe));

  const shots = [
    { name: "g02-roadside-a", x: -6.2, z: 140, yaw: -0.12, pitch: -0.26, torch: true, torchBright: true },
    { name: "g02b-roadside-b", x: 6.2, z: 150, yaw: 0.35, pitch: -0.3, torch: true, torchBright: true },
    { name: "g10-wide-ambient", x: -70, z: 55, yaw: 0.9, pitch: 0.02, torch: false, ambient: 30 },
    { name: "g11-building-wall", x: -96.5, z: 66, yaw: 2.2, pitch: -0.28, torch: true, torchBright: true },
    { name: "g12-building-corner", x: -87, z: 76, yaw: -2.4, pitch: -0.3, torch: true, torchBright: true },
  ];
  for (const shot of shots) {
    const out = parse(await client.evaluateScript(capture(shot), 2));
    writeFileSync(`logs/voron-${shot.name}.jpg`, Buffer.from(out.jpeg, "base64"));
    console.log(shot.name, "ok");
  }
  console.log("log", JSON.stringify(parse(await client.evaluateScript(`async () => ({ errors: (window.__voronLog||[]).filter(l=>l.startsWith("E:")).slice(0,6) })`, 2))));
} finally {
  client.close();
}
