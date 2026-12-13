import fs from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const bytes = fs.readFileSync("public/models/male_character_animated.glb");
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", res, rej));
gltf.scene.updateMatrixWorld(true);
const mixer = new THREE.AnimationMixer(gltf.scene);
const action = mixer.clipAction(gltf.animations[0]);
action.play();
const names = ["CC_Base_Hip_02","CC_Base_Head_038","CC_Base_L_Hand_055","CC_Base_R_Hand_055","CC_Base_L_Foot_06","CC_Base_R_Foot_021","CC_Base_L_ElbowShareBone_054"];
for (const t of [0, 0.5, 1, 2, 3]) {
  mixer.setTime(t);
  gltf.scene.updateMatrixWorld(true);
  const out = {};
  for (const n of names.slice(0,6)) {
    const b = gltf.scene.getObjectByName(n);
    const p = new THREE.Vector3(); b?.getWorldPosition(p);
    out[n.replace("CC_Base_","")] = p.toArray().map(v=>+v.toFixed(2));
  }
  console.log(t, JSON.stringify(out));
}
