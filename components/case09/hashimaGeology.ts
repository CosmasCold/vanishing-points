import * as THREE from "three";
import { CENTRAL_LANDINGS, FLIGHTS } from "./hashimaLayout";
import { rockHeight } from "./hashimaTopography";
import { SURVEY_BUILDINGS, inBuilding } from "./hashimaSurvey";

/** Continuous bedrock surface within the terrainHeight envelope. The broad
 * elevation comes from the DEM-constrained layout; small-scale weathering is
 * interpretive, since individual beds and joints are not surveyed here.
 */
const hash3 = (a: number, b: number, c: number) => {
  let n =
    Math.imul(a, 374761393) ^
    Math.imul(b, 668265263) ^
    Math.imul(c, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);
  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x: number, y: number, z: number) {
  return (
    noise3(x, y, z) * 0.54 +
    noise3(x * 2.13 + 5.7, y * 2.09 - 3.1, z * 2.17 + 8.4) * 0.30 +
    noise3(x * 4.41 - 9.2, y * 4.27 + 6.5, z * 4.33 - 4.8) * 0.16
  );
}

const fract01 = (v: number) => ((v % 1) + 1) % 1;

// Structural strike of the Hashima beds (~20°), shared by the joints and the
// bedding tilt so every face belongs to one consistent structural grain.
const STRIKE_COS = Math.cos(0.35);
const STRIKE_SIN = Math.sin(0.35);

/**
 * Near-field relief of the rock face as a signed offset along the horizontal
 * surface normal. Large forms dominate; fracturing is confined to exposed
 * structural domains, so wide faces of intact rock separate the joints instead
 * of every metre reading as a loose plate. Height stays almost untouched so
 * the walking surface still follows rockHeight.
 */
function evalGeology(x: number, y: number, z: number, slope: number) {
  const su = x * STRIKE_COS + z * STRIKE_SIN;
  const sv = -x * STRIKE_SIN + z * STRIKE_COS;

  const macro = fbm3(x * 0.062 + 12.3, y * 0.05, z * 0.062 - 7.1) - 0.5;
  const meso = fbm3(x * 0.19 - 3.7, y * 0.15 + 9.2, z * 0.18 + 4.3) - 0.5;

  // Where structure has opened the rock. One low-frequency field decides this,
  // so intact faces and fractured domains form broad patches rather than a
  // uniform shard field.
  const structure = fbm3(x * 0.085 + 3.7, y * 0.07 - 1.3, z * 0.09 + 6.1);
  const frac = smoothstep(0.5, 0.72, structure);

  // One dominant joint set with a weak cross set; 0 on a joint plane.
  const jA = Math.abs(fract01(su / 5.6 + 0.5) - 0.5) * 2;
  const jB = Math.abs(fract01(sv / 8.6 + 0.5) - 0.5) * 2;
  const groove = Math.max(
    1 - smoothstep(0.04, 0.2, jA),
    0.6 * (1 - smoothstep(0.05, 0.18, jB)),
  );

  // Blocks between joints stand at slightly different depths.
  const blockOffset =
    (hash3(Math.floor(su / 5.6 + 0.5), Math.floor(sv / 8.6 + 0.5), 17) - 0.5) *
    0.55;

  // Tilted bedding partings: a shallow recess plus a small shelf step.
  const bedFrac = Math.abs(fract01((y + su * 0.13) / 1.72) - 0.5) * 2;
  const bedLedge = 1 - smoothstep(0.07, 0.3, bedFrac);

  // A shallow seam everywhere keeps the rock continuous; only fractured
  // domains open into full grooves.
  const disp =
    macro * 1.9 +
    meso * 0.42 +
    frac * blockOffset -
    groove * (0.1 + 0.45 * frac) -
    frac * bedLedge * 0.16;

  // Short discontinuous scarp recesses are visible in the actual mesh, not
  // merely painted on by the shader. They follow structural strike and fade
  // out naturally at the intact hillside domains.
  const scarpLens = fbm3(su * 0.12 + 8.2, y * 0.09 + 1.8, sv * 0.10 - 4.1);
  const scarpPocket = smoothstep(0.51, 0.76, scarpLens) * smoothstep(0.24, 0.68, slope);
  const scallop = (fbm3(su * 0.24 - 5.4, y * 0.13, sv * 0.13 + 11.5) - 0.5) * 0.35;
  const darkStone = fbm3(x * 0.15 + 2.2, y * 0.13 - 5.3, z * 0.15);

  // Natural soil/moss pocket bias: lush on gentler north-central slopes (z < 18),
  // drier exposed tan sandstone on the craggy southern peak (z > 42).
  const northLush = 1 - smoothstep(10, 56, z);
  const gentleSlope = 1 - smoothstep(0.32, 0.76, slope);
  const patchNoise = smoothstep(
    0.34,
    0.72,
    fbm3(x * 0.11 + 11.2, y * 0.06, z * 0.11 - 7.4),
  );
  const soilPocket = clamp(
    gentleSlope * (0.28 + northLush * 0.65) * patchNoise * smoothstep(5.0, 10.5, y),
  );

  return {
    // Signed normal-direction gouges remain strictly bounded: collision
    // floors and stair pads still use the unmodified rockHeight envelope.
    disp: clamp(disp - scarpPocket * (0.18 + 0.14 * frac) + scallop * frac,
      -1.1, 1.05),
    // Vertical shelf step, applied only where bedding is exposed.
    ledge: frac * (0.55 - bedLedge) - scarpPocket * 0.18,
    // Hard/soft beds drive the colour banding; open joints read darker.
    strataTone: clamp(0.3 + darkStone * 0.34 + (1 - bedLedge) * 0.16),
    creviceAO: clamp(frac * (groove * 0.45 + bedLedge * 0.1) + scarpPocket * 0.18),
    soilPocket,
  };
}

