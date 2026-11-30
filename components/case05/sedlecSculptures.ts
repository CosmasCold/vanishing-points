import * as T from 'three';

export type SculptureFinish = 'sculpture' | 'cloth' | 'gilt' | 'oak' | 'polychrome' | 'stone' | 'plinth' | 'limestone' | 'ashlar';

export type AddSculptureFn = (
  geometry: T.BufferGeometry,
  finish: SculptureFinish,
  x?: number,
  y?: number,
  z?: number,
  rx?: number,
  ry?: number,
  rz?: number,
) => void;

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** Parametric sculpted head with brow ridge, nose bridge, recessed orbital sockets,
 * cheekbones, chin, jaw taper and parted hair volume — never a raw sphere/egg. */
function makeSculptedHead(radius: number, bearded = false): T.BufferGeometry {
  const g = new T.SphereGeometry(radius, 22, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) / radius;
    let y = pos.getY(i) / radius;
    let z = pos.getZ(i) / radius;
    // Cranial oval elongation & jaw taper (face looks toward -X in local frame)
    x *= 0.92;
    y *= 1.18;
    z *= 0.86;
    if (y < 0) {
      const jaw = Math.min(1, -y);
      z *= 1 - jaw * 0.28;
      if (x < 0) x -= jaw * 0.08 * (1 - Math.abs(z)); // pointed chin projection
    }
    // Facial carving on the front hemisphere (-X) with crisp sculptural relief
    if (x < -0.10) {
      const front = Math.min(1, (-x - 0.10) / 0.72);
      // Deep recessed eye sockets with subtle eyelid ridges
      const eyeL = Math.exp(-((z - 0.28) ** 2 / 0.028 + (y - 0.16) ** 2 / 0.020));
      const eyeR = Math.exp(-((z + 0.28) ** 2 / 0.028 + (y - 0.16) ** 2 / 0.020));
      const lidL = Math.exp(-((z - 0.28) ** 2 / 0.020 + (y - 0.18) ** 2 / 0.004));
      const lidR = Math.exp(-((z + 0.28) ** 2 / 0.020 + (y - 0.18) ** 2 / 0.004));
      x += (eyeL + eyeR) * 0.20 * front - (lidL + lidR) * 0.06 * front;
      // Prominent sculpted brow ridge above sockets
      const brow = Math.exp(-((y - 0.31) ** 2 / 0.014)) * Math.exp(-(z * z) / 0.34);
      x -= brow * 0.13 * front;
      // Crisp sculpted nose bridge & tip
      const nose = Math.exp(-(z * z) / 0.013) * Math.exp(-((y - 0.00) ** 2 / 0.048));
      const noseTip = Math.exp(-(z * z) / 0.010) * Math.exp(-((y + 0.12) ** 2 / 0.012));
      x -= (nose * 0.26 + noseTip * 0.09) * front;
      // Cheekbone zygomatic fullness & nasolabial hollow
      const cheek = (Math.exp(-((z - 0.40) ** 2 / 0.045)) + Math.exp(-((z + 0.40) ** 2 / 0.045))) * Math.exp(-((y + 0.05) ** 2 / 0.035));
      x -= cheek * 0.09 * front;
      // Carved upper & lower lips with philtrum/mouth parting crease
      const mouthPart = Math.exp(-(z * z) / 0.045) * Math.exp(-((y + 0.35) ** 2 / 0.004));
      const lips = Math.exp(-(z * z) / 0.055) * Math.exp(-((y + 0.35) ** 2 / 0.014));
      x += (mouthPart * 0.08 - lips * 0.05) * front;
      // Carved Baroque beard & moustache for Christ
      if (bearded && y < -0.22) {
        const beard = Math.exp(-(z * z) / 0.26) * Math.min(1, (-y - 0.22) * 2.2);
        const locks = 0.032 * Math.sin(z * 28);
        x -= (0.14 + locks) * beard * front;
        y -= 0.12 * beard;
      }
    }
    pos.setXYZ(i, x * radius, y * radius, z * radius);
  }
  g.computeVertexNormals();
  return g;
}

