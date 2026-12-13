// Prints structural facts about a GLB without a browser or a loader.
// Usage: node scripts/asset-processing/inspect-glb.mjs <file.glb> [--json out.json]
import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/asset-processing/inspect-glb.mjs <file.glb> [--json out.json]");
  process.exit(1);
}
const buf = fs.readFileSync(file);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a GLB");
const jsonLength = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8").replace(/\0+$/, ""));

const accessorCount = (i) => gltf.accessors?.[i]?.count ?? 0;
const nodeName = (i) => gltf.nodes?.[i]?.name ?? `node_${i}`;

const skins = (gltf.skins ?? []).map((s, i) => ({
  index: i,
  name: s.name,
  joints: s.joints.length,
  skeleton: s.skeleton != null ? nodeName(s.skeleton) : null,
  ibm: s.inverseBindMatrices != null ? accessorCount(s.inverseBindMatrices) : 0,
  jointNames: s.joints.map(nodeName),
}));

const animations = (gltf.animations ?? []).map((a, i) => {
  const tracks = a.channels.map((c) => ({
    node: nodeName(c.target.node),
    path: c.target.path,
    interpolation: a.samplers[c.sampler]?.interpolation ?? "LINEAR",
    keys: accessorCount(a.samplers[c.sampler]?.input),
  }));
  const zero = tracks.filter((t) => !t.keys);
  const targets = new Set(tracks.map((t) => t.node));
  return {
    index: i,
    name: a.name,
    channels: tracks.length,
    samplers: a.samplers.length,
    targets: [...targets].length,
    zeroLengthTracks: zero.map((t) => `${t.node}/${t.path}`),
    targetSample: [...targets].slice(0, 6),
  };
});

const images = (gltf.images ?? []).map((img, i) => ({
  index: i,
  name: img.name,
  mimeType: img.mimeType,
  uri: img.uri,
  bufferView: img.bufferView,
}));

const materials = (gltf.materials ?? []).map((m, i) => ({
  index: i,
  name: m.name,
  alphaMode: m.alphaMode ?? "OPAQUE",
  alphaCutoff: m.alphaCutoff,
  doubleSided: !!m.doubleSided,
  baseColorTexture: m.pbrMetallicRoughness?.baseColorTexture?.index,
  normalTexture: m.normalTexture?.index,
  metallicRoughnessTexture: m.pbrMetallicRoughness?.metallicRoughnessTexture?.index,
  emissiveTexture: m.emissiveTexture?.index,
  extensions: Object.keys(m.extensions ?? {}),
}));

const meshes = (gltf.meshes ?? []).map((m, i) => ({
  index: i,
  name: m.name,
  primitives: m.primitives.map((p) => ({
    attributes: Object.keys(p.attributes),
    indices: p.indices != null ? accessorCount(p.indices) : null,
    material: p.material,
    mode: p.mode ?? 4,
    targets: p.targets?.length ?? 0,
  })),
}));

const sceneNodes = (gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []).map(nodeName);
const roots = (gltf.nodes ?? [])
  .map((n, i) => ({ i, n }))
  .filter(({ n }) => !(gltf.nodes ?? []).some((p) => (p.children ?? []).includes(undefined)))
  .map(({ i }) => i);

// Real root detection.
const childSet = new Set();
for (const n of gltf.nodes ?? []) for (const c of n.children ?? []) childSet.add(c);
const rootIndices = (gltf.nodes ?? []).map((_, i) => i).filter((i) => !childSet.has(i));

const out = {
  file: path.basename(file),
  bytes: buf.length,
  generator: gltf.asset?.generator,
  version: gltf.asset?.version,
  extensionsUsed: gltf.extensionsUsed ?? [],
  extensionsRequired: gltf.extensionsRequired ?? [],
  counts: {
    nodes: gltf.nodes?.length ?? 0,
    meshes: gltf.meshes?.length ?? 0,
    materials: gltf.materials?.length ?? 0,
    textures: gltf.textures?.length ?? 0,
    images: gltf.images?.length ?? 0,
    skins: gltf.skins?.length ?? 0,
    animations: gltf.animations?.length ?? 0,
    accessors: gltf.accessors?.length ?? 0,
  },
  sceneNodes,
  rootNodes: rootIndices.map((i) => ({ name: nodeName(i), scale: gltf.nodes[i].scale, matrix: gltf.nodes[i].matrix })),
  skins,
  animations,
  images,
  materials,
  meshes,
};

const jsonFlag = process.argv.indexOf("--json");
if (jsonFlag !== -1 && process.argv[jsonFlag + 1]) {
  fs.mkdirSync(path.dirname(process.argv[jsonFlag + 1]), { recursive: true });
  fs.writeFileSync(process.argv[jsonFlag + 1], JSON.stringify(out, null, 2));
} else {
  console.log(JSON.stringify(out, null, 2));
}
