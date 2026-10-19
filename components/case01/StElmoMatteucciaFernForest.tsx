"use client";

import { useTexture } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { evalTrailAt, stElmoTerrainHeight } from "./StElmoLocationTerrain";

const FERN_ROOT = "/objects/case01/matteuccia-struthiopteris";
const FERN_PATHS = [
  `${FERN_ROOT}/matteucia_struthiopteris_1.obj`,
  `${FERN_ROOT}/matteucia_struthiopteris_2.obj`,
  `${FERN_ROOT}/matteucia_struthiopteris_3.obj`,
] as const;

const DIFFUSE_PATH = `${FERN_ROOT}/maps/matteuccia_struthiopteris_leaf_1_01_diffuse.jpg`;
const NORMAL_PATH = `${FERN_ROOT}/maps/matteuccia_struthiopteris_leaf_1_04_normal.jpg`;
const OPACITY_PATH = `${FERN_ROOT}/maps/matteuccia_struthiopteris_leaf_1_05_opacity.jpg`;

// These are intentionally off the trail itself. The fern mass fills the damp
// forest floor while preserving the existing player corridor and clearings.
const FERN_ANCHORS = [
  [-10, -128, 5, 5.5], [10, -121, 5, 5.0],
  [-16, -108, 6, 6.5], [17, -101, 6, 6.0],
  [-24, -91, 7, 7.0], [26, -86, 6, 6.5],
  [-17, -72, 7, 6.5], [21, -68, 7, 7.0],
  [-34, -58, 6, 7.5], [35, -54, 6, 7.0],
  [-49, -47, 5, 7.5], [48, -42, 5, 7.0],
  [-62, -76, 5, 7.0], [62, -71, 5, 7.0],
  [-74, -104, 5, 7.5], [76, -110, 5, 7.0],
  [-92, -63, 4, 8.0], [91, -66, 4, 7.5],
  [-108, -48, 4, 8.0], [108, -54, 4, 7.5],
  [-118, -79, 4, 7.0], [117, -86, 4, 7.0],
  [-82, -119, 4, 7.5], [88, -122, 4, 7.0],
  [-44, -126, 4, 6.5], [45, -130, 4, 6.5],
  // Additional woodland understory colonies (targeting 180-240 total placements)
  [-28, -115, 5, 6.0], [30, -112, 5, 6.0],
  [-38, -98, 5, 6.5], [40, -95, 5, 6.5],
  [-20, -52, 5, 5.5], [22, -48, 5, 5.5],
  [-12, -88, 4, 5.0], [14, -84, 4, 5.0],
  [-32, -75, 5, 6.0], [34, -72, 5, 6.0],
  [-55, -92, 4, 6.5], [56, -88, 4, 6.5],
  [-68, -58, 4, 7.0], [70, -52, 4, 7.0],
  [-8, -60, 5, 5.0], [8, -55, 5, 5.0],
  [-25, -132, 4, 5.5], [25, -135, 4, 5.5],
  [-48, -82, 4, 6.0], [50, -78, 4, 6.0],
  [-85, -95, 4, 6.5], [86, -98, 4, 6.5],
  // Three side hills & ridges colonies
  [-82, -45, 5, 7.0], [82, -45, 5, 7.0],
  [-88, -55, 5, 6.5], [88, -52, 5, 6.5],
  [-112, -88, 4, 6.5], [115, -86, 4, 6.5],
  [-75, -38, 5, 6.0], [76, -38, 5, 6.0],
  [-96, -48, 5, 6.5], [98, -48, 5, 6.5],
  [-122, -104, 4, 6.0], [122, -104, 4, 6.0],
  [-105, -118, 4, 6.0], [105, -118, 4, 6.0],
] as const;

const LARGE_TREE_EXCLUSION_ZONES = [
  { x: 0, z: 10.5, r: 12 },
  { x: 0, z: -1, r: 14 },
  { x: 30, z: -31, r: 8 },
  { x: 72, z: -104, r: 9 },
  { x: -128, z: -91, r: 12 },
  { x: 118, z: 27, r: 12 },
  { x: -104, z: -78, r: 10 },
  { x: 86, z: 10, r: 10 },
  { x: -52, z: -103, r: 9 },
];

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function prepareFernGeometry(scene: THREE.Group): THREE.BufferGeometry {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);

  let geo: THREE.BufferGeometry | null = null;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || geo) return;
    // OBJLoader geometry is loader-owned. Clone it before using it as a
    // component-owned instancing prototype.
    geo = mesh.geometry.clone();
  });

  return geo!;
}

