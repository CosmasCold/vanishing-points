import * as T from "three";
import { boneBetween, type BoneKind } from "./sedlecAnatomy";
import { PYRAMIDS, CREST } from "./sedlecLayout";
export type PieceKind =
  | BoneKind
  | "skull0"
  | "skull1"
  | "skull2"
  | "wood"
  | "iron"
  | "gold"
  | "wax";
export interface Piece {
  kind: PieceKind;
  matrix: T.Matrix4;
  color: T.Color;
}
export interface Assembly {
  id: string;
  center: [number, number, number];
  radius: number;
  pieces: Piece[];
}
const lengths: Record<BoneKind, number> = {
  femur: 0.43,
  humerus: 0.31,
  tibia: 0.37,
  rib: 0.25,
  vertebra: 0.06,
  pelvis: 0.25,
  phalange: 0.055,
};
/** Stable seeded placement. Arrangement families have separate authored rules. */
export function createSedlecAssemblies(): Assembly[] {
  let seed = 18071870;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const result: Assembly[] = [];
  function assembly(
    id: string,
    center: [number, number, number],
    radius: number,
  ) {
    const a: Assembly = { id, center, radius, pieces: [] };
    result.push(a);
    return a;
  }
  function put(
    a: Assembly,
    kind: PieceKind,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = sx,
    sz = sx,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const c =
      kind === "wood"
        ? "#423026"
        : kind === "iron"
          ? "#34302a"
          : kind === "gold"
            ? "#a38340"
            : kind === "wax"
              ? "#dbd2ae"
              : new T.Color("#d2c8ad").multiplyScalar(0.84 + random() * 0.22);
    a.pieces.push({
      kind,
      matrix: new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
        new T.Vector3(sx, sy, sz),
      ),
      color: new T.Color(c),
    });
  }
  function skull(
    a: Assembly,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale = 1,
    tilt = 0.0,
  ) {
    put(
      a,
      `skull${Math.floor(random() * 3)}` as PieceKind,
      x,
      y,
      z,
      scale * (0.94 + random() * 0.1),
      scale,
      scale,
      tilt,
      yaw,
      (random() - 0.5) * 0.09,
    );
  }
  function bone(
    a: Assembly,
    kind: BoneKind,
    p: T.Vector3,
    q: T.Vector3,
    width = 1,
  ) {
    const count = Math.max(
      1,
      Math.ceil(p.distanceTo(q) / (lengths[kind] * 1.35)),
    );
    for (let i = 0; i < count; i++)
      a.pieces.push({
        kind,
        matrix: boneBetween(
          p.clone().lerp(q, i / count),
          p.clone().lerp(q, (i + 1) / count),
          lengths[kind],
          width,
        ),
        color: new T.Color("#d6ccaf").multiplyScalar(0.79 + random() * 0.24),
      });
  }
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  // Pyramids: broad octagonal shoulders and concave five-level timber profile.
  const profile = [
    [0.06, 1.75],
    [0.8, 1.72],
    [1.6, 1.43],
    [2.38, 1.16],
    [3.08, 0.83],
    [3.65, 0.39],
  ];
  for (const p of PYRAMIDS) {
    const a = assembly("pyramid-" + p.id, [p.x, 1.9, p.z], 2.5),
      core = assembly("pyramid-core-" + p.id, [p.x, 1.9, p.z], 1.7);
    const point = (ang: number, r: number, y: number) => {
      const sector = Math.PI / 4,
        local = (((ang % sector) + sector) % sector) - sector / 2,
        rr = (r * Math.cos(sector / 2)) / Math.cos(local);
      return V(p.x + Math.sin(ang) * rr, y, p.z + Math.cos(ang) * rr);
    };
    for (let level = 0; level < profile.length - 1; level++) {
      const [y0, r0] = profile[level],
        [y1, r1] = profile[level + 1];
      for (let side = 0; side < 8; side++) {
        const ang = ((side + 0.5) / 8) * Math.PI * 2,
          da = Math.PI / 4;
        const left = point(ang - da / 2, r0 + 0.09, y0),
          right = point(ang + da / 2, r0 + 0.09, y0),
          d = right.clone().sub(left),
          mid = left.clone().add(right).multiplyScalar(0.5);
        put(
          a,
          "wood",
          mid.x,
          mid.y,
          mid.z,
          0.065,
          0.07,
          d.length(),
          0,
          Math.atan2(d.x, d.z),
        );
        const top = point(ang - da / 2, r1 + 0.09, y1),
          base = point(ang - da / 2, r0 + 0.09, y0),
          up = top.clone().sub(base);
        a.pieces.push({
          kind: "wood",
          matrix: new T.Matrix4().compose(
            base.clone().add(top).multiplyScalar(0.5),
            new T.Quaternion().setFromUnitVectors(
              V(0, 1, 0),
              up.clone().normalize(),
            ),
            V(0.065, up.length(), 0.065),
          ),
          color: new T.Color("#49362b"),
        });
        // Front-facing skull bands alternate offsets and heights, never a perfect lattice.
        const count = Math.floor((r0 * da) / 0.19);
        for (let j = 0; j < count; j++) {
          const theta = ang + (j / (count - 1) - 0.5) * da * 0.91,
            pos = point(theta, r0 - 0.02, y0 + 0.08 + random() * 0.035);
          skull(
            a,
            pos.x,
            pos.y,
            pos.z,
            theta + (random() - 0.5) * 0.16,
            0.86 + random() * 0.12,
          );
        }
        // Dense cut bone ends and interlocking shafts in the visible shell, with cavities.
        const rows = Math.ceil((y1 - y0) / 0.075),
          cols = Math.ceil((r0 * da) / 0.075);
        for (let row = 0; row < rows; row++)
          for (let col = 0; col < cols; col++) {
            const t = (row + 0.4 + random() * 0.2) / rows,
              y = y0 + t * (y1 - y0),
              r = T.MathUtils.lerp(r0, r1, t),
              theta =
                ang +
                ((col + (row % 2) * 0.43 + random() * 0.12) / cols - 0.5) * da;
            const pos = point(theta, r + 0.015 + random() * 0.022, y),
              kind: BoneKind = ["femur", "humerus", "tibia"][
                Math.floor(random() * 3)
              ] as BoneKind;
            // End-on bones point into the pile, preserving recognizable condyles at its face.
            const into = point(
              theta,
              r - 0.23 - random() * 0.12,
              y + (random() - 0.5) * 0.075,
            );
            bone(a, kind, pos, into, 0.74 + random() * 0.22);
          }
        // A second, broken skull band breaks up the long-bone strata.
        for (let j = 0; j < count - 1; j++) {
          const theta = ang + (j / (count - 1) - 0.45) * da * 0.85,
            pos = point(theta, (r0 + r1) * 0.5 + 0.04, 0.5 * (y0 + y1));
          skull(a, pos.x, pos.y, pos.z, theta, 0.8);
        }
        // Denser inner backing bone & skull strata so no hollow voids peek through pyramid joints
        for (const off of [-0.15, -0.05, 0.05, 0.15]) {
          const pos = point(
            ang + off,
            (r0 + r1) * 0.5 - 0.18,
            (y0 + y1) * 0.5 + 0.08,
          );
          skull(core, pos.x, pos.y, pos.z, ang + off, 0.88);
          const posLow = point(ang + off, (r0 + r1) * 0.5 - 0.22, y0 + 0.18);
          bone(core, "femur", posLow, point(ang + off, (r0 + r1) * 0.5 - 0.48, y0 + 0.22), 0.90);
        }
      }
    }
    for (let j = 0; j < 12; j++) {
      const angle = (j / 12) * Math.PI * 2;
      skull(
        a,
        p.x + Math.sin(angle) * 0.35,
        3.67,
        p.z + Math.cos(angle) * 0.35,
        angle,
        0.82,
      );
      bone(
        a,
        "femur",
        V(p.x + Math.sin(angle) * 0.42, 3.55, p.z + Math.cos(angle) * 0.42),
        V(p.x + Math.sin(angle) * 0.18, 3.82, p.z + Math.cos(angle) * 0.18),
        0.74,
      );
    }
    // Crown: gilded Baroque arched royal crown with 8 curved ribs meeting at orb & trefoil cross finial.
    for (let j = 0; j < 32; j++) {
      const angle = (j / 32) * Math.PI * 2;
      put(
        a,
        "gold",
        p.x + Math.sin(angle) * 0.37,
        3.90,
        p.z + Math.cos(angle) * 0.37,
        0.08,
        0.075,
        0.036,
        0,
        angle,
      );
      if (j % 4 === 0) {
        // Curved Baroque crown arch rising smoothly from circlet to central orb
        for (let seg = 0; seg < 6; seg++) {
          const t0 = seg / 6, t1 = (seg + 1) / 6;
          const r0 = 0.37 * Math.cos(t0 * Math.PI * 0.48), r1 = 0.37 * Math.cos(t1 * Math.PI * 0.48);
          const y0 = 3.93 + 0.34 * Math.sin(t0 * Math.PI * 0.56), y1 = 3.93 + 0.34 * Math.sin(t1 * Math.PI * 0.56);
          const q0 = V(p.x + Math.sin(angle) * r0, y0, p.z + Math.cos(angle) * r0);
          const q1 = V(p.x + Math.sin(angle) * r1, y1, p.z + Math.cos(angle) * r1);
          const dv = q1.clone().sub(q0);
          a.pieces.push({
            kind: "gold",
            matrix: new T.Matrix4().compose(
              q0.clone().add(q1).multiplyScalar(0.5),
              new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dv.clone().normalize()),
              V(0.028, dv.length() * 1.08, 0.028),
            ),
            color: new T.Color("#b49348"),
          });
        }
      }
    }
    // Central crown orb & refined trefoil cross finial
    put(a, "gold", p.x, 4.30, p.z, 0.11, 0.11, 0.11);
    put(a, "gold", p.x, 4.48, p.z, 0.026, 0.28, 0.026);
    put(a, "gold", p.x, 4.51, p.z, 0.18, 0.026, 0.026);
    put(a, "gold", p.x, 4.62, p.z, 0.044, 0.044, 0.044);
    for (const sgn of [-1, 1]) put(a, "gold", p.x + sgn * 0.095, 4.51, p.z, 0.040, 0.040, 0.040);
  }
  // Hero chandelier: frame 1.915 m wide × 2.086 m tall, four storeys.
  const c = assembly("chandelier", [0, 3.15, 0], 1.75),
    bottom = 2.08,
    top = 4.166;
  put(c, "wood", 0, (top + bottom) / 2, 0, 0.038, top - bottom, 0.038);
  // After the 0.27 m installation lift, suspension ends at the lower vault
  // boss (5.22 m), not inside the upper floor at 5.63 m.
  put(c, "iron", 0, 4.56, 0, 0.018, .78, 0.018);
  for (const [y, r] of [
    [bottom, 0.2],
    [2.48, 0.9575],
    [3.25, 0.61],
    [top, 0.25],
  ]) {
    const count = Math.max(16, Math.ceil(r * 70));
    for (let j = 0; j < count; j++) {
      const t = (j / count) * Math.PI * 2,
        tn = ((j + 1) / count) * Math.PI * 2;
      const p = V(Math.sin(t) * r, y, Math.cos(t) * r),
        q = V(Math.sin(tn) * r, y, Math.cos(tn) * r);
      const d = q.clone().sub(p),
        mid = p.clone().add(q).multiplyScalar(0.5);
      put(
        c,
        "wood",
        mid.x,
        mid.y,
        mid.z,
        0.028,
        0.035,
        d.length() * 1.1,
        0,
        Math.atan2(d.x, d.z),
      );
      bone(c, j % 3 ? "humerus" : "rib", p, q, 0.65);
      if (j % 4 === 0) skull(c, p.x, y + 0.03, p.z, t, 0.73);
      if (y === 2.48) {
        bone(
          c,
          "humerus",
          V(p.x, y - 0.03, p.z),
          V(p.x * 0.9, y - 0.44, p.z * 0.9),
          0.68,
        );
        put(c, "vertebra", p.x * 0.9, y - 0.49, p.z * 0.9, 0.8);
      }
    }
  }
  for (let arm = 0; arm < 8; arm++) {
    const t = (arm / 8) * Math.PI * 2,
      rad = (r: number, y: number) => V(Math.sin(t) * r, y, Math.cos(t) * r);
    // Curved cradling and its visible metal fittings run from spindle to candle arm.
    for (let j = 0; j < 13; j++) {
      const u = j / 12,
        r = 0.28 + u * 0.67,
        y = 4.08 - u * 1.58 + 0.12 * Math.sin(u * Math.PI);
      put(
        c,
        j % 3 === 0 ? "pelvis" : "vertebra",
        Math.sin(t) * r,
        y,
        Math.cos(t) * r,
        0.72,
        0.72,
        0.72,
        0,
        t,
      );
      if (j < 12) bone(c, "humerus", rad(r, y), rad(r + 0.056, y - 0.12), 0.62);
    }
    const tip = rad(1.14, 2.73);
    bone(c, "femur", rad(0.55, 2.55), tip, 0.9);
    skull(c, tip.x, tip.y, tip.z, t, 0.95);
    put(c, "iron", tip.x, 3.02, tip.z, 0.16, 0.018, 0.16);
    put(c, "wax", tip.x, 3.13, tip.z, 0.036, 0.22, 0.036);
    // Curved lower swags of ribs and long bones between candle arms.
    for (let j = 0; j < 18; j++) {
      const u = j / 18,
        angle = t + (u * Math.PI) / 4,
        y = 2.65 - 0.5 * Math.sin(u * Math.PI),
        r = 1.15;
      put(c, "vertebra", Math.sin(angle) * r, y, Math.cos(angle) * r, 0.7);
      bone(
        c,
        j % 3 ? "humerus" : "tibia",
        V(Math.sin(angle) * r, y, Math.cos(angle) * r),
        V(Math.sin(angle) * r * 0.97, y - 0.26, Math.cos(angle) * r * 0.97),
        0.58,
      );
    }
  }
  for (let i = 0; i < 28; i++)
    put(c, "vertebra", 0, 2.12 + i * 0.067, 0, 0.85, 0.85, 0.85, 0, i * 0.8);
  // Small joints belong to the visible four-tier construction. No fabricated
  // historical bone-count target is used to pad the installation.
  const smallCount = 96;
  for (let i = 0; i < smallCount; i++) {
    const tier = i % 4,
      t = (Math.floor(i / 4) / Math.ceil(smallCount / 4)) * Math.PI * 2,
      r = [0.23, 0.93, 0.59, 0.24][tier],
      y = [2.12, 2.5, 3.28, 4.12][tier];
    put(
      c,
      "phalange",
      Math.sin(t) * r,
      y,
      Math.cos(t) * r,
      0.7,
      0.8,
      0.7,
      0,
      t,
      Math.PI / 2,
    );
  }
  for (let arm = 0; arm < 4; arm++) {
    const t = (arm * Math.PI) / 2,
      p = V(Math.sin(t) * 0.24, 4.15, Math.cos(t) * 0.24),
      q = V(Math.sin(t) * 0.94, 2.5, Math.cos(t) * 0.94),
      d = q.clone().sub(p);
    c.pieces.push({
      kind: "iron",
      matrix: new T.Matrix4().compose(
        p.clone().add(q).multiplyScalar(0.5),
        new T.Quaternion().setFromUnitVectors(
          V(0, 1, 0),
          d.clone().normalize(),
        ),
        V(0.018, d.length(), 0.03),
      ),
      color: new T.Color("#34302a"),
    });
  }
  // Lower bone pendant finial bowl (pelvises, curved ribs & central hanging drop beneath the chandelier)
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    put(c, "rib", Math.sin(a) * 0.16, 2.04, Math.cos(a) * 0.16, 0.85, 0.85, 0.85, 0.35, a, 0.65);
    if (k % 2 === 0) put(c, "pelvis", Math.sin(a) * 0.28, 2.26, Math.cos(a) * 0.28, 0.68, 0.68, 0.68, 0.2, a, 0);
  }
  skull(c, 0, 1.94, 0, 0, 0.78);
  // Four upper bone suspension festoons rising cleanly from the chandelier crown to the vault boss
  for (let arm = 0; arm < 4; arm++) {
    const t = (arm * Math.PI) / 2 + Math.PI / 4;
    for (let j = 0; j < 7; j++) {
      const u = j / 6;
      const r = T.MathUtils.lerp(0.56, 0.08, u);
      const y = T.MathUtils.lerp(3.32, 4.86, u) - 0.10 * Math.sin(u * Math.PI);
      if (j % 2 === 0) skull(c, Math.sin(t) * r, y, Math.cos(t) * r, t, 0.66);
      else put(c, "pelvis", Math.sin(t) * r, y, Math.cos(t) * r, 0.62, 0.62, 0.62, 0, t, 0);
    }
  }
  const lift = new T.Matrix4().makeTranslation(0, 0.27, 0);
  c.pieces.forEach((p) => p.matrix.premultiply(lift));
  c.center[1] += 0.27;

  // =========================================================================
  // MULTI-BAY VAULT & ARCH BONE GARLANDS (HISTORICALLY DENSE SEDLEC CANOPY)
  // =========================================================================
  const g = assembly("vault-garlands", [0, 4.15, 0], 11.5);
  const addGarlandSpan = (
    target: Assembly,
    p0: T.Vector3,
    p1: T.Vector3,
    sag: number,
    skullScale = 0.82,
    stepDist = 0.22,
    pendantEvery = 1,
  ) => {
    const dist = p0.distanceTo(p1);
    const steps = Math.max(8, Math.round(dist / stepDist));
    const dir = p1.clone().sub(p0);
    const faceYaw = Math.atan2(dir.z, -dir.x);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = T.MathUtils.lerp(p0.x, p1.x, u);
      const z = T.MathUtils.lerp(p0.z, p1.z, u);
      const y = T.MathUtils.lerp(p0.y, p1.y, u) - sag * Math.sin(u * Math.PI);
      skull(target, x, y, z, faceYaw + (i % 2 === 0 ? 0 : Math.PI), skullScale, (u - 0.5) * 0.22);
      if (i > 0 && i < steps && i % pendantEvery === 0) {
        const drop = 0.28 + 0.10 * Math.sin(u * Math.PI);
        bone(target, i % 2 === 0 ? "humerus" : "tibia", V(x, y - 0.05, z), V(x, y - drop, z), 0.68);
        if (i === Math.floor(steps / 2)) {
          put(target, "pelvis", x, y - drop - 0.06, z, 0.72, 0.72, 0.72, 0, faceYaw, 0);
        }
      }
    }
  };
  // 1. Central bay radiating diagonal garlands from chandelier vault boss to all 4 pier capitals
  for (let diagonal = 0; diagonal < 4; diagonal++) {
    const angle = Math.PI / 4 + (diagonal * Math.PI) / 2;
    addGarlandSpan(
      g,
      V(Math.sin(angle) * 0.35, 4.78, Math.cos(angle) * 0.35),
      V(Math.sin(angle) * 4.55, 2.98, Math.cos(angle) * 4.55),
      0.52,
      0.86,
      0.19,
      1,
    );
  }
  // 2. Four pier-to-pier transverse arch festoons framing the central chandelier bay
  addGarlandSpan(g, V(-3.48, 3.02, -3.48), V(3.48, 3.02, -3.48), -1.18, 0.80, 0.25, 2);
  addGarlandSpan(g, V(-3.48, 3.02, 3.48), V(3.48, 3.02, 3.48), -1.18, 0.80, 0.25, 2);
  addGarlandSpan(g, V(-3.48, 3.02, -3.48), V(-3.48, 3.02, 3.48), -1.18, 0.80, 0.25, 2);
  addGarlandSpan(g, V(3.48, 3.02, -3.48), V(3.48, 3.02, 3.48), -1.18, 0.80, 0.25, 2);
  // 3. Lower swags draping gracefully below the 4 transverse arches between piers
  addGarlandSpan(g, V(-3.15, 2.94, -3.48), V(3.15, 2.94, -3.48), 0.36, 0.76, 0.26, 2);
  addGarlandSpan(g, V(-3.15, 2.94, 3.48), V(3.15, 2.94, 3.48), 0.36, 0.76, 0.26, 2);
  addGarlandSpan(g, V(-3.48, 2.94, -3.15), V(-3.48, 2.94, 3.15), 0.36, 0.76, 0.26, 2);
  addGarlandSpan(g, V(3.48, 2.94, -3.15), V(3.48, 2.94, 3.15), 0.36, 0.76, 0.26, 2);

  // 4. Outer-bay bone garlands connecting all 4 piers out to the perimeter wall corbels & axial vaults
  const bg = assembly("bay-garlands", [0, 3.9, 0], 12.0);
  for (const px of [-3.48, 3.48]) {
    for (const side of [-1, 1]) {
      // Pier -> North/South wall corbels
      addGarlandSpan(bg, V(px, 2.96, side * 3.82), V(px, 2.96, side * 10.12), -1.02, 0.76, 0.28, 2);
      // Pier -> West/East wall corbels
      addGarlandSpan(bg, V(Math.sign(px) * 3.82, 2.96, side * 3.48), V(Math.sign(px) * 10.18, 2.96, side * 3.48), -1.02, 0.76, 0.28, 2);
    }
  }
  // Axial entrance-bay & altar-bay vault festoons anchored high above the entrance arch & altar crucifix
  addGarlandSpan(bg, V(-3.48, 3.06, -3.48), V(-10.18, 4.35, 0), -0.68, 0.76, 0.28, 2);
  addGarlandSpan(bg, V(-3.48, 3.06, 3.48), V(-10.18, 4.35, 0), -0.68, 0.76, 0.28, 2);
  addGarlandSpan(bg, V(3.48, 3.06, -3.48), V(10.18, 4.55, 0), -0.58, 0.76, 0.28, 2);
  addGarlandSpan(bg, V(3.48, 3.06, 3.48), V(10.18, 4.55, 0), -0.58, 0.76, 0.28, 2);

  // =========================================================================
  // TWO TOWERING BAROQUE BONE MONSTRANCES FLANKING THE LOWER ALTAR (X = 9.55, Z = ±2.45)
  // =========================================================================
  const monstrances = assembly("altar-monstrances", [9.55, 1.15, 0], 3.2);
  for (const side of [-1, 1]) {
    const mx = 9.58, mz = side * 2.48;
    // Octagonal dark-wood altar pedestal plinth (seated squarely on floor Y=0)
    put(monstrances, "wood", mx, 0.08, mz, 0.74, 0.16, 0.74);
    put(monstrances, "wood", mx, 0.22, mz, 0.58, 0.12, 0.58);
    // Flaring circular bone base of 16 radial femurs & skulls
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      bone(
        monstrances,
        "femur",
        V(mx + Math.cos(a) * 0.28, 0.28, mz + Math.sin(a) * 0.28),
        V(mx + Math.cos(a) * 0.07, 0.68, mz + Math.sin(a) * 0.07),
        0.64,
      );
      if (k % 2 === 0) skull(monstrances, mx + Math.cos(a) * 0.22, 0.34, mz + Math.sin(a) * 0.22, Math.atan2(Math.cos(a), Math.sin(a)), 0.48);
    }
    // Articulated central vertebral & humerus stem with twin pelvic knop collars (Y = 0.66..1.42)
    put(monstrances, "wood", mx, 1.04, mz, 0.055, 0.78, 0.055);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      bone(monstrances, "humerus", V(mx + Math.cos(a) * 0.06, 0.66, mz + Math.sin(a) * 0.06), V(mx + Math.cos(a) * 0.05, 1.40, mz + Math.sin(a) * 0.05), 0.58);
    }
    for (const ky of [0.84, 1.18]) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        put(monstrances, "pelvis", mx + Math.cos(a) * 0.11, ky, mz + Math.sin(a) * 0.11, 0.58, 0.58, 0.58, 0, Math.atan2(Math.cos(a), Math.sin(a)), 0);
      }
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        skull(monstrances, mx + Math.cos(a) * 0.14, ky + 0.04, mz + Math.sin(a) * 0.14, Math.atan2(Math.cos(a), Math.sin(a)), 0.46);
      }
    }
    // Dramatic 24-ray Baroque Sunburst Glory facing -X toward the nave (centered at Y = 1.72)
    const gy = 1.72;
    put(monstrances, "gold", mx - 0.02, gy, mz, 0.04, 0.24, 0.24); // gilded luna backing disc
    skull(monstrances, mx - 0.08, gy, mz, -Math.PI / 2, 0.68);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const innerR = 0.13, outerR = k % 2 === 0 ? 0.48 : 0.36;
      bone(
        monstrances,
        k % 2 === 0 ? "femur" : "humerus",
        V(mx - 0.01, gy + Math.sin(a) * innerR, mz + Math.cos(a) * innerR),
        V(mx - 0.03, gy + Math.sin(a) * outerR, mz + Math.cos(a) * outerR),
        0.54,
      );
      if (k % 3 === 0) {
        put(monstrances, "vertebra", mx - 0.05, gy + Math.sin(a) * 0.24, mz + Math.cos(a) * 0.24, 0.64, 0.64, 0.64, 0, -Math.PI / 2, a);
      }
    }
    // Delicate crowning bone cross atop each monstrance (Y = 2.18..2.46)
    bone(monstrances, "humerus", V(mx - 0.02, 2.16, mz), V(mx - 0.02, 2.48, mz), 0.56);
    bone(monstrances, "humerus", V(mx - 0.02, 2.36, mz - 0.14), V(mx - 0.02, 2.36, mz + 0.14), 0.54);
    skull(monstrances, mx - 0.05, 2.36, mz, -Math.PI / 2, 0.40);
  }

  // =========================================================================
  // ANATOMICAL WALL BONE CROSS (LOWER WEST WALL NORTH OF ENTRANCE, X = -10.42)
  // =========================================================================
  const boneCross = assembly("wall-bone-cross", [-10.40, 1.65, -2.62], 1.3);
  const cxW = -10.415, czW = -2.62, cyW = 1.68;
  const crossSeed=seed;
  // Dohnálek, 2003, Hrady.cz/17836.jpg: FOUR separate fan-shaped bundles
  // surrounding an open crossing, four terminal skulls and diagonal long bones.
  // The previous solid cross / central skull / generic sunburst was unsupported.
  // The current west-wall metre mount remains an estimate, not a surveyed bay.
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const u=(j-2.5)*.047;
      bone(boneCross,'femur',V(cxW,cyW+side*.22,czW+u*.72),V(cxW,cyW+side*.72,czW+u),.85);
      bone(boneCross,'femur',V(cxW,cyW+u*.72,czW+side*.22),V(cxW,cyW+u,czW+side*.72),.85);
    }
    skull(boneCross,cxW+.035,cyW+side*.86,czW,Math.PI/2,.64);
    skull(boneCross,cxW+.035,cyW,czW+side*.86,Math.PI/2,.64);
    for(const sign of [-1,1])bone(boneCross,'humerus',V(cxW,cyW+side*.26,czW+sign*.26),V(cxW,cyW+side*.54,czW+sign*.54),.74);
  }
  // Preserve the following installations' existing seeded skull variants/colors.
  // The replaced cross consumed 18 long-bone, 27 vertebra, 12 ray and 20 skull
  // RNG draws. Changing one motif must not reshuffle the rest of the chapel.
  seed=crossSeed;for(let i=0;i<77;i++)random();

  // =========================================================================
  // ENTRANCE ARCH BONE FRAMING + PIER MEMENTO MORI TROPHIES
  // =========================================================================
  const archFrames = assembly("arch-bone-frames", [0, 2.2, 0], 11.2);
  // Lower west entrance portal bone & skull arch border with continuous tangent femurs linking skull-to-skull
  const archPts: T.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const ang = t * Math.PI;
    const pt = V(-10.405, 2.66 + Math.sin(ang) * 1.46, -Math.cos(ang) * 1.34);
    archPts.push(pt);
    skull(archFrames, pt.x, pt.y, pt.z, Math.PI / 2, 0.62);
    if (i > 0) bone(archFrames, "femur", archPts[i - 1], pt, 0.64);
  }
  for (const sgn of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const py = 0.42 + j * 0.34;
      skull(archFrames, -10.40, py, sgn * 1.34, Math.PI / 2, 0.60);
      bone(archFrames, "femur", V(-10.41, py - 0.14, sgn * 1.34), V(-10.41, py + 0.14, sgn * 1.34), 0.62);
    }
  }
  // Pier-face crossed-femur & skull trophies on the 4 octagonal central piers (west & east faces)
  for (const px of [-3.48, 3.48]) {
    for (const pz of [-3.48, 3.48]) {
      const faceDir = px < 0 ? -1 : 1;
      const fx = px + faceDir * 0.51;
      const fy = 1.92;
      const fyaw = faceDir < 0 ? -Math.PI / 2 : Math.PI / 2;
      skull(archFrames, fx + faceDir * 0.04, fy, pz, fyaw, 0.66);
      bone(archFrames, "femur", V(fx + faceDir * 0.01, fy - 0.20, pz - 0.22), V(fx + faceDir * 0.01, fy + 0.20, pz + 0.22), 0.66);
      bone(archFrames, "femur", V(fx + faceDir * 0.01, fy + 0.20, pz - 0.22), V(fx + faceDir * 0.01, fy - 0.20, pz + 0.22), 0.66);
      // July 2010 photo 117666: hanging long-bone bundle beneath the skull
      // and crossed shafts, rather than an isolated skull-and-crossbones icon.
      const trophySeed=seed;
      for(let j=0;j<6;j++){
        const u=(j-2.5)*.055;
        bone(archFrames,j%2?'tibia':'femur',V(fx+faceDir*.015,fy-.18,pz+u*.72),V(fx+faceDir*.018,fy-.72+(j%3)*.035,pz+u),.72);
      }
      seed=trophySeed;
    }
  }

  // =========================================================================
  // 3D SCULPTURAL CONSOLE-SEATED BONE CHALICES & BAROQUE WALL URNS (×6)
  // =========================================================================
  for (const side of [-1, 1])
    for (const x of [-6.95, 0, 6.95]) {
      const a = assembly(`wall-${side}-${x}`, [x, 2.3, side * 10.00], 2);
      const inward = -side; // +1 on north wall (facing +Z), -1 on south wall (facing -Z)
      const yaw = side < 0 ? 0 : Math.PI;
      const zCenter = side * 9.96; // centered cleanly over the y=1.50 stone wall console!
      const isHeroNorth = side === -1 && x === 0;
      const bowlRx = isHeroNorth ? 0.50 : 0.44;
      const bowlRz = isHeroNorth ? 0.24 : 0.20;
      const baseY = 1.51;
      // 1. 3D Flaring Circular/Elliptical Bone Foot resting squarely on the stone wall console
      const footCount = isHeroNorth ? 20 : 16;
      for (let j = 0; j < footCount; j++) {
        const ang = (j / footCount) * Math.PI * 2;
        bone(
          a,
          "humerus",
          V(x + Math.cos(ang) * 0.07, baseY + 0.28, zCenter + Math.sin(ang) * 0.05),
          V(x + Math.cos(ang) * (bowlRx * 0.72), baseY, zCenter + Math.sin(ang) * (bowlRz * 0.75)),
          0.66,
        );
      }
      // 2. 3D Articulated Stem (ring of 6 humeri + 3 vertebra/pelvis knop collars)
      for (let j = 0; j < 6; j++) {
        const ang = (j / 6) * Math.PI * 2;
        bone(
          a,
          "humerus",
          V(x + Math.cos(ang) * 0.055, baseY + 0.24, zCenter + Math.sin(ang) * 0.045),
          V(x + Math.cos(ang) * 0.065, baseY + 0.78, zCenter + Math.sin(ang) * 0.050),
          0.72,
        );
      }
      for (const ky of [baseY + 0.36, baseY + 0.56, baseY + 0.74]) {
        for (let j = 0; j < 6; j++) {
          const ang = (j / 6) * Math.PI * 2;
          put(a, ky === baseY + 0.56 ? "pelvis" : "vertebra", x + Math.cos(ang) * 0.085, ky, zCenter + Math.sin(ang) * 0.070, 0.64, 0.64, 0.64, 0, yaw, 0);
        }
      }
      // 3. 3D Flared Circular/Elliptical Femur & Rib Chalice Bowl (Y = 2.26..2.86, cleanly below 3.40 oculus sill)
      const ribCount = isHeroNorth ? 28 : 22;
      for (let j = 0; j < ribCount; j++) {
        const ang = (j / ribCount) * Math.PI * 2;
        bone(
          a,
          j % 3 === 0 ? "tibia" : "femur",
          V(x + Math.cos(ang) * (bowlRx * 0.36), baseY + 0.74, zCenter + Math.sin(ang) * (bowlRz * 0.38)),
          V(x + Math.cos(ang) * bowlRx, baseY + 1.32, zCenter + Math.sin(ang) * bowlRz),
          0.66,
        );
      }
      // 4. Continuous circular bone rim collar + seated 3D Skull Rim (zero floating gap!)
      for (let j = 0; j < ribCount; j++) {
        const a0 = (j / ribCount) * Math.PI * 2, a1 = ((j + 1) / ribCount) * Math.PI * 2;
        bone(
          a,
          "humerus",
          V(x + Math.cos(a0) * bowlRx, baseY + 1.31, zCenter + Math.sin(a0) * bowlRz),
          V(x + Math.cos(a1) * bowlRx, baseY + 1.31, zCenter + Math.sin(a1) * bowlRz),
          0.56,
        );
      }
      const rimSkulls = isHeroNorth ? 11 : 9;
      for (let j = 0; j < rimSkulls; j++) {
        const u = j / (rimSkulls - 1);
        const ang = (side < 0 ? 0 : Math.PI) + (u - 0.5) * Math.PI * 1.12;
        const sx = x + Math.sin(ang) * (bowlRx * 0.96);
        const sz = zCenter + Math.cos(ang) * (bowlRz * 0.98);
        skull(a, sx, baseY + 1.29, sz, ang, isHeroNorth ? 0.58 : 0.54);
      }
      const midSkulls = isHeroNorth ? 7 : 5;
      for (let j = 0; j < midSkulls; j++) {
        const u = j / (midSkulls - 1);
        const ang = (side < 0 ? 0 : Math.PI) + (u - 0.5) * Math.PI * 0.95;
        skull(a, x + Math.sin(ang) * (bowlRx * 0.68), baseY + 1.02, zCenter + Math.cos(ang) * (bowlRz * 0.76), ang, 0.52);
      }
      // Crossed bone medallion accent at the stem waist
      for (const dir of [-1, 1]) {
        bone(
          a,
          "humerus",
          V(x - dir * 0.22, baseY + 0.38, zCenter + inward * 0.11),
          V(x + dir * 0.22, baseY + 0.64, zCenter + inward * 0.11),
          0.68,
        );
      }
    }
  // Four central obelisk skeletal tiers mounted flush on the solid tapered marbled shafts.
  for (const x of [-1.25, 1.25])
    for (const z of [-1.25, 1.25]) {
      const a = assembly(`obelisk-${x}-${z}`, [x, 1.6, z], 1.6);
      // Skull held against the seated putto, above the actual cap. Existing
      // three GLB variants remain shared/instanced; no extra skull asset.
      const puttoYaw=z<0?-.22:.22,puttoScale=.64;
      const heldX=-.16*puttoScale,heldZ=.23*puttoScale;
      const puttoSeed=seed;
      skull(a,x+Math.cos(puttoYaw)*heldX+Math.sin(puttoYaw)*heldZ,2.94+.60*puttoScale,z-Math.sin(puttoYaw)*heldX+Math.cos(puttoYaw)*heldZ,puttoYaw,.67);
      seed=puttoSeed;
      // Internal iron structural armature seated squarely on the octagonal plinth top (minY = 0.35),
      // strictly enclosed inside the solid tapered marbled shaft (zero protruding vertical sticks!).
      put(a, "iron", x, 1.55, z, 0.04, 2.40, 0.04);
      for (let tier = 0; tier < 6; tier++) {
        const y = 0.54 + tier * 0.37;
        // Exact tapered face apothem of the solid 4-sided shaft (r=0.31..0.175 => apothem=0.219..0.124)
        const frac = (y - 0.35) / 2.40;
        const apothem = T.MathUtils.lerp(0.219, 0.124, frac);
        // Slim flush gilded collar band conforming to the exact shaft cross-section
        put(a, "gold", x, y - 0.035, z, apothem * 2.08, 0.028, apothem * 2.08);
        for (let s = 0; s < 4; s++) {
          const t = (s / 4) * Math.PI * 2;
          const nx = Math.sin(t), nz = Math.cos(t); // outward face normal
          const tx = Math.cos(t), tz = -Math.sin(t); // tangent along face (fixes East/West bone spikes!)
          const fx = x + nx * (apothem + 0.028), fz = z + nz * (apothem + 0.028);
          skull(a, fx, y + 0.02, fz, t, 0.56 - tier * 0.02);
          const span = Math.max(0.08, apothem * 0.72);
          bone(
            a,
            "humerus",
            V(fx - tx * span, y - 0.035, fz - tz * span),
            V(fx + tx * span, y - 0.035, fz + tz * span),
            0.50,
          );
        }
      }
      for(const piece of a.pieces){
        if(piece.kind==='iron')piece.color.set('#5a6968');
      }
    }
  // Heraldry assembled in its own XY plane, then mounted on the north wall.
  const crest = assembly(
      "schwarzenberg-crest",
      [CREST.x, CREST.y, CREST.z],
      2.2,
    ),
    start = crest.pieces.length;
  // Concealed dark-wood backing rails strictly INSIDE the heraldic shield silhouette (no protruding billboard frame!)
  put(crest, "wood", 0, 0.05, -0.04, 0.035, 1.85, 0.022);
  for (const y of [-0.45, 0.25, 0.78])
    put(crest, "wood", 0, y, -0.04, y < 0 ? 0.96 : 1.24, 0.028, 0.022);
  const outline = [
    [-0.66, 0.8],
    [0.66, 0.8],
    [0.76, 0.22],
    [0.61, -0.45],
    [0.3, -0.83],
    [0, -1],
    [-0.3, -0.83],
    [-0.61, -0.45],
    [-0.76, 0.22],
    [-0.66, 0.8],
  ];
  for (let k = 0; k < outline.length - 1; k++) {
    const p = outline[k],
      q = outline[k + 1],
      n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.065);
    for (let j = 0; j < n; j++) {
      const u = j / n;
      put(
        crest,
        "vertebra",
        T.MathUtils.lerp(p[0], q[0], u),
        T.MathUtils.lerp(p[1], q[1], u),
        0,
        0.62,
        0.62,
        0.62,
        Math.PI / 2,
      );
    }
  }
  // Dense horizontal heraldic bone infill (concealing backing wood struts behind solid sculpted bone strata)
  for (const side of [-1, 1])
    for (let j = 0; j < 26; j++) {
      const y = -0.82 + j * 0.064,
        w = 0.68 * (1 - Math.pow(Math.max(0, -y - 0.25), 1.15));
      bone(
        crest,
        j % 2 ? "humerus" : "tibia",
        V(side * 0.03, y, 0.02),
        V(side * w, y + (side < 0 && y < 0 ? 0.14 : 0), 0.025),
        0.74,
      );
    }
  // Dense central vertical spine & cross-bar rib infill over backing timber
  for (let j = 0; j < 19; j++)
    put(crest, "vertebra", 0, -0.86 + j * 0.095, 0.065, 0.80);
  // Extra upper-right striped heraldic field (Schwarzenberg blue/silver pale stripes in bone)
  for (let j = 0; j < 10; j++)
    bone(crest, "femur", V(0.08 + j * 0.062, 0.14, 0.07), V(0.08 + j * 0.062, 0.74, 0.07), 0.62);
  for (let j = 0; j < 24; j++) {
    const t = (j / 23) * Math.PI;
    put(
      crest,
      "vertebra",
      Math.cos(t) * 0.55,
      0.91 + Math.sin(t) * 0.18,
      0.03,
      0.75,
    );
  }
  for (let j = 0; j < 7; j++)
    bone(
      crest,
      "femur",
      V(-0.59 + j * 0.08, 0.18, 0.07),
      V(-0.59 + j * 0.08, 0.7, 0.07),
      0.6,
    );
  for (let column = 0; column < 4; column++)
    for (let j = 0; j < 8; j++)
      put(
        crest,
        "vertebra",
        -0.59 + column * 0.14,
        0.18 + j * 0.07,
        0.105,
        0.55,
        0.7,
        0.55,
        Math.PI / 2,
      );
  // The characteristic lower-left curved fan and its crossed-bone centre.
  for (let j = 0; j < 36; j++) {
    const a = Math.PI * (0.85 + (j / 35) * 0.7);
    bone(
      crest,
      "humerus",
      V(-0.1 + Math.cos(a) * 0.2, -0.22 + Math.sin(a) * 0.2, 0.12),
      V(-0.1 + Math.cos(a) * 0.6, -0.22 + Math.sin(a) * 0.6, 0.12),
      0.5,
    );
  }
  skull(crest, -0.37, -0.22, 0.16, 0, 0.65);
  for (const s of [-1, 1])
    bone(
      crest,
      "humerus",
      V(-0.5, -0.4 + s * 0.18, 0.17),
      V(-0.2, -0.4 - s * 0.18, 0.17),
      0.65,
    );
  for (let j = 0; j < 8; j++)
    bone(
      crest,
      "tibia",
      V(0.1 + j * 0.065, -0.63, 0.08),
      V(0.1 + j * 0.065, 0.02, 0.08),
      0.65,
    );
  for (const side of [-1, 1]) {
    put(
      crest,
      "pelvis",
      side * 0.30,
      1.04,
      0.06,
      0.86,
      0.95,
      0.76,
      0,
      0,
      side * 0.18,
    );
    skull(crest, side * 0.28, 1.06, 0.10, 0, 0.62);
    // Continuous coronet arch anchored cleanly to the top shield rail (max local Y = 1.32 => world Y = 2.70, safely below vault corbel at 2.85!)
    for (let j = 0; j < 13; j++) {
      const t = (j / 12) * Math.PI;
      put(
        crest,
        "vertebra",
        side * 0.30 + Math.cos(t) * 0.26,
        0.92 + Math.sin(t) * 0.38,
        0.03,
        0.66,
      );
    }
    // Short humerus struts anchoring the coronet base solidly onto the shield top bar
    bone(crest, "humerus", V(side * 0.08, 0.80, 0.03), V(side * 0.06, 0.94, 0.03), 0.58);
    bone(crest, "humerus", V(side * 0.54, 0.80, 0.03), V(side * 0.56, 0.94, 0.03), 0.58);
  }
  skull(crest, 0.36, -0.28, 0.16, -0.3, 0.9); // historic head motif
  // Raven: layered ribs form body, wing and hooked beak in relief.
  for (let j = 0; j < 7; j++)
    put(
      crest,
      "rib",
      0.43 + j * 0.014,
      -0.04 + j * 0.008,
      0.21,
      0.8,
      0.65,
      0.7,
      0,
      Math.PI / 2,
      -0.6,
    );
  bone(crest, "phalange", V(0.42, -0.02, 0.23), V(0.36, -0.14, 0.25), 1.3);
  for (let j = 0; j < 10; j++)
    bone(
      crest,
      "phalange",
      V(0.52, -0.04, 0.22),
      V(0.7 + j * 0.005, 0.13 + j * 0.014, 0.18),
      0.8,
    );
  put(crest, "vertebra", 0.58, -0.02, 0.24, 0.52, 0.6, 0.5, Math.PI / 2);
  bone(crest, "phalange", V(0.58, -0.02, 0.26), V(0.46, -0.1, 0.28), 0.85);
  bone(crest, "phalange", V(0.62, -0.2, 0.18), V(0.68, -0.36, 0.16), 0.8);
  bone(crest, "phalange", V(0.68, -0.36, 0.16), V(0.58, -0.37, 0.19), 0.7);
  // Transform the whole composition as a single stable mounting assembly.
  const mount = new T.Matrix4().makeRotationY(CREST.yaw);
  mount.setPosition(CREST.x, CREST.y, CREST.z);
  for (let i = start; i < crest.pieces.length; i++)
    crest.pieces[i].matrix.premultiply(mount);
  // =========================================================================
  // FRANTIŠEK RINT'S 1870 BONE SIGNATURE — MOUNTED FLUSH ON THE WEST PLASTER WALL
  // IMMEDIATELY RIGHT OF THE ENTRANCE STAIRCASE LANDING (x = -10.435, facing +X)
  // =========================================================================
  // Previously floating in mid-air at (-7.8, 3.1, -1.46) 2 m east of the stair wall.
  // Mounted on the interior west plaster face (x = -10.45), z≈+2.65;
  // exact bay/dimensions remain estimated. July 2013 photo 129940 establishes
  // "1870 / F. Rint / z / České / Skalice", not the former three-line block.
  // Czech diacritics and all letters use articulated bone strokes and wire pins.
  const inscription = assembly("rint-inscription", [-10.42, 2.10, 2.65], 1.6);
  const glyph: Record<string, number[][]> = {
    F: [[0, 0, 0, 1], [0, 1, 0.62, 1], [0, 0.54, 0.48, 0.54]],
    ".": [[0.22, 0.04, 0.34, 0.04]],
    R: [[0, 0, 0, 1], [0, 1, 0.58, 1], [0.58, 1, 0.58, 0.54], [0, 0.54, 0.58, 0.54], [0.24, 0.54, 0.64, 0]],
    I: [[0.18, 1, 0.46, 1], [0.32, 0, 0.32, 1], [0.18, 0, 0.46, 0]],
    N: [[0, 0, 0, 1], [0, 1, 0.62, 0], [0.62, 0, 0.62, 1]],
    T: [[0, 1, 0.64, 1], [0.32, 0, 0.32, 1]],
    Z: [[0, 1, 0.62, 1], [0.62, 1, 0, 0], [0, 0, 0.62, 0]],
    C: [[0.62, 0.88, 0.32, 1], [0.32, 1, 0, 0.82], [0, 0.82, 0, 0.18], [0, 0.18, 0.32, 0], [0.32, 0, 0.62, 0.12]],
    "Č": [[0.62, 0.88, 0.32, 1], [0.32, 1, 0, 0.82], [0, 0.82, 0, 0.18], [0, 0.18, 0.32, 0], [0.32, 0, 0.62, 0.12], [0.14, 1.24, 0.32, 1.09], [0.32, 1.09, 0.50, 1.24]],
    E: [[0, 0, 0, 1], [0, 1, 0.62, 1], [0, 0.54, 0.48, 0.54], [0, 0, 0.62, 0]],
    "É": [[0, 0, 0, 1], [0, 1, 0.62, 1], [0, 0.54, 0.48, 0.54], [0, 0, 0.62, 0], [0.24, 1.10, 0.46, 1.26]],
    S: [[0.62, 0.90, 0.32, 1], [0.32, 1, 0, 0.84], [0, 0.84, 0, 0.58], [0, 0.58, 0.62, 0.44], [0.62, 0.44, 0.62, 0.14], [0.62, 0.14, 0.32, 0], [0.32, 0, 0, 0.10]],
    K: [[0, 0, 0, 1], [0, 0.48, 0.62, 1], [0, 0.48, 0.62, 0]],
    A: [[0, 0, 0.32, 1], [0.32, 1, 0.64, 0], [0.12, 0.42, 0.52, 0.42]],
    L: [[0, 0, 0, 1], [0, 0, 0.60, 0]],
    "1": [[0.32, 0, 0.32, 1], [0.12, 0.78, 0.32, 1], [0.16, 0, 0.48, 0]],
    "8": [[0.12, 0, 0.50, 0], [0, 0.14, 0, 0.42], [0.62, 0.14, 0.62, 0.42], [0.10, 0.52, 0.52, 0.52], [0.04, 0.58, 0.04, 0.88], [0.58, 0.58, 0.58, 0.88], [0.14, 1, 0.48, 1]],
    "7": [[0, 1, 0.62, 1], [0.62, 1, 0.16, 0], [0.24, 0.52, 0.52, 0.52]],
    "0": [[0.14, 0, 0.48, 0], [0, 0.16, 0, 0.84], [0.62, 0.16, 0.62, 0.84], [0.14, 1, 0.48, 1]],
  };
  const wallX = -10.432; // 1.8 cm proud of the exact interior plaster face x = -10.45 (flush attachment!)
  // Martin Tlach, July 2013, Hrady.cz/129940.jpg: date above name, then
  // staggered lower-case place-name lines. Preserve bone strokes, not font text.
  Object.assign(glyph,{
    r:[[0,0,0,.68],[0,.48,.22,.70],[.22,.70,.50,.59]],
    i:[[.22,0,.22,.65],[.20,.91,.25,.91]],
    n:[[0,0,0,.68],[0,.49,.20,.68],[.20,.68,.45,.55],[.45,.55,.45,0]],
    t:[[.25,.98,.25,.08],[.25,.08,.45,0],[.04,.64,.49,.64]],
    z:[[0,.65,.55,.65],[.55,.65,0,0],[0,0,.56,0]],
    e:[[0,.33,.56,.39],[.56,.39,.47,.63],[.47,.63,.19,.68],[.19,.68,0,.47],[0,.47,0,.17],[0,.17,.22,0],[.22,0,.55,.12]],
    é:[[0,.33,.56,.39],[.56,.39,.47,.63],[.47,.63,.19,.68],[.19,.68,0,.47],[0,.47,0,.17],[0,.17,.22,0],[.22,0,.55,.12],[.24,.85,.43,1.04]],
    s:[[.54,.60,.21,.69],[.21,.69,0,.51],[0,.51,.14,.36],[.14,.36,.49,.26],[.49,.26,.55,.10],[.55,.10,.30,0],[.30,0,0,.06]],
    k:[[.04,0,.04,1.06],[.04,.27,.51,.70],[.20,.43,.54,0]],
    a:[[.49,.04,.49,.65],[.49,.65,.18,.68],[.18,.68,0,.48],[0,.48,0,.16],[0,.16,.18,0],[.18,0,.49,.15]],
    l:[[.17,1.05,.17,.09],[.17,.09,.35,0]],
    c:[[.52,.58,.24,.68],[.24,.68,0,.49],[0,.49,0,.19],[0,.19,.22,0],[.22,0,.53,.12]],
  });
  const lines = [
    { text: "1870", y: 2.93, charStep: .29, scaleW: .31, scaleH: .35, offset: -.10 },
    { text: "F. Rint", y: 2.34, charStep: .19, scaleW: .21, scaleH: .36, offset: .03 },
    { text: "z", y: 2.05, charStep: .16, scaleW: .18, scaleH: .23, offset: -.08 },
    { text: "České", y: 1.63, charStep: .23, scaleW: .25, scaleH: .34, offset: .15 },
    { text: "Skalice", y: 1.13, charStep: .22, scaleW: .24, scaleH: .35, offset: -.10 },
  ];
  // Facing +X (looking west at x = -10.45), left-to-right runs from +Z toward -Z!
  // Wait: standing at x = -8 facing -X (west), LEFT is +Z (south), RIGHT is -Z (north).
  // So reading left-to-right on the west wall decreases Z from zStart toward zEnd!
  for (const lineSpec of lines) {
    const totalW = lineSpec.text.length * lineSpec.charStep;
    const zStart = 2.68 + totalW * 0.5 + lineSpec.offset;
    for (let i = 0; i < lineSpec.text.length; i++) {
      const ch = lineSpec.text[i];
      if (ch === " ") continue;
      const charZ = zStart - i * lineSpec.charStep;
      const strokes = glyph[ch] ?? [];
      for (const [x1, y1, x2, y2] of strokes) {
        const p = V(wallX, lineSpec.y + y1 * lineSpec.scaleH, charZ - x1 * lineSpec.scaleW);
        const q = V(wallX, lineSpec.y + y2 * lineSpec.scaleH, charZ - x2 * lineSpec.scaleW);
        const len = p.distanceTo(q);
        if (len < 0.025) {
          put(inscription, "vertebra", p.x, p.y, p.z, 0.42, 0.42, 0.42, 0, Math.PI / 2, 0);
          continue;
        }
        const n = Math.max(1, Math.ceil(len / 0.055));
        for (let k = 0; k < n; k++) {
          bone(
            inscription,
            "phalange",
            p.clone().lerp(q, k / n),
            p.clone().lerp(q, (k + 1) / n),
            0.66,
          );
        }
        // Subtle dark iron wire pin anchoring stroke endpoints flush into the plaster wall
        put(inscription, "iron", -10.444, p.y, p.z, 0.016, 0.008, 0.008);
      }
    }
  }
  // No invented underline: the dated photograph shows a freehand inscription.
  return result;
}
