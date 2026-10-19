"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { stElmoTerrainHeight } from "./StElmoTerrainMath";

const PATH_DIFF = "/objects/case01/textures/burned_ground_01_diff_1k.jpg";
const PATH_NOR = "/objects/case01/textures/burned_ground_01_nor_gl_1k.jpg";
const PATH_ROUGH = "/objects/case01/textures/burned_ground_01_rough_1k.jpg";

function trailCenterlineX(z: number) {
  const t = THREE.MathUtils.clamp((z + 142) / 144, 0, 1);
  return Math.sin(t * Math.PI * 2.1) * 1.25 + Math.sin(t * Math.PI * 5.4) * 0.55;
}

function trailWidthAt(t: number) {
  const base = 1.68;
  const wideSpots = 0.38 * Math.sin(t * Math.PI * 2.6) ** 2;
  const narrowChoke = -0.29 * Math.sin(t * Math.PI * 4.8) ** 2;
  const gentleNoise = 0.14 * Math.cos(t * Math.PI * 9.3);
  return THREE.MathUtils.clamp(base + wideSpots + narrowChoke + gentleNoise, 1.24, 2.30);
}

function getTrailBounds(z: number) {
  const t = THREE.MathUtils.clamp((z + 142) / 144, 0, 1);
  const cx = trailCenterlineX(z);
  const nominalHalfWidth = trailWidthAt(t) * 0.5;

  const leftNoise =
    Math.sin(z * 0.173 + 37.19) * 0.48 +
    Math.cos(z * 0.437 + 12.83) * 0.32 +
    Math.sin(z * 1.117 + 51.47) * 0.14 +
    Math.cos(z * 2.371 + 83.21) * 0.06;
  const leftBite = -Math.max(0, Math.sin(z * 0.281 + 19.34)) * 0.15;
  const leftHalfWidth = Math.max(0.48, nominalHalfWidth + leftNoise * 0.18 + leftBite);

  const rightNoise =
    Math.sin(z * 0.161 + 91.43) * 0.48 +
    Math.cos(z * 0.419 + 64.27) * 0.32 +
    Math.sin(z * 1.087 + 29.81) * 0.14 +
    Math.cos(z * 2.413 + 47.65) * 0.06;
  const rightBite = -Math.max(0, Math.sin(z * 0.317 + 73.12)) * 0.15;
  const rightHalfWidth = Math.max(0.48, nominalHalfWidth + rightNoise * 0.18 + rightBite);

  return {
    leftEdgeX: cx - leftHalfWidth,
    rightEdgeX: cx + rightHalfWidth,
  };
}

function buildGeometry(): THREE.BufferGeometry {
  const segments = 180;
  const zMin = -143;
  const zMax = 6;
  const seamLift = 0.026;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const z = THREE.MathUtils.lerp(zMin, zMax, t);
    const bounds = getTrailBounds(z);
    const leftX = bounds.leftEdgeX;
    const rightX = bounds.rightEdgeX;
    const leftY = stElmoTerrainHeight(leftX, z) + seamLift;
    const rightY = stElmoTerrainHeight(rightX, z) + seamLift;

    positions.push(leftX, leftY, z, rightX, rightY, z);
    uvs.push(0, (z - zMin) * 0.45, 1, (z - zMin) * 0.45);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export default function StElmoBurnedGroundTrail() {
  const [diff, normal, roughness] = useTexture(
    [PATH_DIFF, PATH_NOR, PATH_ROUGH],
    ([diff, normal, roughness]) => {
      diff.colorSpace = THREE.SRGBColorSpace;
      normal.colorSpace = THREE.NoColorSpace;
      roughness.colorSpace = THREE.NoColorSpace;

      for (const texture of [diff, normal, roughness]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
      }
    },
  );

  const geometry = useMemo(() => buildGeometry(), []);
  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: normal,
      roughnessMap: roughness,
      roughness: 0.92,
      metalness: 0.0,
      color: new THREE.Color("#ffffff"),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.FrontSide,
    });
    mat.name = "st-elmo-burned-ground-trail-recovery";
    mat.needsUpdate = true;
    return mat;
  }, [diff, normal, roughness]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <mesh
      name="st-elmo-burned-ground-trail-recovery"
      geometry={geometry}
      material={material}
      receiveShadow
      frustumCulled={false}
      renderOrder={3}
    />
  );
}
