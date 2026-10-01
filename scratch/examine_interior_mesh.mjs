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
  parentGroup.position.set(30, 0, -31);
  parentGroup.add(root);
  parentGroup.updateMatrixWorld(true);

  // Let's examine Main_Interior_0 and other meshes in detail:
  console.log("=== EXAMINING Main_Interior_0 GEOMETRY ===");
  const interiorMesh = root.getObjectByName("Main_Interior_0");
  if (interiorMesh) {
    const geom = interiorMesh.geometry;
    const pos = geom.attributes.position;
    const v = new THREE.Vector3();
    const interiorVerts = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      v.applyMatrix4(interiorMesh.matrixWorld);
      interiorVerts.push({ x: v.x, y: v.y, z: v.z });
    }
    console.log(`Total interior vertices: ${interiorVerts.length}`);
    const intBox = new THREE.Box3().setFromObject(interiorMesh);
    console.log("Interior Box min:", intBox.min.toArray().map(v=>v.toFixed(3)));
    console.log("Interior Box max:", intBox.max.toArray().map(v=>v.toFixed(3)));
    console.log("Interior Box size:", intBox.getSize(new THREE.Vector3()).toArray().map(v=>v.toFixed(3)));
  }

  // Let's examine all mesh names and their bounding boxes
  console.log("\n=== ALL MESHES RELATIVE TO [30, 0, -31] ===");
  root.traverse(obj => {
    if (obj.isMesh) {
      const b = new THREE.Box3().setFromObject(obj);
      console.log(`${obj.name}:
  X: [${b.min.x.toFixed(2)}, ${b.max.x.toFixed(2)}] (w=${(b.max.x-b.min.x).toFixed(2)})
  Y: [${b.min.y.toFixed(2)}, ${b.max.y.toFixed(2)}] (h=${(b.max.y-b.min.y).toFixed(2)})
  Z: [${b.min.z.toFixed(2)}, ${b.max.z.toFixed(2)}] (d=${(b.max.z-b.min.z).toFixed(2)})`);
    }
  });

  // Let's examine the door opening: what is in Main around the door?
  const doorBox = new THREE.Box3().setFromObject(root.getObjectByName("Door"));
  console.log("\nDoor World Box:", doorBox.min.toArray().map(v=>v.toFixed(3)), "to", doorBox.max.toArray().map(v=>v.toFixed(3)));
  console.log("Door World Size:", doorBox.getSize(new THREE.Vector3()).toArray().map(v=>v.toFixed(3)));

});