const SUMMIT_STAIR_CORRIDORS: Array<{ a: [number, number]; b: [number, number]; width: number }> = [
  { a: [1.6, 33.8], b: [1.6, 56.5], width: 2.2 },
  { a: [1.6, 56.5], b: [1.2, 59.8], width: 2.2 },
  { a: [1.2, 59.8], b: [0.5, 76.2], width: 2.2 },
  { a: [0.5, 76.2], b: [-0.6, 78.2], width: 2.2 },
];

/** Lateral distance from a stair edge (0 at the stringer, negative inside). */
function stairEdgeDistance(x: number, z: number) {
  let best = Infinity;
  for (const s of FLIGHTS) {
    const dx = s.b[0] - s.a[0];
    const dz = s.b[1] - s.a[1];
    const len = Math.hypot(dx, dz);
    const t =
      ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (len * len || 1);
    if (t < -0.1 || t > 1.1) continue;
    const d =
      Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / (len || 1) -
      s.width / 2;
    best = Math.min(best, d);
  }
  for (const s of SUMMIT_STAIR_CORRIDORS) {
    const dx = s.b[0] - s.a[0];
    const dz = s.b[1] - s.a[1];
    const len = Math.hypot(dx, dz);
    const t =
      ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (len * len || 1);
    if (t < -0.1 || t > 1.1) continue;
    const d =
      Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / (len || 1) -
      s.width / 2;
    best = Math.min(best, d);
  }
  return best;
}

function landingEdgeDistance(x: number, z: number) {
  let best = Infinity;
  for (const l of CENTRAL_LANDINGS) {
    const dx = Math.abs(x - l.x) - l.rx;
    const dz = Math.abs(z - l.z) - l.rz;
    best = Math.min(best, Math.max(dx, dz));
  }
  return best;
}

function nearBuilding(x: number, z: number) {
  for (const b of SURVEY_BUILDINGS) {
    if (
      x < b.x - b.width / 2 - 2.2 ||
      x > b.x + b.width / 2 + 2.2 ||
      z < b.z - b.depth / 2 - 2.2 ||
      z > b.z + b.depth / 2 + 2.2
    )
      continue;
    if (inBuilding(x, z, b)) return true;
    for (let i = 0; i < b.footprint.length; i++) {
      const a = b.footprint[i];
      const c = b.footprint[(i + 1) % b.footprint.length];
      const dx = c[0] - a[0];
      const dz = c[1] - a[1];
      const t = clamp(
        ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1),
      );
      if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 1.35) return true;
    }
  }
  return false;
}

type Point = [number, number, number];
type Triangle = [number, number, number];

