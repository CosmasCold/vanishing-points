"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BUILDING_PLANS, SUPPLEMENTAL_LEGACY_PLANS, PLAN_FLOOR_H, type BuildingPlan, type PlanMaterial, type PlanRoom } from "./hashimaBuildingPlans";
import { inRing, type Point } from "./hashimaSurvey";
import { terrainHeight } from "./hashimaLayout";
import type { HashimaMaterialSet } from "./hashimaMaterials";

interface Props { materials: HashimaMaterialSet; boxGeo: THREE.BoxGeometry }
type Buckets = Partial<Record<PlanMaterial, THREE.Matrix4[]>>;
type Batch = { plan: BuildingPlan; structure: Buckets; fixtures: Buckets; decks: THREE.BufferGeometry };

function box(out: Buckets, material: PlanMaterial, x: number, y: number, z: number, sx: number, sy: number, sz: number, angle = 0) {
  if (sx <= 0 || sy <= 0 || sz <= 0) return;
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle), new THREE.Vector3(sx, sy, sz));
  (out[material] ??= []).push(matrix);
}
function beam(out: Buckets, material: PlanMaterial, a: THREE.Vector3, b: THREE.Vector3, width: number, height = width) {
  const delta = b.clone().sub(a), length = delta.length();
  if (length < 0.001) return;
  const matrix = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), delta.divideScalar(length)), new THREE.Vector3(length, height, width));
  (out[material] ??= []).push(matrix);
}
/** Lowest rock under a built pad, less a buried margin: masonry is founded, not shelved. */
function footing(points: readonly Point[], margin = 0.3, grid = false) {
  let low = Infinity;
  const probe = (x: number, z: number) => { low = Math.min(low, terrainHeight(x, z)); };
  for (const p of points) probe(p[0], p[1]);
  // A pad's corners can all sit on a shelf while its middle overhangs a drop.
  if (grid) {
    const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) probe(x0 + (x1 - x0) * i / 4, z0 + (z1 - z0) * j / 4);
  }
  return low - margin;
}
/** Convex fragments come from the pure polygon decomposition, including all hole boundaries. */
function deckGeometry(plan: BuildingPlan) {
  const vertices: number[] = [];
  function triangle(a: Point, ay: number, b: Point, by: number, c: Point, cy: number) { vertices.push(a[0], ay, a[1], b[0], by, b[1], c[0], cy, c[1]); }
  function prism(source: readonly Point[], y: number, thick: number) {
    let signed = 0;
    for (let i = 0; i < source.length; i++) { const b = source[(i + 1) % source.length]; signed += source[i][0] * b[1] - b[0] * source[i][1]; }
    // Clockwise in X/Z gives upward normals in X/Y/Z.
    const p = signed > 0 ? [...source].reverse() : [...source];
    for (let i = 1; i + 1 < p.length; i++) {
      triangle(p[0], y, p[i], y, p[i + 1], y);
      triangle(p[0], y - thick, p[i + 1], y - thick, p[i], y - thick);
    }
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      triangle(a, y, a, y - thick, b, y); triangle(b, y, a, y - thick, b, y - thick);
    }
  }
  for (const p of plan.ground) prism(p, plan.base, 0.14);
  // Ordinary full floors are owned by HashimaArchitecture. Render only explicit stair landings here.
  for (const d of plan.landings) {
    // Built access pads (doorway stoops, stair landings) carry solid masonry down to the rock,
    // unless the slab is carried by a wall and its flight.
    if (d.threshold) {
      const top = d.y + 0.005;
      prism(d.polygon, top, Math.max(0.2, d.foundation ?? top - footing(d.polygon, 0.3, true)));
    }
    else if ((d.y - plan.base) / PLAN_FLOOR_H % 1 > 0.1) prism(d.polygon, d.y, 0.18);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}
