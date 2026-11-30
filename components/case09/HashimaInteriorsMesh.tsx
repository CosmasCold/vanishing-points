"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  INTERIOR_DECKS,
  INTERIOR_FLOOR_H,
  INTERIOR_STAIRS,
  INTERIOR_WALLS,
  INTERIOR_ZONES,
  LEVEL_Y,
} from "./hashimaInteriors";
import type { HashimaMaterialSet } from "./hashimaMaterials";
import { LEGACY_SHAFTS } from "./hashimaLegacyShafts";

type BucketKey =
  | "concrete"
  | "plaster"
  | "brick"
  | "wood"
  | "darkIron"
  | "rust"
  | "tile"
  | "chalkboard"
  | "rubble";

interface Props {
  materials: HashimaMaterialSet;
  boxGeo: THREE.BoxGeometry;
}

function makeEmptyBuckets(): Record<BucketKey, THREE.Matrix4[]> {
  return {
    concrete: [],
    plaster: [],
    brick: [],
    wood: [],
    darkIron: [],
    rust: [],
    tile: [],
    chalkboard: [],
    rubble: [],
  };
}

function pushBox(
  buckets: Record<BucketKey, THREE.Matrix4[]>,
  mat: BucketKey,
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
  buckets[mat].push(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      q,
      new THREE.Vector3(sx, sy, sz),
    ),
  );
}

function pushBeam(
  buckets: Record<BucketKey, THREE.Matrix4[]>,
  mat: BucketKey,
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
  buckets[mat].push(
    new THREE.Matrix4().compose(
      new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
      q,
      new THREE.Vector3(len, height, thick),
    ),
  );
}

