"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  BLOCKS,
  CENTRAL_LANDINGS,
  EAST_FLIGHTS,
  FLIGHTS,
  PERIMETER,
  terrainHeight,
  type Point,
} from "./hashimaLayout";
import { rockHeight } from "./hashimaTopography";
import { inBuilding, inRing, type SurveyBuilding } from "./hashimaSurvey";
import { createHashimaMaterials } from "./hashimaMaterials";
import HashimaLandforms from "./HashimaLandforms";
import HashimaSeawall, { hashimaSeawallHeight } from "./HashimaSeawall";
import HashimaInteriorsMesh from "./HashimaInteriorsMesh";
import { isAccessibleInteriorZone, isBuildingPortal } from "./hashimaInteriors";
import { LEGACY_SHAFTS } from "./hashimaLegacyShafts";
import { PLAN_SHAFTS } from "./hashimaBuildingPlans";
import HashimaBuildingInteriorsMesh from "./HashimaBuildingInteriorsMesh";
import { createHashimaConcreteEdgeGeometry } from "./hashimaConcreteEdgeGeometry";
import { createFracturedRockGeometry } from "./hashimaDetailGeometry";

const FLOOR_H = 3.15;
const hash = (a: number, b: number, c: number) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453) % 1;

type MatBucket =
  | "concrete"
  | "plaster"
  | "brick"
  | "seawall"
  | "rust"
  | "darkIron"
  | "interior"
  | "wood"
  | "glass"
  | "rubble"
  | "rubbleChunk"
  | "edgeConcrete"
  | "edgePlaster";

function pushBox(
  target: THREE.Matrix4[],
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  ry = 0,
  rx = 0,
  rz = 0,
) {
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rx, ry, rz, "YXZ"),
  );
  target.push(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      q,
      new THREE.Vector3(sx, sy, sz),
    ),
  );
}

function pushBeam(
  target: THREE.Matrix4[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thick: number,
  height = thick,
) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.04) return;
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0),
    dir,
  );
  target.push(
    new THREE.Matrix4().compose(
      new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
      q,
      new THREE.Vector3(len, height, thick),
    ),
  );
}

function pushSlopedBox(
  target: THREE.Matrix4[],
  cx: number,
  cy: number,
  cz: number,
  len: number,
  thick: number,
  width: number,
  yaw: number,
  pitch: number,
) {
  const qYaw = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    yaw,
  );
  const qPitch = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    pitch,
  );
  const q = qYaw.multiply(qPitch);
  target.push(
    new THREE.Matrix4().compose(
      new THREE.Vector3(cx, cy, cz),
      q,
      new THREE.Vector3(len, thick, width),
    ),
  );
}

function Instanced({
  geometry,
  material,
  matrices,
  cast = true,
  receive = true,
  name,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: readonly THREE.Matrix4[];
  cast?: boolean;
  receive?: boolean;
  name: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);
  if (!matrices.length) return null;
  return (
    <instancedMesh
      ref={ref}
      name={name}
      args={[geometry, material, matrices.length]}
      castShadow={cast}
      receiveShadow={receive}
      frustumCulled={false}
    />
  );
}

/** Rectangular stairwell shaft cutouts punched cleanly through 2F & 3F floor slabs
 * so players climbing interior staircases rise through real open vertical stairwells! */
const STAIRWELL_SHAFTS = LEGACY_SHAFTS;

function shapeFor(b: SurveyBuilding, floorIndex?: number) {
  const shape = new THREE.Shape(
    b.footprint.map((p) => new THREE.Vector2(p[0], -p[1])),
  );
  for (const hole of b.holes) {
    shape.holes.push(
      new THREE.Path(hole.map((p) => new THREE.Vector2(p[0], -p[1]))),
    );
  }
  // Punch real vertical stairwell shafts through 2F (f=1) and 3F (f=2) slabs
  if (floorIndex !== undefined && floorIndex > 0) {
    for (const polygon of PLAN_SHAFTS[b.id] ?? [])
      shape.holes.push(
        new THREE.Path(polygon.map((p) => new THREE.Vector2(p[0], -p[1]))),
      );
    const allShafts = STAIRWELL_SHAFTS[b.id];
    const shafts =
      b.id === "65" && floorIndex >= 9 ? allShafts?.slice(0, 1) : allShafts;
    if (shafts) {
      for (const [x0, x1, z0, z1] of shafts) {
        const path = new THREE.Path();
        path.moveTo(x0, -z0);
        path.lineTo(x1, -z0);
        path.lineTo(x1, -z1);
        path.lineTo(x0, -z1);
        path.closePath();
        shape.holes.push(path);
      }
    }
  }
  return shape;
}

/** Find a safe interior rooftop anchor inside b.footprint (and outside any hole)
 * so rooftop penthouses/tanks never cantilever off building corners. */
function findSafeRoofPoint(b: SurveyBuilding): [number, number] | null {
  // Try centroid first
  if (inBuilding(b.x, b.z, b)) {
    const marginOk =
      inBuilding(b.x + 1.8, b.z, b) &&
      inBuilding(b.x - 1.8, b.z, b) &&
      inBuilding(b.x, b.z + 1.8, b) &&
      inBuilding(b.x, b.z - 1.8, b);
    if (marginOk) return [b.x, b.z];
  }
  // Sample a 5x5 grid inside bounding box for largest clearance
  const x0 = b.x - b.width / 2;
  const z0 = b.z - b.depth / 2;
  for (const r of [2.0, 1.3, 0.8]) {
    for (let ix = 1; ix <= 5; ix++) {
      for (let iz = 1; iz <= 5; iz++) {
        const px = x0 + (b.width * ix) / 6;
        const pz = z0 + (b.depth * iz) / 6;
        if (
          inBuilding(px, pz, b) &&
          inBuilding(px + r, pz, b) &&
          inBuilding(px - r, pz, b) &&
          inBuilding(px, pz + r, b) &&
          inBuilding(px, pz - r, b)
        ) {
          return [px, pz];
        }
      }
    }
  }
  return null;
}

function mergeStaticGeometries(
  list: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) totalVerts += g.getAttribute("position").count;

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let vOff = 0;
  for (const g of nonIndexed) {
    const pAttr = g.getAttribute("position");
    const nAttr = g.getAttribute("normal");
    const uAttr = g.getAttribute("uv");
    pos.set(pAttr.array as Float32Array, vOff * 3);
    if (nAttr) nrm.set(nAttr.array as Float32Array, vOff * 3);
    if (uAttr) uv.set(uAttr.array as Float32Array, vOff * 2);
    vOff += pAttr.count;
  }
  for (let i = 0; i < nonIndexed.length; i++) {
    if (nonIndexed[i] !== list[i]) nonIndexed[i].dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return merged;
}

