import { writeFileSync } from "node:fs";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1280x720",
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter(item => item.type === "text")
    .map(item => item.text).join("\n");
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}

const shot = (pose) => `async () => {
  const pose = ${JSON.stringify(pose)};
  const h = window.__voronForest.terrainHeight(pose.x, pose.z);
  window.__voronCamera.teleport(pose.x, h + 1.75, pose.z, pose.yaw, pose.pitch, h);
  if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(true);
  await new Promise(r => setTimeout(r, 2500));
  const frames = [];
  let last = performance.now();
  for (let i = 0; i < 80; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.sort((a, b) => a - b);
  const gl = window.__voronGl;
  const render = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
  await new Promise(r => requestAnimationFrame(r));
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = Math.round((source.height / source.width) * 900);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  const png = canvas.toDataURL("image/jpeg", 0.84).split(",")[1];
  return { png, ground: +h.toFixed(2), render,
    medianMs: +frames[Math.floor(frames.length / 2)].toFixed(1),
    p90Ms: +frames[Math.floor(frames.length * 0.9)].toFixed(1) };
}`;

const litShot = (pose) => `async () => {
  const pose = ${JSON.stringify(pose)};
  const THREE_NS = window.__voronScene.constructor;
  const scene = window.__voronScene;
  const h = window.__voronForest.terrainHeight(pose.x, pose.z);
  window.__voronCamera.teleport(pose.x, h + 1.75, pose.z, pose.yaw, pose.pitch, h);
  const hemi = new (Object.getPrototypeOf(scene).constructor === Object ? Object : Object)();
  return null;
}`;

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  console.log("enter", JSON.stringify(parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return { camera: Boolean(window.__voronCamera), forest: Boolean(window.__voronForest) };
  }`, 2))));
  await new Promise(r => setTimeout(r, 9000));

  const info = parse(await client.evaluateScript(`async () => {
    const f = window.__voronForest;
    if (!f) return { missing: true };
    return { trees: f.trees, byZone: f.byZone, byPrototype: f.byPrototype, triangles: f.triangles, chunks: f.chunks };
  }`, 2));
  console.log("forest", JSON.stringify(info));

  const placements = parse(await client.evaluateScript(`async () => {
    const p = window.__voronForest.placements();
    return p.map(t => [Math.round(t.x * 10) / 10, Math.round(t.z * 10) / 10, t.prototype, Math.round(t.scale * 100) / 100, t.zone]);
  }`, 2));
  writeFileSync("logs/voron-forest-placement.json", JSON.stringify(placements));
  console.log("placements", Array.isArray(placements) ? placements.length : "unavailable");

  const poses = [
    { name: "perimeter", x: -380, z: 200, yaw: -Math.PI / 2, pitch: 0.02 },
    { name: "belt", x: -150, z: 175, yaw: 2.3, pitch: 0.02 },
    { name: "playable", x: 33.8, z: 38.1, yaw: -0.39, pitch: 0.02 },
    { name: "roadside", x: 6, z: 216, yaw: 0.15, pitch: 0.02 },
    { name: "radar", x: -60, z: -120, yaw: 0, pitch: 0.06 },
  ];

  for (const pose of poses) {
    const out = parse(await client.evaluateScript(shot(pose), 2));
    writeFileSync(`logs/voron-forest-${pose.name}.jpg`, Buffer.from(out.png, "base64"));
    console.log(pose.name, JSON.stringify({ ground: out.ground, ...out.render,
      medianMs: out.medianMs, p90Ms: out.p90Ms }));
  }

  // Diagnostic pass: raise the (currently disabled) image-based sky light in the
  // live page only, so the woodland structure and density can be judged.
  console.log("diag", JSON.stringify(parse(await client.evaluateScript(`async () => {
    window.__voronScene.environmentIntensity = 6;
    return { environmentIntensity: window.__voronScene.environmentIntensity,
      hasEnvironment: Boolean(window.__voronScene.environment) };
  }`, 2))));
  for (const pose of poses) {
    const out = parse(await client.evaluateScript(shot(pose), 2));
    writeFileSync(`logs/voron-forest-${pose.name}-diag.jpg`, Buffer.from(out.png, "base64"));
  }
  parse(await client.evaluateScript(`async () => {
    window.__voronScene.environmentIntensity = 0;
    return true;
  }`, 2));
} finally {
  client.close();
}
