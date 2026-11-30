import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const root = path.join(process.cwd(), "docs", "case14", "textures5");
await fs.mkdir(root, { recursive: true });
const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux",
]);
function parse(result) {
  const text = (result.content ?? []).filter(item => item.type === "text")
    .map(item => item.text).join("\n");
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}
try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 9000));
    const THREE = window.__voronThree;
    window.__closeup = async function (groupName, pick, distance, height) {
      const group = window.__voronScene;
      let target = null;
      const search = (root, name) => {
        let found = null;
        root.traverse(o => { if (!found && o.isInstancedMesh && o.name && o.name.startsWith(name)) found = o; });
        return found;
      };
      const mesh = search(group, groupName);
      if (!mesh) return { error: "mesh not found", wanted: groupName };
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(pick, matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      const cam = window.__voronCamera;
      const angle = Math.atan2(1, 1);
      const x = position.x + Math.cos(angle) * distance;
      const z = position.z + Math.sin(angle) * distance;
      const yaw = Math.atan2(-(position.x - x), -(position.z - z));
      cam.teleport(x, position.y + height, z, yaw, 0.0);
      await new Promise(resolve => {
        let left = 30; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      });
      const source = window.__voronGl.domElement;
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = Math.round(900 * source.height / source.width);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      return { dataUrl: canvas.toDataURL("image/jpeg", 0.82), target: [position.x, position.y, position.z], camera: [x, position.y + height, z] };
    };
    if (!window.__voronGetPerfSnapshot().flashlightOn) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "f", code: "KeyF", bubbles: true }));
      await new Promise(r => setTimeout(r, 60));
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "f", code: "KeyF", bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
    }
    return true;
  }`);

  const shots = [
    ["post", "perimeter-posts", 3, 1.5, 0.9],
    ["array-leg", "array-low-primary-legs-and-rings", 12, 2.4, 1.2],
  ];
  for (const [name, group, pick, distance, height] of shots) {
    const result = await evaluate(`() => window.__closeup(${JSON.stringify(group)}, ${pick}, ${distance}, ${height})`);
    if (result.error) { console.log("MISS", name, result.error); continue; }
    const base64 = String(result.dataUrl).split(",")[1] || "";
    await fs.writeFile(path.join(root, `${name}.jpg`), Buffer.from(base64, "base64"));
    console.log("captured", name, "target", JSON.stringify(result.target.map(v => +v.toFixed(1))));
  }
} finally {
  client.close();
}
