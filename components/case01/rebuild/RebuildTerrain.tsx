"use client";

import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { stElmoTerrainHeight } from "../StElmoTerrainMath";
import { evalGroundGeometryDeformation } from "../StElmoLocationTerrain";

function buildPrimaryTerrainGeometry() {
  const width = 440;
  const depth = 220;
  const segmentsX = 352;
  const segmentsZ = 220;
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  const coastalCutZ = (x: number) => {
    const ax = Math.abs(x);
    if (ax >= 118) return 14.7;
    if (ax <= 102) {
      return (
        15.15 +
        0.22 * Math.sin(x * 0.052) +
        0.10 * Math.sin(x * 0.137 + 0.8)
      );
    }
    const t = (ax - 102) / 16;
    const inner =
      15.15 +
      0.22 * Math.sin(x * 0.052) +
      0.10 * Math.sin(x * 0.137 + 0.8);
    return THREE.MathUtils.lerp(inner, 14.7, THREE.MathUtils.smoothstep(t, 0, 1));
  };

  for (let iz = 0; iz <= segmentsZ; iz += 1) {
    const z = 20 - (depth * iz) / segmentsZ;
    const v = 1 - iz / segmentsZ;
    for (let ix = 0; ix <= segmentsX; ix += 1) {
      const x = -width / 2 + (width * ix) / segmentsX;
      const u = ix / segmentsX;
      const yDeform = evalGroundGeometryDeformation(x, z);
      positions.push(x, stElmoTerrainHeight(x, z) - 0.05 + yDeform, z);
      uvs.push(u, v);
    }
  }

  const stride = segmentsX + 1;
  for (let iz = 0; iz < segmentsZ; iz += 1) {
    for (let ix = 0; ix < segmentsX; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;

      const ax = positions[a * 3];
      const bx = positions[b * 3];
      const cx = positions[c * 3];
      const dx = positions[d * 3];
      const az = positions[a * 3 + 2];
      const bz = positions[b * 3 + 2];
      const cz = positions[c * 3 + 2];
      const dz = positions[d * 3 + 2];
      const inside = (px: number, pz: number) => pz <= coastalCutZ(px) + 0.01;

      if (inside(ax, az) && inside(bx, bz) && inside(cx, cz)) {
        indices.push(a, b, c);
      }
      if (inside(bx, bz) && inside(dx, dz) && inside(cx, cz)) {
        indices.push(b, d, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildCoastalRockApronGeometry() {
  const coastalApronTopZ = (x: number) => {
    const ax = Math.abs(x);
    if (ax >= 118) return 14.7;
    if (ax <= 102) {
      return (
        15.15 +
        0.22 * Math.sin(x * 0.052) +
        0.10 * Math.sin(x * 0.137 + 0.8)
      );
    }
    const t = (ax - 102) / 16;
    const inner =
      15.15 +
      0.22 * Math.sin(x * 0.052) +
      0.10 * Math.sin(x * 0.137 + 0.8);
    return THREE.MathUtils.lerp(inner, 14.7, THREE.MathUtils.smoothstep(t, 0, 1));
  };

  const sections = [
    { x: -110, topY: stElmoTerrainHeight(-110, coastalApronTopZ(-110)) - 0.055, topZ: coastalApronTopZ(-110), toeY: -5.72, toeZ: 29.6 },
    { x: -82,  topY: stElmoTerrainHeight(-82, coastalApronTopZ(-82)) - 0.055,  topZ: coastalApronTopZ(-82),  toeY: -5.76, toeZ: 31.1 },
    { x: -54,  topY: stElmoTerrainHeight(-54, coastalApronTopZ(-54)) - 0.055,  topZ: coastalApronTopZ(-54),  toeY: -5.70, toeZ: 29.8 },
    { x: -27,  topY: stElmoTerrainHeight(-27, coastalApronTopZ(-27)) - 0.055,  topZ: coastalApronTopZ(-27),  toeY: -5.79, toeZ: 31.8 },
    { x: 0,    topY: stElmoTerrainHeight(0, coastalApronTopZ(0)) - 0.055,      topZ: coastalApronTopZ(0),    toeY: -5.74, toeZ: 30.7 },
    { x: 27,   topY: stElmoTerrainHeight(27, coastalApronTopZ(27)) - 0.055,     topZ: coastalApronTopZ(27),   toeY: -5.80, toeZ: 31.9 },
    { x: 54,   topY: stElmoTerrainHeight(54, coastalApronTopZ(54)) - 0.055,     topZ: coastalApronTopZ(54),   toeY: -5.71, toeZ: 30.0 },
    { x: 82,   topY: stElmoTerrainHeight(82, coastalApronTopZ(82)) - 0.055,     topZ: coastalApronTopZ(82),   toeY: -5.77, toeZ: 31.4 },
    { x: 110,  topY: stElmoTerrainHeight(110, coastalApronTopZ(110)) - 0.055,    topZ: coastalApronTopZ(110),  toeY: -5.70, toeZ: 29.5 },
  ];

  function sectionAtX(x: number) {
    if (x <= sections[0].x) return sections[0];
    if (x >= sections[sections.length - 1].x) return sections[sections.length - 1];
    for (let i = 0; i < sections.length - 1; i += 1) {
      const a = sections[i];
      const b = sections[i + 1];
      if (x >= a.x && x <= b.x) {
        const t = (x - a.x) / (b.x - a.x);
        return {
          x,
          topY: THREE.MathUtils.lerp(a.topY, b.topY, t),
          topZ: THREE.MathUtils.lerp(a.topZ, b.topZ, t),
          toeY: THREE.MathUtils.lerp(a.toeY, b.toeY, t),
          toeZ: THREE.MathUtils.lerp(a.toeZ, b.toeZ, t),
        };
      }
    }
    return sections[4];
  }

  const numCols = 112;
  const numRows = 30;
  const inlandOverlap = 3.5;
  const totalRows = numRows + 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c <= numCols; c += 1) {
      const u = c / numCols;
      const x = -110 + u * 220;
      const s = sectionAtX(x);

      if (r === 0) {
        const overlapZ = s.topZ - inlandOverlap;
        const overlapY = stElmoTerrainHeight(x, overlapZ) - 0.08;
        positions.push(x, overlapY, overlapZ);
        uvs.push(u, 0);
        continue;
      }

      if (r === 1) {
        const joinZ = s.topZ;
        const joinY = stElmoTerrainHeight(x, joinZ) - 0.055;
        positions.push(x, joinY, joinZ);
        uvs.push(u, 0.05);
        continue;
      }

      if (r === totalRows - 1) {
        positions.push(x, -6.65, s.toeZ + 1.15);
        uvs.push(u, 1.0);
        continue;
      }

      const t = (r - 2) / (numRows - 1);
      const eased = THREE.MathUtils.smoothstep(t, 0, 1);
      const s2 = sectionAtX(x);
      let y = THREE.MathUtils.lerp(s2.topY, s2.toeY, eased);
      let z = THREE.MathUtils.lerp(s2.topZ, s2.toeZ, eased);

      const shelfA = Math.sin(t * Math.PI * 3.0 + x * 0.031) * 0.20;
      const shelfB = Math.sin(t * Math.PI * 5.0 - x * 0.047) * 0.12;
      const shelfWeight = Math.sin(t * Math.PI);
      y += (shelfA + shelfB) * shelfWeight;

      positions.push(x, y, z);
      uvs.push(u, 0.05 + 0.9 * t);
    }
  }

  const stride = numCols + 1;
  for (let r = 0; r < totalRows - 1; r += 1) {
    for (let c = 0; c < numCols; c += 1) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export default function RebuildTerrain() {
  const [groundAlbedo, groundNormal, groundRoughness] = useTexture([
    "/objects/case01/mat0_c.jpg",
    "/objects/case01/mat0_n.jpg",
    "/objects/case01/mat0_r.jpg",
  ]);

  const [rockDiff, rockNor, rockRough] = useTexture([
    "/objects/case01/seaside_rock_diff_1k.jpg",
    "/objects/case01/seaside_rock_nor_gl_1k.jpg",
    "/objects/case01/seaside_rock_arm_1k.jpg",
  ]);

  const terrainGeometry = useMemo(() => buildPrimaryTerrainGeometry(), []);
  const cliffGeometry = useMemo(() => buildCoastalRockApronGeometry(), []);

  const groundMaterial = useMemo(() => {
    groundAlbedo.wrapS = THREE.RepeatWrapping;
    groundAlbedo.wrapT = THREE.RepeatWrapping;
    groundAlbedo.repeat.set(44, 22);
    groundAlbedo.colorSpace = THREE.SRGBColorSpace;
    groundAlbedo.needsUpdate = true;

    groundNormal.wrapS = THREE.RepeatWrapping;
    groundNormal.wrapT = THREE.RepeatWrapping;
    groundNormal.repeat.set(44, 22);
    groundNormal.colorSpace = THREE.NoColorSpace;
    groundNormal.needsUpdate = true;

    groundRoughness.wrapS = THREE.RepeatWrapping;
    groundRoughness.wrapT = THREE.RepeatWrapping;
    groundRoughness.repeat.set(44, 22);
    groundRoughness.colorSpace = THREE.NoColorSpace;
    groundRoughness.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      map: groundAlbedo,
      normalMap: groundNormal,
      roughnessMap: groundRoughness,
      roughness: 0.95,
      metalness: 0.02,
      color: new THREE.Color("#485342"),
    });
  }, [groundAlbedo, groundNormal, groundRoughness]);

  const rockMaterial = useMemo(() => {
    rockDiff.wrapS = THREE.RepeatWrapping;
    rockDiff.wrapT = THREE.RepeatWrapping;
    rockDiff.repeat.set(16, 16);
    rockDiff.colorSpace = THREE.SRGBColorSpace;
    rockDiff.needsUpdate = true;

    rockNor.wrapS = THREE.RepeatWrapping;
    rockNor.wrapT = THREE.RepeatWrapping;
    rockNor.repeat.set(16, 16);
    rockNor.colorSpace = THREE.NoColorSpace;
    rockNor.needsUpdate = true;

    rockRough.wrapS = THREE.RepeatWrapping;
    rockRough.wrapT = THREE.RepeatWrapping;
    rockRough.repeat.set(16, 16);
    rockRough.colorSpace = THREE.NoColorSpace;
    rockRough.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      map: rockDiff,
      normalMap: rockNor,
      roughnessMap: rockRough,
      roughness: 0.92,
      metalness: 0.05,
      color: new THREE.Color("#686a65"),
      side: THREE.DoubleSide,
    });
  }, [rockDiff, rockNor, rockRough]);

  useEffect(() => {
    return () => {
      terrainGeometry.dispose();
      cliffGeometry.dispose();
      groundMaterial.dispose();
      rockMaterial.dispose();
    };
  }, [terrainGeometry, cliffGeometry, groundMaterial, rockMaterial]);

  return (
    <group name="st-elmo-rebuild-terrain">
      <mesh
        name="st-elmo-rebuild-ground"
        geometry={terrainGeometry}
        material={groundMaterial}
        receiveShadow
      />
      <mesh
        name="st-elmo-rebuild-coastal-apron"
        geometry={cliffGeometry}
        material={rockMaterial}
        receiveShadow
      />
    </group>
  );
}
