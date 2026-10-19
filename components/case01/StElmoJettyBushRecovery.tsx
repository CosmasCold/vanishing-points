"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { stElmoTerrainHeight as stElmoBaseTerrainHeight } from "./StElmoTerrainMath";

const BUSH_PATH = "/objects/case01/foliage_bush.glb";

interface BushSource {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

interface BushPlacement {
  x: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotation: number;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function coastalLipZ(x: number) {
  return (
    15.15 +
    0.22 * Math.sin(x * 0.052) +
    0.10 * Math.sin(x * 0.137 + 0.8)
  );
}

function makeBushPlacements(): BushPlacement[] {
  const random = seededRandom(0x4a37793);
  const placements: BushPlacement[] = [];

  // Dense native-bush belt tied directly to the authoritative jetty lip.
  for (let i = 0; i < 118; i += 1) {
    const t = i / 117;
    const x = -123 + t * 246 + (random() - 0.5) * 1.6;
    const lip = coastalLipZ(x);
    const z = lip - 0.25 + random() * 2.6;
    const scale = THREE.MathUtils.lerp(0.26, 0.46, random());

    placements.push({
      x,
      z,
      scaleX: scale,
      scaleY: scale * THREE.MathUtils.lerp(0.92, 1.10, random()),
      scaleZ: scale,
      rotation: random() * Math.PI * 2,
    });
  }

  const pocketSeeds = [
    [-94, 18.0], [-72, 18.5], [-47, 17.0], [-20, 17.8],
    [8, 17.2], [33, 18.2], [58, 17.0], [86, 18.4], [108, 17.4],
  ] as const;

  for (const [baseX, baseZ] of pocketSeeds) {
    for (let i = 0; i < 4; i += 1) {
      const x = baseX + (random() - 0.5) * 4.6;
      const z = baseZ + (random() - 0.5) * 2.0;
      const scale = THREE.MathUtils.lerp(0.24, 0.43, random());
      placements.push({
        x,
        z,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.94, 1.08, random()),
        scaleZ: scale,
        rotation: random() * Math.PI * 2,
      });
    }
  }

  return placements;
}

function cloneSources(scene: THREE.Object3D): BushSource[] {
  scene.updateMatrixWorld(true);
  const sources: BushSource[] = [];

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry || !object.material) return;

    const sourceMaterial = Array.isArray(object.material)
      ? object.material[0]
      : object.material;

    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.computeBoundingSphere();

    const material = sourceMaterial.clone();
    if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
      material.transparent = false;
      material.alphaTest = Math.max(material.alphaTest, 0.35);
      material.depthWrite = true;
      material.depthTest = true;
      material.side = THREE.DoubleSide;
      material.roughness = Math.max(0.48, material.roughness);
      material.metalness = Math.min(0.04, material.metalness);
    }
    material.needsUpdate = true;

    sources.push({ geometry, material });
  });

  return sources;
}

export default function StElmoJettyBushRecovery() {
  const { scene } = useGLTF(BUSH_PATH);

  const meshes = useMemo(() => {
    const sources = cloneSources(scene);
    const placements = makeBushPlacements();
    const result: THREE.InstancedMesh[] = [];

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);

    for (const source of sources) {
      const inst = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      inst.name = "st-elmo-jetty-bush-recovery";
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = false;
      inst.userData.stElmoJettyBushRecovery = true;
      inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);

      for (let i = 0; i < placements.length; i += 1) {
        const p = placements[i];
        const terrainY = stElmoBaseTerrainHeight(p.x, p.z);
        position.set(p.x, terrainY - 0.07, p.z);
        quaternion.setFromAxisAngle(axis, p.rotation);
        scale.set(p.scaleX, p.scaleY, p.scaleZ);
        matrix.compose(position, quaternion, scale);
        inst.setMatrixAt(i, matrix);
      }

      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      result.push(inst);
    }

    return result;
  }, [scene]);

  return (
    <group name="st-elmo-jetty-bush-recovery">
      {meshes.map((mesh, index) => (
        <primitive key={`${mesh.name}-${index}`} object={mesh} dispose={null} />
      ))}
    </group>
  );
}

useGLTF.preload(BUSH_PATH);
