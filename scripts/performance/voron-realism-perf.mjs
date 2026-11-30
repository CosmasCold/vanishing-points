import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);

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
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 12000));

  for (const pose of [
    { name: "checkpoint", x: 0, z: 216, yaw: 0.15 },
    { name: "compound", x: -60, z: 40, yaw: 0.8 },
    { name: "antenna", x: -30, z: -150, yaw: 0.2 },
  ]) {
    const out = parse(await client.evaluateScript(`async () => {
      const pose = ${JSON.stringify(pose)};
      const h = window.__voronForest.terrainHeight(pose.x, pose.z);
      window.__voronCamera.teleport(pose.x, h + 1.7, pose.z, pose.yaw, 0.0, h);
      await new Promise(r => setTimeout(r, 2500));
      const frames = [];
      let last = performance.now();
      for (let i = 0; i < 60; i++) {
        await new Promise(r => requestAnimationFrame(r));
        const now = performance.now();
        frames.push(now - last);
        last = now;
      }
      frames.sort((a, b) => a - b);
      const gl = window.__voronGl;
      return { medianMs: +frames[30].toFixed(1), programs: gl.info.programs?.length ?? -1,
        snapshot: window.__voronGetPerfSnapshot?.() ?? null };
    }`, 2));
    console.log(pose.name, JSON.stringify(out));
  }
} finally {
  client.close();
}
