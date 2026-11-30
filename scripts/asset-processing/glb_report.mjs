// Dependency-free GLB structure report.
import fs from "node:fs";

function readGlb(path) {
  const buf = fs.readFileSync(path);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a glb: " + path);
  let offset = 12;
  let json = null;
  let binLength = 0;
  while (offset < buf.length) {
    const len = buf.readUInt32LE(offset);
    const type = buf.readUInt32LE(offset + 4);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    if (type === 0x004e4942) binLength = len;
    offset += 8 + len + ((4 - (len % 4)) % 4);
  }
  return { json, binLength, fileSize: buf.length };
}

for (const path of process.argv.slice(2)) {
  const { json: g, binLength, fileSize } = readGlb(path);
  const tri = (g.meshes ?? []).flatMap((m) => m.primitives).reduce((sum, p) => {
    const idx = p.indices != null ? g.accessors[p.indices].count : g.accessors[p.attributes.POSITION].count;
    return sum + idx / 3;
  }, 0);
  const verts = (g.meshes ?? []).flatMap((m) => m.primitives).reduce((s, p) => s + g.accessors[p.attributes.POSITION].count, 0);
  console.log("=".repeat(70));
  console.log(path, "| size", (fileSize / 1024 / 1024).toFixed(2), "MB | bin", (binLength / 1024 / 1024).toFixed(2), "MB");
  console.log("generator:", g.asset?.generator);
  console.log("scenes:", (g.scenes ?? []).length, "nodes:", (g.nodes ?? []).length, "meshes:", (g.meshes ?? []).length, "skins:", (g.skins ?? []).length, "anims:", (g.animations ?? []).length, "materials:", (g.materials ?? []).length, "images:", (g.images ?? []).length, "textures:", (g.textures ?? []).length);
  console.log("verts:", verts, "tris:", tri);
  for (const m of g.meshes ?? []) {
    const prims = m.primitives.map((p) => {
      const attrs = Object.keys(p.attributes).join(",");
      return `mat=${p.material} attrs=[${attrs}]`;
    });
    console.log("  mesh", JSON.stringify(m.name), "prims:", m.primitives.length, prims.join(" | "));
  }
  for (const s of g.skins ?? []) console.log("  skin", JSON.stringify(s.name), "joints:", s.joints.length, "skeleton:", s.skeleton);
  for (const a of g.animations ?? []) {
    const maxT = Math.max(...a.samplers.map((s) => g.accessors[s.input].max?.[0] ?? 0));
    console.log("  anim", JSON.stringify(a.name), "channels:", a.channels.length, "dur:", maxT.toFixed(3));
  }
  for (const mat of g.materials ?? []) {
    const p = mat.pbrMetallicRoughness ?? {};
    console.log("  material", JSON.stringify(mat.name), "baseColorTex:", p.baseColorTexture?.index, "mr:", p.metallicRoughnessTexture?.index, "normal:", mat.normalTexture?.index, "baseColorFactor:", p.baseColorFactor);
  }
  console.log("  node names:", (g.nodes ?? []).slice(0, 24).map((n) => n.name).filter(Boolean).join(", "));
}