function roomAnchor(room: PlanRoom, sizeU: number, sizeV: number, axis: Point): Point | undefined {
  const inside = (x: number, z: number) => room.polygons.some(p => inRing(x, z, p));
  const candidates = room.polygons.map(p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length] as Point);
  for (const p of candidates) {
    let ok = true;
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) {
      if (!inside(p[0] + axis[0] * u * sizeU - axis[1] * v * sizeV, p[1] + axis[1] * u * sizeU + axis[0] * v * sizeV)) ok = false;
    }
    if (ok) return p;
  }
  return undefined;
}
function fixtures(plan: BuildingPlan): Buckets {
  const out: Buckets = {}, angle = -Math.atan2(plan.axis[1], plan.axis[0]);
  for (const room of plan.rooms) {
    if (room.kind === "corridor" || room.kind === "circulation-connector" || room.kind.includes("ruin")) continue;
    const anchor = roomAnchor(room, 2.6, 2.0, plan.axis);
    if (!anchor) continue;
    const y = plan.base + room.floor * PLAN_FLOOR_H;
    const add = (mat: PlanMaterial, u: number, cy: number, v: number, su: number, sy: number, sv: number) => box(out, mat, anchor[0] + u * plan.axis[0] - v * plan.axis[1], y + cy, anchor[1] + u * plan.axis[1] + v * plan.axis[0], su, sy, sv, angle);
    if (room.kind.includes("hospital") || room.kind === "isolation-ward") {
      // Unassigned clinical/ward bay: no invented operating theatre or floor-by-floor department claim.
      add("darkIron", 0, 0.52, 0, 1.9, 0.12, 0.78);
      for (const u of [-0.78, 0.78]) for (const v of [-0.3, 0.3]) add("darkIron", u, 0.25, v, 0.05, 0.5, 0.05);
      add("darkIron", -0.92, 0.85, 0, 0.05, 0.65, 0.8);
      add("tile", 0.8, 0.7, 0.7, 0.55, 0.12, 0.4);
    } else if (room.kind === "communal-bath") {
      add("tile", 0, 0.4, 0, 2.2, 0.8, 0.65);
      add("darkIron", 0, 0.82, 0, 1.85, 0.025, 0.4);
      add("wood", 0, 0.22, 0.75, 1.7, 0.08, 0.35);
    } else if (["commissary", "shop"].includes(room.kind)) {
      add("wood", 0, 0.85, 0, 2.1, 0.12, 0.65);
      for (const u of [-0.85, 0.85]) add("wood", u, 0.4, 0, 0.09, 0.8, 0.5);
      add("wood", 0, 1.45, -0.65, 2.1, 0.06, 0.35);
    } else if (["recreation", "community-hall", "lodging"].includes(room.kind)) {
      add("wood", 0, 0.68, 0, 1.8, 0.1, 0.9);
      for (const u of [-0.7, 0.7]) for (const v of [-0.32, 0.32]) add("wood", u, 0.3, v, 0.07, 0.6, 0.07);
      add("wood", 0, 0.36, 0.75, 1.7, 0.08, 0.3);
    } else if (room.kind === "shared-dormitory") {
      add("wood", -0.8, 0.75, 0, 0.45, 1.5, 0.8);
      add("wood", 0.3, 0.3, 0, 1.3, 0.08, 0.7);
    } else {
      // Compact dwelling: sink, pipework & storage, without claiming private bathrooms for miners.
      add("tile", 0, 0.4, -0.35, 1.55, 0.8, 0.55);
      add("darkIron", -0.3, 0.82, -0.35, 0.5, 0.035, 0.38);
      add("rust", 0.1, 1.0, -0.5, 0.05, 0.35, 0.05);
      add("rust", 0.68, 1.52, -0.54, 0.055, 2.9, 0.055); // vertical plumbing riser
      add("darkIron", 0.68, 1.05, -0.54, 0.12, 0.045, 0.12); // pipe clamp bracket
      add("wood", 0, 0.34, 0.65, 1.6, 0.07, 0.5);
    }
    // Consistent architectural finish across every room: overhead ceiling concrete drop beam,
    // electrical conduit run + rusted junction box, and subtle corner concrete spall debris.
    add("concrete", 0, PLAN_FLOOR_H - 0.24, 0, 2.55, 0.24, 0.24);
    add("darkIron", -1.05, PLAN_FLOOR_H - 0.42, -0.45, 1.65, 0.045, 0.045);
    add("rust", -1.12, 1.48, -0.58, 0.2, 0.28, 0.07);
    add("rubble", 0.95, 0.09, 0.72, 0.42, 0.18, 0.34);
  }
  return out;
}
function makeBatch(plan: BuildingPlan): Batch {
  const structure: Buckets = {};
  for (const w of plan.walls) {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1];
    box(structure, w.material, (w.a[0] + w.b[0]) / 2, w.y + w.height / 2, (w.a[1] + w.b[1]) / 2, Math.hypot(dx, dz) + 0.01, w.height, w.thickness, -Math.atan2(dz, dx));
  }
  for (const s of plan.stairs) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    // Descending flights run y1 < y0: the count is a magnitude, never negative.
    const steps = Math.max(1, Math.ceil(Math.abs(s.y1 - s.y0) / 0.18)), angle = -Math.atan2(dz, dx);
    // One base for the whole open-air flight: the mass steps at the top only, so the
    // outer face reads as a continuous built stringer instead of separate fins.
    const flightBase = s.foundation ? footing([[s.a[0], s.a[1]], [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], [s.b[0], s.b[1]]], 0.4) : null;
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps, top = s.y0 + (s.y1 - s.y0) * (k + 1) / steps;
      const cx = s.a[0] + dx * t, cz = s.a[1] + dz * t;
      const bottom = flightBase !== null ? Math.min(top - 0.2, flightBase) : top - 0.2;
      box(structure, "concrete", cx, (top + bottom) / 2, cz, len / steps + 0.01, top - bottom, s.width, angle);
    }
    if (!s.foundation) beam(structure, "concrete", new THREE.Vector3(s.a[0], s.y0 - 0.18, s.a[1]), new THREE.Vector3(s.b[0], s.y1 - 0.18, s.b[1]), s.width, 0.16);
    for (const side of [-1, 1]) {
      const ox = nx * (s.width / 2 + 0.035) * side, oz = nz * (s.width / 2 + 0.035) * side;
      beam(structure, "darkIron", new THREE.Vector3(s.a[0] + ox, s.y0 + 0.95, s.a[1] + oz), new THREE.Vector3(s.b[0] + ox, s.y1 + 0.95, s.b[1] + oz), 0.045);
      // Open flight ends and landing turnarounds; no cross-landing handrail blocks the route.
      for (const t of [0.2, 0.8]) box(structure, "darkIron", s.a[0] + dx * t + ox, s.y0 + (s.y1 - s.y0) * t + 0.46, s.a[1] + dz * t + oz, 0.045, 0.92, 0.045);
    }
  }
  return { plan, structure, fixtures: fixtures(plan), decks: deckGeometry(plan) };
}
function Pool({ matrices, geometry, material, name }: { matrices: THREE.Matrix4[]; geometry: THREE.BoxGeometry; material: THREE.Material; name: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingBox(); mesh.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={ref} name={name} args={[geometry, material, matrices.length]} frustumCulled castShadow={false} receiveShadow />;
}
function Pools({ buckets, materials, boxGeo, prefix }: Props & { buckets: Buckets; prefix: string }) {
  return <>{(Object.entries(buckets) as [PlanMaterial, THREE.Matrix4[]][]).filter(([, m]) => m.length).map(([mat, matrices]) => <Pool key={mat} name={`${prefix}-${mat}`} matrices={matrices} geometry={boxGeo} material={materials[mat]} />)}</>;
}

/** Shared materials/box geometry are borrowed. Only per-building deck geometry is owned here. */
export default function HashimaBuildingInteriorsMesh({ materials, boxGeo }: Props) {
  const batches = useMemo(() => [...BUILDING_PLANS,...SUPPLEMENTAL_LEGACY_PLANS].filter(p => p.floors.accessible.length > 0).map(makeBatch), []);
  const structures = useRef<Record<string, THREE.Group | null>>({});
  const details = useRef<Record<string, THREE.Group | null>>({});
  useEffect(() => () => { for (const b of batches) b.decks.dispose(); }, [batches]);
  useFrame(({ camera }) => {
    for (const { plan } of batches) {
      const dx = camera.position.x - plan.center[0], dz = camera.position.z - plan.center[1], distance2 = dx * dx + dz * dz;
      const structure = structures.current[plan.buildingId], detail = details.current[plan.buildingId];
      if (structure) structure.visible = distance2 <= (150 + plan.radius) ** 2;
      if (detail) detail.visible = distance2 <= (45 + plan.radius) ** 2 && camera.position.y >= plan.base - 8 && camera.position.y <= plan.base + plan.floors.modeled * PLAN_FLOOR_H + 8;
    }
  });
  return <group name="hashima-new-building-interiors">
    {batches.map(batch => <group key={batch.plan.buildingId} name={`plan-${batch.plan.buildingId}`} ref={el => { structures.current[batch.plan.buildingId] = el; }}>
      <mesh geometry={batch.decks} material={materials.concrete} frustumCulled receiveShadow castShadow={false} />
      <Pools buckets={batch.structure} materials={materials} boxGeo={boxGeo} prefix={`plan-${batch.plan.buildingId}`} />
      <group ref={el => { details.current[batch.plan.buildingId] = el; }}>
        <Pools buckets={batch.fixtures} materials={materials} boxGeo={boxGeo} prefix={`plan-${batch.plan.buildingId}-fixtures`} />
      </group>
    </group>)}
  </group>;
}
