import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

globalThis.self = globalThis;

const filePath = path.resolve('public/objects/case01/worn_shed_pbr_game-ready.glb');
const buffer = fs.readFileSync(filePath);
const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, '', (gltf) => {
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  bounds.getCenter(center);

  const normalizationScale = 0.015;
  root.position.set(
    -center.x * normalizationScale,
    -bounds.min.y * normalizationScale,
    -center.z * normalizationScale,
  );
  root.scale.setScalar(normalizationScale);

  const parentGroup = new THREE.Group();
  parentGroup.name = "st-elmo-maintenance-shed";
  parentGroup.position.set(30, 0, -31);
  parentGroup.add(root);
  parentGroup.updateMatrixWorld(true);

  console.log("=== DETAILED MESH INSPECTION IN NORMALIZED WORLD SPACE ===");
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.updateMatrixWorld(true);
      const mBounds = new THREE.Box3().setFromObject(obj);
      const mCenter = new THREE.Vector3();
      const mSize = new THREE.Vector3();
      mBounds.getCenter(mCenter);
      mBounds.getSize(mSize);

      console.log(`\nMesh: "${obj.name}" (Parent: "${obj.parent?.name}")`);
      console.log(`  Material: ${Array.isArray(obj.material) ? obj.material.map(m=>m.name).join(', ') : obj.material?.name}`);
      console.log(`  World Min: [${mBounds.min.toArray().map(v=>v.toFixed(3))}]`);
      console.log(`  World Max: [${mBounds.max.toArray().map(v=>v.toFixed(3))}]`);
      console.log(`  World Center: [${mCenter.toArray().map(v=>v.toFixed(3))}]`);
      console.log(`  World Size (dx, dy, dz): [${mSize.toArray().map(v=>v.toFixed(3))}]`);
      console.log(`  Relative to shed center [30, 0, -31]:`);
      console.log(`    Local X: [${(mBounds.min.x - 30).toFixed(3)}, ${(mBounds.max.x - 30).toFixed(3)}]`);
      console.log(`    Local Y: [${mBounds.min.y.toFixed(3)}, ${mBounds.max.y.toFixed(3)}]`);
      console.log(`    Local Z: [${(mBounds.min.z - (-31)).toFixed(3)}, ${(mBounds.max.z - (-31)).toFixed(3)}]`);
    }
  });

  // Specifically check Door node transform
  const doorNode = root.getObjectByName("Door");
  if (doorNode) {
    doorNode.updateMatrixWorld(true);
    const dWorldPos = new THREE.Vector3();
    const dWorldQuat = new THREE.Quaternion();
    const dWorldScale = new THREE.Vector3();
    doorNode.matrixWorld.decompose(dWorldPos, dWorldQuat, dWorldScale);
    const euler = new THREE.Euler().setFromQuaternion(dWorldQuat);

    console.log(`\n=== DOOR NODE TRANSFORM ===`);
    console.log(`World Pos: [${dWorldPos.toArray().map(v=>v.toFixed(3))}]`);
    console.log(`World Rot (Euler deg): [${(euler.x*180/Math.PI).toFixed(1)}, ${(euler.y*180/Math.PI).toFixed(1)}, ${(euler.z*180/Math.PI).toFixed(1)}]`);
    console.log(`World Scale: [${dWorldScale.toArray().map(v=>v.toFixed(3))}]`);
  }

});

