"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type VeyrskBox = readonly [
  x: number, y: number, z: number,
  width: number, height: number, depth: number,
  rotationX?: number, rotationY?: number, rotationZ?: number,
];

export type VeyrskCylinder = readonly [
  x: number, y: number, z: number,
  radius: number, height: number,
  rotationX?: number, rotationY?: number, rotationZ?: number,
];

/**
 * Batched instance renderer for box primitives. Consolidates hundreds of
 * walls, beams, steps, shelves, and architectural blocks into a single draw call.
 */
export function VeyrskBatchedBoxes({
  name,
  boxes,
  material,
  castShadow = false,
  receiveShadow = true,
}: {
  name: string;
  boxes: readonly VeyrskBox[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const mat = new THREE.Matrix4(), rot = new THREE.Euler(), quat = new THREE.Quaternion();
    const pos = new THREE.Vector3(), scale = new THREE.Vector3();
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      pos.set(b[0], b[1], b[2]);
      rot.set(b[6] ?? 0, b[7] ?? 0, b[8] ?? 0, "YXZ");
      quat.setFromEuler(rot);
      scale.set(b[3], b[4], b[5]);
      mat.compose(pos, quat, scale);
      mesh.setMatrixAt(i, mat);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);

  if (!boxes.length) return null;
  return (
    <instancedMesh
      name={name}
      ref={ref}
      args={[geometry, material, boxes.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled
    />
  );
}

/**
 * Batched instance renderer for cylindrical columns, chimneys, industrial pipes,
 * and structural stanchions.
 */
export function VeyrskBatchedCylinders({
  name,
  cylinders,
  material,
  castShadow = false,
  receiveShadow = true,
}: {
  name: string;
  cylinders: readonly VeyrskCylinder[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 16), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const mat = new THREE.Matrix4(), rot = new THREE.Euler(), quat = new THREE.Quaternion();
    const pos = new THREE.Vector3(), scale = new THREE.Vector3();
    for (let i = 0; i < cylinders.length; i++) {
      const c = cylinders[i];
      pos.set(c[0], c[1], c[2]);
      rot.set(c[5] ?? 0, c[6] ?? 0, c[7] ?? 0, "YXZ");
      quat.setFromEuler(rot);
      scale.set(c[3], c[4], c[3]);
      mat.compose(pos, quat, scale);
      mesh.setMatrixAt(i, mat);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [cylinders]);

  if (!cylinders.length) return null;
  return (
    <instancedMesh
      name={name}
      ref={ref}
      args={[geometry, material, cylinders.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled
    />
  );
}

/**
 * Constructs an authentic Soviet arched steel mining set (arkovaya krep).
 * Formed from curved rolled steel I-beam channel sections with fishplate bolts.
 */
export function createVeyrskMiningArchGeometry(
  width: number = 3.6,
  height: number = 3.2,
  beamThick: number = 0.14,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfW = width / 2;
  const legH = height * 0.55;
  const rad = halfW;

  // Outer profile
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW, legH);
  shape.absarc(0, legH, rad, Math.PI, 0, false);
  shape.lineTo(halfW, 0);

  // Inner profile
  const innerRad = Math.max(0.1, rad - beamThick);
  shape.lineTo(halfW - beamThick, 0);
  shape.lineTo(halfW - beamThick, legH);
  shape.absarc(0, legH, innerRad, 0, Math.PI, true);
  shape.lineTo(-halfW + beamThick, 0);
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.16,
    bevelEnabled: false,
    steps: 1,
  };

  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geo.center();
  return geo;
}
