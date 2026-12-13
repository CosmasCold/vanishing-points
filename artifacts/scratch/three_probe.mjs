import fs from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
for (const file of ["reality_scan_3d_male_character.glb", "public/models/male_character_animated.glb"]) {
  const bytes = fs.readFileSync(file);
  const loader = new GLTFLoader();
  const gltf = await new Promise((res, rej) => loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", res, rej));
  gltf.scene.updateMatrixWorld(true);
  console.log("==", file);
  for (const n of ["CC_Base_Hip_02", "CC_Base_Head_038", "CC_Base_L_Hand_055", "CC_Base_L_Foot_06"]) {
    const b = gltf.scene.getObjectByName(n);
    if (!b) { console.log(n, "MISSING"); continue; }
    const p = new THREE.Vector3(); b.getWorldPosition(p);
    console.log(n, p.toArray().map((v) => +v.toFixed(3)));
  }
  const box = new THREE.Box3().setFromObject(gltf.scene, true);
  console.log("bbox", box.min.toArray().map(v=>+v.toFixed(3)), box.max.toArray().map(v=>+v.toFixed(3)));
  console.log("anims", gltf.animations.map(a=>a.name));
}
