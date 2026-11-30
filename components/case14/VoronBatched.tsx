"use client";

import React, { useCallback, useEffect, useMemo } from "react";
import * as THREE from "three";
import { partitionVoronInstances } from "./voronSpatialPartition";

export type B = readonly [
  x: number, y: number, z: number,
  w: number, h: number, d: number,
  rx?: number, ry?: number, rz?: number,
];

export type C = readonly [
  x: number, y: number, z: number,
  radius: number, height: number,
  rx?: number, ry?: number, rz?: number,
];

export interface InstanceTransform {
  p: readonly [number, number, number];
  r?: readonly [number, number, number];
  /** quaternion (x, y, z, w); takes precedence over Euler rotation */
  q?: readonly [number, number, number, number];
  s: readonly [number, number, number];
}

function VoronChunk<T>({
  name, items, geometry, material, matrixFor, castShadow, receiveShadow,
}: {
  name: string;
  items: readonly T[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrixFor: (item: T, matrix: THREE.Matrix4, position: THREE.Vector3,
    rotation: THREE.Quaternion, euler: THREE.Euler, scale: THREE.Vector3) => void;
  castShadow: boolean;
  receiveShadow: boolean;
}) {
  const setMesh = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    for (let i = 0; i < items.length; i++) {
      matrixFor(items[i], matrix, position, rotation, euler, scale);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, matrixFor]);

  return <instancedMesh name={name} ref={setMesh}
    args={[geometry, material, items.length]} castShadow={castShadow}
    receiveShadow={receiveShadow} frustumCulled />;
}

function boxMatrix(b: B, matrix: THREE.Matrix4, position: THREE.Vector3,
  rotation: THREE.Quaternion, euler: THREE.Euler, scale: THREE.Vector3) {
  position.set(b[0], b[1], b[2]);
  euler.set(b[6] ?? 0, b[7] ?? 0, b[8] ?? 0, "YXZ");
  rotation.setFromEuler(euler);
  scale.set(b[3], b[4], b[5]);
  matrix.compose(position, rotation, scale);
}

function cylinderMatrix(c: C, matrix: THREE.Matrix4, position: THREE.Vector3,
  rotation: THREE.Quaternion, euler: THREE.Euler, scale: THREE.Vector3) {
  position.set(c[0], c[1], c[2]);
  euler.set(c[5] ?? 0, c[6] ?? 0, c[7] ?? 0, "YXZ");
  rotation.setFromEuler(euler);
  scale.set(c[3], c[4], c[3]);
  matrix.compose(position, rotation, scale);
}

function transformMatrix(t: InstanceTransform, matrix: THREE.Matrix4,
  position: THREE.Vector3, rotation: THREE.Quaternion, euler: THREE.Euler,
  scale: THREE.Vector3) {
  position.set(...t.p);
  if (t.q) rotation.set(...t.q);
  else {
    euler.set(t.r?.[0] ?? 0, t.r?.[1] ?? 0, t.r?.[2] ?? 0, "YXZ");
    rotation.setFromEuler(euler);
  }
  scale.set(...t.s);
  matrix.compose(position, rotation, scale);
}

/** Hundreds of architectural boxes collapse into one draw call. */
export function VoronBoxes({
  name,
  boxes,
  material,
  castShadow = false,
  receiveShadow = true,
}: {
  name: string;
  boxes: readonly B[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const cells = useMemo(() => partitionVoronInstances(boxes, b => [b[0], b[1], b[2]]), [boxes]);

  if (!boxes.length) return null;
  return (
    <group name={name}>{cells.map(cell => <VoronChunk key={cell.key}
      name={`${name}:${cell.key}`} items={cell.items} geometry={geometry}
      material={material} matrixFor={boxMatrix} castShadow={castShadow}
      receiveShadow={receiveShadow} />)}</group>
  );
}

export function VoronCylinders({
  name,
  cylinders,
  material,
  castShadow = false,
  receiveShadow = true,
  radialSegments = 10,
}: {
  name: string;
  cylinders: readonly C[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  radialSegments?: number;
}) {
  const geometry = useMemo(
    () => new THREE.CylinderGeometry(1, 1, 1, radialSegments, 1),
    [radialSegments],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const cells = useMemo(() => partitionVoronInstances(cylinders, c => [c[0], c[1], c[2]]), [cylinders]);

  if (!cylinders.length) return null;
  return (
    <group name={name}>{cells.map(cell => <VoronChunk key={cell.key}
      name={`${name}:${cell.key}`} items={cell.items} geometry={geometry}
      material={material} matrixFor={cylinderMatrix} castShadow={castShadow}
      receiveShadow={receiveShadow} />)}</group>
  );
}

export function VoronInstances({
  name,
  geometry,
  material,
  transforms,
  castShadow = false,
  receiveShadow = false,
}: {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  transforms: readonly InstanceTransform[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const cells = useMemo(() => partitionVoronInstances(transforms, t => t.p), [transforms]);

  if (!transforms.length) return null;
  return (
    <group name={name}>{cells.map(cell => <VoronChunk key={cell.key}
      name={`${name}:${cell.key}`} items={cell.items} geometry={geometry}
      material={material} matrixFor={transformMatrix} castShadow={castShadow}
      receiveShadow={receiveShadow} />)}</group>
  );
}

/** Two crossed quads with a soft alpha silhouette: cheap grass / scrub tufts. */
export function createTuftGeometry(height = 0.9, width = 0.7): THREE.BufferGeometry {
  const h = height;
  const w = width / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const addQuad = (ax: number, az: number, bx: number, bz: number) => {
    const base = positions.length / 3;
    positions.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, h, az);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  addQuad(-w, 0, w, 0);
  addQuad(0, -w, 0, w);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function createGrassAlphaTexture(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 46; i++) {
    const x = size / 2 + (Math.random() - 0.5) * size * 0.7;
    const lean = (Math.random() - 0.5) * 55;
    const hh = size * (0.35 + Math.random() * 0.6);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.random() * 0.5})`;
    ctx.lineWidth = 1 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, size);
    ctx.quadraticCurveTo(x + lean * 0.4, size - hh * 0.55, x + lean, size - hh);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
