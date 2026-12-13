import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = "http://127.0.0.1:3200/?fieldDiagnostics&noStream";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const S = Number(process.argv[2] ?? 0.7);
const Y = Number(process.argv[3] ?? -0.05);
const Z = Number(process.argv[4] ?? -0.75);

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
  const out = parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody.rig;
    const camera = rig.parent;
    const E = rig.getObjectByName("upperarm_l").rotation.constructor;
    const Q = rig.getObjectByName("upperarm_l").quaternion.constructor;
    const names = ["upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r"];
    const bones = Object.fromEntries(names.map(n => [n, rig.getObjectByName(n)]));
    const current = {
      upperarm_l: new Q().setFromEuler(new E(1.0, 0, -0.15, "XYZ")),
      upperarm_r: new Q().setFromEuler(new E(1.0, 0, 0.15, "XYZ")),
      lowerarm_l: new Q().setFromEuler(new E(0.45, 0, 0, "XYZ")),
      lowerarm_r: new Q().setFromEuler(new E(0.45, 0, 0, "XYZ")),
    };
    const inv = Object.fromEntries(names.map(n => [n, current[n].clone().invert()]));
    rig.scale.setScalar(${S});
    rig.position.set(0, ${Y}, ${Z});
    rig.rotation.set(0, Math.PI, 0);
    const meshes = [];
    rig.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
    const hands = [rig.getObjectByName("hand_l"), rig.getObjectByName("hand_r")];
    const tmpV = rig.position.clone();
    const apply = (ua, uz, la) => {
      const cand = {
        upperarm_l: { x: ua, z: uz }, upperarm_r: { x: ua, z: -uz },
        lowerarm_l: { x: la, z: 0 }, lowerarm_r: { x: la, z: 0 },
      };
      for (const n of names) {
        const q = new Q().setFromEuler(new E(cand[n].x, 0, cand[n].z, "XYZ"));
        bones[n].quaternion.multiply(inv[n]).multiply(q);
      }
      rig.updateMatrixWorld(true);
    };
    const results = [];
    for (const ua of [0.6, 0.9, 1.2, 1.5]) {
      for (const uz of [-0.3, 0, 0.3]) {
        apply(ua, uz, ua * 0.45);
        const cam = (obj) => { const v = obj.getWorldPosition(tmpV.clone()); return camera.worldToLocal(v); };
        const l = cam(hands[0]), r = cam(hands[1]);
        let minZ = Infinity, maxY = -Infinity, minY = Infinity, maxAbsX = 0;
        for (const m of meshes) {
          const pos = m.geometry.attributes.position;
          const step = Math.max(1, Math.floor(pos.count / 120));
          for (let i = 0; i < pos.count; i += step) {
            tmpV.fromBufferAttribute(pos, i);
            m.applyBoneTransform(i, tmpV);
            m.localToWorld(tmpV);
            camera.worldToLocal(tmpV);
            minZ = Math.min(minZ, tmpV.z);
            maxY = Math.max(maxY, tmpV.y);
            minY = Math.min(minY, tmpV.y);
            maxAbsX = Math.max(maxAbsX, Math.abs(tmpV.x));
          }
        }
        const halfH = 0.34 * Math.tan((55 * Math.PI) / 360) * 1.0;
        results.push({
          ua, uz, la: +(ua * 0.45).toFixed(2),
          handL: [l.x, l.y, l.z].map(v => +v.toFixed(2)),
          handR: [r.x, r.y, r.z].map(v => +v.toFixed(2)),
          minZ: +minZ.toFixed(2), maxY: +maxY.toFixed(2), minY: +minY.toFixed(2), maxAbsX: +maxAbsX.toFixed(2),
        });
      }
    }
    apply(1.0, 0.15, 0.45);
    return { scale: ${S}, y: ${Y}, z: ${Z}, results };
  }`, 2));
  console.log(JSON.stringify(out));
} finally {
  client.close();
}