export default function StElmoMatteucciaFernForest() {
  const fern1 = useLoader(OBJLoader, FERN_PATHS[0]);
  const fern2 = useLoader(OBJLoader, FERN_PATHS[1]);
  const fern3 = useLoader(OBJLoader, FERN_PATHS[2]);
  const [diffuseSource, normalSource, opacitySource] = useTexture([
    DIFFUSE_PATH,
    NORMAL_PATH,
    OPACITY_PATH,
  ]);

  // useTexture returns cached textures. Clone them before changing sampler
  // state or handing them to the component-owned material.
  const ownedTextures = useMemo(() => {
    const diffuse = diffuseSource.clone();
    const normal = normalSource.clone();
    const opacity = opacitySource.clone();

    diffuse.colorSpace = THREE.SRGBColorSpace;
    diffuse.wrapS = diffuse.wrapT = THREE.RepeatWrapping;
    normal.colorSpace = THREE.NoColorSpace;
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    opacity.colorSpace = THREE.NoColorSpace;
    opacity.wrapS = opacity.wrapT = THREE.RepeatWrapping;
    diffuse.anisotropy = normal.anisotropy = opacity.anisotropy = 4;

    diffuse.needsUpdate = true;
    normal.needsUpdate = true;
    opacity.needsUpdate = true;

    return { diffuse, normal, opacity };
  }, [diffuseSource, normalSource, opacitySource]);

  const { diffuse, normal, opacity } = ownedTextures;

  useEffect(() => {
    return () => {
      diffuse.dispose();
      normal.dispose();
      opacity.dispose();
    };
  }, [diffuse, normal, opacity]);


  const sharedMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: diffuse,
      normalMap: normal,
      alphaMap: opacity,
      transparent: false,
      alphaTest: 0.35,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.58,
      clearcoatRoughness: 0.20,
      ior: 1.333,
      reflectivity: 0.85,
    });
    mat.userData.isFoliage = true;
    mat.userData.stElmoUnderstoryFoliage = true;
    return mat;
  }, [diffuse, normal, opacity]);


  const geometries = useMemo(
    () => [
      prepareFernGeometry(fern1),
      prepareFernGeometry(fern2),
      prepareFernGeometry(fern3),
    ],
    [fern1, fern2, fern3],
  );

  // The fern geometries are cloned from the OBJ loader and therefore belong to
  // this component. The InstancedMesh primitives use dispose={null}, so release
  // these prototypes explicitly instead of touching the loader cache.
  useEffect(() => {
    return () => {
      const ownedGeometries = new Set<THREE.BufferGeometry>(geometries);
      ownedGeometries.forEach((geometry) => geometry.dispose());
    };
  }, [geometries]);

  const placements = useMemo(() => {
    const random = seededRandom(0x57A31F);
    const result: { x: number; z: number; scale: number; rotation: number; variant: number }[] = [];

    FERN_ANCHORS.forEach(([ax, az, count, radius]) => {
      for (let i = 0; i < count; i += 1) {
        const angle = random() * Math.PI * 2;
        const distance = i === 0 ? random() * 0.55 : 0.7 + random() * radius;
        const x = ax + Math.cos(angle) * distance;
        const z = az + Math.sin(angle) * distance;

        if (Math.abs(x) > 132 || z < -136 || z > -8) continue;
        const trail = evalTrailAt(x, z);
        if (trail.inPath || trail.signedDistToEdge > -3.2) continue;

        let blocked = false;
        for (const zone of LARGE_TREE_EXCLUSION_ZONES) {
          const dx = x - zone.x;
          const dz = z - zone.z;
          if (dx * dx + dz * dz < (zone.r + 2.5) ** 2) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        // Variant distribution with noticeably smaller understory scale (0.20–0.48m)
        // Hierarchy: Matteuccia (SMALLEST) < Poly Haven Fern 02 (MEDIUM) < Big Ferns (LARGER)
        const roll = random();
        const variant = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2;
        const scale = 0.20 + random() * 0.28;

        result.push({ x, z, scale, rotation: random() * Math.PI * 2, variant });
      }
    });

    return result;
  }, []);

  const instancedMeshes = useMemo(() => {
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    const meshes: THREE.InstancedMesh[] = [];

    [0, 1, 2].forEach((v) => {
      const items = placements.filter((p) => p.variant === v);
      const geo = geometries[v];
      if (!geo || !items.length) return;

      const inst = new THREE.InstancedMesh(geo, sharedMaterial, items.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      items.forEach((item, idx) => {
        pos.set(item.x, stElmoTerrainHeight(item.x, item.z) + 0.025, item.z);
        euler.set(0, item.rotation, 0);
        quat.setFromEuler(euler);
        sca.set(item.scale, item.scale, item.scale);
        mat4.compose(pos, quat, sca);
        inst.setMatrixAt(idx, mat4);
      });

      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      meshes.push(inst);
    });

    return meshes;
  }, [geometries, sharedMaterial, placements]);

  useEffect(() => {
    return () => {
      // The material is created by this component, while the three textures
      // come from drei's shared useTexture cache and remain cache-owned.
      sharedMaterial.dispose();
    };
  }, [sharedMaterial]);

  return (
    <group name="st-elmo-matteuccia-struthiopteris-forest">
      {instancedMeshes.map((mesh, index) => (
        <primitive key={`matteuccia-inst-${index}`} object={mesh} dispose={null} />
      ))}
    </group>
  );
}

useLoader.preload?.(OBJLoader, FERN_PATHS[0]);

