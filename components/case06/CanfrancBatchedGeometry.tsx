"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/** One draw call per material/mesh group, rather than a React mesh per repeated detail. */
export type CanfrancBox = readonly [
  x: number, y: number, z: number,
  width: number, height: number, depth: number,
  rotationX?: number, rotationY?: number, rotationZ?: number,
];

export function CanfrancBatchedBoxes({
  name,
  boxes,
  material,
  castShadow = false,
  receiveShadow = true,
}: {
  name: string;
  boxes: readonly CanfrancBox[];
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

/** Roof profiles are built in world metres, without rounded-cylinder stand-ins. */
export function createCanfrancRoof(
  width: number,
  length: number,
  eave: number,
  apex: number,
  zCenter = 0,
  hipped = false,
): THREE.BufferGeometry {
  // The centre and end pavilion caps are *hipped in both directions*, not
  // a barrel stretched along 32m and closed with giant flat end triangles.
  // Intermediate wings are true continuous mansard sections, all in metres.
  const nx = hipped ? 36 : 12;
  const nz = hipped ? Math.max(18, Math.ceil(length / 1.1)) : 1;
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
  const smooth = (v: number) => { const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t); };
  for(let j=0;j<=nz;j++) {
    const zz = -length/2+length*j/nz;
    const distToEnd = Math.min(zz+length/2,length/2-zz);
    const hip = hipped ? smooth(distToEnd / Math.min(5.5,length*.22)) : 1;
    for(let i=0;i<=nx;i++) {
      const xx = -width/2 + width*i/nx;
      const fromEdge = 1-Math.abs(xx)/(width*.5);
      // Steep lower mansard with a shallower upper crown.
      const lower = smooth(fromEdge / .27);
      const rise = hipped
        ? (1-Math.pow(1-fromEdge,2.65))*(apex-eave)
        : (lower*.80 + fromEdge*.20)*(apex-eave);
      vertices.push(xx,eave+rise*hip,zCenter+zz);
      uvs.push(i*width/nx/1.1, (zz+length/2)/1.1);
    }
  }
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) {
    const a=j*(nx+1)+i, b=a+1, c=a+(nx+1), d=c+1;
    indices.push(a,c,b,b,c,d);
  }
  // The wing gables have substantial eave-to-ridge end sections rather than
  // being left open and revealing the unfinished interior through the roof.
  if(!hipped) {
    for(const j of [0,nz]) {
      const mid=vertices.length/3;
      vertices.push(0,eave-.02,zCenter+(j===0?-1:1)*length/2);
      uvs.push(0,0);
      for(let i=0;i<nx;i++) {
        const a=j*(nx+1)+i;
        if(j===0)indices.push(mid,a,a+1);
        else indices.push(mid,a+1,a);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}

/** Historic semicircular stone archivolt, extruded toward the viewer. */
export function createCanfrancArch(
  radius = 1.35,
  thickness = 0.23,
  depth = 0.28,
): THREE.BufferGeometry {
  const pts: number[] = [];
  const uv: number[] = [];
  const tris: number[] = [];
  const steps = 20;
  // Cross-section lives in the YZ plane, open bottom at arch spring.
  for (let face = 0; face < 2; face++) {
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * i / steps;
      for (const r of [radius, radius + thickness]) {
        pts.push((face ? 0.5 : -0.5) * depth, Math.sin(a) * r, Math.cos(a) * r);
        uv.push(i / steps, r);
      }
    }
  }
  const side = 2 * (steps + 1);
  for (let i = 0; i < steps; i++) {
    const o = i * 2;
    for (const f of [0, side]) {
      if (f === 0) tris.push(f + o, f + o + 1, f + o + 2, f + o + 1, f + o + 3, f + o + 2);
      else tris.push(f + o, f + o + 2, f + o + 1, f + o + 1, f + o + 2, f + o + 3);
    }
    for (const offset of [0, 1]) {
      const a = o + offset, b = o + offset + 2;
      const c = side + a, d = side + b;
      if (offset === 0) tris.push(a, b, c, b, d, c);
      else tris.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(tris);
  geo.computeVertexNormals();
  return geo;
}

/** Reusable instancing for non-box authored geometry such as archivolts and pylons. */
export function CanfrancBatchedShapes({
  name, geometry, material, transforms, castShadow = false, receiveShadow = true,
}: {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  transforms: readonly CanfrancBox[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pos = new THREE.Vector3(), s = new THREE.Vector3();
    transforms.forEach((b, i) => {
      pos.set(b[0], b[1], b[2]);
      e.set(b[6] ?? 0, b[7] ?? 0, b[8] ?? 0, "YXZ");
      q.setFromEuler(e);
      s.set(b[3], b[4], b[5]);
      mesh.setMatrixAt(i, m.compose(pos, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [transforms]);
  if (!transforms.length) return null;
  return <instancedMesh name={name} ref={ref} args={[geometry, material, transforms.length]} castShadow={castShadow} receiveShadow />;
}
