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
  root.position.set(-center.x * normalizationScale, -bounds.min.y * normalizationScale, -center.z * normalizationScale);
  root.scale.setScalar(normalizationScale);

  const parent = new THREE.Group();
  parent.position.set(30, 0.6438, -31);
  parent.add(root);
  parent.updateMatrixWorld(true);

  // 1. Inspect Main_Glass_0
  const glass = root.getObjectByName('Main_Glass_0');
  if (glass) {
    const pos = glass.geometry.attributes.position;
    const v = new THREE.Vector3();
    const glassVerts = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      v.applyMatrix4(glass.matrixWorld);
      glassVerts.push(v.clone());
    }
    console.log('Glass vertices count:', glassVerts.length);

    // Group vertices by clusters
    const clusters = [];
    glassVerts.forEach(p => {
      let c = clusters.find(cl => Math.hypot(cl.center.x - p.x, cl.center.z - p.z) < 0.8);
      if (!c) {
        c = { center: p.clone(), pts: [p] };
        clusters.push(c);
      } else {
        c.pts.push(p);
        c.center.add(p).multiplyScalar(0.5);
      }
    });
    console.log('--- WINDOW GLASS CLUSTERS ---');
    clusters.forEach((c, idx) => {
      const b = new THREE.Box3().setFromPoints(c.pts);
      console.log(`Window #${idx + 1}:
  X: [${b.min.x.toFixed(3)}, ${b.max.x.toFixed(3)}] (center=${((b.min.x+b.max.x)/2).toFixed(3)}, width=${(b.max.x-b.min.x).toFixed(3)})
  Y: [${b.min.y.toFixed(3)}, ${b.max.y.toFixed(3)}] (bottom=${b.min.y.toFixed(3)}, top=${b.max.y.toFixed(3)}, height=${(b.max.y-b.min.y).toFixed(3)})
  Z: [${b.min.z.toFixed(3)}, ${b.max.z.toFixed(3)}] (center=${((b.min.z+b.max.z)/2).toFixed(3)}, depth=${(b.max.z-b.min.z).toFixed(3)})`);
    });
  }

  // 2. Check for porch / steps in shed GLB near the door
  console.log('\n--- CHECKING FOR PORCH / STEPS IN SHED GLB ---');
  root.traverse(obj => {
    if (obj.isMesh && obj.name !== 'Main_Glass_0') {
      const pos = obj.geometry.attributes.position;
      const v = new THREE.Vector3();
      const nearDoor = [];
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        v.applyMatrix4(obj.matrixWorld);
        // Look in front of the door (X in [25.0, 28.5], Z in [-30.7, -28.0], Y < 1.5)
        if (v.x >= 25.0 && v.x <= 28.5 && v.z >= -30.7 && v.z <= -28.0 && v.y < 1.5) {
          nearDoor.push(v.clone());
        }
      }
      if (nearDoor.length > 0) {
        const b = new THREE.Box3().setFromPoints(nearDoor);
        console.log(`Mesh "${obj.name}" near door: ${nearDoor.length} vertices
  X: [${b.min.x.toFixed(3)}, ${b.max.x.toFixed(3)}]
  Y: [${b.min.y.toFixed(3)}, ${b.max.y.toFixed(3)}]
  Z: [${b.min.z.toFixed(3)}, ${b.max.z.toFixed(3)}]`);
      }
    }
  });
});

