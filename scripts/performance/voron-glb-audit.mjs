import fs from "node:fs";
import path from "node:path";

const files = [
  "public/objects/case03/realistic_hd_norway_spruce_343.glb",
  "public/objects/case03/realistic_hd_black_spruce_238.glb",
  "public/objects/case03/lod/tree_small_02_clean.glb",
  "public/objects/case03/lod/spruce_norway_medium.glb",
  "public/objects/case03/lod/spruce_norway_far.glb",
  "public/objects/case03/lod/spruce_black_medium.glb",
  "public/objects/case03/lod/spruce_black_far.glb",
  "public/objects/case03/lod/tree_small_02_medium.glb",
  "public/objects/case03/lod/tree_small_02_far.glb",
  "public/objects/case03/bush-01.glb",
  "public/objects/case03/lod/bush_medium.glb",
  "public/objects/case03/lod/bush_far.glb",
  "public/objects/case03/fur_grass.glb",
  "public/objects/case03/lod/fur_grass_medium.glb",
  "public/objects/case03/lod/fur_grass_far.glb",
];

function readGlb(file) {
  const buf = fs.readFileSync(file);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) throw new Error("not glb");
  let offset = 12;
  let json = null;
  while (offset < buf.length) {
    const len = buf.readUInt32LE(offset);
    const type = buf.readUInt32LE(offset + 4);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    offset += 8 + len + ((4 - (len % 4)) % 4);
  }
  return json;
}

for (const file of files) {
  if (!fs.existsSync(file)) { console.log("MISSING", file); continue; }
  const g = readGlb(file);
  const accessors = g.accessors ?? [];
  const materials = g.materials ?? [];
  const textures = g.textures ?? [];
  const images = g.images ?? [];
  const rows = [];
  let total = 0;
  for (const mesh of g.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const count = prim.indices !== undefined
        ? accessors[prim.indices].count / 3
        : accessors[prim.attributes.POSITION].count / 3;
      total += count;
      const mat = materials[prim.material ?? -1] ?? {};
      const pbr = mat.pbrMetallicRoughness ?? {};
      const texRefs = [
        pbr.baseColorTexture?.index, pbr.metallicRoughnessTexture?.index,
        mat.normalTexture?.index, mat.emissiveTexture?.index,
      ].filter(v => v !== undefined).map(i => {
        const tex = textures[i];
        const img = tex && images[tex.source];
        return img ? (img.uri || `bufferView:${img.bufferView}`) : `tex:${i}`;
      });
      rows.push({
        mesh: mesh.name, part: prim.material ?? -1, material: mat.name ?? "(none)",
        tris: count, alphaMode: mat.alphaMode ?? "OPAQUE",
        doubleSided: mat.doubleSided ?? false,
        textures: [...new Set(texRefs)],
        baseColor: pbr.baseColorFactor ? pbr.baseColorFactor.map(v => +v.toFixed(3)) : null,
        metallic: pbr.metallicFactor, roughness: pbr.roughnessFactor,
      });
    }
  }
  console.log("\n###", file, "tris:", total, "meshes:", (g.meshes ?? []).length,
    "prims:", rows.length, "materials:", materials.length,
    "textures:", textures.length, "images:", images.length);
  const byMaterial = new Map();
  for (const r of rows) {
    const key = `${r.material}|${r.textures.join(",")}|${r.alphaMode}`;
    const e = byMaterial.get(key) ?? { material: r.material, textures: r.textures, alphaMode: r.alphaMode, parts: 0, tris: 0 };
    e.parts++; e.tris += r.tris;
    byMaterial.set(key, e);
  }
  for (const e of [...byMaterial.values()].sort((a, b) => b.tris - a.tris)) {
    console.log(`  ${e.material}  parts=${e.parts} tris=${e.tris} alpha=${e.alphaMode} tex=[${e.textures.join(" ; ")}]`);
  }
}
