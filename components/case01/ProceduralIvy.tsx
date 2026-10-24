"use client";

import { useMemo } from "react";
import * as THREE from "three";

type Face = "front" | "back" | "left" | "right";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Procedural exterior ivy. All geometry is generated in KeeperHouse's normalized local space. */
export default function ProceduralIvy() {
  const generated = useMemo(() => {
    const random = seeded(19420314);
    const branchPositions: number[] = [];
    const leafPositions: THREE.Vector3[] = [];
    const leafRotations: THREE.Euler[] = [];
    const leafScales: number[] = [];
    const leafColors: THREE.Color[] = [];
    const green = ["#263e25", "#314b2a", "#405b32", "#1e3523", "#52613a"];

    const addFace = (face: Face, count: number) => {
      for (let vine = 0; vine < count; vine++) {
        const startX = (random() - 0.5) * (face === "left" || face === "right" ? 5.8 : 11.4);
        const startY = 0.18 + random() * 0.7;
        const startZ = (random() - 0.5) * 5.6;
        const height = 3.8 + random() * 6.5;
        const drift = (random() - 0.5) * 2.1;
        const wave = 0.12 + random() * 0.34;
        const steps = 22 + Math.floor(random() * 18);
        const pts: THREE.Vector3[] = [];

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const along = startX + drift * t + Math.sin(t * Math.PI * (2.0 + wave * 3.0) + vine) * wave;
          const y = startY + height * t;
          const zDrift = startZ + Math.sin(t * 8 + vine * 1.7) * 0.13;
          let p: THREE.Vector3;
          if (face === "front") p = new THREE.Vector3(along, y, 3.42 + Math.abs(zDrift) * 0.015);
          else if (face === "back") p = new THREE.Vector3(along, y, -3.42 - Math.abs(zDrift) * 0.015);
          else if (face === "left") p = new THREE.Vector3(-6.28 - Math.abs(zDrift) * 0.015, y, startZ + drift * t + Math.sin(t * 5 + vine) * 0.3);
          else p = new THREE.Vector3(6.28 + Math.abs(zDrift) * 0.015, y, startZ + drift * t + Math.sin(t * 5 + vine) * 0.3);
          pts.push(p);
          if (i > 1 && i < steps && i % 2 === 0) {
            const side = random() > 0.5 ? 1 : -1;
            const spread = 0.12 + random() * 0.42;
            const leaf = p.clone();
            if (face === "front" || face === "back") leaf.x += side * spread;
            else leaf.z += side * spread;
            leaf.y += (random() - 0.5) * 0.24;
            leafPositions.push(leaf);
            leafRotations.push(new THREE.Euler((random() - 0.5) * 0.9, face === "back" ? Math.PI : 0, (random() - 0.5) * 1.5));
            leafScales.push(0.65 + random() * 0.85);
            leafColors.push(new THREE.Color(green[Math.floor(random() * green.length)]));
            if (random() > 0.62) {
              const second = leaf.clone();
              if (face === "front" || face === "back") second.x += side * (0.13 + random() * 0.2);
              else second.z += side * (0.13 + random() * 0.2);
              second.y += (random() - 0.5) * 0.18;
              leafPositions.push(second);
              leafRotations.push(new THREE.Euler((random() - 0.5) * 0.9, face === "back" ? Math.PI : 0, (random() - 0.5) * 1.5));
              leafScales.push(0.55 + random() * 0.7);
              leafColors.push(new THREE.Color(green[Math.floor(random() * green.length)]));
            }
          }
        }
        for (const p of pts) branchPositions.push(p.x, p.y, p.z);
      }
    };

    // Broad growth over wall faces; the leaves deliberately cross window glass and trim.
    addFace("front", 27);
    addFace("back", 17);
    addFace("left", 13);
    addFace("right", 13);

    const branchGeometry = new THREE.BufferGeometry();
    branchGeometry.setAttribute("position", new THREE.Float32BufferAttribute(branchPositions, 3));
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.11, 0.13, 0, 0.28);
    leafShape.quadraticCurveTo(-0.11, 0.13, 0, 0);
    const leafGeometry = new THREE.ShapeGeometry(leafShape, 5);
    leafGeometry.computeVertexNormals();
    const leafMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, side: THREE.DoubleSide });
    const leafInstances = new THREE.InstancedMesh(leafGeometry, leafMaterial, leafPositions.length);
    leafInstances.name = "st-elmo-procedural-ivy-leaves";
    leafInstances.castShadow = true;
    leafInstances.receiveShadow = true;
    const dummy = new THREE.Object3D();
    leafPositions.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.copy(leafRotations[i]);
      dummy.scale.setScalar(leafScales[i]);
      dummy.updateMatrix();
      leafInstances.setMatrixAt(i, dummy.matrix);
      leafInstances.setColorAt(i, leafColors[i]);
    });
    leafInstances.instanceMatrix.needsUpdate = true;
    if (leafInstances.instanceColor) leafInstances.instanceColor.needsUpdate = true;
    leafInstances.userData.stElmoCollision = false;
    leafInstances.userData.stElmoFloor = false;
    return { branchGeometry, leafInstances, branchMaterial: new THREE.LineBasicMaterial({ color: "#263522", transparent: true, opacity: 0.94 }) };
  }, []);

  return (
    <group name="st-elmo-procedural-ivy" userData={{ stElmoCollision: false, stElmoFloor: false }}>
      <lineSegments geometry={generated.branchGeometry} material={generated.branchMaterial} frustumCulled={false} />
      <primitive object={generated.leafInstances} frustumCulled={false} />
    </group>
  );
}