function Slabs({
  concrete,
  plaster,
}: {
  concrete: THREE.Material;
  plaster: THREE.Material;
}) {
  const { concreteGeo, plasterGeo } = useMemo(() => {
    const concreteList: THREE.BufferGeometry[] = [];
    const plasterList: THREE.BufferGeometry[] = [];
    for (const b of BLOCKS) {
      // Building 1 is the shrine, and filter, flotation, gym-71, and block 65 are separately rendered
      // by HashimaIndustrialAndLandmarks. They are not procedural housing blocks.
      if (
        b.id === "1" ||
        b.id === "filter" ||
        b.id === "flotation" ||
        b.id === "gym-71" ||
        b.id === "190946507" ||
        b.id === "65" ||
        b.id === "190946508" ||
        b.id === "57" ||
        b.id === "191502695" ||
        b.id === "68" ||
        b.id === "190946518" ||
        b.id === "69" ||
        b.id === "190946515" ||
        b.id === "blower" ||
        b.id === "507180749" ||
        b.id === "dolphin-south" ||
        b.id === "507180772" ||
        b.id === "shaft2-bunker" ||
        b.id === "507180764" ||
        b.id === "seawall-workshop" ||
        b.id === "507180773" ||
        b.id === "management" ||
        b.id === "507180766" ||
        b.id === "meeting" ||
        b.id === "507180767" ||
        b.id === "prow-hall-507180774" ||
        b.id === "507180774" ||
        b.id === "3" ||
        b.id === "190946506" ||
        b.id === "8" ||
        b.id === "507180736"
      )
        continue;
      // The summit reservoir is an open-top tank: it has its own floors/copings
      // and must not receive a full-footprint ceiling slab.
      if (b.id === "water-reservoir") continue;
      if (b.ruined) continue;
      const isPlaster =
        b.kind === "school" ||
        b.kind === "hospital" ||
        b.id === "65" ||
        b.id.startsWith("stair-head") ||
        b.base >= 20;
      const target = isPlaster ? plasterList : concreteList;
      const hasShafts = Boolean(STAIRWELL_SHAFTS[b.id] || PLAN_SHAFTS[b.id]);
      const baseGeo = new THREE.ExtrudeGeometry(shapeFor(b), {
        depth: 0.24,
        bevelEnabled: false,
      });
      baseGeo.rotateX(-Math.PI / 2);
      const shaftGeo = hasShafts
        ? new THREE.ExtrudeGeometry(shapeFor(b, 1), {
            depth: 0.24,
            bevelEnabled: false,
          }).rotateX(-Math.PI / 2)
        : null;
      const southTop =
        b.id === "65"
          ? new THREE.ExtrudeGeometry(shapeFor(b, 9), {
              depth: 0.24,
              bevelEnabled: false,
            }).rotateX(-Math.PI / 2)
          : null;
      for (let f = 1; f <= b.floors; f++) {
        const src =
          southTop && f === 9
            ? southTop
            : shaftGeo && f < b.floors
              ? shaftGeo
              : baseGeo;
        const g = src.clone();
        g.translate(0, b.base + f * FLOOR_H - 0.24, 0);
        target.push(g);
      }
      baseGeo.dispose();
      shaftGeo?.dispose();
      southTop?.dispose();

      // Building 65 stepped 10th floor ("New 65" south wing, flush inside south wing bounds!)
      if (b.id === "65") {
        const wing = new THREE.BoxGeometry(47.2, 0.24, 14.8);
        wing.translate(-14.7, b.base + 10 * FLOOR_H - 0.12, -131.8);
        plasterList.push(wing);
      }
    }
    const cMerged = mergeStaticGeometries(concreteList);
    const pMerged = mergeStaticGeometries(plasterList);
    concreteList.forEach((g) => g.dispose());
    plasterList.forEach((g) => g.dispose());
    return { concreteGeo: cMerged, plasterGeo: pMerged };
  }, []);

  useEffect(
    () => () => {
      concreteGeo.dispose();
      plasterGeo.dispose();
    },
    [concreteGeo, plasterGeo],
  );

  return (
    <>
      <mesh
        name="hashima-slabs-concrete"
        geometry={concreteGeo}
        material={concrete}
        castShadow
        receiveShadow
      />
      <mesh
        name="hashima-slabs-plaster"
        geometry={plasterGeo}
        material={plaster}
        castShadow
        receiveShadow
      />
    </>
  );
}

/** Determine inward normal for edge a->b of a ring, verified using inRing. */
function inwardNormal(
  a: Point,
  b: Point,
  ring: readonly Point[],
  isHole: boolean,
): [number, number] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const mx = (a[0] + b[0]) / 2;
  const mz = (a[1] + b[1]) / 2;
  const nx1 = -dz / len;
  const nz1 = dx / len;
  const probeIn = inRing(mx + nx1 * 0.45, mz + nz1 * 0.45, ring);
  // For outer ring we want pointing INSIDE the building; for a hole we want pointing INTO the building (OUTSIDE the hole!)
  const wantInRing = !isHole;
  return probeIn === wantInRing ? [nx1, nz1] : [-nx1, -nz1];
}