/** Closed bedrock core with a shared, smoothly shaded surface. */
export function createHashimaBedrockGeometry(): THREE.BufferGeometry {
  // 0.5 m sampling resolves the joint grooves and bedding ledges; coarser
  // grids round them back into soft mounds.
  const step = 0.5;
  const minX = -37;
  const minZ = -115;
  const nx = Math.ceil(78 / step) + 1;
  const nz = Math.ceil(228 / step) + 1;

  const gridY = new Float32Array(nx * nz);
  for (let ix = 0; ix < nx; ix++) {
    const x = minX + ix * step;
    for (let iz = 0; iz < nz; iz++) {
      const z = minZ + iz * step;
      gridY[ix * nz + iz] = rockHeight(x, z);
    }
  }

  // Only keep vertices belonging to active rock quads (y > 4.01) to keep mesh lean!
  const activeMap = new Int32Array(nx * nz).fill(-1);
  const points: Point[] = [];
  const triangles: Triangle[] = [];

  const getVert = (ix: number, iz: number) => {
    const idx = ix * nz + iz;
    let v = activeMap[idx];
    if (v === -1) {
      v = points.length;
      activeMap[idx] = v;
      points.push([minX + ix * step, gridY[idx], minZ + iz * step]);
    }
    return v;
  };

  for (let ix = 0; ix < nx - 1; ix++) {
    for (let iz = 0; iz < nz - 1; iz++) {
      const y00 = gridY[ix * nz + iz];
      const y10 = gridY[(ix + 1) * nz + iz];
      const y11 = gridY[(ix + 1) * nz + iz + 1];
      const y01 = gridY[ix * nz + iz + 1];
      if (y00 <= 4.005 && y10 <= 4.005 && y11 <= 4.005 && y01 <= 4.005)
        continue;
      const a = getVert(ix, iz);
      const b = getVert(ix + 1, iz);
      const c = getVert(ix + 1, iz + 1);
      const d = getVert(ix, iz + 1);
      // Alternating topology avoids a preferred diagonal in the heightfield.
      if (((ix + iz) & 1) === 0) {
        triangles.push([a, c, b], [a, d, c]);
      } else {
        triangles.push([a, d, b], [b, d, c]);
      }
    }
  }

  // Compute smooth surface normals for displacement direction & slope weight
  const normals = points.map(() => new THREE.Vector3());
  const aVec = new THREE.Vector3();
  const bVec = new THREE.Vector3();
  const fNorm = new THREE.Vector3();
  for (const [a, b, c] of triangles) {
    aVec.fromArray(points[b]).sub(bVec.fromArray(points[a]));
    bVec.fromArray(points[c]).sub(fNorm.fromArray(points[a]));
    fNorm.crossVectors(aVec, bVec);
    normals[a].add(fNorm);
    normals[b].add(fNorm);
    normals[c].add(fNorm);
  }
  for (const n of normals) n.normalize();

  const positions: number[] = [];
  const facies: number[] = [];
  let maxUpwardDisplacement = 0;
  let maxDownwardDisplacement = 0;

  for (let i = 0; i < points.length; i++) {
    const [x, y, z] = points[i];
    const n = normals[i];
    const slope = 1 - clamp(n.y);
    const geo = evalGeology(x, y, z, slope);

    // Fade relief out toward stairs and landings rather than cutting a clean
    // strip beside them: the corridor stays traversable but the rock still
    // reads as continuous geology. Buildings and the Jigokudan cut stay fixed.
    const stairFade = smoothstep(1.0, 4.4, stairEdgeDistance(x, z));
    const landingFade = smoothstep(0.6, 3.6, landingEdgeDistance(x, z));
    const corridorBlock = z > -96 && z < -76 && x > -48 && x < -5;
    const heightWeight = smoothstep(4.25, 6.2, y);
    const slopeWeight = smoothstep(0.14, 0.56, slope);
    const dispWeight =
      nearBuilding(x, z) || corridorBlock
        ? 0
        : heightWeight * slopeWeight * stairFade * landingFade;

    // Keep travel elevations and built edges near terrainHeight.
    const hLen = Math.hypot(n.x, n.z);
    const dx = hLen > 0.001 ? (n.x / hLen) * geo.disp * dispWeight : 0;
    const dz = hLen > 0.001 ? (n.z / hLen) * geo.disp * dispWeight : 0;
    // Beds step vertically at each parting, so the dip-following shelves hold
    // a horizontal top face. Weighted off every walkable surface, so the
    // collision envelope near stairs and pads is unchanged.
    const dy = (geo.disp * 0.1 + geo.ledge * 0.3) * dispWeight * slopeWeight;

    const displacedY = Math.max(4.0, y + dy);
    maxUpwardDisplacement = Math.max(maxUpwardDisplacement, displacedY - y);
    maxDownwardDisplacement = Math.max(maxDownwardDisplacement, y - displacedY);
    positions.push(x + dx, displacedY, z + dz);
    facies.push(
      geo.strataTone,
      geo.creviceAO * smoothstep(4.2, 6.5, y),
      geo.soilPocket,
    );
  }

  // Close perimeter skirt cleanly down to y = 3.5 below the apron
  const edgeKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const edges = new Map<string, { a: number; b: number; count: number }>();
  for (const tri of triangles) {
    for (let e = 0; e < 3; e++) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      const key = edgeKey(a, b);
      const edge = edges.get(key);
      if (edge) edge.count++;
      else edges.set(key, { a, b, count: 1 });
    }
  }
  const indices = triangles.flat();
  const rim = new Map<number, number>();
  const bottom = new Map<number, number>();
  const skirtTop = (i: number) => {
    let id = rim.get(i);
    if (id === undefined) {
      id = positions.length / 3;
      rim.set(i, id);
      positions.push(...positions.slice(i * 3, i * 3 + 3));
      facies.push(...facies.slice(i * 3, i * 3 + 3));
    }
    return id;
  };
  const lower = (i: number) => {
    let id = bottom.get(i);
    if (id === undefined) {
      id = positions.length / 3;
      bottom.set(i, id);
      positions.push(positions[i * 3], 3.5, positions[i * 3 + 2]);
      facies.push(0.5, 0.35, 0);
    }
    return id;
  };
  for (const { a, b, count } of edges.values()) {
    if (count === 1) {
      const topA = skirtTop(a);
      const topB = skirtTop(b);
      indices.push(topB, topA, lower(a), topB, lower(a), lower(b));
    }
  }

  // ---------------------------------------------------------------------
  // Crease-aware normals.
  // Pure smooth normals round every joint groove back into a soft mound;
  // pure face normals facet the broad slopes. Average only the faces within
  // ~37° of each corner's own face, so structural breaks read as hard edges
  // while the hillside stays smoothly shaded.
  // ---------------------------------------------------------------------
  const faceCount = indices.length / 3;
  const faceNormals = new Float32Array(faceCount * 3);
  const vertFaces: number[][] = new Array(positions.length / 3);
  const ax = new THREE.Vector3();
  const bx3 = new THREE.Vector3();
  const cx3 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();
  for (let f = 0; f < faceCount; f++) {
    const ia = indices[f * 3];
    const ib = indices[f * 3 + 1];
    const ic = indices[f * 3 + 2];
    ax.fromArray(positions, ia * 3);
    bx3.fromArray(positions, ib * 3);
    cx3.fromArray(positions, ic * 3);
    e1.subVectors(bx3, ax);
    e2.subVectors(cx3, ax);
    fn.crossVectors(e1, e2).normalize();
    faceNormals[f * 3] = fn.x;
    faceNormals[f * 3 + 1] = fn.y;
    faceNormals[f * 3 + 2] = fn.z;
    for (const v of [ia, ib, ic]) {
      (vertFaces[v] ??= []).push(f);
    }
  }

  const CREASE_COS = Math.cos((44 * Math.PI) / 180);
  const outPos = new Float32Array(indices.length * 3);
  const outNrm = new Float32Array(indices.length * 3);
  const outFac = new Float32Array(indices.length * 3);
  const nSum = new THREE.Vector3();
  for (let f = 0; f < faceCount; f++) {
    const fx = faceNormals[f * 3];
    const fy = faceNormals[f * 3 + 1];
    const fz = faceNormals[f * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const corner = f * 3 + k;
      const v = indices[corner];
      outPos[corner * 3] = positions[v * 3];
      outPos[corner * 3 + 1] = positions[v * 3 + 1];
      outPos[corner * 3 + 2] = positions[v * 3 + 2];
      outFac[corner * 3] = facies[v * 3];
      outFac[corner * 3 + 1] = facies[v * 3 + 1];
      outFac[corner * 3 + 2] = facies[v * 3 + 2];

      nSum.set(0, 0, 0);
      const adj = vertFaces[v];
      if (adj) {
        for (const g of adj) {
          const dot =
            faceNormals[g * 3] * fx +
            faceNormals[g * 3 + 1] * fy +
            faceNormals[g * 3 + 2] * fz;
          if (dot >= CREASE_COS) {
            nSum.x += faceNormals[g * 3];
            nSum.y += faceNormals[g * 3 + 1];
            nSum.z += faceNormals[g * 3 + 2];
          }
        }
      }
      if (nSum.lengthSq() < 1e-8) nSum.set(fx, fy, fz);
      nSum.normalize();
      outNrm[corner * 3] = nSum.x;
      outNrm[corner * 3 + 1] = nSum.y;
      outNrm[corner * 3 + 2] = nSum.z;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(outPos, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(outNrm, 3));
  geometry.setAttribute("rockFacies", new THREE.BufferAttribute(outFac, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.geology = {
    maxInwardRelief: 1.1,
    maxOutwardRelief: 1.05,
    // Derived from the actual generated surface, not assumed constants.
    // Collision/debug tools can use this envelope to distinguish a genuine
    // elevation mismatch from intentional near-field surface relief.
    maxVerticalStep: Math.max(maxUpwardDisplacement, maxDownwardDisplacement),
    heightDisplacement: Math.max(maxUpwardDisplacement, maxDownwardDisplacement),
    maxUpwardDisplacement,
    maxDownwardDisplacement,
    sampleStep: step,
    surveyedJoints: false,
  };
  return geometry;
}

/**
 * Site-scale sandstone/mudstone shelf outcrop (rather than another icosphere).
 * Low horizontal bedding steps, displaced foliation and a weathered triangular
 * scree base produce a continuous readable geological grain when instanced.
 * Dimensions ~2.3m across before scale; suited to the steep exposed flanks.
 * Reconstructed visual detail, not a surveyed individual fracture.
 */
export function createHashimaStratifiedOutcropGeometry(seed = 17): THREE.BufferGeometry {
  const radial = 14;
  const profiles: readonly (readonly [number, number])[] = [
    [-0.46, 0.54], [-0.33, 1.06], [-0.10, 1.15],
    [0.07, 0.99], [0.14, 1.18], [0.29, 1.08],
    [0.48, 0.82], [0.58, 0.94], [0.78, 0.72],
    [0.95, 0.38],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  const n = (i: number, j: number) => hash3(i + seed * 9, j - seed * 11, seed * 19);
  for (let r = 0; r < profiles.length; r++) {
    const [y, baseRadius] = profiles[r];
    for (let i = 0; i < radial; i++) {
      const angle = 2 * Math.PI * i / radial;
      const seam = (n(i, 1) - 0.5) * 0.16;
      const flank = 0.86 + n(i, 3) * 0.28;
      const radius = baseRadius * flank * (1 + (n(i, r + 7) - 0.5) * 0.13);
      // Shared angular seam offsets hold fracture planes across bedding courses.
      positions.push(Math.cos(angle + seam) * radius * 1.15,
        y + (n(i, r + 30) - 0.5) * 0.065,
        Math.sin(angle + seam) * radius * 0.88);
    }
  }
  for (let r = 0; r < profiles.length - 1; r++) {
    for (let i = 0; i < radial; i++) {
      const next = (i + 1) % radial;
      const a = r * radial + i;
      const b = r * radial + next;
      const c = (r + 1) * radial + next;
      const d = (r + 1) * radial + i;
      indices.push(a, c, b, a, d, c);
    }
  }
  // Fan cap closes upper surface, lower radius is embedded into terrain.
  const apex = positions.length / 3;
  positions.push(0, profiles[profiles.length - 1][0] + 0.08, 0);
  for (let i = 0; i < radial; i++) {
    indices.push((profiles.length - 1) * radial + i, apex,
      (profiles.length - 1) * radial + (i + 1) % radial);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // Deliberate broad angular rock faces, not a smooth sphere. Individual ledges
  // receive their own normals so the stepped sandstone catches directional light.
  const faceted = geometry.toNonIndexed();
  geometry.dispose();
  faceted.computeVertexNormals();
  faceted.computeBoundingSphere();
  faceted.computeBoundingBox();
  return faceted;
}
