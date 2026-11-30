import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export type BoneKind =
  | "femur"
  | "humerus"
  | "tibia"
  | "rib"
  | "vertebra"
  | "pelvis"
  | "phalange";
const Y = new T.Vector3(0, 1, 0);
function ellipsoid(
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  quality = 0,
) {
  const g = new T.SphereGeometry(
    1,
    quality === 0 ? 10 : quality === 1 ? 6 : 4,
    quality === 0 ? 7 : quality === 1 ? 4 : 2,
  );
  g.scale(a, b, c);
  g.translate(x, y, z);
  return g;
}
function shaft(length: number, kind: BoneKind, quality = 0) {
  const positions: number[] = [],
    indices: number[] = [];
  const rings = quality === 0 ? 14 : quality === 1 ? 6 : 3,
    sides = quality === 0 ? 10 : quality === 1 ? 6 : 4;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const flared = 0.011 + Math.pow(Math.abs(t - 0.5) * 2, 4) * 0.012;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const triangular =
        kind === "tibia"
          ? 1 + 0.2 * Math.cos(3 * a)
          : 1 + 0.06 * Math.sin(a * 3 + t * 4);
      positions.push(
        Math.cos(a) * flared * triangular + 0.012 * Math.sin(t * Math.PI),
        length * (t - 0.5),
        Math.sin(a) * flared * (kind === "humerus" ? 0.83 : 1) +
          0.006 * Math.sin(t * 5),
      );
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function merge(parts: T.BufferGeometry[]) {
  const g = mergeGeometries(
    parts.map((p) => {
      p.deleteAttribute("uv");
      return p.index ? p.toNonIndexed() : p;
    }),
  );
  parts.forEach((p) => p.dispose());
  return g;
}
function longBone(kind: "femur" | "humerus" | "tibia", quality = 0) {
  const length = { femur: 0.43, humerus: 0.31, tibia: 0.37 }[kind],
    p = [shaft(length, kind, quality)];
  if (kind === "femur") {
    p.push(
      ellipsoid(-0.031, length * 0.48, 0, 0.025, 0.027, 0.026, quality),
      ellipsoid(0.009, length * 0.42, 0, 0.026, 0.036, 0.023, quality),
      ellipsoid(0.02, length * 0.48, 0, 0.016, 0.022, 0.017, quality),
    );
  } else
    p.push(
      ellipsoid(
        -0.008,
        length * 0.47,
        0,
        0.028,
        kind === "tibia" ? 0.017 : 0.031,
        0.027,
        quality,
      ),
    );
  for (const side of [-1, 1])
    p.push(
      ellipsoid(
        side * 0.016,
        -length * 0.48,
        0.005,
        0.019,
        0.025,
        kind === "humerus" ? 0.017 : 0.026,
        quality,
      ),
    );
  return merge(p);
}
export function createAnatomicalGeometries(
  quality = 0,
): Record<BoneKind, T.BufferGeometry> {
  const ribPath = new T.CatmullRomCurve3(
    Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12) * Math.PI * 1.55;
      return new T.Vector3(
        Math.cos(t) * 0.12,
        Math.sin(t) * 0.055,
        (i / 12 - 0.5) * 0.1,
      );
    }),
  );
  const rib = new T.TubeGeometry(ribPath, 16, 0.0065, 6, false);
  const arch = new T.TorusGeometry(0.025, 0.008, 6, 12, Math.PI * 1.6);
  arch.rotateX(Math.PI / 2);
  arch.translate(0, 0, -0.018);
  const vertebra = merge([
    ellipsoid(0, 0, 0.015, 0.027, 0.018, 0.022),
    arch,
    shaft(0.064, "phalange")
      .rotateZ(Math.PI / 2)
      .translate(0, 0, -0.017),
    ellipsoid(0, 0, -0.049, 0.008, 0.01, 0.027),
  ]);
  // Paired os coxae: expanded iliac blades, acetabular rim and real obturator holes.
  const pelvisParts: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const s = new T.Shape();
    s.moveTo(0.015, -0.045);
    s.bezierCurveTo(0.035, -0.09, 0.105, -0.09, 0.108, -0.03);
    s.bezierCurveTo(0.095, 0.008, 0.145, 0.065, 0.13, 0.115);
    s.bezierCurveTo(0.09, 0.145, 0.04, 0.125, 0.018, 0.067);
    s.lineTo(0.015, -0.045);
    const hole = new T.Path();
    hole.absellipse(0.062, -0.035, 0.025, 0.033, 0, Math.PI * 2, true, 0);
    s.holes.push(hole);
    const g = new T.ExtrudeGeometry(s, {
      depth: 0.012,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.005,
      bevelThickness: 0.004,
      curveSegments: 10,
    });
    g.scale(side, 1, 1);
    if (side < 0) {
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i += 3) {
        const x = new T.Vector3().fromBufferAttribute(a, i),
          z = new T.Vector3().fromBufferAttribute(a, i + 2);
        a.setXYZ(i, z.x, z.y, z.z);
        a.setXYZ(i + 2, x.x, x.y, x.z);
      }
      g.computeVertexNormals();
    }
    pelvisParts.push(g);
    const rim = new T.TorusGeometry(0.022, 0.005, 6, 12);
    rim.rotateY(side * 0.5);
    rim.translate(side * 0.06, 0.005, 0.018);
    pelvisParts.push(rim);
  }
  pelvisParts.push(ellipsoid(0, 0.02, -0.01, 0.021, 0.052, 0.013));
  return {
    femur: longBone("femur", quality),
    humerus: longBone("humerus", quality),
    tibia: longBone("tibia", quality),
    rib,
    vertebra,
    pelvis: merge(pelvisParts),
    phalange: merge([
      shaft(0.055, "phalange", quality),
      ellipsoid(0, 0.024, 0, 0.012, 0.009, 0.01, quality),
      ellipsoid(0, -0.025, 0, 0.01, 0.008, 0.009, quality),
    ]),
  };
}
export function boneBetween(
  a: T.Vector3,
  b: T.Vector3,
  length: number,
  width = 1,
) {
  const d = b.clone().sub(a);
  return new T.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new T.Quaternion().setFromUnitVectors(Y, d.clone().normalize()),
    new T.Vector3(width, d.length() / length, width),
  );
}
