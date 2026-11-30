import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEDLEC_SITE, sedlecSiteHeight } from './sedlecSurveyData';

type P = [number, number];
type NbFinish = 'wall' | 'trim' | 'roof' | 'wood' | 'glass' | 'metal' | 'chimney';

const VERIFIED_2013_NEIGHBOURS = new Set([
  106557217, 562427147, 562427148, 106557889, 106557260, 106557451,
  106557456, 215666757, 106557652, 106557660, 106557673, 106557868,
  215666777, 106557684, 562427143, 106557606, 215666736, 106557669,
  215666745, 562427144, 106557591, 562427147, 562427148, 106557747,
]);
// Canopy-occluded DSM footprints that are trees rather than 18 m structures.
const CANOPY_OCCLUDED_ROOFS = new Set([562427147]);

// Authentic 2013 Kutná Hora / Sedlec (Zámecká & Starosedlecká) plastered facade & clay roof palette
const FACADE_PALETTE = ['#d2c5ab', '#cbbba0', '#c7baa2', '#d7cbb4', '#c5b79f', '#cfc0a3', '#c8beae'];
const ROOF_PALETTE = ['#804736', '#724133', '#8b4e3a', '#6b3e33', '#7a4535', '#585a5c'];
const WOOD_PALETTE = ['#4e3829', '#5a4333', '#3e332b', '#4d463b'];

export interface SedlecNeighborhoodData {
  batches: { finish: NbFinish; geometry: T.BufferGeometry; material: T.Material; castShadow: boolean }[];
  dispose: () => void;
}

/** Reconstructs the verified 2013 Sedlec neighborhood buildings on their exact surveyed
 * footprints with true 3D recessed Bohemian windows, mullions, reflective glass, stone sills,
 * buried stone foundation socles, storey cornices, overhanging eaves with timber fascia,
 * terracotta clay-tile hipped roofs with ridge/hip caps, copper gutters/downspouts, and chimneys. */
