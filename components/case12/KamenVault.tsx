"use client";

import React, { useMemo } from "react";
import * as THREE from "three";

/**
 * Shared vault construction. A tunnel section is a genuine swept shell:
 * vertical springing walls carrying a segmental/elliptical arch, built as one
 * watertight surface. No "curved texture on a box".
 */

export interface VaultProfilePoint {
  x: number;
  y: number;
}

export function vaultProfile(width: number, crown: number, springing: number, archSegs = 22): VaultProfilePoint[] {
  const hw = width / 2;
  const ry = Math.max(0.4, crown - springing);
  const pts: VaultProfilePoint[] = [{ x: -hw, y: 0 }, { x: -hw, y: springing }];
  for (let i = 1; i <= archSegs; i++) {
    const a = Math.PI - (i / archSegs) * Math.PI;
    pts.push({ x: Math.cos(a) * hw, y: springing + Math.sin(a) * ry });
  }
  pts.push({ x: hw, y: 0 });
  return pts;
}

export function buildVaultGeometry(
  length: number,
  width: number,
  crown: number,
  springing: number,
  ribsAlongLength = 1,
): THREE.BufferGeometry {
  const profile = vaultProfile(width, crown, springing);
  const cols = profile.length;
  const rows = Math.max(2, ribsAlongLength);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const z = -length / 2 + (r / (rows - 1)) * length;
    for (let c = 0; c < cols; c++) {
      positions.push(profile[c].x, profile[c].y, z);
      uvs.push(c / (cols - 1), z / 8);
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // inward-facing winding
      indices.push(a, b, d, b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface VaultProps {
  length: number;
  width: number;
  crown: number;
  springing?: number;
  position?: [number, number, number];
  rotationY?: number;
  material: THREE.Material;
  /** Interior structural ribs every N metres; 0 disables. */
  ribSpacing?: number;
  ribMaterial?: THREE.Material;
  ribDepth?: number;
  name?: string;
}

export function Vault({
  length,
  width,
  crown,
  springing = 7,
  position = [0, 0, 0],
  rotationY = 0,
  material,
  ribSpacing = 8,
  ribMaterial,
  ribDepth = 0.42,
  name,
}: VaultProps) {
  const shell = useMemo(
    () => buildVaultGeometry(length, width, crown, springing, Math.max(2, Math.ceil(length / 4))),
    [length, width, crown, springing],
  );
  const ribGeo = useMemo(
    () => buildVaultGeometry(ribDepth, Math.max(1, width - 0.35), Math.max(0.6, crown - 0.28), springing - 0.12, 2),
    [ribDepth, width, crown, springing],
  );
  const ribCount = ribSpacing > 0 ? Math.floor(length / ribSpacing) : 0;

  return (
    <group position={position} rotation={[0, rotationY, 0]} name={name}>
      <mesh geometry={shell} material={material} receiveShadow castShadow />
      {ribMaterial && ribCount > 0 &&
        Array.from({ length: ribCount }, (_, i) => {
          const z = -length / 2 + ribSpacing * (i + 0.5);
          return (
            <mesh
              key={`rib-${i}`}
              geometry={ribGeo}
              material={ribMaterial}
              position={[0, 0, z]}
              receiveShadow
            />
          );
        })}
    </group>
  );
}

export interface ArchWallProps {
  width: number;
  height: number;
  thickness: number;
  openingWidth: number;
  openingSpringing: number;
  openingCrown: number;
  position?: [number, number, number];
  rotationY?: number;
  material: THREE.Material;
}

/** A wall pierced by a true arched opening — used at every gallery junction. */
export function ArchWall({
  width,
  height,
  thickness,
  openingWidth,
  openingSpringing,
  openingCrown,
  position = [0, 0, 0],
  rotationY = 0,
  material,
}: ArchWallProps) {
  const geo = useMemo(() => {
    const hw = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(-hw, height);
    shape.lineTo(hw, height);
    shape.lineTo(hw, 0);
    shape.lineTo(-hw, 0);

    const hole = new THREE.Path();
    const ohw = openingWidth / 2;
    const ry = Math.max(0.4, openingCrown - openingSpringing);
    hole.moveTo(-ohw, 0);
    hole.lineTo(-ohw, openingSpringing);
    for (let i = 1; i <= 24; i++) {
      const a = Math.PI - (i / 24) * Math.PI;
      hole.lineTo(Math.cos(a) * ohw, openingSpringing + Math.sin(a) * ry);
    }
    hole.lineTo(ohw, 0);
    hole.lineTo(-ohw, 0);
    shape.holes.push(hole);

    const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -thickness / 2);
    g.computeVertexNormals();
    return g;
  }, [width, height, thickness, openingWidth, openingSpringing, openingCrown]);

  return (
    <mesh
      geometry={geo}
      material={material}
      position={position}
      rotation={[0, rotationY, 0]}
      castShadow
      receiveShadow
    />
  );
}

/** A flat ring following the arch profile: archivolt / portal surround. */
export function archBandGeometry(
  width: number,
  springing: number,
  crown: number,
  band: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const ry = Math.max(0.4, crown - springing);
  const shape = new THREE.Shape();
  shape.moveTo(-hw - band, 0);
  shape.lineTo(-hw - band, springing + band);
  for (let i = 1; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    shape.lineTo(Math.cos(a) * (hw + band), springing + band + Math.sin(a) * (ry + band));
  }
  shape.lineTo(hw + band, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, springing);
  for (let i = 1; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    shape.lineTo(Math.cos(a) * hw, springing + Math.sin(a) * ry);
  }
  shape.lineTo(-hw, 0);
  shape.lineTo(-hw - band, 0);

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}