export default function HashimaArchitecture() {
  const materials = useMemo(() => createHashimaMaterials(), []);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const concreteEdge = useMemo(() => createHashimaConcreteEdgeGeometry(), []);
  const rubbleRock = useMemo(() => createFracturedRockGeometry(5, 0.3), []);
  useEffect(() => {
    return () => {
      concreteEdge.dispose();
      rubbleRock.dispose();
    };
  }, [concreteEdge, rubbleRock]);

  const buckets = useMemo(() => {
    const out: Record<MatBucket, THREE.Matrix4[]> = {
      concrete: [],
      plaster: [],
      brick: [],
      seawall: [],
      rust: [],
      darkIron: [],
      interior: [],
      wood: [],
      glass: [],
      rubble: [],
      rubbleChunk: [],
      edgeConcrete: [],
      edgePlaster: [],
    };

    const isCutPortal = (b: SurveyBuilding, x: number, z: number, f: number) =>
      isBuildingPortal(b.id, x, z, f);

    // =========================================================================
    // 1. ALL 51 SURVEYED BUILDINGS
    // =========================================================================
    for (let bi = 0; bi < BLOCKS.length; bi++) {
      const b = BLOCKS[bi];
      // Separately rendered by HashimaIndustrialAndLandmarks, not procedural housing facades
      if (
        b.id === "1" ||
        b.id === "water-reservoir" ||
        b.id === "filter" ||
        b.id === "flotation" ||
        b.id === "gym-71" ||
        b.id === "190946507" ||
        b.id === "65" ||
        b.id === "190946508" ||
        b.id === "57" ||
        b.id === "191502695" ||
        b.id === "68" ||
        b.id === "190946518" ||
        b.id === "69" ||
        b.id === "190946515" ||
        b.id === "blower" ||
        b.id === "507180749" ||
        b.id === "dolphin-south" ||
        b.id === "507180772" ||
        b.id === "shaft2-bunker" ||
        b.id === "507180764" ||
        b.id === "seawall-workshop" ||
        b.id === "507180773" ||
        b.id === "management" ||
        b.id === "507180766" ||
        b.id === "meeting" ||
        b.id === "507180767" ||
        b.id === "prow-hall-507180774" ||
        b.id === "507180774" ||
        b.id === "3" ||
        b.id === "190946506" ||
        b.id === "8" ||
        b.id === "507180736"
      )
        continue;
      const primaryMat: MatBucket =
        b.id === "winder"
          ? "brick"
          : b.kind === "school" ||
              b.kind === "hospital" ||
              b.id === "65" ||
              b.id.startsWith("stair-head") ||
              b.base >= 20
            ? "plaster"
            : "concrete";

      // Solid concrete foundation skirt under ALL elevated hillside/ridge buildings
      // (B25, B14, B13, B12, B8, B2, B3, water-reservoir) so zero corners float on sloped bedrock!
      if (b.base > 4.2) {
        for (let i = 0; i < b.footprint.length; i++) {
          const a = b.footprint[i];
          const c = b.footprint[(i + 1) % b.footprint.length];
          const dx = c[0] - a[0];
          const dz = c[1] - a[1];
          const len = Math.hypot(dx, dz);
          if (len < 0.8) continue;
          const ang = -Math.atan2(dz, dx);
          const mx = (a[0] + c[0]) / 2;
          const mz = (a[1] + c[1]) / 2;
          const [inx, inz] = inwardNormal(a, c, b.footprint, false);
          // Sample both perimeter and 1.4m outward so foundation skirts descend cleanly into downslope rock
          const groundBelow = Math.min(
            terrainHeight(a[0] - inx * 1.4, a[1] - inz * 1.4),
            terrainHeight(c[0] - inx * 1.4, c[1] - inz * 1.4),
            terrainHeight(mx - inx * 1.4, mz - inz * 1.4),
            terrainHeight(mx, mz),
          );
          const drop = Math.max(2.2, b.base - groundBelow + 1.8);
          pushBox(
            out.concrete,
            mx + inx * 0.22,
            b.base - drop / 2 + 0.15,
            mz + inz * 0.22,
            len + 0.3,
            drop,
            0.72,
            ang,
          );
        }
      }

      const rings: { ring: readonly Point[]; isHole: boolean }[] = [
        { ring: b.footprint, isHole: false },
        ...b.holes.map((h) => ({ ring: h, isHole: true })),
      ];

      for (const { ring, isHole } of rings) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const c = ring[(i + 1) % ring.length];
          const dx = c[0] - a[0];
          const dz = c[1] - a[1];
          const len = Math.hypot(dx, dz);
          if (len < 0.8) continue;

          const ang = -Math.atan2(dz, dx);
          const [inx, inz] = inwardNormal(a, c, ring, isHole);
          const bayStep = b.kind === "school" ? 3.5 : b.id === "65" ? 3.1 : 3.2;
          const bays = Math.max(1, Math.round(len / bayStep));
          const step = len / bays;
          const ux = dx / len;
          const uz = dz / len;

          const midX = (a[0] + c[0]) / 2;
          const midZ = (a[1] + c[1]) / 2;

          // Building 65 stepped 10th floor on South "New 65" wing
          const segFloors =
            b.id === "65" && !isHole && midZ > -141 ? 10 : b.floors;

          // Building 65 inner-U courtyard balconies
          const is65InnerBalcony =
            b.id === "65" &&
            midX > -40 &&
            midX < -6.5 &&
            midZ > -168.5 &&
            midZ < -138.0;

          // Building 30 interior lightwell courtyard galleries
          const is30Lightwell = b.id === "30" && isHole;

          // Hospital sunlit gallery balconies
          const isHospitalBalcony =
            (b.id === "69" || b.id === "68") && (midX > b.x || midZ > b.z);

          // School 70 seaward lower-floor erosion zone
          const isSchoolSeaward =
            b.id === "school-70" && (midX > 48 || midZ < -165);

          // ===================================================================
          // RUINED BUILDINGS: Structurally coherent pier heights (NO FLOATING BEAMS!)
          // ===================================================================
          if (b.ruined) {
            const pierFloors: number[] = [];
            for (let k = 0; k <= bays; k++) {
              const hVal = hash(bi * 7 + i, k, 13);
              // Corner piers survive slightly taller; interior piers vary naturally from 0..b.floors
              const isCorner = k === 0 || k === bays;
              const pf =
                hVal < (isCorner ? 0.12 : 0.26)
                  ? 0
                  : hVal < (isCorner ? 0.55 : 0.68)
                    ? 1
                    : b.floors;
              pierFloors.push(Math.min(b.floors, pf));
            }

            // Emit vertical piers strictly from ground up to pierFloors[k]
            for (let k = 0; k <= bays; k++) {
              const pf = pierFloors[k];
              if (pf <= 0) continue;
              const px = a[0] + ux * (k * step);
              const pz = a[1] + uz * (k * step);
              const hTot = pf * FLOOR_H - 0.15 * hash(bi, i, k + 7);
              pushBox(
                out[primaryMat],
                px,
                b.base + hTot / 2,
                pz,
                0.42,
                hTot,
                0.42,
                ang,
              );
              // Exposed bent rebar stubs protruding from broken pier tops
              if (pf < b.floors || hash(bi, k, i) > 0.45) {
                pushBox(
                  out.rust,
                  px + 0.06,
                  b.base + hTot + 0.35,
                  pz,
                  0.045,
                  0.72,
                  0.045,
                  ang,
                  0.14,
                  -0.12,
                );
                pushBox(
                  out.rust,
                  px - 0.07,
                  b.base + hTot + 0.28,
                  pz + 0.04,
                  0.04,
                  0.58,
                  0.04,
                  ang,
                  -0.1,
                  0.18,
                );
              }
            }

            // Emit low spandrel walls & lintels ONLY when supported by piers on BOTH sides!
            for (let f = 0; f < b.floors; f++) {
              const y = b.base + f * FLOOR_H;
              for (let k = 0; k < bays; k++) {
                const leftH = pierFloors[k];
                const rightH = pierFloors[k + 1];
                const bx = a[0] + ux * ((k + 0.5) * step);
                const bz = a[1] + uz * ((k + 0.5) * step);

                // Ground-floor low ruin masonry wall stays grounded even if one pier fell
                // Skip cut entrance portals (e.g., Shaft 2 Brick Winding House north & south archways!)
                // Also skip central bays in ruined buildings so there are wide, open walk-through doorways!
                const isRuinDoorway =
                  b.ruined &&
                  (k === Math.floor(bays / 2) || (bays > 3 && k === 1));
                if (
                  f === 0 &&
                  (leftH >= 1 || rightH >= 1) &&
                  !isCutPortal(b, bx, bz, 0) &&
                  !isRuinDoorway
                ) {
                  const wallH =
                    leftH >= 1 && rightH >= 1
                      ? 1.05
                      : 0.45 + 0.45 * hash(bi, i, k);
                  pushBox(
                    out[primaryMat],
                    bx,
                    y + wallH / 2,
                    bz,
                    step - 0.28,
                    wallH,
                    0.34,
                    ang,
                  );
                } else if (f === 0 && isRuinDoorway) {
                  // Low crushed masonry threshold slab at open walk-through doorway
                  pushBox(
                    out.rubble,
                    bx,
                    y + 0.08,
                    bz,
                    step - 0.18,
                    0.16,
                    0.48,
                    ang,
                  );
                }

                // Upper spandrel & top lintel ONLY when BOTH flanking piers reach at least f + 1!
                if (leftH >= f + 1 && rightH >= f + 1) {
                  if (f > 0) {
                    pushBox(
                      out[primaryMat],
                      bx,
                      y + 0.48,
                      bz,
                      step - 0.28,
                      0.96,
                      0.32,
                      ang,
                    );
                  }
                  if (hash(bi + f, i, k) > 0.22) {
                    pushBox(
                      out[primaryMat],
                      bx,
                      y + FLOOR_H - 0.22,
                      bz,
                      step - 0.24,
                      0.44,
                      0.36,
                      ang,
                    );
                  }
                }
              }
            }
            continue;
          }

          // ===================================================================
          // INTACT BUILDINGS: Solid architectural rhythm + interior depth + mullions + glazing
          // ===================================================================
          const totalH = segFloors * FLOOR_H;
          // Continuous exterior vertical drainpipe with cast-iron hopper head & wall mounting clamps every floor
          if (!isHole && len > 8 && hash(bi, i, 91) > 0.52) {
            const dpx = a[0] + ux * 0.45 - inx * 0.26;
            const dpz = a[1] + uz * 0.45 - inz * 0.26;
            pushBox(
              out.darkIron,
              dpx,
              b.base + totalH / 2,
              dpz,
              0.11,
              totalH - 0.3,
              0.11,
              ang,
            );
            // Top rainwater collector hopper box under roof parapet
            pushBox(
              out.rust,
              dpx,
              b.base + totalH - 0.28,
              dpz,
              0.26,
              0.28,
              0.24,
              ang,
            );
            // Horizontal rusted pipe brackets anchoring downspout to facade concrete
            for (let fl = 0; fl < segFloors; fl++) {
              pushBox(
                out.rust,
                dpx + inx * 0.1,
                b.base + fl * FLOOR_H + 1.55,
                dpz + inz * 0.1,
                0.2,
                0.06,
                0.22,
                ang,
              );
            }
          }

          // Roof parapet coping wall + overhanging concrete cap lip + weathered spall rebar details
          if (!isHole) {
            pushBox(
              out[primaryMat],
              midX,
              b.base + totalH + 0.45,
              midZ,
              len + 0.2,
              0.9,
              0.3,
              ang,
            );
            // Overhanging weathered parapet concrete coping lip
            pushBox(
              out.concrete,
              midX,
              b.base + totalH + 0.94,
              midZ,
              len + 0.24,
              0.12,
              0.4,
              ang,
            );
            // Selective roof-edge rusted vent / conduit penetration & exposed rebar on aged blocks
            if (len > 10 && hash(bi, i, 37) > 0.55) {
              const vx = a[0] + ux * (len * 0.35) + inx * 0.42;
              const vz = a[1] + uz * (len * 0.35) + inz * 0.42;
              pushBox(out.rust, vx, b.base + totalH + 1.18, vz, 0.24, 0.72, 0.24, ang);
              pushBox(out.darkIron, vx, b.base + totalH + 1.56, vz, 0.36, 0.08, 0.36, ang);
            }
            // Rooftop playground perimeter safety fence on School 70
            if (b.id === "school-70") {
              pushBox(
                out.darkIron,
                midX,
                b.base + totalH + 1.65,
                midZ,
                len,
                0.06,
                0.06,
                ang,
              );
              pushBox(
                out.darkIron,
                midX,
                b.base + totalH + 1.25,
                midZ,
                len,
                0.05,
                0.05,
                ang,
              );
              for (let k = 0; k <= bays; k++) {
                pushBox(
                  out.darkIron,
                  a[0] + ux * (k * step),
                  b.base + totalH + 1.32,
                  a[1] + uz * (k * step),
                  0.06,
                  0.92,
                  0.06,
                  ang,
                );
              }
            }
          }

          for (let f = 0; f < segFloors; f++) {
            const y = b.base + f * FLOOR_H;
            const isSolidEndWall =
              !isHole &&
              !is65InnerBalcony &&
              !isHospitalBalcony &&
              len < 8.8 &&
              b.kind === "housing" &&
              b.id !== "30";

            // Structural facade piers
            for (let k = 0; k <= bays; k++) {
              const px = a[0] + ux * (k * step);
              const pz = a[1] + uz * (k * step);
              if (isCutPortal(b, px, pz, f)) continue;

              const pierW =
                k === 0 || k === bays
                  ? 0.48
                  : b.kind === "school"
                    ? 0.34
                    : 0.38;
              pushBox(
                out[primaryMat],
                px,
                y + FLOOR_H / 2,
                pz,
                pierW,
                FLOOR_H,
                0.38,
                ang,
              );

              // Interior room cross-wall partitions visible behind balconies & courtyard openings
              if (
                k > 0 &&
                k < bays &&
                (is65InnerBalcony || is30Lightwell || isHospitalBalcony) &&
                k % 2 === 0
              ) {
                pushBox(
                  out.interior,
                  px + inx * 0.72,
                  y + FLOOR_H / 2,
                  pz + inz * 0.72,
                  0.18,
                  FLOOR_H - 0.24,
                  1.35,
                  ang,
                );
              }
            }

            // Facade bay infill: spandrel, lintel, sun-hoods, balconies, interior backing, mullions, glass
            for (let k = 0; k < bays; k++) {
              const bx = a[0] + ux * ((k + 0.5) * step);
              const bz = a[1] + uz * ((k + 0.5) * step);
              if (isCutPortal(b, bx, bz, f)) {
                // Overhead concrete lintel beam, weather drip hood, side doorway jambs & concrete threshold!
                pushBox(
                  out[primaryMat],
                  bx,
                  y + FLOOR_H - 0.38,
                  bz,
                  step + 0.18,
                  0.76,
                  0.38,
                  ang,
                );
                // Projecting doorway rain canopy / concrete brow above ground-floor entries
                if (f === 0) {
                  pushBox(
                    out.concrete,
                    bx - inx * 0.38,
                    y + 2.48,
                    bz - inz * 0.38,
                    step + 0.28,
                    0.14,
                    0.68,
                    ang,
                  );
                  // Concrete threshold step sill at doorway base
                  pushBox(
                    out.concrete,
                    bx,
                    y + 0.03,
                    bz,
                    step - 0.06,
                    0.06,
                    0.48,
                    ang,
                  );
                }
                pushBox(
                  out.wood,
                  bx,
                  y + 2.38,
                  bz,
                  step - 0.1,
                  0.08,
                  0.42,
                  ang,
                );
                // Side wooden/steel doorway jamb posts
                for (const sgn of [-0.46, 0.46]) {
                  pushBox(
                    out.wood,
                    bx + ux * (step * sgn),
                    y + 1.2,
                    bz + uz * (step * sgn),
                    0.08,
                    2.36,
                    0.4,
                    ang,
                  );
                }
                continue;
              }

              const h1 = hash(bi * 11 + i, k, f);
              const h2 = hash(bi * 19 + f, k, i + 3);
              const openWidth = Math.max(0.4, step - 0.36);

              // Top spandrel lintel beam
              pushBox(
                out[primaryMat],
                bx,
                y + FLOOR_H - 0.2,
                bz,
                step - 0.2,
                0.4,
                0.36,
                ang,
              );

              // Solid shear/gable end walls on narrow ends of residential slabs
              if (isSolidEndWall && (k > 0 || f % 2 === 0)) {
                pushBox(
                  out[primaryMat],
                  bx,
                  y + FLOOR_H / 2,
                  bz,
                  openWidth + 0.08,
                  FLOOR_H - 0.2,
                  0.32,
                  ang,
                );
                continue;
              }

              // Lower parapet / sill wall
              const spandrelH =
                is65InnerBalcony || is30Lightwell || isHospitalBalcony
                  ? 0.96
                  : b.kind === "school"
                    ? 0.92
                    : 0.98;

              // School 70 documented coastal lower-floor saltwater erosion & exposed rebar
              if (isSchoolSeaward && f <= 1 && h1 < 0.45) {
                pushBox(
                  out[primaryMat],
                  bx,
                  y + 0.24,
                  bz,
                  openWidth * 0.65,
                  0.48,
                  0.32,
                  ang,
                );
                pushBox(
                  out.rust,
                  bx,
                  y + 0.62,
                  bz,
                  openWidth * 0.78,
                  0.04,
                  0.04,
                  ang,
                );
                pushBox(
                  out.rust,
                  bx - 0.35,
                  y + 0.58,
                  bz,
                  0.04,
                  0.52,
                  0.04,
                  ang,
                  0.12,
                  0.15,
                );
              } else {
                pushBox(
                  out[primaryMat],
                  bx,
                  y + spandrelH / 2,
                  bz,
                  openWidth + 0.04,
                  spandrelH,
                  0.32,
                  ang,
                );
              }

              // Building 65 inner-U balconies & Building 30 lightwell galleries & Hospital balconies
              if (is65InnerBalcony || is30Lightwell || isHospitalBalcony) {
                const railOut = is30Lightwell ? -0.18 : -0.22;
                const rx = bx + inx * railOut;
                const rz = bz + inz * railOut;
                // Cantilevered balcony/gallery floor lip on upper floors
                if (f > 0 && (is65InnerBalcony || is30Lightwell)) {
                  pushBox(
                    out[primaryMat === "plaster" ? "edgePlaster" : "edgeConcrete"],
                    bx + inx * (is30Lightwell ? -0.32 : -0.45),
                    y + 0.06,
                    bz + inz * (is30Lightwell ? -0.32 : -0.45),
                    step + 0.06,
                    0.18,
                    is30Lightwell ? 0.72 : 0.95,
                    ang,
                  );
                  // One exposed aggregate scar under the courtyard-facing lip;
                  // it stays below the walking surface and away from door bays.
                  if (is65InnerBalcony && f === 4 && k === 2 && midZ > -150 && midZ < -140) {
                    const scarX = bx - inx * 0.932;
                    const scarZ = bz - inz * 0.932;
                    pushBox(out.rubble, scarX, y + 0.012, scarZ,
                      0.54, 0.065, 0.018, ang);
                    pushBox(out.rust, scarX, y - 0.016, scarZ,
                      0.32, 0.025, 0.032, ang);
                  }
                }
                // Rusted tubular handrail, mid-bar & vertical stanchion balusters above parapet
                pushBox(
                  out.darkIron,
                  rx,
                  y + 1.18,
                  rz,
                  step - 0.12,
                  0.055,
                  0.055,
                  ang,
                );
                pushBox(
                  out.rust,
                  rx,
                  y + 1.05,
                  rz,
                  step - 0.14,
                  0.035,
                  0.035,
                  ang,
                );
                for (const bOff of [-0.32, 0.32]) {
                  pushBox(
                    out.darkIron,
                    rx + ux * (step * bOff),
                    y + 1.07,
                    rz + uz * (step * bOff),
                    0.04,
                    0.26,
                    0.04,
                    ang,
                  );
                }
                // Recessed inner corridor sliding-door & window mullions + interior dark backing
                // Skip dark backing inside real accessible interior wings so players see genuine 3D rooms!
                const backDist = is30Lightwell ? 1.15 : 1.35;
                if (
                  !(b.id === "30" && f === 0 && is30Lightwell) &&
                  !isAccessibleInteriorZone(b.id, bx, bz, f)
                ) {
                  pushBox(
                    out.interior,
                    bx + inx * backDist,
                    y + FLOOR_H / 2,
                    bz + inz * backDist,
                    step + 0.12,
                    FLOOR_H - 0.16,
                    0.22,
                    ang,
                  );
                }
                // Wooden/iron door & window frame along inner corridor wall
                if (h2 > 0.25) {
                  pushBox(
                    out.wood,
                    bx + inx * (backDist - 0.16),
                    y + 1.65,
                    bz + inz * (backDist - 0.16),
                    openWidth * 0.86,
                    0.07,
                    0.08,
                    ang,
                  );
                  pushBox(
                    out.wood,
                    bx + inx * (backDist - 0.16),
                    y + 1.45,
                    bz + inz * (backDist - 0.16),
                    0.07,
                    1.85,
                    0.08,
                    ang,
                  );
                }
              } else {
                // Standard exterior facade windows: sun-hood (hisashi), mullions, selective glass, dark interior depth!
                // Concrete brow / sun-hood above window lintel (signature Japanese Showa concrete architecture)
                if (
                  b.kind === "school" ||
                  b.id === "65" ||
                  b.id === "16" ||
                  b.id === "17" ||
                  b.id === "18" ||
                  b.id === "19" ||
                  b.id === "20" ||
                  b.id === "30" ||
                  b.id === "31" ||
                  b.id === "51"
                ) {
                  pushBox(
                    out[primaryMat],
                    bx - inx * 0.28,
                    y + FLOOR_H - 0.36,
                    bz - inz * 0.28,
                    step - 0.06,
                    0.12,
                    0.46,
                    ang,
                  );
                }

                // Concrete window sill projection
                pushBox(
                  out[primaryMat],
                  bx - inx * 0.16,
                  y + spandrelH + 0.04,
                  bz - inz * 0.16,
                  openWidth + 0.08,
                  0.1,
                  0.26,
                  ang,
                );

                // Dark interior room backing wall inset 1.05m inside non-accessible buildings.
                // Skipped in real accessible interior wings so moonlight enters real rooms & windows look inside!
                const blownThrough =
                  (f >= Math.max(2, segFloors - 2) &&
                    h1 > 0.91 &&
                    b.id !== "65") ||
                  isAccessibleInteriorZone(b.id, bx, bz, f);
                if (!blownThrough) {
                  pushBox(
                    out.interior,
                    bx + inx * 1.05,
                    y + FLOOR_H / 2,
                    bz + inz * 1.05,
                    step + 0.12,
                    FLOOR_H - 0.14,
                    0.22,
                    ang,
                  );
                }

                // Recessed window mullions (school gets triple horizontal ribbon mullions; housing gets classic 2-pane sash)
                const winCy = y + spandrelH + (FLOOR_H - 0.4 - spandrelH) / 2;
                const winH = FLOOR_H - 0.42 - spandrelH;
                if (b.kind === "school") {
                  // School 70 iconic horizontal ribbon classroom window mullions
                  for (const mOff of [-0.32, 0, 0.32]) {
                    pushBox(
                      out.darkIron,
                      bx + ux * (openWidth * mOff) + inx * 0.04,
                      winCy,
                      bz + uz * (openWidth * mOff) + inz * 0.04,
                      0.06,
                      winH,
                      0.07,
                      ang,
                    );
                  }
                  pushBox(
                    out.darkIron,
                    bx + inx * 0.04,
                    winCy + 0.22,
                    bz + inz * 0.04,
                    openWidth,
                    0.055,
                    0.07,
                    ang,
                  );
                } else if (h1 < 0.78) {
                  const mullionMat: MatBucket =
                    b.id === "30" || b.base >= 20 ? "wood" : "darkIron";
                  pushBox(
                    out[mullionMat],
                    bx + inx * 0.04,
                    winCy,
                    bz + inz * 0.04,
                    0.06,
                    winH,
                    0.07,
                    ang,
                  );
                  pushBox(
                    out[mullionMat],
                    bx + inx * 0.04,
                    winCy + 0.14,
                    bz + inz * 0.04,
                    openWidth,
                    0.055,
                    0.07,
                    ang,
                  );
                }

                // Selective intact/partially-intact translucent reflective glazing (no opaque grey concrete squares!)
                if (h2 < (b.kind === "school" ? 0.55 : 0.34)) {
                  const partialW =
                    h2 < 0.14 ? openWidth * 0.48 : openWidth * 0.94;
                  pushBox(
                    out.glass,
                    bx + (h2 < 0.14 ? ux * (openWidth * 0.24) : 0) + inx * 0.06,
                    winCy,
                    bz + (h2 < 0.14 ? uz * (openWidth * 0.24) : 0) + inz * 0.06,
                    partialW,
                    winH - 0.04,
                    0.025,
                    ang,
                  );
                }
              }
            }
          }
        }
      }

      // Safely inset rooftop stair penthouses, water tanks & roof vents (NEVER overhanging corners!)
      if (!b.ruined && b.floors >= 4 && b.id !== "65" && b.id !== "1") {
        const pt = findSafeRoofPoint(b);
        if (pt) {
          const [rx, rz] = pt;
          const topY = b.base + b.floors * FLOOR_H;
          // Recessed rooftop stair head penthouse + overhanging cap slab
          pushBox(out[primaryMat], rx, topY + 1.35, rz, 3.4, 2.7, 3.4);
          pushBox(out.concrete, rx, topY + 2.78, rz, 3.85, 0.2, 3.85);
          pushBox(out.darkIron, rx + 1.72, topY + 1.0, rz, 0.08, 1.9, 0.95);
          // Concrete rooftop water tank on piers for major blocks (7F+)
          if (b.floors >= 7) {
            const tx = rx + (inBuilding(rx + 3.2, rz, b) ? 3.2 : 0);
            const tz =
              rz + (tx === rx && inBuilding(rx, rz + 3.2, b) ? 3.2 : 0);
            if (tx !== rx || tz !== rz) {
              pushBox(out.concrete, tx, topY + 0.75, tz, 1.6, 1.5, 1.6);
              pushBox(out.concrete, tx, topY + 2.15, tz, 2.4, 1.4, 2.4);
            }
          }
        }
      }
    }

    // =========================================================================
    // 2. COASTAL DETAILS. Continuous structural wall is now built as one
    // surveyed ribbon by HashimaSeawall, not hundreds of overlapping boxes.
    // The other seawall bucket uses below remain stair, landing and portal work.
    // =========================================================================
    const perimeterArea = PERIMETER.reduce((sum, [x, z], i) => {
      const [xx, zz] = PERIMETER[(i + 1) % PERIMETER.length];
      return sum + x * zz - xx * z;
    }, 0);
    const normalSign = perimeterArea < 0 ? 1 : -1;
    for (let i = 0; i < PERIMETER.length; i++) {
      const a = PERIMETER[i], c = PERIMETER[(i + 1) % PERIMETER.length];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const ang = -Math.atan2(dz, dx);
      const onx = -dz / len * normalSign, onz = dx / len * normalSign;
      const n = Math.max(1, Math.round(len / 4.2));
      for (let k = 0; k < n; k++) {
        const sx = a[0] + dx * (k + 0.5) / n;
        const sz = a[1] + dz * (k + 0.5) / n;
        if (sx > 85 && sz > 52 && sz < 64) continue; // Dolphin Pier entry
        const wTop = hashimaSeawallHeight(sx, sz);
        // Drain outfalls and surviving quay hardware are deliberately sparse.
        if (k % 7 === 0 && sx > 60) {
          pushBox(out.darkIron, sx + onx * 1.37, 2.5,
            sz + onz * 1.37, 0.27, 0.26, 0.43, ang);
        }
        if (sx > 62 && k === Math.floor(n / 2)) {
          pushBox(out.rust, sx - onx * 0.72, wTop + 0.35,
            sz - onz * 0.72, 0.28, 0.16, 0.28, ang);
          for (let ry = 1.6; ry <= wTop - 0.4; ry += 0.48) {
            pushBox(out.rust, sx + onx * 1.00, ry,
              sz + onz * 1.00, 0.44, 0.04, 0.12, ang);
          }
        }
        // Existing armour blocks remain, but are not mistaken for seawall mass.
        if ((sx < -42 || sz > 168) && k % 3 === 1) {
          for (let j = 0; j < 2; j++) {
            const off = 2.7 + j * 1.45;
            pushBox(out.rubbleChunk, sx + onx * off + (j - 0.5) * 1.1,
              0.02 + j * 0.26, sz + onz * off, 2.4, 2.0, 2.4,
              hash(i, k, j) * Math.PI, 0.06, -0.06);
          }
        }
      }
    }
    // Reinforced concrete seawall portal piers cleanly framing the Dolphin Pier entry (x ≈ 93.4, z = 53.1 & 62.9)
    for (const pz of [53.2, 62.8]) {
      pushBox(out.seawall, 93.6, 3.2, pz, 2.2, 6.9, 1.4);
      pushBox(out.edgeConcrete, 93.6, 6.72, pz, 2.45, 0.3, 1.65);
    }

    // =========================================================================
    // 3. ARCHITECTURAL STAIRCASE NETWORKS: JIGOKUDAN & CENTRAL STAIRS
    //    - The Real Jigokudan (地獄段, "Stairway to Hell", OSM 507180727):
    //      Reconstructed in its historical location between Building 16 and Building 57
    //      ascending directly past Building 56 to Hashima Shrine
    //    - Central Eastern Staircase (OSM 507180731):
    //      Reconstructed reinforced concrete flights descending to the coal thickener apron
    //    - Northern Switchback Stairs (OSM 507180729, 五十段)
    //
    //    Architectural Specifications (Zero Primitives, Zero Voids, Zero Giant Columns):
    //    1. Continuous inclined reinforced concrete waist slab (0.22m thick soffit)
    //    2. Monolithic saw-tooth step risers (0.18m) + beveled weathered bullnose treads
    //    3. Solid continuous marine retaining foundation walls extending into bedrock
    //       (at least 0.45m below local rockHeight - zero triangular gaps or voids)
    //    4. Sloped stringer walls, chamfered concrete coping caps, rectangular newel posts
    //    5. Twin-rail dark iron and rusted steel tubular handrails + vertical stanchions
    //    6. Level CENTRAL_LANDINGS with beveled perimeter slabs, corner buttresses,
    //       storm drain grates, and clean non-intersecting arrival/departure openings.
    // =========================================================================
    for (let fi = 0; fi < FLIGHTS.length; fi++) {
      const s = FLIGHTS[fi];
      const isEast = fi < EAST_FLIGHTS.length;
      const dx = s.b[0] - s.a[0];
      const dz = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dz);
      const ang = -Math.atan2(dz, dx);
      const ux = dx / len;
      const uz = dz / len;
      const nx = -uz;
      const nz = ux;

      // Handle split flights (Flight 0 has a level mid-rest terrace at y = 10.75m)
      const segments: { t0: number; t1: number; y0: number; y1: number }[] =
        s === EAST_FLIGHTS[0]
          ? [
              { t0: 0.0, t1: 0.45, y0: 4.0, y1: 10.75 },
              { t0: 0.55, t1: 1.0, y0: 10.75, y1: 17.50 },
            ]
          : s === EAST_FLIGHTS[1]
            ? [{ t0: 0.0, t1: 1.0, y0: 17.50, y1: 21.20 }]
            : s === EAST_FLIGHTS[2]
              ? [{ t0: 0.0, t1: 1.0, y0: 21.20, y1: s.y1 }]
              : [{ t0: 0.0, t1: 1.0, y0: s.y0, y1: s.y1 }];

      for (const seg of segments) {
        const segLen = len * (seg.t1 - seg.t0);
        const rise = Math.abs(seg.y1 - seg.y0);
        const slopeLen = Math.hypot(segLen, rise);
        const pitch = Math.atan2(rise, segLen);

        // Segment endpoints in 3D
        const ax = s.a[0] + dx * seg.t0;
        const az = s.a[1] + dz * seg.t0;
        const bx = s.a[0] + dx * seg.t1;
        const bz = s.a[1] + dz * seg.t1;
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        const my = (seg.y0 + seg.y1) / 2;

        // 1. Continuous inclined reinforced concrete waist slab (soffit)
        pushSlopedBox(
          out.concrete,
          mx,
          my - 0.14,
          mz,
          slopeLen + 0.16,
          0.22,
          s.width,
          ang,
          pitch,
        );

        // 2. Human-scale Japanese concrete steps (18cm riser, resting cleanly on waist slab)
        const steps = Math.max(4, Math.ceil(rise / 0.185));
        const treadRun = segLen / steps;
        for (let k = 0; k < steps; k++) {
          const st = seg.t0 + ((k + 0.5) / steps) * (seg.t1 - seg.t0);
          const px = s.a[0] + dx * st;
          const pz = s.a[1] + dz * st;
          const py = seg.y0 + ((k + 1) / steps) * (seg.y1 - seg.y0);
          const stepRiser = rise / steps;

          // Step base block resting directly on the waist slab
          pushBox(
            out.concrete,
            px,
            py - stepRiser / 2 - 0.02,
            pz,
            treadRun + 0.02,
            stepRiser + 0.04,
            s.width,
            ang,
          );

          // Crisp weathered concrete bullnose tread slab + subtle nosing shadow reveal
          pushBox(
            out.plaster,
            px - ux * 0.02,
            py - 0.024,
            pz - uz * 0.02,
            treadRun + 0.04,
            0.048,
            s.width + 0.02,
            ang,
          );
        }

        // 3. Continuous inclined reinforced concrete stringer parapets & deep bedrock foundation curtains
        const wallOffset = s.width / 2 + 0.14;
        const nFoundation = Math.max(3, Math.ceil(segLen / 2.0));
        const subLen = segLen / nFoundation;

        for (const side of [-1, 1]) {
          // Inner side of Flight 1 is retained by the unified central spine wall
          const isEastFlight1Inner = s === EAST_FLIGHTS[1] && side === -1;
          if (isEastFlight1Inner) {
            continue;
          }

          const ox = nx * wallOffset * side;
          const oz = nz * wallOffset * side;

          // Continuous sloped stringer parapet wall along stair flight
          pushSlopedBox(
            out.seawall,
            mx + ox,
            my + 0.36,
            mz + oz,
            slopeLen + 0.08,
            0.72,
            0.26,
            ang,
            pitch,
          );

          // Continuous chamfered concrete coping cap along parapet top
          pushSlopedBox(
            out.edgeConcrete,
            mx + ox,
            my + 0.74,
            mz + oz,
            slopeLen + 0.12,
            0.10,
            0.32,
            ang,
            pitch,
          );

          // Solid vertical marine concrete foundation curtain beneath the sloped stringer down into bedrock
          for (let fb = 0; fb < nFoundation; fb++) {
            const subT0 = seg.t0 + (fb / nFoundation) * (seg.t1 - seg.t0);
            const subT1 = seg.t0 + ((fb + 1) / nFoundation) * (seg.t1 - seg.t0);
            const subTmid = (subT0 + subT1) / 2;
            const cx = s.a[0] + dx * subTmid;
            const cz = s.a[1] + dz * subTmid;
            const cy = seg.y0 + ((subTmid - seg.t0) / (seg.t1 - seg.t0)) * rise;

            const wx = cx + ox;
            const wz = cz + oz;
            const rockY = rockHeight(wx, wz);

            // Curtain extends solidly from base of sloped parapet (cy + 0.05) deep into bedrock
            const curtainTopY = cy + 0.05;
            const curtainBottomY = Math.min(rockY - 0.45, cy - 0.50, 3.8);
            const curtainH = Math.max(0.6, curtainTopY - curtainBottomY);
            const curtainMidY = (curtainTopY + curtainBottomY) / 2;

            pushBox(
              out.seawall,
              wx,
              curtainMidY,
              wz,
              subLen + 0.06,
              curtainH,
              0.28,
              ang,
            );

            // Drainage weep hole stub every second foundation bay
            if (fb % 2 === 0) {
              pushBox(
                out.darkIron,
                wx + nx * side * 0.14,
                cy - 0.25,
                wz + nz * side * 0.14,
                0.08,
                0.08,
                0.14,
                ang,
              );
            }
          }

          // Terminal end newel piers ONLY at absolute beginning/end of isolated flight systems (never on open landings!)
          const isTerminalEntry = (
            (s === EAST_FLIGHTS[0] && seg.y0 === 4.0) ||
            (s === EAST_FLIGHTS[2] && seg.y1 === s.y1) ||
            (!isEast && (seg.t0 === 0.0 || seg.t1 === 1.0))
          );

          if (isTerminalEntry) {
            const terminalPt = (s === EAST_FLIGHTS[0] || (s !== EAST_FLIGHTS[2] && seg.t0 === 0.0))
              ? [ax + ox, seg.y0, az + oz]
              : [bx + ox, seg.y1, bz + oz];
            const [ex, ey, ez] = terminalPt;
            pushBox(out.seawall, ex, ey + 0.42, ez, 0.34, 0.84, 0.34, ang);
            pushBox(out.edgeConcrete, ex, ey + 0.88, ez, 0.38, 0.12, 0.38, ang);
          }
        }
      }
    }

    // =========================================================================
    // 3B. UNIFIED SHARED CENTRAL DIVIDER SPINE (中央仕切壁)
    //     Monolithic reinforced concrete divider separating Flight 0 & Flight 1
    //     x = 17.15, z ∈ [28.00, 34.00], y ∈ [17.50, 21.20]
    // =========================================================================
    const spineX = 17.15;
    const spineZ0 = 28.00;
    const spineZ1 = 34.00;
    const spineLen = spineZ1 - spineZ0; // 6.00m
    const spineW = 0.36;
    const nSpineBays = 6;
    const bayLen = spineLen / nSpineBays; // 1.00m
    const spineRise = 21.20 - 17.50; // 3.70m

    for (let sb = 0; sb < nSpineBays; sb++) {
      const z0 = spineZ0 + sb * bayLen;
      const z1 = spineZ0 + (sb + 1) * bayLen;
      const zMid = (z0 + z1) / 2;
      const tMid = (sb + 0.5) / nSpineBays;
      const topY = 17.50 + 0.85 + tMid * spineRise;
      const rockY = rockHeight(spineX, zMid);
      const bottomY = Math.min(rockY - 0.45, 14.0);
      const bayH = topY - bottomY;
      const bayMidY = (topY + bottomY) / 2;

      // Solid vertical marine concrete spine wall bay (flush, zero rotation tilt!)
      pushBox(
        out.seawall,
        spineX,
        bayMidY,
        zMid,
        spineW,
        bayH,
        bayLen + 0.02,
      );

      // Solid masonry infill terrace between spine wall and diverging Flight 0 inner edge
      const f0t = Math.max(0, Math.min(1, (zMid - 48.06) / (28.00 - 48.06)));
      const f0InnerX = 25.65 + (18.30 - 25.65) * f0t - 0.85;
      if (f0InnerX > spineX + spineW / 2 + 0.05) {
        const infillW = f0InnerX - (spineX + spineW / 2);
        const infillMidX = (f0InnerX + spineX + spineW / 2) / 2;
        const f0Y = 4.0 + (17.50 - 4.0) * f0t;
        const infillTopY = Math.min(topY - 0.12, f0Y + 0.70);
        const infillH = infillTopY - bottomY;
        pushBox(
          out.seawall,
          infillMidX,
          (infillTopY + bottomY) / 2,
          zMid,
          infillW + 0.04,
          infillH,
          bayLen + 0.02,
        );
      }
    }

    // Continuous sloped chamfered coping cap along top of spine wall
    const spinePitch = Math.atan2(spineRise, spineLen);
    const spineSlopeLen = Math.hypot(spineLen, spineRise);
    const spineMidZ = (spineZ0 + spineZ1) / 2;
    const spineAvgTopY = (17.50 + 21.20) / 2 + 0.90;
    pushSlopedBox(
      out.edgeConcrete,
      spineX,
      spineAvgTopY,
      spineMidZ,
      spineSlopeLen,
      0.10,
      spineW + 0.08,
      -Math.PI / 2,
      spinePitch,
    );

    // Terminal Newel Post at North End (Switchback Terrace Turnaround, z = 28.00)
    const northNewelRockY = rockHeight(spineX, spineZ0);
    const northNewelBottomY = Math.min(northNewelRockY - 0.45, 16.0);
    const northNewelTopY = 17.50 + 1.05; // 18.55
    const northNewelH = northNewelTopY - northNewelBottomY;
    pushBox(out.seawall, spineX, (northNewelTopY + northNewelBottomY) / 2, spineZ0, 0.42, northNewelH, 0.42);
    pushBox(out.edgeConcrete, spineX, northNewelTopY + 0.06, spineZ0, 0.46, 0.12, 0.46);
    pushBox(out.concrete, spineX, northNewelTopY + 0.15, spineZ0, 0.30, 0.06, 0.30);

    // Terminal Newel Post at South End (Mid-Saddle Terrace, z = 34.00)
    const southNewelRockY = rockHeight(spineX, spineZ1);
    const southNewelBottomY = Math.min(southNewelRockY - 0.45, 18.0);
    const southNewelTopY = 21.20 + 0.95; // 22.15
    const southNewelH = southNewelTopY - southNewelBottomY;
    pushBox(out.seawall, spineX, (southNewelTopY + southNewelBottomY) / 2, spineZ1, 0.42, southNewelH, 0.42);
    pushBox(out.edgeConcrete, spineX, southNewelTopY + 0.06, spineZ1, 0.46, 0.12, 0.46);

    // =========================================================================
    // 3C. CENTRAL LANDINGS TERRACE DECKS & PARAPETS
    //     Level pedestrian walking surfaces with authentic concrete parapet walls
    //     (zero tubular metal rails per directive!)
    // =========================================================================

    // Architecturally constructed CENTRAL_LANDINGS terrace decks, battered piers,
    // storm drain grates, perimeter drop-off parapets & rusted utility lamp posts!
    for (const l of CENTRAL_LANDINGS) {
      const sx = l.rx * 2;
      const sz = l.rz * 2;
      const rockY = rockHeight(l.x, l.z);
      const hDown = Math.max(2.4, l.y - Math.min(rockY - 0.45, 3.8));
      const ang = l.ry ?? 0;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      // Solid battered concrete terrace substructure down into bedrock
      pushBox(
        out.seawall,
        l.x,
        l.y - hDown / 2 - 0.12,
        l.z,
        sx - 0.08,
        hDown,
        sz - 0.08,
        ang,
      );
      // Heavy beveled concrete top paving slab
      pushBox(
        out.edgeConcrete,
        l.x,
        l.y - 0.03,
        l.z,
        sx + 0.08,
        0.06,
        sz + 0.08,
        ang,
      );
      pushBox(
        out.concrete,
        l.x,
        l.y - 0.14,
        l.z,
        sx + 0.04,
        0.16,
        sz + 0.04,
        ang,
      );

      // Corner reinforced concrete buttress pilasters under elevated landings
      if (l.y > 5.0) {
        for (const cx of [-l.rx + 0.22, l.rx - 0.22]) {
          for (const cz of [-l.rz + 0.22, l.rz - 0.22]) {
            const wx = l.x + cx * cosA + cz * sinA;
            const wz = l.z - cx * sinA + cz * cosA;
            const pilasterH = Math.max(
              2.4,
              l.y - Math.min(rockHeight(wx, wz) - 0.45, 3.8),
            );
            pushBox(
              out.seawall,
              wx,
              l.y - pilasterH / 2,
              wz,
              0.52,
              pilasterH,
              0.52,
              ang,
            );
          }
        }
      }
      // Cast-iron storm drainage grate recessed cleanly in landing corner
      const gLocalX = l.rx - 0.65;
      const gLocalZ = l.rz - 0.65;
      const gx = l.x + gLocalX * cosA + gLocalZ * sinA;
      const gz = l.z - gLocalX * sinA + gLocalZ * cosA;
      pushBox(out.darkIron, gx, l.y + 0.012, gz, 0.48, 0.02, 0.48, ang);

      // Perimeter safety parapets strictly on closed drop-off sides (clean concrete, zero tubular rails!)
      const closed = (side: "n" | "s" | "e" | "w") => !l.openSides.includes(side);
      if (closed("n")) {
        const lz = -l.rz + 0.14;
        const wx = l.x + lz * sinA;
        const wz = l.z + lz * cosA;
        pushBox(out.seawall, wx, l.y + 0.36, wz, sx + 0.12, 0.72, 0.24, ang);
        pushBox(out.edgeConcrete, wx, l.y + 0.76, wz, sx + 0.18, 0.10, 0.32, ang);
      }
      if (closed("s")) {
        const lz = l.rz - 0.14;
        const wx = l.x + lz * sinA;
        const wz = l.z + lz * cosA;
        pushBox(out.seawall, wx, l.y + 0.36, wz, sx + 0.12, 0.72, 0.24, ang);
        pushBox(out.edgeConcrete, wx, l.y + 0.76, wz, sx + 0.18, 0.10, 0.32, ang);
      }
      if (closed("e")) {
        const lx = l.rx - 0.14;
        const wx = l.x + lx * cosA;
        const wz = l.z - lx * sinA;
        pushBox(out.seawall, wx, l.y + 0.36, wz, 0.24, 0.72, sz + 0.12, ang);
        pushBox(out.edgeConcrete, wx, l.y + 0.76, wz, 0.32, 0.10, sz + 0.18, ang);
      }
      if (closed("w")) {
        const lx = -l.rx + 0.14;
        const wx = l.x + lx * cosA;
        const wz = l.z - lx * sinA;
        pushBox(out.seawall, wx, l.y + 0.36, wz, 0.24, 0.72, sz + 0.12, ang);
        pushBox(out.edgeConcrete, wx, l.y + 0.76, wz, 0.32, 0.10, sz + 0.18, ang);
      }
      // Unpowered corroded Showa concrete/iron streetlamp stanchion on entry, switchback & upper plazas
      if (
        l.id === "east-entry-plaza" ||
        l.id === "east-switchback-lower" ||
        l.id === "east-upper-plaza" ||
        l.id === "jigo-entry-plaza" ||
        l.id === "jigo-shrine-sanctuary"
      ) {
        const lx = l.rx - 0.36;
        const lz = -l.rz + 0.36;
        const wx = l.x + lx * cosA + lz * sinA;
        const wz = l.z - lx * sinA + lz * cosA;
        pushBox(out.concrete, wx, l.y + 0.25, wz, 0.44, 0.5, 0.44, ang);
        pushBox(out.rust, wx, l.y + 2.1, wz, 0.11, 3.6, 0.11, ang);
        pushBox(
          out.darkIron,
          wx - 0.45 * cosA,
          l.y + 3.85,
          wz + 0.45 * sinA,
          0.92,
          0.06,
          0.06,
          ang,
        );
        pushBox(
          out.rust,
          wx - 0.86 * cosA,
          l.y + 3.74,
          wz + 0.86 * sinA,
          0.32,
          0.14,
          0.26,
          ang,
        ); // rusted enamel lamp shade
      }
    }

    return out;
  }, []);

  return (
    <group name="hashima-static-structures">
      <HashimaLandforms />
      <HashimaSeawall />
      <Slabs concrete={materials.concrete} plaster={materials.plaster} />
      <Instanced
        name="hashima-concrete"
        geometry={box}
        material={materials.concrete}
        matrices={buckets.concrete}
      />
      <Instanced
        name="hashima-plaster"
        geometry={box}
        material={materials.plaster}
        matrices={buckets.plaster}
      />
      <Instanced
        name="hashima-chamfered-balcony-concrete"
        geometry={concreteEdge}
        material={materials.concrete}
        matrices={buckets.edgeConcrete}
      />
      <Instanced
        name="hashima-chamfered-balcony-plaster"
        geometry={concreteEdge}
        material={materials.plaster}
        matrices={buckets.edgePlaster}
      />
      <Instanced
        name="hashima-brick"
        geometry={box}
        material={materials.brick}
        matrices={buckets.brick}
      />
      <Instanced
        name="hashima-seawall"
        geometry={box}
        material={materials.seawall}
        matrices={buckets.seawall}
      />
      <Instanced
        name="hashima-rust"
        geometry={box}
        material={materials.rust}
        matrices={buckets.rust}
      />
      <Instanced
        name="hashima-dark-iron"
        geometry={box}
        material={materials.darkIron}
        matrices={buckets.darkIron}
        cast={false}
      />
      <Instanced
        name="hashima-interior-backing"
        geometry={box}
        material={materials.interior}
        matrices={buckets.interior}
        cast={false}
      />
      <Instanced
        name="hashima-wood"
        geometry={box}
        material={materials.wood}
        matrices={buckets.wood}
        cast={false}
      />
      <Instanced
        name="hashima-glass"
        geometry={box}
        material={materials.glass}
        matrices={buckets.glass}
        cast={false}
        receive={false}
      />
      <Instanced
        name="hashima-rubble"
        geometry={box}
        material={materials.rubble}
        matrices={buckets.rubble}
        cast={false}
      />
      <Instanced
        name="hashima-breakwater-armour-blocks"
        geometry={rubbleRock}
        material={materials.seawall}
        matrices={buckets.rubbleChunk}
        cast={false}
      />
      <HashimaInteriorsMesh materials={materials} boxGeo={box} />
      <HashimaBuildingInteriorsMesh materials={materials} boxGeo={box} />
    </group>
  );
}
