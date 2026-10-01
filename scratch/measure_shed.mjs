import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const filePath = path.resolve('public/objects/case01/worn_shed_pbr_game-ready.glb');
const buffer = fs.readFileSync(filePath);
const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, '', (gltf) => {
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  console.log("=== RAW GLB SCENE HIERARCHY ===");
  root.traverse((obj) => {
    const isMesh = obj.isMesh;
    console.log(`- [${obj.type}] "${obj.name}" (pos: ${obj.position.toArray().map(v=>v.toFixed(3))}, rot: ${obj.rotation.toArray().slice(0,3).map(v=>v.toFixed(3))}, scale: ${obj.scale.toArray().map(v=>v.toFixed(3))})`);
    if (isMesh) {
      const geom = obj.geometry;
      geom.computeBoundingBox();
      console.log(`   Geometry: ${geom.attributes.position.count} vertices, bbox: min=${geom.boundingBox.min.toArray().map(v=>v.toFixed(3))}, max=${geom.boundingBox.max.toArray().map(v=>v.toFixed(3))}`);
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => console.log(`   Material: "${m.name}", type: ${m.type}, map: ${m.map ? 'yes' : 'no'}`));
      }
    }
  });

  const rawBounds = new THREE.Box3().setFromObject(root);
  const rawCenter = new THREE.Vector3();
  const rawSize = new THREE.Vector3();
  rawBounds.getCenter(rawCenter);
  rawBounds.getSize(rawSize);

  console.log("\n=== RAW BOUNDS ===");
  console.log("min:", rawBounds.min.toArray().map(v=>v.toFixed(3)));
  console.log("max:", rawBounds.max.toArray().map(v=>v.toFixed(3)));
  console.log("center:", rawCenter.toArray().map(v=>v.toFixed(3)));
  console.log("size:", rawSize.toArray().map(v=>v.toFixed(3)));

  // Test the exact normalization from StElmoLocationTerrain.tsx:
  // const normalizationScale = 0.015;
  // root.position.set(-center.x * normalizationScale, -bounds.min.y * normalizationScale, -center.z * normalizationScale);
  // root.scale.setScalar(normalizationScale);
  const normRoot = root.clone(true);
  normRoot.updateMatrixWorld(true);
  const normBounds = new THREE.Box3().setFromObject(normRoot);
  const normCenter = new THREE.Vector3();
  normBounds.getCenter(normCenter);

  const normalizationScale = 0.015;
  normRoot.position.set(
    -normCenter.x * normalizationScale,
    -normBounds.min.y * normalizationScale,
    -normCenter.z * normalizationScale,
  );
  normRoot.scale.setScalar(normalizationScale);

  const parentGroup = new THREE.Group();
  parentGroup.name = "st-elmo-maintenance-shed";
  parentGroup.position.set(30, 0, -31); // Y will be set by terrain
  parentGroup.add(normRoot);
  parentGroup.updateMatrixWorld(true);

  const worldBounds = new THREE.Box3().setFromObject(parentGroup);
  const worldSize = new THREE.Vector3();
  const worldCenter = new THREE.Vector3();
  worldBounds.getSize(worldSize);
  worldBounds.getCenter(worldCenter);

  console.log("\n=== NORMALIZED LOCAL BOUNDS (Scale = 0.015, origin at bottom center) ===");
  const localBounds = new THREE.Box3().setFromObject(normRoot);
  const localSize = new THREE.Vector3();
  localBounds.getSize(localSize);
  console.log("min:", localBounds.min.toArray().map(v=>v.toFixed(3)));
  console.log("max:", localBounds.max.toArray().map(v=>v.toFixed(3)));
  console.log("size (Width X, Height Y, Depth Z):", localSize.toArray().map(v=>v.toFixed(3)));

  console.log("\n=== WORLD BOUNDS AT [30, Y, -31] ===");
  console.log("min:", worldBounds.min.toArray().map(v=>v.toFixed(3)));
  console.log("max:", worldBounds.max.toArray().map(v=>v.toFixed(3)));
  console.log("size:", worldSize.toArray().map(v=>v.toFixed(3)));

  // Vertex position analysis in local coordinates to find opening / doors
  const vertices = [];
  normRoot.updateMatrixWorld(true);
  normRoot.traverse((obj) => {
    if (obj.isMesh) {
      const posAttr = obj.geometry.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i);
        v.applyMatrix4(obj.matrixWorld); // world relative to parentGroup
        // Make relative to shed origin [30, 0, -31]
        vertices.push(new THREE.Vector3(v.x - 30, v.y, v.z - (-31)));
      }
    }
  });

  console.log(`\nCollected ${vertices.length} vertices in shed local space (relative to [30, 0, -31]).`);

  // Find min/max in X, Y, Z
  const xs = vertices.map(v => v.x);
  const ys = vertices.map(v => v.y);
  const zs = vertices.map(v => v.z);
  console.log(`Local X range: [${Math.min(...xs).toFixed(3)}, ${Math.max(...xs).toFixed(3)}]`);
  console.log(`Local Y range: [${Math.min(...ys).toFixed(3)}, ${Math.max(...ys).toFixed(3)}]`);
  console.log(`Local Z range: [${Math.min(...zs).toFixed(3)}, ${Math.max(...zs).toFixed(3)}]`);

  // Analyze the 4 faces (North, South, East, West) to find where the door opening is
  // Let's find vertices near Y = 1.0 (chest height)
  const chestVerts = vertices.filter(v => v.y > 0.5 && v.y < 1.8);
  console.log(`Vertices at door height (Y in [0.5, 1.8]): ${chestVerts.length}`);

  // Histogram on X and Z for perimeter
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);

  // Check each face for openings:
  // Face +Z (South): z close to maxZ
  const southVerts = chestVerts.filter(v => v.z > maxZ - 0.4);
  // Face -Z (North): z close to minZ
  const northVerts = chestVerts.filter(v => v.z < minZ + 0.4);
  // Face +X (East): x close to maxX
  const eastVerts = chestVerts.filter(v => v.x > maxX - 0.4);
  // Face -X (West): x close to minX
  const westVerts = chestVerts.filter(v => v.x < minX + 0.4);

  console.log(`Face vertex counts (height 0.5 - 1.8):`);
  console.log(`  North (-Z): ${northVerts.length}`);
  console.log(`  South (+Z): ${southVerts.length}`);
  console.log(`  West  (-X): ${westVerts.length}`);
  console.log(`  East  (+X): ${eastVerts.length}`);

  // Let's inspect objects in the GLB to see if there's a door mesh
  root.traverse((obj) => {
    if (obj.name && /door|gate|open/i.test(obj.name)) {
      console.log(`Found candidate door object: "${obj.name}"`);
    }
  });

}, (err) => {
  console.error("Error loading GLTF:", err);
});

