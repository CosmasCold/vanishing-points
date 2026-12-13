import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics&noStream";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  await client.init();
  parse(await client.newPage(base));
  await new Promise((r) => setTimeout(r, 4000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState?.().setCase?.("case-04", "case-04-arrival");
    return true;
  }`, 2));
  await new Promise((r) => setTimeout(r, 20000));
  const info = parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody?.rig;
    const camera = rig?.parent;
    const scene = camera?.parent;
    if (!scene) return { error: "no scene" };
    let meshes = 0, visibleMeshes = 0, objects = 0;
    scene.traverse((o) => { objects++; if (o.isMesh) { meshes++; if (o.visible) visibleMeshes++; } });
    return {
      sceneChildren: scene.children.map((c) => ({ name: c.name, type: c.type, children: c.children.length, visible: c.visible })),
      objects, meshes, visibleMeshes,
      cameraPos: camera.position.toArray().map((v) => +v.toFixed(1)),
      cameraRot: camera.rotation.toArray().slice(0, 3).map((v) => +v.toFixed(2)),
      renderInfo: window.__wittenoom?.stats?.() ?? null,
      overlayText: (document.body.innerText || "").replace(/\\s+/g, " ").slice(0, 200),
      bodyRigVisible: rig.visible,
      rigChildMeshes: (() => { let n = 0; rig.traverse((o) => { if (o.isMesh) n++; }); return n; })(),
    };
  }`, 2));
  console.log(JSON.stringify(info, null, 1).slice(0, 4000));
  parse(await client.takeScreenshot("artifacts/captures/phase7.11.1/wittenoom-dom.png", 2));
  const overlays = parse(await client.evaluateScript(`async () => {
    const out = [];
    for (const el of document.querySelectorAll("div")) {
      const cs = getComputedStyle(el);
      if ((cs.position === "fixed" || cs.position === "absolute") && cs.zIndex && Number(cs.zIndex) > 10) {
        const r = el.getBoundingClientRect();
        if (r.width > 600 && r.height > 400) out.push({ cls: String(el.className).slice(0, 60), z: cs.zIndex, bg: cs.backgroundColor, op: cs.opacity, text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 60) });
      }
    }
    return out;
  }`, 2));
  console.log("overlays", JSON.stringify(overlays));
} finally {
  client.close();
}