function InstancedPool({
  name,
  geometry,
  material,
  matrices,
  castShadow = true,
  receiveShadow = true,
}: {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: readonly THREE.Matrix4[];
  castShadow?: boolean;
  receiveShadow?: boolean;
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
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
}

/** Add an authentic Showa Japanese apartment kitchen counter (nagashi),
 * ceramic tile backsplash, rusted pipework, and sliding fusuma track. */
function addJapaneseApartmentKit(
  b: Record<BucketKey, THREE.Matrix4[]>,
  x: number,
  y: number,
  z: number,
  orient: "south" | "north" | "east" | "west",
  variant: number,
) {
  // Tiled concrete kitchen counter + recessed basin + rusted wall pipe & faucet
  const alongX = orient === "south" || orient === "north";
  const nx = orient === "east" ? -1 : orient === "west" ? 1 : 0;
  const nz = orient === "south" ? -1 : orient === "north" ? 1 : 0;

  // Counter body (1.85m x 0.82m x 0.56m)
  pushBox(
    b,
    "tile",
    x + nx * 0.3,
    y + 0.42,
    z + nz * 0.3,
    alongX ? 1.85 : 0.56,
    0.84,
    alongX ? 0.56 : 1.85,
  );
  // Tile wall backsplash behind sink
  pushBox(
    b,
    "tile",
    x + nx * 0.04,
    y + 1.15,
    z + nz * 0.04,
    alongX ? 1.95 : 0.06,
    0.7,
    alongX ? 0.06 : 1.95,
  );
  // Dark concrete sink basin rim & rusted drain pipe underneath
  pushBox(
    b,
    "darkIron",
    x + nx * 0.3,
    y + 0.85,
    z + nz * 0.3,
    alongX ? 0.62 : 0.38,
    0.04,
    alongX ? 0.38 : 0.62,
  );
  pushBox(
    b,
    "rust",
    x + nx * 0.14,
    y + 1.12,
    z + nz * 0.14,
    0.06,
    0.06,
    0.22,
    alongX ? 0 : Math.PI / 2,
  );
  // Vertical galvanized plumbing riser pipe up to ceiling + 2 wall clamp brackets
  const rpx = x + (alongX ? 0.85 : nx * 0.1);
  const rpz = z + (alongX ? nz * 0.1 : 0.85);
  pushBox(b, "rust", rpx, y + 1.55, rpz, 0.07, 3.0, 0.07);
  for (const by of [0.95, 2.15]) {
    pushBox(
      b,
      "darkIron",
      rpx - nx * 0.04,
      y + by,
      rpz - nz * 0.04,
      alongX ? 0.14 : 0.12,
      0.05,
      alongX ? 0.12 : 0.14,
    );
  }
  // Wall-mounted Showa electrical switch/fuse box & vertical conduit drop
  const ex = x + (alongX ? -0.95 : nx * 0.08);
  const ez = z + (alongX ? nz * 0.08 : -0.95);
  pushBox(
    b,
    "darkIron",
    ex,
    y + 1.48,
    ez,
    alongX ? 0.22 : 0.08,
    0.32,
    alongX ? 0.08 : 0.22,
  );
  pushBox(b, "rust", ex, y + 2.28, ez, 0.035, 1.35, 0.035);
  // Subtle exposed corroded rebar & spalled ceiling concrete patch on aged units
  if (variant % 3 === 1) {
    pushBox(
      b,
      "rust",
      x + nx * 0.55,
      y + INTERIOR_FLOOR_H - 0.14,
      z + nz * 0.55,
      alongX ? 0.92 : 0.04,
      0.035,
      alongX ? 0.04 : 0.92,
      0.12,
    );
  }

  // Wooden oshiire storage closet shelf & sliding door rail opposite or beside counter
  if (variant % 2 === 0) {
    const ox = x + (alongX ? -2.2 : nx * 0.45);
    const oz = z + (alongX ? nz * 0.45 : -2.2);
    pushBox(
      b,
      "wood",
      ox,
      y + 1.05,
      oz,
      alongX ? 1.65 : 0.72,
      0.06,
      alongX ? 0.72 : 1.65,
    );
    pushBox(
      b,
      "wood",
      ox,
      y + 2.15,
      oz,
      alongX ? 1.65 : 0.72,
      0.06,
      alongX ? 0.72 : 1.65,
    );
    // Partially ajar weathered wooden sliding fusuma panel
    pushBox(
      b,
      "wood",
      ox + (alongX ? 0.35 : nx * 0.36),
      y + 1.05,
      oz + (alongX ? nz * 0.36 : 0.35),
      alongX ? 0.78 : 0.05,
      2.08,
      alongX ? 0.05 : 0.78,
      0.08 * (variant - 1),
    );
  }
  // Low concrete/plaster spall debris tucked near baseboard
  pushBox(
    b,
    "rubble",
    x + (alongX ? 1.35 : nx * 0.5),
    y + 0.12,
    z + (alongX ? nz * 0.5 : 1.35),
    0.55,
    0.24,
    0.42,
    variant * 0.8,
  );
}

/** Add a School 70 classroom kit: dark slate chalkboard, chalk rail, wooden podium,
 * broken desks & overhead unpowered fluorescent channels. */
function ceilingBeam(
  b: Record<BucketKey, THREE.Matrix4[]>,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) {
  let rectangles = [[x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2]];
  for (const [x0, x1, z0, z1] of Object.values(LEGACY_SHAFTS).flat()) {
    rectangles = rectangles.flatMap(([a, c, d, e]) => {
      if (c <= x0 || a >= x1 || e <= z0 || d >= z1) return [[a, c, d, e]];
      const out: number[][] = [];
      if (a < x0) out.push([a, x0, d, e]);
      if (c > x1) out.push([x1, c, d, e]);
      if (d < z0) out.push([Math.max(a, x0), Math.min(c, x1), d, z0]);
      if (e > z1) out.push([Math.max(a, x0), Math.min(c, x1), z1, e]);
      return out.filter(([p, q, r, s]) => q - p > 0.05 && s - r > 0.05);
    });
  }
  for (const [a, c, d, e] of rectangles)
    pushBox(b, "concrete", (a + c) / 2, y, (d + e) / 2, c - a, sy, e - d);
}

function addClassroomKit(
  b: Record<BucketKey, THREE.Matrix4[]>,
  wallX: number,
  y: number,
  centerZ: number,
  roomCenterX: number,
  variant: number,
) {
  // Slate chalkboard (3.8m wide x 1.25m tall) mounted on classroom partition wall
  pushBox(b, "chalkboard", wallX + 0.16, y + 1.55, centerZ, 0.06, 1.28, 3.85);
  pushBox(b, "wood", wallX + 0.22, y + 0.9, centerZ, 0.14, 0.06, 3.92); // chalk rail
  pushBox(b, "wood", wallX + 0.17, y + 2.21, centerZ, 0.08, 0.06, 3.92); // top trim
  // Teacher's wooden podium dais
  pushBox(b, "wood", wallX + 0.88, y + 0.08, centerZ, 1.25, 0.16, 2.4);
  // Teacher's desk
  pushBox(b, "wood", wallX + 1.9, y + 0.72, centerZ + 0.1, 0.72, 0.06, 1.15);
  for (const [dx, dz] of [
    [-0.3, -0.5],
    [0.3, -0.5],
    [-0.3, 0.5],
    [0.3, 0.5],
  ]) {
    pushBox(
      b,
      "darkIron",
      wallX + 1.9 + dx,
      y + 0.36,
      centerZ + 0.1 + dz,
      0.05,
      0.72,
      0.05,
    );
  }
  // Student wooden desk remnants along classroom rows (tucked clear of doorway circulation!)
  const deskOffsets: readonly [number, number, number][] = [
    [roomCenterX - 1.2, centerZ - 1.8, 0.05],
    [roomCenterX + 1.4, centerZ - 1.7, -0.14],
    [roomCenterX + 2.8, centerZ + 0.8, 0.32],
    [roomCenterX + 0.6, centerZ + 1.4, -0.08],
  ];
  for (let i = 0; i < deskOffsets.length; i++) {
    const [dx, dz, rot] = deskOffsets[i];
    const tipped = (i + variant) % 3 === 0;
    if (tipped) {
      pushBox(b, "wood", dx, y + 0.22, dz, 0.72, 0.05, 0.52, rot, 0.55, 0.3);
    } else {
      pushBox(b, "wood", dx, y + 0.68, dz, 0.72, 0.05, 0.52, rot);
      pushBox(b, "darkIron", dx - 0.3, y + 0.34, dz, 0.04, 0.68, 0.44, rot);
      pushBox(b, "darkIron", dx + 0.3, y + 0.34, dz, 0.04, 0.68, 0.44, rot);
    }
  }
  // Overhead unpowered rusted fluorescent light fixtures suspended from concrete ceiling beams
  for (const lx of [roomCenterX - 2.4, roomCenterX + 2.4]) {
    pushBox(
      b,
      "darkIron",
      lx,
      y + INTERIOR_FLOOR_H - 0.34,
      centerZ,
      1.4,
      0.08,
      0.18,
    );
    pushBox(
      b,
      "rust",
      lx,
      y + INTERIOR_FLOOR_H - 0.22,
      centerZ,
      0.04,
      0.22,
      0.04,
    );
  }
}

export default function HashimaInteriorsMesh({ materials, boxGeo }: Props) {
  const zoneRefs = useRef<Record<string, THREE.Group | null>>({});

  const { structural, zoneDetails } = useMemo(() => {
    const structural = makeEmptyBuckets();
    const zoneDetails: Record<string, Record<BucketKey, THREE.Matrix4[]>> = {};
    for (const z of INTERIOR_ZONES) {
      zoneDetails[z.id] = makeEmptyBuckets();
    }

    // =========================================================================
    // A. ALWAYS-VISIBLE INTERIOR STRUCTURE: WALLS, DECKS, SKYBRIDGES & STAIRS
    // =========================================================================
    // 1. All interior partition walls, doorway frames, safety parapets & rubble barriers
    for (const w of INTERIOR_WALLS) {
      if (w.invisible) continue;
      pushBox(
        structural,
        w.mat,
        (w.minX + w.maxX) / 2,
        (w.minY + w.maxY) / 2,
        (w.minZ + w.maxZ) / 2,
        w.maxX - w.minX,
        w.maxY - w.minY,
        w.maxZ - w.minZ,
      );
    }

    // 2. Elevated decks that aren't already covered by main building Slabs
    //    (stair half-landings, skybridges, open lightwell galleries, winder catwalk, Jigokudan landings)
    for (const d of INTERIOR_DECKS) {
      const isHalfLanding = d.id.includes("-land-");
      const needsSlab =
        d.openSky ||
        isHalfLanding ||
        d.id.startsWith("bridge-") ||
        d.id.startsWith("jigo-");
      if (!needsSlab || d.y <= 4.02) continue;

      const mat: BucketKey =
        d.buildingId === "winder" ? "darkIron" : "concrete";
      const thick = d.buildingId === "winder" ? 0.14 : 0.26;
      pushBox(
        structural,
        mat,
        (d.minX + d.maxX) / 2,
        d.y - thick / 2,
        (d.minZ + d.maxZ) / 2,
        d.maxX - d.minX,
        thick,
        d.maxZ - d.minZ,
      );

      // Solid supporting concrete piers & weathered curbs beneath Jigokudan and Upper Spine terraces
      if (d.id.startsWith("jigo-") || d.id.startsWith("spine-")) {
        // Ground every terrace retaining skirt cleanly into the underlying sloped bedrock (ZERO overhang!)
        const maxDrop =
          d.id === "spine-b3-forecourt" || d.id === "spine-b3-east-walk" || d.id === "spine-b2-prom"
            ? 9.2
            : 6.5;
        const dropH = Math.max(3.6, Math.min(maxDrop, d.y - 3.6));
        pushBox(
          structural,
          "concrete",
          (d.minX + d.maxX) / 2,
          d.y - dropH / 2 - 0.12,
          (d.minZ + d.maxZ) / 2,
          d.maxX - d.minX - 0.08,
          dropH,
          d.maxZ - d.minZ - 0.08,
        );
        // Subtle architectural curb trim along open-air overlook ledges
        if (d.id === "spine-b3-forecourt") {
          const cz = (d.minZ + d.maxZ) / 2;
          const sz = d.maxZ - d.minZ;
          // East drop-off safety parapet + twin steel rail on Building 3 forecourt
          pushBox(structural, "concrete", d.maxX - 0.16, d.y + 0.42, cz, 0.28, 0.84, sz);
          pushBox(structural, "darkIron", d.maxX - 0.16, d.y + 1.02, cz, 0.05, 0.05, sz);
        }
      }
      // Steel support columns beneath Winder elevated catwalk (y = 4.0..7.2)
      if (d.id === "winder-2f-catwalk") {
        for (const cx of [4.8, 9.0, 13.2, 17.2]) {
          pushBox(structural, "rust", cx, 5.6, 149.4, 0.22, 3.2, 0.22);
          pushBox(structural, "rust", cx, 5.6, 151.4, 0.22, 3.2, 0.22);
        }
      }
    }

    // 3. All Interior & Exterior Staircases (solid waist slabs, treads, stringers & handrails!)
    for (const s of INTERIOR_STAIRS) {
      const dx = s.b[0] - s.a[0];
      const dz = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dz);
      const ang = -Math.atan2(dz, dx);
      const ux = dx / len;
      const uz = dz / len;
      const nx = -uz;
      const nz = ux;
      const rise = Math.abs(s.y1 - s.y0);
      const steps = Math.max(6, Math.ceil(rise / 0.2));
      const treadRun = len / steps;
      const isSteel = s.kind === "steel";
      const treadMat: BucketKey = isSteel ? "darkIron" : "concrete";

      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const px = s.a[0] + dx * t;
        const pz = s.a[1] + dz * t;
        const py = s.y0 + (s.y1 - s.y0) * t;
        if (s.exterior) {
          // Exterior Jigokudan & Upper Spine rock stairs: solid carriage + crisp concrete tread nosing
          const bodyH = s.buildingId === "spine"
            ? Math.max(3.6, Math.min(8.8, py - 3.6))
            : Math.max(3.6, py - 3.6);
          pushBox(
            structural,
            "concrete",
            px,
            py - bodyH / 2 - 0.03,
            pz,
            treadRun + 0.1,
            bodyH,
            s.width + 0.16,
            ang,
          );
          pushBox(
            structural,
            "plaster",
            px - ux * 0.02,
            py - 0.024,
            pz - uz * 0.02,
            treadRun + 0.09,
            0.05,
            s.width + 0.06,
            ang,
          );
        } else if (isSteel) {
          // Industrial steel tread plate
          pushBox(
            structural,
            "darkIron",
            px,
            py - 0.04,
            pz,
            treadRun + 0.04,
            0.07,
            s.width - 0.12,
            ang,
          );
        } else {
          // Solid concrete interior step tread & subtle dark iron anti-slip nosing strip
          pushBox(
            structural,
            treadMat,
            px,
            py - 0.14,
            pz,
            treadRun + 0.08,
            0.28,
            s.width,
            ang,
          );
          pushBox(
            structural,
            "darkIron",
            px - ux * (treadRun * 0.44),
            py + 0.004,
            pz - uz * (treadRun * 0.44),
            0.035,
            0.012,
            s.width - 0.08,
            ang,
          );
        }
      }

      // Sloped structural waist slab / stringer beams + rusted steel handrails on both sides
      const slopeLen = Math.hypot(len, s.y1 - s.y0);
      const slopeAng = Math.atan2(s.y1 - s.y0, len);
      const mx = (s.a[0] + s.b[0]) / 2;
      const mz = (s.a[1] + s.b[1]) / 2;
      const my = (s.y0 + s.y1) / 2;

      if (!s.exterior) {
        if (isSteel) {
          for (const side of [-1, 1]) {
            const ox = nx * (s.width / 2) * side;
            const oz = nz * (s.width / 2) * side;
            pushBox(
              structural,
              "rust",
              mx + ox,
              my - 0.1,
              mz + oz,
              slopeLen + 0.15,
              0.24,
              0.08,
              ang,
              0,
              slopeAng,
            );
          }
        } else {
          // Solid reinforced concrete stair soffit waist slab (no exposed floating step undersides!)
          pushBox(
            structural,
            "concrete",
            mx,
            my - 0.24,
            mz,
            slopeLen + 0.15,
            0.22,
            s.width + 0.04,
            ang,
            0,
            slopeAng,
          );
        }
      }

      // Flanking retaining sidewalls (exterior) + tubular steel handrails (all stairs)
      const railOffset = s.width / 2 + (s.exterior ? 0.22 : 0.04);
      for (const side of [-1, 1]) {
        const ox = nx * railOffset * side;
        const oz = nz * railOffset * side;
        if (s.exterior) {
          pushBox(
            structural,
            "concrete",
            mx + ox,
            my - 0.8,
            mz + oz,
            Math.max(1.2, slopeLen - 0.6),
            3.1,
            0.36,
            ang,
            0,
            slopeAng,
          );
        }
        // Interior stairs: rusted tubular top handrail & mid-rail (exterior stairs use authentic concrete parapets only)
        if (!s.exterior) {
          pushBeam(
            structural,
            "darkIron",
            s.a[0] + ox,
            s.y0 + 1.02,
            s.a[1] + oz,
            s.b[0] + ox,
            s.y1 + 1.02,
            s.b[1] + oz,
            0.055,
          );
          pushBeam(
            structural,
            "rust",
            s.a[0] + ox,
            s.y0 + 0.62,
            s.a[1] + oz,
            s.b[0] + ox,
            s.y1 + 0.62,
            s.b[1] + oz,
            0.035,
          );
          const posts = Math.max(2, Math.round(len / 2.0));
          for (let p = 0; p <= posts; p++) {
            const ft = p / posts;
            pushBox(
              structural,
              "darkIron",
              s.a[0] + dx * ft + ox,
              s.y0 + (s.y1 - s.y0) * ft + 0.52,
              s.a[1] + dz * ft + oz,
              0.05,
              1.02,
              0.05,
              ang,
            );
          }
        }
      }
    }

    // =========================================================================
    // B. ZONE-CULLED FINE INTERIOR ARCHITECTURAL DETAIL & FIXTURES
    // =========================================================================

    // --- 1. BUILDING 30 FINE DETAIL (Ceiling beams, 1F-3F apartments, lightwell rails) ---
    const b30 = zoneDetails["30"];
    for (let fl = 0; fl < 7; fl++) {
      const y = 4 + fl * INTERIOR_FLOOR_H;
      // Exposed Taisho concrete ceiling drop beams across South & West wings
      for (let bx = -11.5; bx <= 6.5; bx += 3.0) {
        ceilingBeam(
          b30,
          bx,
          y + INTERIOR_FLOOR_H - 0.28,
          118.8,
          0.34,
          0.36,
          8.2,
        );
      }
      for (let bz = 123.5; bz <= 134.5; bz += 3.2) {
        ceilingBeam(
          b30,
          -10.8,
          y + INTERIOR_FLOOR_H - 0.28,
          bz,
          6.2,
          0.36,
          0.34,
        );
      }
      // Corridor overhead electrical conduit & rusted junction boxes
      pushBox(b30, "darkIron", -3.0, y + 2.68, 119.76, 16.5, 0.06, 0.06);
      pushBox(b30, "rust", -8.0, y + 1.85, 119.74, 0.36, 0.48, 0.14);
      // Apartment kitchens, oshiire closets & sliding fusuma tracks (varied per floor!)
      addJapaneseApartmentKit(b30, -9.8, y, 115.2, "north", fl);
      addJapaneseApartmentKit(b30, -2.5, y, 115.2, "north", fl + 1);
      addJapaneseApartmentKit(b30, -13.2, y, 126.2, "west", fl + 2);
      // Lightwell gallery rusted tubular handrails on 2F & 3F
      if (fl >= 1) {
        pushBox(b30, "darkIron", -4.0, y + 1.18, 124.78, 6.8, 0.05, 0.05);
      }
    }

    // --- 2. BUILDING 65 FINE DETAIL (51m East Spine + 31m South Wing, 1F-3F) ---
    const b65 = zoneDetails["65"];
    for (let fl = 0; fl < 9; fl++) {
      const y = 4 + fl * INTERIOR_FLOOR_H;
      // Concrete structural ceiling ribs along East Spine & South Wing
      for (let bz = -179; bz <= -131; bz += 4.2) {
        ceilingBeam(
          b65,
          -0.9,
          y + INTERIOR_FLOOR_H - 0.28,
          bz,
          12.6,
          0.34,
          0.32,
        );
      }
      for (let bx = -36; bx <= -8; bx += 4.2) {
        ceilingBeam(
          b65,
          bx,
          y + INTERIOR_FLOOR_H - 0.28,
          -134.0,
          0.32,
          0.34,
          8.2,
        );
      }
      // Corridor conduits & wall breaker boxes
      pushBox(b65, "darkIron", -3.56, y + 2.72, -156.0, 0.06, 0.06, 46.0);
      pushBox(b65, "rust", -3.56, y + 1.9, -154.0, 0.14, 0.52, 0.38);
      // Apartment interior kits along East Spine & South Wing
      addJapaneseApartmentKit(b65, 4.9, y, -168.5, "east", fl);
      addJapaneseApartmentKit(b65, 4.9, y, -156.5, "east", fl + 1);
      addJapaneseApartmentKit(b65, 4.9, y, -144.5, "east", fl + 2);
      addJapaneseApartmentKit(b65, -29.0, y, -130.5, "south", fl + 1);
      addJapaneseApartmentKit(b65, -14.5, y, -130.5, "south", fl);
      for(const x of [-30,-18]) addJapaneseApartmentKit(b65,x,y,-180,"north",fl%3);
      // Communal tiled washroom trough on 1F north-east hall
      if (fl === 0) {
        pushBox(b65, "tile", 4.6, y + 0.45, -172.0, 0.65, 0.9, 3.2);
        pushBox(b65, "rust", 4.95, y + 1.15, -172.0, 0.08, 0.08, 3.0);
      }
      // Rusted steel handrail atop 2F & 3F open courtyard gallery parapets
      if (fl >= 1) {
        pushBox(b65, "darkIron", -7.42, y + 1.16, -159.5, 0.055, 0.055, 42.6);
        pushBox(b65, "darkIron", -22.2, y + 1.16, -138.22, 29.8, 0.055, 0.055);
      }
    }

    addJapaneseApartmentKit(b65,-29,32.35,-130.5,"south",1);
    addJapaneseApartmentKit(b65,-14.5,32.35,-130.5,"south",2);

    // --- 3. SCHOOL 70: elementary, junior-high and shared sixth-floor functions ---
    const s70 = zoneDetails["school-70"];
    for (let fl = 0; fl < 7; fl++) {
      const y = 4 + fl * INTERIOR_FLOOR_H;
      const maxX = 55;
      // Concrete school ceiling girders
      for (let bx = 14.5; bx <= maxX; bx += 3.6) {
        ceilingBeam(
          s70,
          bx,
          y + INTERIOR_FLOOR_H - 0.28,
          -161.2,
          0.34,
          0.38,
          9.6,
        );
      }
      // Hallway wooden coat/cubby rail & overhead conduit
      pushBox(
        s70,
        "wood",
        (19.5 + maxX) / 2,
        y + 1.45,
        -159.24,
        maxX - 20.0,
        0.14,
        0.08,
      );
      pushBox(
        s70,
        "darkIron",
        (19.5 + maxX) / 2,
        y + 2.75,
        -159.24,
        maxX - 20.0,
        0.06,
        0.06,
      );

      // Classrooms: Room A (19.4..31.8), Room B (32.2..43.8), Room C (44.2..55.4 on 1F)
      if(fl===5) {
        for(const x of [22,34,46]) for(const h of [.4,1.1,1.8]) pushBox(s70,"wood",x,y+h,-165.2,3.2,.08,.5);
        pushBox(s70,"wood",50,y+.15,-162.8,3.4,.3,2.8);
      } else {
        addClassroomKit(s70, 19.3, y, -162.8, 25.8, fl);
        if (maxX >= 42) addClassroomKit(s70, 32.1, y, -162.8, 38.0, fl + 1);
        if (maxX >= 54) addClassroomKit(s70, 44.1, y, -162.8, 49.8, fl + 2);
      }
    }

    // --- 4. BUILDINGS 18 & 17 CANYON FINE DETAIL ---
    const c17 = zoneDetails["canyon-17-18"];
    for (let fl = 0; fl < 9; fl++) {
      const y = 4 + fl * INTERIOR_FLOOR_H;
      // Compact ceiling beams + miners' apartment sinks & sliding rails in B18 & B17
      for (const bx of [-35.5, -31.8, -28.0]) {
        ceilingBeam(
          c17,
          bx,
          y + INTERIOR_FLOOR_H - 0.26,
          -54.7,
          0.28,
          0.32,
          4.8,
        );
      }
      for (const bx of [-37.8, -33.6, -29.5]) {
        ceilingBeam(
          c17,
          bx,
          y + INTERIOR_FLOOR_H - 0.26,
          -70.7,
          0.28,
          0.32,
          4.6,
        );
      }
      addJapaneseApartmentKit(c17, -36.2, y, -54.8, "west", fl);
      addJapaneseApartmentKit(c17, -28.3, y, -70.7, "east", fl + 1);
    }
    // Rusted tubular handrails on 3F Canyon Skybridge
    for (const bx of [-33.2, -30.0]) {
      pushBox(c17, "darkIron", bx, LEVEL_Y[2] + 1.24, -63.0, 0.06, 0.06, 12.6);
    }

    // --- 5. SHAFT 2 WINDING HOUSE FINE INDUSTRIAL DETAIL ---
    const wnd = zoneDetails["winder"];
    // Electrical switchgear cabinets along west interior brick wall
    for (const wz of [152.5, 154.5, 156.5]) {
      pushBox(wnd, "darkIron", 3.6, 5.1, wz, 0.72, 2.2, 1.35);
      pushBox(wnd, "rust", 3.98, 5.4, wz, 0.05, 0.65, 0.85);
    }
    // Overhead industrial steam/air pipe manifold along north catwalk wall + wall brackets
    pushBox(wnd, "rust", 11.0, 8.6, 149.4, 13.0, 0.26, 0.26);
    pushBox(wnd, "darkIron", 11.0, 8.2, 149.4, 13.0, 0.16, 0.16);
    for (const bx of [5.5, 9.0, 12.5, 16.0]) {
      pushBox(wnd, "darkIron", bx, 8.4, 149.26, 0.1, 0.65, 0.34);
    }

    // --- 6. CENTRAL RIDGE SPINE PROMENADE MICRODETAIL (Drain grates, lamp poles, utility boxes, curbs) ---
    const spn = zoneDetails["spine"];
    // Unpowered corroded Showa ridge streetlamp poles along the upper promenade & overlooks
    for (const [lx, ly, lz, armDir] of [
      [1.45, 27.6, 14.0, -1],
      [1.45, 27.6, -12.0, -1],
      [15.2, 27.6, -18.0, -1],
      [11.0, 25.1, -52.0, -1],
      [-7.6, 28.4, -77.4, 1],
      [3.3, 34.2, 84.8, -1],
    ] as const) {
      pushBox(spn, "concrete", lx, ly + 0.22, lz, 0.42, 0.44, 0.42);
      pushBox(spn, "rust", lx, ly + 2.05, lz, 0.1, 3.55, 0.1);
      pushBox(spn, "darkIron", lx + armDir * 0.42, ly + 3.75, lz, 0.88, 0.055, 0.055);
      pushBox(spn, "rust", lx + armDir * 0.82, ly + 3.64, lz, 0.3, 0.12, 0.24);
    }
    // Recessed cast-iron drainage grates & electrical junction boxes along upper spine walks
    for (const [gx, gy, gz] of [
      [1.2, 27.61, 20.0],
      [1.2, 27.61, 4.0],
      [1.2, 27.61, -22.0],
      [14.8, 27.61, -8.0],
      [10.6, 25.11, -46.0],
      [2.8, 30.21, 58.0],
      [2.8, 34.21, 78.0],
    ] as const) {
      pushBox(spn, "darkIron", gx, gy, gz, 0.46, 0.02, 0.46);
    }
    // Low weathered concrete/stone spall along promenade retaining edges
    for (const [rx, ry, rz, rot] of [
      [-1.15, 27.7, 17.5, 0.4],
      [13.1, 27.7, -28.0, -0.5],
      [8.3, 25.2, -56.5, 0.8],
      [-0.2, 30.3, 56.8, -0.3],
    ] as const) {
      pushBox(spn, "rubble", rx, ry, rz, 0.48, 0.2, 0.38, rot);
    }

    return { structural, zoneDetails };
  }, []);

  // Zone-level distance culling for interior fixtures & fine detail (preserves ~60+ FPS!)
  useFrame(({ camera }) => {
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (const z of INTERIOR_ZONES) {
      const grp = zoneRefs.current[z.id];
      if (!grp) continue;
      const distSq = (cx - z.center[0]) ** 2 + (cz - z.center[1]) ** 2;
      const shouldShow = distSq <= z.cullRadius * z.cullRadius;
      if (grp.visible !== shouldShow) grp.visible = shouldShow;
    }
  });

  const renderBuckets = (
    prefix: string,
    b: Record<BucketKey, THREE.Matrix4[]>,
    castShadow = true,
  ) => (
    <>
      <InstancedPool
        name={`${prefix}-concrete`}
        geometry={boxGeo}
        material={materials.concrete}
        matrices={b.concrete}
        castShadow={castShadow}
      />
      <InstancedPool
        name={`${prefix}-plaster`}
        geometry={boxGeo}
        material={materials.plaster}
        matrices={b.plaster}
        castShadow={castShadow}
      />
      <InstancedPool
        name={`${prefix}-brick`}
        geometry={boxGeo}
        material={materials.brick}
        matrices={b.brick}
        castShadow={castShadow}
      />
      <InstancedPool
        name={`${prefix}-wood`}
        geometry={boxGeo}
        material={materials.wood}
        matrices={b.wood}
        castShadow={false}
      />
      <InstancedPool
        name={`${prefix}-darkIron`}
        geometry={boxGeo}
        material={materials.darkIron}
        matrices={b.darkIron}
        castShadow={false}
      />
      <InstancedPool
        name={`${prefix}-rust`}
        geometry={boxGeo}
        material={materials.rust}
        matrices={b.rust}
        castShadow={false}
      />
      <InstancedPool
        name={`${prefix}-tile`}
        geometry={boxGeo}
        material={materials.tile}
        matrices={b.tile}
        castShadow={false}
      />
      <InstancedPool
        name={`${prefix}-chalkboard`}
        geometry={boxGeo}
        material={materials.chalkboard}
        matrices={b.chalkboard}
        castShadow={false}
      />
      <InstancedPool
        name={`${prefix}-rubble`}
        geometry={boxGeo}
        material={materials.rubble}
        matrices={b.rubble}
        castShadow={false}
      />
    </>
  );

  return (
    <group name="hashima-accessible-interiors">
      {/* Structural walls, partitions, staircases & skybridges (always visible for silhouettes & window sightlines) */}
      {renderBuckets("int-struct", structural, true)}

      {/* Distance-culled fine interior architectural fixtures per building zone */}
      {INTERIOR_ZONES.map((z) => (
        <group
          key={z.id}
          name={`int-zone-${z.id}`}
          ref={(el) => {
            zoneRefs.current[z.id] = el;
          }}
        >
          {renderBuckets(`int-${z.id}`, zoneDetails[z.id], false)}
        </group>
      ))}
    </group>
  );
}
