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

const measure = (pose, visible) => `async () => {
  const pose = ${JSON.stringify(pose)};
  const h = window.__voronForest.terrainHeight(pose.x, pose.z);
  window.__voronCamera.teleport(pose.x, h + 1.75, pose.z, pose.yaw, pose.pitch, h);
  if (typeof window.__setFlashlightEnabled === "function") window.__setFlashlightEnabled(true);
  const group = window.__voronScene.getObjectByName("voron-forest");
  group.visible = ${visible};
  group.traverse(o => { if (o.isInstancedMesh) o.visible = ${visible}; });
  await new Promise(r => setTimeout(r, 1200));
  const frames = [];
  let last = performance.now();
  for (let i = 0; i < 70; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.sort((a, b) => a - b);
  const gl = window.__voronGl;
  return {
    median: +frames[Math.floor(frames.length / 2)].toFixed(1),
    p90: +frames[Math.floor(frames.length * 0.9)].toFixed(1),
    calls: gl.info.render.calls,
    triangles: gl.info.render.triangles,
  };
}`;

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  console.log("enter", JSON.stringify(parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return { forest: window.__voronForest ? { trees: window.__voronForest.trees,
      triangles: window.__voronForest.triangles, chunks: window.__voronForest.chunks } : null };
  }`, 2))));
  await new Promise(r => setTimeout(r, 8000));

  const poses = [
    { name: "perimeter", x: -180, z: 210, yaw: -1.4, pitch: 0.02 },
    { name: "roadside", x: 6, z: 216, yaw: 0.15, pitch: 0.02 },
    { name: "core", x: -95, z: 88, yaw: 0.4, pitch: 0.02 },
    { name: "radar", x: -60, z: -120, yaw: 0, pitch: 0.06 },
  ];
  for (const pose of poses) {
    const off = parse(await client.evaluateScript(measure(pose, false), 2));
    const on = parse(await client.evaluateScript(measure(pose, true), 2));
    console.log(pose.name, JSON.stringify({ forestOff: off, forestOn: on }));
  }
} finally {
  client.close();
}
