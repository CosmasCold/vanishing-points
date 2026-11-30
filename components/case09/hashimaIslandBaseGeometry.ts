import * as THREE from "three";
import { PERIMETER } from "./hashimaLayout";

type Point = readonly [number, number];

/**
 * Engineered marine platform. The uninterrupted y=4 walkable surface remains
 * authoritative for gameplay, while the apron shoulder joins it to the
 * reinforced perimeter structure without overlaying the survey's pier access.
 */
export function createHashimaIslandBaseGeometry(perimeter: readonly Point[] = PERIMETER) {
  const shape = new THREE.Shape();
  perimeter.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  // Bevel the external edge only. The top remains precisely y=4 to keep all
  // building/pier/stair pads and terrain collision sampling unchanged.
  const deck = new THREE.ExtrudeGeometry(shape, {
    depth: 3.92,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.10,
    bevelSegments: 2,
    curveSegments: 2,
  });
  deck.rotateX(-Math.PI / 2);
  deck.translate(0, 0.04, 0); // top cap at 3.92 + .04 + .04 = 4.00
  deck.computeBoundingBox();
  deck.computeBoundingSphere();

  // Subtly inclined paved shoulder (separate from the much higher sea wall).
  // The shoulder does not obstruct navigation, and is a single consolidated
  // geometry; its height stays below the public observation paving (y=4.028).
  const shoulderPositions: number[] = [], shoulderNormals: number[] = [], shoulderUvs: number[] = [];
  const area = perimeter.reduce((s, [x, z], i) => {
    const [xx, zz] = perimeter[(i + 1) % perimeter.length];
    return s + x * zz - xx * z;
  }, 0);
  const sign = area < 0 ? 1 : -1;
  const contourNormals = perimeter.map((a, i) => {
    const b = perimeter[(i + 1) % perimeter.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const inv = 1 / (Math.hypot(dx, dz) || 1);
    return { x: -dz * inv * sign, z: dx * inv * sign };
  });
  let running = 0;
  for (let i = 0; i < perimeter.length; i++) {
    const [ax, az] = perimeter[i], [bx, bz] = perimeter[(i + 1) % perimeter.length];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    if (length < 0.01) continue;
    const nx = -dz / length * sign, nz = dx / length * sign;
    const count = Math.ceil(length / 2.5);
    for (let j = 0; j < count; j++) {
      const f0 = j / count, f1 = (j + 1) / count;
      const mx = ax + (f0 + f1) * 0.5 * dx, mz = az + (f0 + f1) * 0.5 * dz;
      if (mx > 84 && mz > 51 && mz < 65) continue; // pier and passenger access
      const buildVertex = (f: number, inset: number, y: number): [number, number, number, number, number] => {
        // Shared miter normals at survey corners prevent the apron shoulder
        // from opening a visible triangle between adjacent perimeter segments.
        let cornerNx = nx, cornerNz = nz, miter = 1;
        const corner = f === 0 ? i : f === 1 ? (i + 1) % perimeter.length : -1;
        if (corner >= 0) {
          const before = contourNormals[(corner - 1 + contourNormals.length) % contourNormals.length];
          const after = contourNormals[corner];
          const mx = before.x + after.x, mz = before.z + after.z;
          const mag = Math.hypot(mx, mz);
          if (mag > 0.1) {
            cornerNx = mx / mag; cornerNz = mz / mag;
            miter = Math.min(2.2, 1 / Math.max(0.40, cornerNx * after.x + cornerNz * after.z));
          }
        }
        const x = ax + dx * f - cornerNx * inset * miter;
        const z = az + dz * f - cornerNz * inset * miter;
        return [x, y, z, running + f * length, inset];
      };
      // The inner wall face is about 0.78 m landward of the survey curve.
      // This narrow shoulder has a recessed drainage line at 1.35 m inboard.
      const profile = [
        [0.76, 4.014], [1.14, 4.015], [1.32, 4.009],
        [1.49, 4.009], [1.71, 4.019], [2.85, 4.018],
      ];
      const p0 = profile.map(([off,y]) => buildVertex(f0, off, y));
      const p1 = profile.map(([off,y]) => buildVertex(f1, off, y));
      for (let k = 0; k < profile.length - 1; k++) {
        const verts = area > 0
          ? [p0[k],p0[k+1],p1[k+1],p0[k],p1[k+1],p1[k]]
          : [p0[k],p1[k+1],p0[k+1],p0[k],p1[k],p1[k+1]];
        // Orient consistently upward regardless of coastline winding.
        for (const v of verts) {
          shoulderPositions.push(v[0],v[1],v[2]);
          shoulderNormals.push(0,1,0);
          shoulderUvs.push(v[3],v[4]);
        }
      }
    }
    running += length;
  }
  const shoulder = new THREE.BufferGeometry();
  shoulder.setAttribute("position", new THREE.Float32BufferAttribute(shoulderPositions,3));
  shoulder.setAttribute("normal", new THREE.Float32BufferAttribute(shoulderNormals,3));
  shoulder.setAttribute("uv", new THREE.Float32BufferAttribute(shoulderUvs,2));
  shoulder.setAttribute("shoulderArc", new THREE.Float32BufferAttribute(shoulderUvs,2));
  shoulder.computeBoundingBox();
  shoulder.computeBoundingSphere();
  deck.userData.base = { surveyOutlinePreserved: true, walkingElevation: 4.0 };
  shoulder.userData.base = { integratesWith: "hashima-seawall-engineered-face", surface: "drainage shoulder" };
  return { deck, shoulder };
}
