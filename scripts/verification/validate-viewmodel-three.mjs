import fs from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const file = process.argv[2] ?? "blender/viewmodel/vp_first_person_arms.glb";
const bytes = await fs.readFile(file);
const io = new NodeIO();
const document = await io.readBinary(bytes);
const root = document.getRoot();
const animations = root.listAnimations().map((a) => a.getName()).sort();
const skins = root.listSkins().length;
const meshes = root.listMeshes().length;

// GLTFLoader's parse path is exercised with a minimal ImageBitmap shim. The
// structural loader test does not need to decode the already embedded PNGs.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => {
  loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", resolve, reject);
});
const armature = gltf.scene.getObjectByProperty("type", "SkinnedMesh")?.skeleton;
const mixer = new THREE.AnimationMixer(gltf.scene);
for (const clip of gltf.animations) mixer.clipAction(clip).play();
mixer.update(1 / 60);
const report = {
  file,
  gltfTransform: { meshes, skins, animations },
  three: {
    sceneChildren: gltf.scene.children.length,
    skinnedBones: armature?.bones.length ?? 0,
    animations: gltf.animations.map((a) => a.name).sort(),
    mixerAdvanced: true,
  },
  pass: meshes > 0 && skins > 0 && animations.length === 7 &&
    gltf.animations.length === 7 && Boolean(armature),
};
await fs.writeFile("blender/viewmodel/vp_first_person_arms_three_report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 2;
