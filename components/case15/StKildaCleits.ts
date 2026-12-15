/**
 * St Kilda cleits: dry-stone storage huts with turf-covered pitched roofs,
 * instanced from the deterministic placed list in stKildaLayout. Two
 * instanced meshes per cluster section (stone body, turf roof prism) share
 * per-instance matrices; colliders were generated from the same list.
 */

import * as THREE from "three";
import { CLEIT_CLUSTERS, stKildaCleits, type Cleit } from "./stKildaLayout";

export interface CleitSectionData {
  bodyMatrices: THREE.Matrix4[];
  roofMatrices: THREE.Matrix4[];
}

/** Unit cleit body: 1 x 1 x 1 box centred at origin (scaled per instance). */
export function cleitBodyGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

/** Unit turf roof prism: length 1 (X), width 1.22 (Z), peak 0.3 at ridge. */
export function cleitRoofGeometry(): THREE.BufferGeometry {
  const hx = 0.58;
  const hz = 0.61;
  const pk = 0.3;
  const verts = [
    -hx, 0, hz, hx, 0, hz, hx, pk, 0, -hx, 0, hz, hx, pk, 0, -hx, pk, 0,
    hx, 0, -hz, -hx, 0, -hz, -hx, pk, 0, hx, 0, -hz, -hx, pk, 0, hx, pk, 0,
    // gable triangles (stone ends read through the turf material at distance;
    // kept in the same geometry so the cluster stays two draw calls)
    -hx, 0, -hz, -hx, 0, hz, -hx, pk, 0,
    hx, 0, hz, hx, 0, -hz, hx, pk, 0,
  ];
  const uv: number[] = [];
  for (let i = 0; i < verts.length; i += 3) uv.push(verts[i] * 2, verts[i + 1] * 2 + verts[i + 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function matricesFor(cleits: Cleit[]): CleitSectionData {
  const body: THREE.Matrix4[] = [];
  const roof: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (const c of cleits) {
    const roofH = c.wid * 0.36;
    o.rotation.set(0, c.yaw, 0);
    o.position.set(c.x, c.y - 0.18, c.z);
    o.scale.set(c.len, c.h + 0.18, c.wid);
    o.updateMatrix();
    body.push(o.matrix.clone());
    o.position.set(c.x, c.y + c.h - 0.04, c.z);
    o.scale.set(c.len, roofH / 0.3, c.wid);
    o.updateMatrix();
    roof.push(o.matrix.clone());
  }
  return { bodyMatrices: body, roofMatrices: roof };
}

export function cleitClusterData(clusterId: string): CleitSectionData {
  return matricesFor(stKildaCleits().filter((c) => c.cluster === clusterId));
}

export function cleitSectionIds(): string[] {
  return CLEIT_CLUSTERS.map((c) => c.id);
}
