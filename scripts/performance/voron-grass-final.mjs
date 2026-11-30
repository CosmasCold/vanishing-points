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
  scene.environmentIntensity = 0;
  return { jpeg: canvas.toDataURL("image/jpeg", 0.86).split(",")[1] };
}`;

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

  const shots = [
    { name: "g07-transition", x: 40, z: 232, yaw: 0.45, pitch: -0.22, torch: true, torchBright: true },
    { name: "g03-building-overgrown", x: -87, z: 76, yaw: -2.35, pitch: -0.32, torch: true, torchBright: true },
    { name: "g13-gate-approach", x: 0, z: 205, yaw: 0, pitch: -0.2, torch: true, torchBright: true },
  ];
  for (const shot of shots) {
    const out = parse(await client.evaluateScript(capture(shot), 2));
    writeFileSync(`logs/voron-${shot.name}.jpg`, Buffer.from(out.jpeg, "base64"));
    console.log(shot.name, "ok");
  }
} finally {
  client.close();
}
