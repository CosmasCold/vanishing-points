
import fs from "node:fs";

const files = [
  "public/objects/case03/realistic_hd_black_spruce_238.glb",
  "public/objects/case03/realistic_hd_norway_spruce_343.glb",
  "public/objects/case03/bush-01.glb",
];

for (const file of files) {
  const buffer = fs.readFileSync(file);

  if (buffer.toString("utf8", 0, 4) !== "glTF") {
    console.log(`Invalid GLB: ${file}`);
    continue;
  }

  let offset = 12;
  let document;

  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    offset += 8;

    // JSON chunk type: ASCII "JSON"
    if (type === 0x4e4f534a) {
      document = JSON.parse(
        buffer.toString("utf8", offset, offset + length).trim(),
      );
      break;
    }

    offset += length;
  }

  if (!document) {
    console.log(`No JSON chunk found: ${file}`);
    continue;
  }

  console.log(`\n========== ${file} ==========`);

  console.log("\nMaterials:");
  for (const [index, material] of (document.materials ?? []).entries()) {
    console.log({
      index,
      name: material.name,
      alphaMode: material.alphaMode ?? "OPAQUE",
      alphaCutoff: material.alphaCutoff,
      doubleSided: material.doubleSided,
      baseColorFactor:
        material.pbrMetallicRoughness?.baseColorFactor,
      baseColorTexture:
        material.pbrMetallicRoughness?.baseColorTexture,
      extensions: material.extensions,
    });
  }

  console.log("\nMeshes:");
  for (const [index, mesh] of (document.meshes ?? []).entries()) {
    console.log({
      index,
      name: mesh.name,
      primitives: mesh.primitives?.map((primitive) => ({
        material: primitive.material,
        mode: primitive.mode,
        attributes: Object.keys(primitive.attributes ?? {}),
      })),
    });
  }

  console.log("\nNodes:");
  for (const [index, node] of (document.nodes ?? []).entries()) {
    if (node.mesh !== undefined) {
      console.log({
        index,
        name: node.name,
        mesh: node.mesh,
        translation: node.translation,
        rotation: node.rotation,
        scale: node.scale,
      });
    }
  }
}