/** Articulated hand with splayed palm and tapered sculpted fingers. */
function addSculptedHand(
  add: AddSculptureFn,
  finish: SculptureFinish,
  x: number,
  y: number,
  z: number,
  scale: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  const palm = new T.BoxGeometry(0.024 * scale, 0.055 * scale, 0.068 * scale);
  palm.rotateX(rx); palm.rotateY(ry); palm.rotateZ(rz);
  add(palm, finish, x, y, z);
  for (let f = -1.5; f <= 1.5; f += 1) {
    const flen = (0.048 - Math.abs(f) * 0.005) * scale;
    const fg = new T.CylinderGeometry(0.005 * scale, 0.007 * scale, flen, 6);
    fg.rotateZ(Math.PI / 2);
    fg.translate(0, f * 0.013 * scale, 0.052 * scale);
    fg.rotateX(rx); fg.rotateY(ry); fg.rotateZ(rz);
    add(fg, finish, x, y, z);
  }
}

/** Smooth variable-radius curved anatomical limb / drapery fold mesh. */
export function makeTaperedLimb(pts: T.Vector3[], radii: number[], radialSegs = 10): T.BufferGeometry {
  const curve = new T.CatmullRomCurve3(pts);
  const steps = Math.max(12, pts.length * 6);
  const frames = curve.computeFrenetFrames(steps, false);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = curve.getPointAt(u);
    const fIdx = u * (radii.length - 1);
    const i0 = Math.floor(fIdx), i1 = Math.min(radii.length - 1, i0 + 1);
    const r = T.MathUtils.lerp(radii[i0], radii[i1], fIdx - i0);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(
        p.x + r * (ca * N.x + sa * B.x),
        p.y + r * (ca * N.y + sa * B.y),
        p.z + r * (ca * N.z + sa * B.z),
      );
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j, b = a + stride;
      // Frenet binormal = tangent × normal. This ordering points OUTWARD;
      // the previous winding made every sculpted limb an inside-out tube.
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  // Close the terminal discs. Most are buried at shoulders/wrists, but exposed
  // fingertips and hair ends must not reveal an open hollow mesh.
  const startCenter=positions.length/3,endCenter=startCenter+1;
  positions.push(...curve.getPointAt(0).toArray(),...curve.getPointAt(1).toArray());
  for(let j=0;j<radialSegs;j++){
    indices.push(startCenter,j+1,j);
    const k=steps*stride+j;indices.push(endCenter,k,k+1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** High-craft Baroque Crucified Christ + beveled trefoil-tipped oak cross & INRI scroll. */
export function buildBaroqueCrucifix(
  add: AddSculptureFn,
  x: number,
  base: number,
  scale: number,
  wood: SculptureFinish = 'oak',
) {
  const box = (f: SculptureFinish, px: number, py: number, pz: number, w: number, h: number, d: number) =>
    add(new T.BoxGeometry(w, h, d), f, px, py, pz);

  // Molded chamfered cross beam (stipes + patibulum) with stepped base plinth & gilded trefoil terminals
  box(wood, x, base + scale * 1.44, 0, 0.11 * scale, 2.88 * scale, 0.12 * scale);
  box(wood, x, base + scale * 2.18, 0, 0.11 * scale, 0.12 * scale, 1.82 * scale);
  // Inner recessed dark bevel fillet along both cross arms
  box('gilt', x - 0.056 * scale, base + scale * 1.44, 0, 0.010 * scale, 2.74 * scale, 0.055 * scale);
  box('gilt', x - 0.056 * scale, base + scale * 2.18, 0, 0.010 * scale, 0.055 * scale, 1.68 * scale);
  // Trefoil-budded gilded terminal end-caps at top, left, and right arms
  for (const [cy, cz, dirY, dirZ] of [
    [2.90, 0, 1, 0],
    [2.18, -0.92, 0, -1],
    [2.18, 0.92, 0, 1],
  ] as const) {
    add(new T.SphereGeometry(0.055 * scale, 10, 8), 'gilt', x, base + cy * scale, cz * scale);
    add(new T.SphereGeometry(0.038 * scale, 8, 6), 'gilt', x, base + (cy + dirY * 0.055) * scale, (cz + dirZ * 0.055) * scale);
    if (dirY !== 0) {
      for (const s of [-1, 1]) add(new T.SphereGeometry(0.036 * scale, 8, 6), 'gilt', x, base + cy * scale, s * 0.052 * scale);
    } else {
      for (const s of [-1, 1]) add(new T.SphereGeometry(0.036 * scale, 8, 6), 'gilt', x, base + (cy + s * 0.052) * scale, cz * scale);
    }
  }
  // Curved parchment INRI titulus scroll & suppedaneum footrest block
  box('gilt', x - 0.068 * scale, base + scale * 2.60, 0, 0.020 * scale, 0.13 * scale, 0.36 * scale);
  for (const s of [-1, 1]) add(new T.CylinderGeometry(0.018 * scale, 0.018 * scale, 0.14 * scale, 8), 'gilt', x - 0.072 * scale, base + scale * 2.60, s * 0.185 * scale);
  box(wood, x - 0.09 * scale, base + scale * 0.54, 0, 0.16 * scale, 0.055 * scale, 0.24 * scale);

  // Anatomically contoured male torso (pelvis -> sunken abdomen -> ribcage arch -> pectorals -> clavicles -> neck)
  const rings = 24, around = 26;
  const tPos: number[] = [], tIdx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings; // 0 = pelvis bottom (y=1.22), 1 = neck top (y=2.04)
    const y = base + (1.22 + t * 0.82) * scale;
    // Sagittal S-curve slump of the crucified body
    const xOff = -0.13 * scale - Math.sin(t * Math.PI) * 0.035 * scale + (t > 0.78 ? -(t - 0.78) * 0.18 * scale : 0);
    // Width (Z) and depth (X) profiles
    const waist = 1 - 0.24 * Math.exp(-Math.pow((t - 0.34) / 0.16, 2));
    const chest = 1 + 0.34 * Math.exp(-Math.pow((t - 0.70) / 0.18, 2));
    const neckTaper = t > 0.82 ? Math.max(0.32, 1 - (t - 0.82) * 3.8) : 1;
    const rzBase = 0.148 * waist * chest * neckTaper * scale;
    const rxBase = 0.098 * waist * (1 + 0.22 * Math.exp(-Math.pow((t - 0.68) / 0.20, 2))) * neckTaper * scale;
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a); // ca < 0 is front (-X)
      let rx = rxBase;
      const rz = rzBase;
      if (ca < 0) {
        const front = -ca;
        // Ribcage costal arch & slight sunken epigastrium
        const ribs = Math.sin(t * 28) * 0.0045 * scale * Math.exp(-Math.pow((t - 0.56) / 0.14, 2)) * (1 - Math.abs(sa) * 0.5);
        const pecs = 0.018 * scale * Math.exp(-Math.pow((t - 0.72) / 0.09, 2)) * Math.exp(-Math.pow(Math.abs(sa) - 0.48, 2) / 0.16);
        const sternumDip = -0.011 * scale * Math.exp(-(sa * sa) / 0.04) * Math.exp(-Math.pow((t - 0.66) / 0.18, 2));
        const bellyHollow = -0.015 * scale * Math.exp(-Math.pow((t - 0.36) / 0.14, 2)) * Math.exp(-(sa * sa) / 0.25);
        rx += (ribs + pecs + sternumDip + bellyHollow) * front;
      }
      tPos.push(x + xOff + ca * rx, y, sa * rz);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1;
      tIdx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const torsoGeo = new T.BufferGeometry();
  torsoGeo.setAttribute('position', new T.Float32BufferAttribute(tPos, 3));
  torsoGeo.setIndex(tIdx);
  torsoGeo.computeVertexNormals();
  add(torsoGeo, 'sculpture');

  // Sculpted bearded head tilted gently to His right (+Z) with wavy parted hair locks & braided crown of thorns
  const headX = x - 0.185 * scale, headY = base + 2.09 * scale, headZ = -0.035 * scale;
  const head = makeSculptedHead(0.102 * scale, true);
  add(head, 'sculpture', headX, headY, headZ, 0.14, 0.12, 0.28);
  for (let h = 0; h < 9; h++) {
    const a = -0.6 + (h / 8) * (Math.PI + 1.2);
    const strand = makeTaperedLimb(
      [
        V(headX + Math.cos(a) * 0.08 * scale, headY + 0.06 * scale, headZ + Math.sin(a) * 0.085 * scale),
        V(headX + Math.cos(a) * 0.098 * scale, headY - 0.03 * scale, headZ + Math.sin(a) * 0.098 * scale),
        V(headX + Math.cos(a) * 0.085 * scale, headY - 0.13 * scale, headZ + Math.sin(a) * 0.09 * scale),
      ],
      [0.017 * scale, 0.015 * scale, 0.008 * scale],
      6,
    );
    add(strand, 'oak');
  }
  const crown = new T.TorusGeometry(0.094 * scale, 0.015 * scale, 7, 18);
  add(crown, 'oak', headX + 0.004 * scale, headY + 0.068 * scale, headZ - 0.008 * scale, Math.PI / 2 + 0.24, 0.12, 0.24);

  // Articulated arms (deltoid -> bicep -> elbow -> forearm -> wrist -> nailed splayed hand) & bent crossed legs
  const pt = (zz: number, yy: number, depth = 0) => V(x - scale * (0.11 + depth), base + scale * yy, scale * zz);
  for (const s of [-1, 1]) {
    const arm = makeTaperedLimb(
      [pt(s * 0.14, 1.91, 0.045), pt(s * 0.34, 1.98, 0.032), pt(s * 0.56, 2.09, 0.016), pt(s * 0.76, 2.18, 0.002)],
      [0.056 * scale, 0.044 * scale, 0.038 * scale, 0.026 * scale],
      10,
    );
    add(arm, 'sculpture');
    const hp = pt(s * 0.80, 2.19, 0.0);
    addSculptedHand(add, 'sculpture', hp.x, hp.y, hp.z, scale, 0, s < 0 ? Math.PI : 0, 0);
    // Iron nail head at palm
    add(new T.CylinderGeometry(0.012 * scale, 0.008 * scale, 0.025 * scale, 6), 'oak', hp.x - 0.012 * scale, hp.y, hp.z, 0, 0, Math.PI / 2);

    // Thigh -> bent knee -> calf -> ankle -> crossed feet on suppedaneum
    const leg = makeTaperedLimb(
      [
        pt(s * 0.075, 1.24, 0.035),
        pt(s * 0.095, 0.96, 0.088),
        pt(s * 0.055, 0.74, 0.055),
        pt(s * 0.015, 0.58, 0.038 + (s > 0 ? 0.022 : 0)),
      ],
      [0.068 * scale, 0.052 * scale, 0.042 * scale, 0.028 * scale],
      10,
    );
    add(leg, 'sculpture');
    const fp = pt(s * 0.012, 0.56, 0.068 + (s > 0 ? 0.020 : 0));
    const foot = new T.SphereGeometry(0.038 * scale, 10, 8);
    foot.scale(1.65, 0.52, 0.65);
    add(foot, 'sculpture', fp.x, fp.y, fp.z, 0, 0, 0.25);
  }

  // Deeply pleated Baroque perizonium loincloth with sculpted hip-knot & fluttering drape
  const lPos: number[] = [], lIdx: number[] = [];
  const lRings = 16, lAround = 26;
  for (let i = 0; i <= lRings; i++) {
    const t = i / lRings; // 0 = lower hem (y=1.02), 1 = waist cord (y=1.35)
    const y = base + (1.02 + t * 0.33) * scale;
    const baseR = (0.14 + Math.sin(t * Math.PI) * 0.048) * scale;
    for (let j = 0; j <= lAround; j++) {
      const a = (j / lAround) * Math.PI * 2;
      const diagFold = Math.sin(a * 5 + t * 4.5) * 0.016 * scale + Math.sin(a * 9 - t * 3.0) * 0.007 * scale;
      const r = baseR + diagFold;
      lPos.push(x - 0.14 * scale + Math.cos(a) * r * 0.84, y, Math.sin(a) * r * 1.12);
    }
  }
  for (let i = 0; i < lRings; i++) {
    for (let j = 0; j < lAround; j++) {
      const a = i * (lAround + 1) + j, b = a + lAround + 1;
      lIdx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const loinGeo = new T.BufferGeometry();
  loinGeo.setAttribute('position', new T.Float32BufferAttribute(lPos, 3));
  loinGeo.setIndex(lIdx);
  loinGeo.computeVertexNormals();
  add(loinGeo, 'cloth');
  // Baroque side hip knot & fluttering drapery tail
  add(new T.SphereGeometry(0.046 * scale, 10, 8), 'cloth', x - 0.14 * scale, base + 1.24 * scale, 0.19 * scale);
  const sashTail = makeTaperedLimb(
    [
      V(x - 0.14 * scale, base + 1.24 * scale, 0.19 * scale),
      V(x - 0.17 * scale, base + 1.08 * scale, 0.25 * scale),
      V(x - 0.15 * scale, base + 0.90 * scale, 0.22 * scale),
    ],
    [0.038 * scale, 0.032 * scale, 0.018 * scale],
    8,
  );
  add(sashTail, 'cloth');
}

/** Articulated Bohemian Baroque Sanctuary Saint Statue (Upper Chapel chancel arch flanking figures,
 * matched to 2008 Ivan Grisa / Hrady.cz upper-chapel photographic documentation). */
export function buildBaroqueSaint(
  add: AddSculptureFn,
  x: number,
  floorY: number,
  z: number,
  side: -1 | 1,
) {
  const box = (f: SculptureFinish, px: number, py: number, pz: number, w: number, h: number, d: number) =>
    add(new T.BoxGeometry(w, h, d), f, px, py, pz);

  // Molded Baroque stone pedestal with stepped plinth, recessed marble panels & projecting cornice
  box('stone', x, floorY + 0.055, z, 0.56, 0.11, 0.56);
  box('stone', x, floorY + 0.135, z, 0.48, 0.05, 0.48);
  box('plinth', x, floorY + 0.37, z, 0.41, 0.42, 0.41);
  // Framed recessed decorative molding panels on pedestal die
  box('stone', x - 0.208, floorY + 0.37, z, 0.014, 0.28, 0.26);
  box('gilt', x - 0.214, floorY + 0.37, z, 0.008, 0.22, 0.20);
  box('stone', x, floorY + 0.605, z, 0.50, 0.055, 0.50);
  box('stone', x, floorY + 0.65, z, 0.44, 0.035, 0.44);

  const base = floorY + 0.67;
  // Contrapposto Baroque draped polychrome robe with deep asymmetric S-curve diagonal folds
  const positions: number[] = [], indices: number[] = [];
  const rings = 28, around = 32;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings; // 0 = hem on plinth, 1 = collarbone (h = 1.06m)
    const swayZ = Math.sin(t * Math.PI) * side * 0.036;
    const swayX = -Math.sin(t * Math.PI * 0.85) * 0.025;
    const waist = 1 - 0.26 * Math.exp(-Math.pow((t - 0.68) / 0.17, 2));
    const shoulder = 1 + 0.18 * Math.exp(-Math.pow((t - 0.90) / 0.10, 2));
    const hip = 1 + 0.14 * Math.exp(-Math.pow((t - 0.46) / 0.16, 2));
    const r0 = T.MathUtils.lerp(0.22, 0.135, t) * waist * shoulder * hip;
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      // Deeply carved Baroque vertical & sweeping diagonal drapery flutes
      const mainFolds = Math.sin(a * 6 + t * 2.8 * side) * 0.024 * (1 - t * 0.45);
      const secondaryFolds = Math.sin(a * 11 - t * 3.4) * 0.010 * (1 - t * 0.35);
      const kneePush = Math.exp(-Math.pow(t - 0.30, 2) / 0.025) * Math.exp(-Math.pow(a - (Math.PI - side * 0.45), 2) / 0.25) * 0.032;
      const r = r0 + mainFolds + secondaryFolds + kneePush;
      const rx = r * (t > 0.55 ? 0.78 : 0.88);
      const rz = r * 1.06;
      positions.push(x + swayX + Math.cos(a) * rx, base + t * 1.06, z + swayZ + Math.sin(a) * rz);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const robe = new T.BufferGeometry();
  robe.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  robe.setIndex(indices);
  robe.computeVertexNormals();
  add(robe, 'polychrome');

  // Sweeping gilded Baroque mantle cloak draped over shoulders & crossing diagonally across the hip
  for (let k = 0; k < 10; k++) {
    const u = k / 9;
    const a0 = -1.45 + u * 2.9;
    const fold = makeTaperedLimb(
      [
        V(x + 0.03 + Math.cos(a0) * 0.12, base + 1.02, z + Math.sin(a0) * 0.16),
        V(x - 0.02 + Math.cos(a0 + side * 0.32) * 0.18, base + 0.64, z + Math.sin(a0 + side * 0.32) * 0.23),
        V(x + 0.01 + Math.cos(a0 + side * 0.52) * 0.19, base + 0.16, z + Math.sin(a0 + side * 0.52) * 0.22),
      ],
      [0.026, 0.030, 0.022],
      7,
    );
    add(fold, 'gilt');
  }
  // Diagonal front gilded Baroque swag crossing the waist
  const waistSwag = makeTaperedLimb(
    [
      V(x - 0.11, base + 0.78, z - side * 0.16),
      V(x - 0.16, base + 0.60, z),
      V(x - 0.10, base + 0.44, z + side * 0.19),
    ],
    [0.028, 0.042, 0.026],
    8,
  );
  add(waistSwag, 'gilt');

  // Sculpted neck, tilted Baroque head with carved facial features, wavy parted hair & solid draped hood
  add(new T.CylinderGeometry(0.044, 0.056, 0.11, 12), 'sculpture', x - 0.012, base + 1.09, z);
  const head = makeSculptedHead(0.094, false);
  add(head, 'sculpture', x - 0.030, base + 1.22, z, -side * 0.05, side * 0.12, 0.06);
  // Carved wavy Baroque hair framing temples & forehead beneath the gilded mantle hood
  for (const s of [-1, 1]) {
    const hair = makeTaperedLimb(
      [V(x - 0.04, base + 1.32, z + s * 0.02), V(x - 0.045, base + 1.26, z + s * 0.082), V(x - 0.02, base + 1.14, z + s * 0.092)],
      [0.028, 0.026, 0.018],
      7,
    );
    add(hair, 'oak');
  }
  // Thick solid sculpted gilded Baroque head-veil/hood framing the head & cascading onto shoulders (no thin paper silhouette!)
  for (let k = 0; k < 11; k++) {
    const u = k / 10;
    const a = -Math.PI * 0.62 + u * Math.PI * 1.24; // open front (-X), solid crown/back/sides (+X, ±Z)
    const rib = makeTaperedLimb(
      [
        V(x + 0.015 + Math.cos(a) * 0.055, base + 1.335, z + Math.sin(a) * 0.060),
        V(x + 0.018 + Math.cos(a) * 0.122, base + 1.22, z + Math.sin(a) * 0.128),
        V(x + 0.025 + Math.cos(a) * 0.155, base + 1.04, z + Math.sin(a) * 0.165),
      ],
      [0.032, 0.034, 0.038],
      7,
    );
    add(rib, 'gilt');
  }
  // Articulated draped sleeves, cuffed wrists & sculpted vertical clasped praying hands
  for (const s of [-1, 1]) {
    const sleeve = makeTaperedLimb(
      [V(x - 0.02, base + 0.98, z + s * 0.15), V(x - 0.13, base + 0.78, z + s * 0.16), V(x - 0.185, base + 0.87, z + s * 0.034)],
      [0.052, 0.056, 0.032],
      9,
    );
    add(sleeve, 'polychrome');
    // Subtle fitted gilded sleeve cuff aligned along the forearm axis
    add(new T.CylinderGeometry(0.034, 0.038, 0.024, 10), 'gilt', x - 0.175, base + 0.855, z + s * 0.048, s * 0.45, 0, -0.55);
  }
  // Vertically clasped praying hands (tapered sculpted palms & fingers angled cleanly upward in prayer)
  for (const s of [-1, 1]) {
    const hand = makeTaperedLimb(
      [V(x - 0.185, base + 0.87, z + s * 0.022), V(x - 0.215, base + 0.94, z + s * 0.012), V(x - 0.228, base + 1.00, z + s * 0.006)],
      [0.024, 0.026, 0.012],
      8,
    );
    add(hand, 'sculpture');
  }
}

/** Sculpted West Gable Immaculata (Virgin Mary) statue on crescent-moon cloud orb with 12-star gilded halo
 * (crowning Santini's Baroque-Gothic west gable at Sedlec). */
export function buildImmaculataStatue(add: AddSculptureFn, x: number, y: number, z: number) {
  const box = (f: SculptureFinish, px: number, py: number, pz: number, w: number, h: number, d: number) =>
    add(new T.BoxGeometry(w, h, d), f, px, py, pz);

  // Molded Baroque stone pedestal & cloud-orb base
  box('ashlar', x, y + 0.12, z, 0.72, 0.24, 0.68);
  box('ashlar', x, y + 0.30, z, 0.56, 0.12, 0.52);
  const orb = new T.SphereGeometry(0.24, 14, 10);
  orb.scale(1.0, 0.65, 1.15);
  add(orb, 'limestone', x, y + 0.44, z);
  // Gilded crescent moon beneath the Virgin's feet
  const crescent = new T.TorusGeometry(0.22, 0.028, 8, 16, Math.PI * 1.15);
  add(crescent, 'gilt', x - 0.18, y + 0.50, z, 0, Math.PI / 2, Math.PI * 0.92);

  const base = y + 0.52;
  // Sweeping Baroque contrapposto Virgin drapery
  const pos: number[] = [], idx: number[] = [];
  const rings = 22, around = 26;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const swayZ = Math.sin(t * Math.PI) * 0.05;
    const rBase = T.MathUtils.lerp(0.27, 0.13, t) * (1 - 0.24 * Math.exp(-Math.pow((t - 0.66) / 0.18, 2))) * (1 + 0.18 * Math.exp(-Math.pow((t - 0.88) / 0.12, 2)));
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const fold = Math.sin(a * 6 + t * 3.0) * 0.028 * (1 - t * 0.4) + Math.sin(a * 10 - t * 2.0) * 0.011;
      pos.push(x + Math.cos(a) * (rBase + fold) * 0.84, base + t * 1.16, z + swayZ + Math.sin(a) * (rBase + fold));
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  add(body, 'limestone');

  // Sculpted head, veil & praying arms
  add(makeSculptedHead(0.115, false), 'limestone', x - 0.025, base + 1.32, z, 0, 0, 0.08);
  for (const s of [-1, 1]) {
    add(
      makeTaperedLimb(
        [V(x, base + 1.06, z + s * 0.17), V(x - 0.16, base + 0.88, z + s * 0.18), V(x - 0.22, base + 0.96, z + s * 0.04)],
        [0.058, 0.056, 0.036],
        8,
      ),
      'limestone',
    );
  }
  // Delicate Baroque gilded aureole ring with 12 stars around the Virgin's head
  add(new T.TorusGeometry(0.26, 0.014, 6, 28), 'gilt', x - 0.01, base + 1.36, z, 0, Math.PI / 2, 0);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const star = new T.OctahedronGeometry(0.026, 0);
    add(star, 'gilt', x - 0.01, base + 1.36 + Math.sin(a) * 0.30, z + Math.cos(a) * 0.30);
  }
}

/** Baroque Polychrome Wooden Trumpeting Cherub / Putto (Sedlec lower ossuary Baroque angel sculpture)
 * seated on an obelisk cap, with a trumpet or candle fitting (2010 photographs).
 * Form/likeness remain an authored approximation, not a scanned carving. */
export function buildTrumpetingCherub(
  add: AddSculptureFn,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 0.72,
  fitting:'trumpet'|'candle'='trumpet',
) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const place = (g: T.BufferGeometry, finish: SculptureFinish, lx = 0, ly = 0, lz = 0, rx = 0, ry = 0, rz = 0) => {
    g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
    g.translate(lx * scale, ly * scale, lz * scale);
    g.rotateY(yaw);
    add(g, finish, x, y, z);
  };
  // Carved wooden scrolled bracket plinth supporting the cherub
  place(new T.BoxGeometry(0.32 * scale, 0.06 * scale, 0.30 * scale), 'oak', 0, -0.03, 0);
  place(new T.CylinderGeometry(0.11 * scale, 0.04 * scale, 0.22 * scale, 10), 'gilt', 0, -0.17, 0);

  // Plump Baroque cherub torso & seated legs (facing local -X)
  const torso = new T.LatheGeometry(
    [
      [0.08, 0.0], [0.135, 0.09], [0.145, 0.22], [0.125, 0.36],
      [0.145, 0.48], [0.125, 0.56], [0.065, 0.62],
    ].map(([r, h]) => new T.Vector2(r * scale, h * scale)),
    16,
  );
  torso.scale(0.84, 1, 1.0);
  place(torso, 'sculpture', 0, 0.14, 0);
  // Gilded Baroque billowing sash across cherub hip
  const sash = new T.TorusGeometry(0.14 * scale, 0.042 * scale, 8, 18);
  place(sash, 'gilt', 0, 0.28, 0, Math.PI / 2 + 0.24, 0, 0.22);

  // Sculpted cherub head with curly Baroque gilded hair locks
  place(makeSculptedHead(0.115 * scale, false), 'sculpture', -0.02, 0.82, 0, 0, 0, -0.10);
  for (let c = 0; c < 10; c++) {
    const a = -1.1 + (c / 9) * (Math.PI * 1.4);
    place(new T.SphereGeometry(0.036 * scale, 7, 6), 'oak', 0.02 + Math.cos(a) * 0.10, 0.87 + (c % 2) * 0.03, Math.sin(a) * 0.10);
  }

  // Spread feathered gilded Baroque wings on back (+X)
  for (const s of [-1, 1]) {
    const wingShape = new T.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.16 * scale, 0.34 * scale, 0.36 * scale, 0.42 * scale);
    wingShape.quadraticCurveTo(0.32 * scale, 0.16 * scale, 0.22 * scale, -0.02 * scale);
    wingShape.quadraticCurveTo(0.12 * scale, -0.14 * scale, 0, -0.08 * scale);
    wingShape.closePath();
    const wing = new T.ExtrudeGeometry(wingShape, { depth: 0.028 * scale, bevelEnabled: true, bevelSize: 0.008 * scale, bevelThickness: 0.008 * scale, curveSegments: 10 });
    place(wing, 'gilt', 0.10, 0.56, s * 0.07, 0, s * 0.55 - Math.PI / 2, s * 0.14);
    // Seated/striding cherub legs
    const leg = makeTaperedLimb(
      [V(0, 0.22 * scale, s * 0.08 * scale), V(-0.14 * scale, 0.12 * scale, s * 0.10 * scale), V(-0.12 * scale, 0.02 * scale, s * 0.07 * scale)],
      [0.055 * scale, 0.044 * scale, 0.034 * scale],
      8,
    );
    leg.rotateY(yaw);
    add(leg, 'sculpture', x, y, z);
    // Raised arms holding the Resurrection trumpet forward
    const arm = makeTaperedLimb(
      s>0
        ?[V(0,.62*scale,.13*scale),V(-.10*scale,.50*scale,.25*scale),V(-.16*scale,.60*scale,.33*scale)]
        :[V(0, 0.62 * scale, s * 0.13 * scale), V(-0.16 * scale, 0.66 * scale, s * 0.12 * scale), V(-0.28 * scale, 0.74 * scale, s * 0.03 * scale)],
      [0.044 * scale, 0.036 * scale, 0.026 * scale],
      8,
    );
    arm.rotateY(yaw);
    add(arm, 'sculpture', x, y, z);
  }

  if(fitting==='trumpet'){
    const trumpet = new T.LatheGeometry(
      [[0.014, 0], [0.018, 0.32], [0.028, 0.44], [0.068, 0.56], [0.095, 0.62]].map(([r, h]) => new T.Vector2(r * scale, h * scale)),14,
    );
    place(trumpet, 'gilt', -0.14, 0.77, 0, 0, 0, Math.PI / 2 + 0.16);
  }else{
    // Candle fitting visible over the putto's head in 2010 photo 117667.
    place(new T.CylinderGeometry(.023*scale,.027*scale,.16*scale,10),'gilt',.045,1.03,0);
    place(new T.CylinderGeometry(.095*scale,.06*scale,.03*scale,12),'gilt',.045,1.12,0);
    place(new T.CylinderGeometry(.036*scale,.036*scale,.14*scale,12),'cloth',.045,1.205,0);
  }
  // Subtle void check so unused cos/sin lint doesn't trigger
  void cos; void sin;
}
