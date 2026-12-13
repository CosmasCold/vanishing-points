import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = "http://127.0.0.1:3200/?fieldDiagnostics&noStream";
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
    for (let i = 0; i < 300 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-04", "case-04-arrival");
    return true;
  }`, 2));
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const frames = parse(await client.evaluateScript(`async () => window.__vpTraversal?.player?.frames ?? 0`, 2));
    if (frames > 0) break;
  }
  const result = parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody.rig;
    const camera = rig.parent;
    const E = rig.getObjectByName("upperarm_l").rotation.constructor;
    const Q = rig.getObjectByName("upperarm_l").quaternion.constructor;
    const names = ["upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r"];
    const bones = Object.fromEntries(names.map(n => [n, rig.getObjectByName(n)]));
    const current = {
      upperarm_l: new Q().setFromEuler(new E(0.7, 0, -0.3, "XYZ")),
      upperarm_r: new Q().setFromEuler(new E(0.7, 0, 0.3, "XYZ")),
      lowerarm_l: new Q().setFromEuler(new E(0.32, 0, 0, "XYZ")),
      lowerarm_r: new Q().setFromEuler(new E(0.32, 0, 0, "XYZ")),
    };
    const inv = Object.fromEntries(names.map(n => [n, current[n].clone().invert()]));
    const hands = [rig.getObjectByName("hand_l"), rig.getObjectByName("hand_r")];
    const template = hands[0].position.clone();
    const camSpace = (obj) => {
      const v = obj.getWorldPosition(template.clone());
      return camera.worldToLocal(v);
    };
    const apply = (cand) => {
      for (const n of names) {
        const q = new Q().setFromEuler(new E(cand[n].x, 0, cand[n].z, "XYZ"));
        bones[n].quaternion.multiply(inv[n]).multiply(q);
      }
      rig.updateMatrixWorld(true);
    };
    const results = [];
    for (const ua of [0.2, 0.4, 0.6, 0.8, 1.0, 1.2]) {
      for (const uz of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const la = ua * 0.45;
        apply({
          upperarm_l: { x: ua, z: uz }, upperarm_r: { x: ua, z: -uz },
          lowerarm_l: { x: la, z: 0 }, lowerarm_r: { x: la, z: 0 },
        });
        const l = camSpace(hands[0]), r = camSpace(hands[1]);
        results.push({ ua, uz, la: +la.toFixed(2), l: [l.x, l.y, l.z].map(v => +v.toFixed(2)), r: [r.x, r.y, r.z].map(v => +v.toFixed(2)) });
      }
    }
    // Restore the component's offsets.
    apply({ upperarm_l: { x: 0.7, z: -0.3 }, upperarm_r: { x: 0.7, z: 0.3 }, lowerarm_l: { x: 0.32, z: 0 }, lowerarm_r: { x: 0.32, z: 0 } });
    return { scale: rig.scale.x, pos: rig.position.toArray(), results };
  }`, 2));
  console.log(JSON.stringify(result, null, 0));
} finally {
  client.close();
}
