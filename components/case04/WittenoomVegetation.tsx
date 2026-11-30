"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { groundHeight, roadDistance, STRUCTURES } from "./wittenoomLayout";
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function grassGeometry() {
  const p: number[] = [];
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996,
      r = 0.32 + (i % 4) * 0.11,
      h = 0.24 + (i % 5) * 0.055,
      c = Math.cos(a),
      s = Math.sin(a),
      w = 0.018;
    p.push(-s * w, 0, c * w, s * w, 0, -c * w, c * r, h, s * r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
function treeGeometries() {
  const trunk: THREE.BufferGeometry[] = [],
    leaves: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.075, 0.19, 4.9, 5);
  stem.translate(0, 2.45, 0);
  trunk.push(stem);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      h = 2.6 + i * 0.23;
    const branch = new THREE.CylinderGeometry(0.025, 0.07, 2, 4);
    branch.rotateZ(0.8);
    branch.rotateY(a);
    branch.translate(Math.cos(a) * 0.65, h, Math.sin(a) * 0.65);
    trunk.push(branch);
    const canopy = new THREE.IcosahedronGeometry(1, 1);
    canopy.scale(1.2, 0.55, 0.9);
    canopy.rotateY(a);
    canopy.translate(Math.cos(a) * 1.3, h + 0.9, Math.sin(a) * 1.3);
    leaves.push(canopy);
  }
  const result = {
    trunk: mergeGeometries(trunk)!,
    leaves: mergeGeometries(leaves)!,
  };
  for (const g of [...trunk, ...leaves]) g.dispose();
  return result;
}
function Instances({
  geometry,
  matrices,
  color,
  shadow = false,
}: {
  geometry: THREE.BufferGeometry;
  matrices: THREE.Matrix4[];
  color: string;
  shadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    matrices.forEach((v, i) => m.setMatrixAt(i, v));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, matrices.length]}
      castShadow={shadow}
      receiveShadow
    >
      <meshStandardMaterial
        color={color}
        roughness={1}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}
export default function WittenoomVegetation() {
  const data = useMemo(() => {
    const random = rng(410),
      grass = grassGeometry(),
      tree = treeGeometries();
    const chunks = new Map<
      string,
      { grass: THREE.Matrix4[]; trees: THREE.Matrix4[] }
    >();
    const o = new THREE.Object3D();
    for (let i = 0; i < 6200; i++) {
      const x = (random() - 0.5) * 1800,
        z = (random() - 0.5) * 1800;
      if (
        roadDistance(x, z) < 3 ||
        STRUCTURES.some(
          (s) =>
            Math.abs(x - s.x) < s.width / 2 + 4 &&
            Math.abs(z - s.z) < s.depth / 2 + 4,
        )
      )
        continue;
      const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
      if (!chunks.has(id)) chunks.set(id, { grass: [], trees: [] });
      const c = chunks.get(id)!;
      const isTree = i % 47 === 0,
        scale = isTree ? 0.65 + random() * 0.7 : 0.65 + random() * 0.95;
      o.position.set(x, groundHeight(x, z), z);
      o.rotation.set(0, random() * Math.PI * 2, 0);
      o.scale.setScalar(scale);
      o.updateMatrix();
      (isTree ? c.trees : c.grass).push(o.matrix.clone());
    }
    return { grass, tree, chunks: [...chunks.entries()] };
  }, []);
  return (
    <group name="Spinifex and sparse eucalypts · spatial instances">
      {data.chunks.map(([id, c]) => (
        <group key={id}>
          <Instances geometry={data.grass} matrices={c.grass} color="#948559" />
          {c.trees.length > 0 && (
            <>
              <Instances
                geometry={data.tree.trunk}
                matrices={c.trees}
                color="#b4a68e"
                shadow
              />
              <Instances
                geometry={data.tree.leaves}
                matrices={c.trees}
                color="#71785a"
                shadow
              />
            </>
          )}
        </group>
      ))}
    </group>
  );
}
