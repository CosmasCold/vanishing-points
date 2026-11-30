import { ChromeMcpClient } from "./scripts/performance/chrome-mcp.mjs";

async function run() {
  const c = new ChromeMcpClient();
  await c.init();
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // Hook render to capture scene
  await c.evaluateScript(`function() {
    const gl = window.__stElmoGl;
    if (!gl) return "no gl";
    if (!window.__capturedScene) {
      const orig = gl.render.bind(gl);
      gl.render = function(s, cam) {
        if (s && s.children && s.children.length > 0) {
          window.__capturedScene = s;
        }
        return orig(s, cam);
      };
    }
    return "hooked";
  }`, 1);

  await sleep(1000);

  const res = await c.evaluateScript(`function() {
    const s = window.__capturedScene;
    if (!s) return JSON.stringify({ error: "no captured scene" });

    const bushes = [];
    s.traverse(o => {
      if (o.isInstancedMesh && o.name && o.name.includes("bush")) {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        bushes.push({
          name: o.name,
          visible: o.visible,
          parentVisible: o.parent?.visible,
          count: o.count,
          geometry: {
            attributes: Object.keys(o.geometry.attributes),
            vertexCount: o.geometry.attributes.position?.count
          },
          material: {
            name: mat?.name,
            type: mat?.type,
            transparent: mat?.transparent,
            opacity: mat?.opacity,
            alphaTest: mat?.alphaTest,
            depthWrite: mat?.depthWrite,
            side: mat?.side,
            hasMap: !!mat?.map,
            hasAlphaMap: !!mat?.alphaMap,
            color: mat?.color?.getHexString?.()
          }
        });
      }
    });
    return JSON.stringify({ totalBushes: bushes.length, sample: bushes.slice(0, 10) });
  }`, 1);

  console.log("Result:", res?.content?.[0]?.text);
}
run();