export function buildSedlecNeighborhood(): SedlecNeighborhoodData {
  const buckets: Record<NbFinish, T.BufferGeometry[]> = {
    wall: [], trim: [], roof: [], wood: [], glass: [], metal: [], chimney: [],
  };

  const pushRaw = (finish: NbFinish, g: T.BufferGeometry, color: T.Color) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    const count = flat.attributes.position.count;
    if (!flat.attributes.uv) {
      flat.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = color.r;
      cols[i * 3 + 1] = color.g;
      cols[i * 3 + 2] = color.b;
    }
    flat.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    buckets[finish].push(flat);
  };

  const addBox = (
    finish: NbFinish,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    yaw: number,
    color: T.Color,
  ) => {
    const g = new T.BoxGeometry(w, h, d);
    if (yaw) g.rotateY(yaw);
    g.translate(x, y, z);
    pushRaw(finish, g, color);
  };

  const addQuad = (
    pos: number[], col: number[], uv: number[],
    a: [number, number, number], b: [number, number, number],
    c: [number, number, number], d: [number, number, number],
    color: T.Color,
    uva: [number, number], uvb: [number, number], uvc: [number, number], uvd: [number, number],
  ) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let k = 0; k < 6; k++) col.push(color.r, color.g, color.b);
    uv.push(...uva, ...uvb, ...uvc, ...uva, ...uvc, ...uvd);
  };

  const wallPos: number[] = [], wallCol: number[] = [], wallUv: number[] = [];
  const roofPos: number[] = [], roofCol: number[] = [], roofUv: number[] = [];
  const trimColor = new T.Color('#d8d0be');
  const socleColor = new T.Color('#8e8779');
  const sillColor = new T.Color('#b6ae9d');
  const glassTint = new T.Color('#39484d');
  const metalColor = new T.Color('#5a544d');
  const ridgeColor = new T.Color('#6f3a2c');
  const chimneyColor = new T.Color('#a8735b');

  let bIndex = 0;
  for (const b of SEDLEC_SITE.buildings) {
    if (!VERIFIED_2013_NEIGHBOURS.has(b.id) || CANOPY_OCCLUDED_ROOFS.has(b.id)) continue;
    const ys: number[] = [];
    for (let i = 1; i < b.roof.vertices.length; i += 3) ys.push(b.roof.vertices[i]);
    ys.sort((x, y) => x - y);
    const groundAvg = b.ground.reduce((a, v) => a + v, 0) / b.ground.length;
    const groundMin = Math.min(...b.ground) - 0.85;
    const r90 = ys[Math.floor(ys.length * 0.9)] ?? groundAvg;
    if (r90 - groundAvg < 1.5) continue;

    const edgeSorted = [...b.edge].sort((x, y) => x - y);
    const edgeMed = edgeSorted[Math.floor(edgeSorted.length * 0.5)] ?? groundAvg + 3.6;
    const eaveH = Math.max(3.2, Math.min(8.2, edgeMed - groundAvg));
    const ridgeH = Math.max(eaveH + 1.8, Math.min(eaveH + 4.0, r90 - groundAvg));
    const eaveY = groundAvg + eaveH;
    const ridgeY = groundAvg + ridgeH;

    const raw: P[] = b.points.slice(0, -1).map(pt => [pt[0], pt[1]] as P);
    if (raw.length < 3) continue;
    // Ensure consistent CCW winding in XZ (signed area > 0 => outward normal is (dz, -dx) or (-dz, dx))
    let area2 = 0;
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i], q = raw[(i + 1) % raw.length];
      area2 += p[0] * q[1] - q[0] * p[1];
    }
    const ring: P[] = area2 < 0 ? [...raw].reverse() : [...raw];
    const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
    const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const distFromChurch = Math.hypot(cx, cz);
    const isClose = distFromChurch < 92; // high-fidelity 3D windows/doors/gutters/chimneys on visible neighbors

    // Dominant axis from longest edge for a realistic hipped ridge line
    let bestLen = 0, ax = 1, az = 0;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l > bestLen) { bestLen = l; ax = (q[0] - p[0]) / l; az = (q[1] - p[1]) / l; }
    }
    const bx = -az, bz = ax;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const p of ring) {
      const du = (p[0] - cx) * ax + (p[1] - cz) * az;
      const dv = (p[0] - cx) * bx + (p[1] - cz) * bz;
      minU = Math.min(minU, du); maxU = Math.max(maxU, du);
      minV = Math.min(minV, dv); maxV = Math.max(maxV, dv);
    }
    const spanU = maxU - minU, spanV = maxV - minV;
    const ridgeHalf = Math.max(0, (spanU - spanV * 0.84) * 0.45);
    const rA: [number, number, number] = [cx - ax * ridgeHalf, ridgeY, cz - az * ridgeHalf];
    const rB: [number, number, number] = [cx + ax * ridgeHalf, ridgeY, cz + az * ridgeHalf];

    const wallColor = new T.Color(FACADE_PALETTE[bIndex % FACADE_PALETTE.length]);
    const roofColor = new T.Color(ROOF_PALETTE[bIndex % ROOF_PALETTE.length]);
    const woodColor = new T.Color(WOOD_PALETTE[bIndex % WOOD_PALETTE.length]);
    const storeys = eaveH >= 5.6 ? 2 : 1;
    bIndex++;

    // Overhanging eaves ring (+0.42 m outward)
    const eaves: P[] = ring.map(([x, z]) => {
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) || 1;
      return [x + (dx / d) * 0.42, z + (dz / d) * 0.42];
    });
    const eaveDrop = eaveY - 0.16;

    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const ep = eaves[i], eq = eaves[(i + 1) % ring.length];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.25) continue;
      const tx = dx / segLen, tz = dz / segLen;
      // Outward normal pointing away from building centroid
      let nx = tz, nz = -tx;
      const midX = (p[0] + q[0]) * 0.5, midZ = (p[1] + q[1]) * 0.5;
      if ((midX - cx) * nx + (midZ - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const segYaw = Math.atan2(nx, nz); // local +Z aligns with outward normal (nx, nz), local +X aligns with wall tangent!

      const wallH = eaveY - groundMin;
      // Main masonry facade quad
      addQuad(
        wallPos, wallCol, wallUv,
        [p[0], groundMin, p[1]], [p[0], eaveY, p[1]], [q[0], eaveY, q[1]], [q[0], groundMin, q[1]],
        wallColor, [0, 0], [0, wallH], [segLen, wallH], [segLen, 0],
      );
      // Plastered eaves soffit closing roof overhang underside
      addQuad(
        wallPos, wallCol, wallUv,
        [p[0], eaveY, p[1]], [ep[0], eaveDrop, ep[1]], [eq[0], eaveDrop, eq[1]], [q[0], eaveY, q[1]],
        trimColor, [0, 0], [0, 0.42], [segLen, 0.42], [segLen, 0],
      );

      // Pitched terracotta/slate hipped roof plane
      const up = (ep[0] - cx) * ax + (ep[1] - cz) * az;
      const uq = (eq[0] - cx) * ax + (eq[1] - cz) * az;
      const rp = up < 0 ? rA : rB, rq = uq < 0 ? rA : rB;
      if (rp === rq || ridgeHalf < 0.4) {
        const apex = ridgeHalf < 0.4 ? ([cx, ridgeY, cz] as [number, number, number]) : rp;
        roofPos.push(...ep, eaveDrop, ...eq, eaveDrop, ...apex);
        // Correct coordinate order: ep is [x,z]
        roofPos.length -= 9;
        roofPos.push(ep[0], eaveDrop, ep[1], eq[0], eaveDrop, eq[1], apex[0], apex[1], apex[2]);
        for (let k = 0; k < 3; k++) roofCol.push(roofColor.r, roofColor.g, roofColor.b);
        roofUv.push(0, 0, segLen, 0, segLen * 0.5, ridgeH - eaveH);
      } else {
        addQuad(
          roofPos, roofCol, roofUv,
          [ep[0], eaveDrop, ep[1]], [eq[0], eaveDrop, eq[1]], rq, rp,
          roofColor, [0, 0], [segLen, 0], [segLen, ridgeH - eaveH], [0, ridgeH - eaveH],
        );
      }

      // Roof fascia board & overhanging half-round zinc/copper rain gutter along eaves
      const eMidX = (ep[0] + eq[0]) * 0.5, eMidZ = (ep[1] + eq[1]) * 0.5;
      const eLen = Math.hypot(eq[0] - ep[0], eq[1] - ep[1]);
      addBox('wood', eMidX, eaveDrop + 0.04, eMidZ, eLen + 0.08, 0.14, 0.08, segYaw, woodColor);
      if (isClose) {
        // Half-round metal rain gutter hugging outer fascia edge
        addBox('metal', eMidX + nx * 0.06, eaveDrop - 0.02, eMidZ + nz * 0.06, eLen + 0.12, 0.09, 0.10, segYaw, metalColor);
        // Corner vertical rainwater downspout at one end of long facades
        if (i % 2 === 0 && segLen > 4.5) {
          const dxP = p[0] + nx * 0.09 + tx * 0.28, dzP = p[1] + nz * 0.09 + tz * 0.28;
          const gP = sedlecSiteHeight(dxP, dzP);
          const pipeH = Math.max(1.2, eaveDrop - gP);
          const pipe = new T.CylinderGeometry(0.042, 0.042, pipeH, 7);
          pipe.translate(dxP, gP + pipeH * 0.5, dzP);
          pushRaw('metal', pipe, metalColor);
        }
      }

      // Buried protruding stone foundation socle (sokl) + top eaves cornice molding
      const gMid = sedlecSiteHeight(midX + nx * 0.10, midZ + nz * 0.10);
      const socleTop = gMid + 0.62;
      const socleH = Math.max(0.8, socleTop - groundMin);
      addBox('trim', midX + nx * 0.04, groundMin + socleH * 0.5, midZ + nz * 0.04, segLen + 0.14, socleH, 0.14, segYaw, socleColor);
      addBox('trim', midX + nx * 0.06, eaveY - 0.08, midZ + nz * 0.06, segLen + 0.18, 0.16, 0.16, segYaw, trimColor);
      if (storeys === 2) {
        // Bohemian horizontal storey string-course cornice (kordonová římsa)
        addBox('trim', midX + nx * 0.04, groundAvg + 3.35, midZ + nz * 0.04, segLen + 0.10, 0.12, 0.10, segYaw, trimColor);
      }

      // 3D RECESSED BOHEMIAN WINDOWS & ENTRANCE DOORS (NO BLACK RECTANGLE PLACEHOLDERS!)
      if (segLen >= 2.6) {
        const bayPitch = isClose ? 2.65 : 3.2;
        const winCount = Math.max(1, Math.min(isClose ? 7 : 5, Math.floor((segLen - 1.2) / bayPitch)));
        const winW = 1.12, winH = 1.48;
        for (let s = 0; s < storeys; s++) {
          const sillY = groundAvg + (s === 0 ? 1.08 : 4.18);
          if (sillY + winH > eaveY - 0.36) continue;
          for (let k = 0; k < winCount; k++) {
            const frac = (k + 0.5) / winCount;
            const along = 0.65 + frac * (segLen - 1.30);
            const wx = p[0] + tx * along, wz = p[1] + tz * along;
            const winMidY = sillY + winH * 0.5;

            // Ground-floor center bay on long street-facing wall becomes a framed wooden door + stone step!
            const isDoor = isClose && s === 0 && k === Math.floor(winCount / 2) && segLen > 7.5 && i === 0;
            if (isDoor) {
              const doorH = 2.18, doorW = 1.16;
              const doorG = sedlecSiteHeight(wx + nx * 0.25, wz + nz * 0.25);
              const dy = doorG + doorH * 0.5 + 0.08;
              // Carved plaster door surround frame (jambs + lintel) + recessed wooden double door + transom glass + stone step
              addBox('trim', wx + nx * 0.04, doorG + doorH + 0.12, wz + nz * 0.04, doorW + 0.28, 0.14, 0.12, segYaw, trimColor);
              for (const sgn of [-1, 1]) {
                addBox('trim', wx + tx * sgn * (doorW * 0.5 + 0.07) + nx * 0.04, dy, wz + tz * sgn * (doorW * 0.5 + 0.07) + nz * 0.04, 0.14, doorH + 0.08, 0.11, segYaw, trimColor);
              }
              addBox('wood', wx + nx * 0.035, dy - 0.14, wz + nz * 0.035, doorW, doorH - 0.30, 0.05, segYaw, woodColor);
              addBox('trim', wx + nx * 0.062, dy - 0.14, wz + nz * 0.062, 0.04, doorH - 0.32, 0.02, segYaw, trimColor); // center meeting stile
              addBox('glass', wx + nx * 0.045, doorG + doorH - 0.12, wz + nz * 0.045, doorW - 0.10, 0.30, 0.03, segYaw, glassTint);
              addBox('trim', wx + nx * 0.28, doorG + 0.04, wz + nz * 0.28, doorW + 0.36, 0.16, 0.48, segYaw, sillColor);
              continue;
            }

            // 1. Projecting Czech plastered window surround (šambrána) & beveled stone sill
            addBox('trim', wx + nx * 0.04, winMidY + winH * 0.5 + 0.07, wz + nz * 0.04, winW + 0.24, 0.12, 0.11, segYaw, trimColor);
            for (const sgn of [-1, 1]) {
              addBox('trim', wx + tx * sgn * (winW * 0.5 + 0.06) + nx * 0.035, winMidY, wz + tz * sgn * (winW * 0.5 + 0.06) + nz * 0.035, 0.11, winH + 0.06, 0.10, segYaw, trimColor);
            }
            addBox('trim', wx + nx * 0.08, sillY - 0.05, wz + nz * 0.08, winW + 0.28, 0.10, 0.20, segYaw, sillColor);

            // 2. Recessed reflective multi-pane glass sheet (sits inside the surround reveal!)
            addBox('glass', wx + nx * 0.025, winMidY, wz + nz * 0.025, winW - 0.06, winH - 0.06, 0.02, segYaw, glassTint);

            // 3. Traditional Bohemian white/cream casement window frame (T-bar mullion + transom + perimeter sash)
            const frameCol = trimColor;
            addBox('trim', wx + nx * 0.042, winMidY + winH * 0.16, wz + nz * 0.042, winW - 0.04, 0.055, 0.04, segYaw, frameCol); // upper transom bar
            addBox('trim', wx + nx * 0.042, winMidY - winH * 0.06, wz + nz * 0.042, 0.055, winH - 0.06, 0.04, segYaw, frameCol); // central vertical mullion
            addBox('trim', wx + nx * 0.042, winMidY + winH * 0.47, wz + nz * 0.042, winW, 0.06, 0.045, segYaw, frameCol);
            addBox('trim', wx + nx * 0.042, winMidY - winH * 0.47, wz + nz * 0.042, winW, 0.06, 0.045, segYaw, frameCol);
            for (const sgn of [-1, 1]) {
              addBox('trim', wx + tx * sgn * (winW * 0.47) + nx * 0.042, winMidY, wz + tz * sgn * (winW * 0.47) + nz * 0.042, 0.06, winH, 0.045, segYaw, frameCol);
            }
          }
        }
      }
    }

    // Half-round terracotta ridge cap along the roof crest
    if (ridgeHalf >= 0.4) {
      const rLen = Math.hypot(rB[0] - rA[0], rB[2] - rA[2]);
      const rYaw = Math.atan2(rB[0] - rA[0], rB[2] - rA[2]);
      const cap = new T.CylinderGeometry(0.12, 0.14, rLen + 0.16, 6);
      cap.rotateX(Math.PI / 2);
      cap.rotateY(rYaw);
      cap.translate(cx, ridgeY + 0.04, cz);
      pushRaw('roof', cap, ridgeColor);
    }

    // Plastered Czech brick chimney stack with concrete rain cap & clay flue pots
    if (isClose || bIndex % 2 === 0) {
      const chX = cx + ax * (ridgeHalf * 0.45) + bx * (spanV * 0.12);
      const chZ = cz + az * (ridgeHalf * 0.45) + bz * (spanV * 0.12);
      const chBase = ridgeY - 0.85, chTop = ridgeY + 0.82;
      const chH = chTop - chBase;
      const chYaw = Math.atan2(ax, az);
      addBox('chimney', chX, chBase + chH * 0.5, chZ, 0.62, chH, 0.48, chYaw, chimneyColor);
      addBox('trim', chX, chTop + 0.04, chZ, 0.74, 0.08, 0.60, chYaw, sillColor);
      const pot = new T.CylinderGeometry(0.08, 0.10, 0.24, 7);
      pot.translate(chX, chTop + 0.18, chZ);
      pushRaw('chimney', pot, ridgeColor);
    }
  }

  // Merge procedural wall & roof triangle buffers into their respective buckets
  const makeBuffer = (pos: number[], col: number[], uv: number[]) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  if (wallPos.length) buckets.wall.push(makeBuffer(wallPos, wallCol, wallUv));
  if (roofPos.length) buckets.roof.push(makeBuffer(roofPos, roofCol, roofUv));

  // Materials with realistic Czech weathered plaster, clay tile relief, and subtle reflective glass
  const wallMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: T.DoubleSide });
  wallMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNbWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNbWPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNbWPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float stucco=sin(vNbWPos.x*29.+sin(vNbWPos.y*23.))*sin(vNbWPos.z*31.+vNbWPos.y*19.);
        float stain=fract(sin(dot(floor(vNbWPos.xz*0.9),vec2(12.9898,78.233)))*43758.5453);
        diffuseColor.rgb*=(0.94+stain*0.08+stucco*0.025);`);
  };
  wallMat.customProgramCacheKey = () => 'sedlec-neighbour-plaster-v2';

  const roofMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, side: T.DoubleSide });
  roofMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRfPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRfPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRfPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float course=fract(vRfPos.y*4.8);
        float col=fract((vRfPos.x+vRfPos.z)*3.6+floor(vRfPos.y*4.8)*0.5);
        float tileEdge=max(1.-smoothstep(0.03,0.10,course),1.-smoothstep(0.02,0.08,min(col,1.-col)));
        float varTone=fract(sin(dot(floor(vRfPos.xz*2.8),vec2(12.9898,78.233)))*43758.5453);
        float moss=smoothstep(0.74,0.96,fract(sin(dot(floor(vRfPos.xz*0.6),vec2(39.3,11.1)))*43758.5453));
        diffuseColor.rgb*=(0.86+varTone*0.20-tileEdge*0.26);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.28,0.31,0.22),moss*0.18);`);
  };
  roofMat.customProgramCacheKey = () => 'sedlec-neighbour-clayroof-v2';

  const trimMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  const woodMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  const metalMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.58 });
  const chimneyMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  // Reflective residential Bohemian window glass with subtle sky sheen & muted interior curtain hint (never flat black!)
  const glassMat = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.14,
    metalness: 0.12,
    ior: 1.5,
    reflectivity: 0.82,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });
  glassMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNbGWorld;\nvarying vec3 vNbGNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNbGWorld=(modelMatrix*vec4(transformed,1.)).xyz;\nvNbGNorm=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNbGWorld;\nvarying vec3 vNbGNorm;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 vDir=normalize(cameraPosition-vNbGWorld);
        float fr=pow(1.-abs(dot(normalize(vNbGNorm),vDir)),2.4);
        float curtain=smoothstep(0.2,0.8,sin(vNbGWorld.x*14.+vNbGWorld.z*14.)*0.5+0.5)*0.12;
        vec3 skyReflect=vec3(0.46,0.55,0.62);
        diffuseColor.rgb=mix(diffuseColor.rgb+vec3(curtain*0.65),skyReflect,clamp(0.18+fr*0.55,0.,0.72));`);
  };
  glassMat.customProgramCacheKey = () => 'sedlec-neighbour-glass-v1';

  const mats: Record<NbFinish, T.Material> = {
    wall: wallMat, trim: trimMat, roof: roofMat, wood: woodMat, glass: glassMat, metal: metalMat, chimney: chimneyMat,
  };

  const batches: SedlecNeighborhoodData['batches'] = [];
  for (const finish of Object.keys(buckets) as NbFinish[]) {
    const arr = buckets[finish];
    if (!arr.length) continue;
    const merged = mergeGeometries(arr, false);
    arr.forEach(g => g.dispose());
    batches.push({
      finish,
      geometry: merged,
      material: mats[finish],
      castShadow: finish === 'wall' || finish === 'roof' || finish === 'chimney',
    });
  }

  return {
    batches,
    dispose: () => {
      batches.forEach(b => b.geometry.dispose());
      Object.values(mats).forEach(m => m.dispose());
    },
  };
}
