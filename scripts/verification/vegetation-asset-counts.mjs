import { readFileSync } from 'node:fs';

const paths = [
  'public/objects/case01/pinetree/pine_tree.glb', 'public/objects/case01/maple_tree_variants.glb',
  'public/objects/case01/tree_douglas_fir.glb', 'public/objects/case01/tree_norway_spruce.glb',
  'public/objects/case01/foliage_bush_runtime.glb', 'public/objects/case01/lump_grass_runtime.glb',
  'public/objects/case14/forest/fir_tree.glb', 'public/objects/case14/forest/pine_tree.glb',
  'public/objects/case14/forest/low_poly_trees_free.glb',
];
for (const path of paths) {
  const file = readFileSync(path);
  if (file.readUInt32LE(0) !== 0x46546c67) throw new Error(`Not a GLB: ${path}`);
  const length = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + length).toString('utf8'));
  let triangles = 0;
  for (const mesh of gltf.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    if ((primitive.mode ?? 4) !== 4) continue;
    const accessor = gltf.accessors[primitive.indices ?? primitive.attributes.POSITION];
    triangles += Math.floor(accessor.count / 3);
  }
  console.log(`${path}: ${triangles} source triangles across ${gltf.meshes?.length ?? 0} meshes`);
}
