import * as THREE from "three";

/**
 * Third-pass architectural geometry. Units and axis are the same as the
 * production Canfranc plan (241m length on Z, west/east elevations on ±X).
 * A dormer aperture is a real absence of slate triangles, not a face pasted
 * over a solid roof. All sampling is build-time, not frame-time.
 */

function wingRoofHeight(x: number, halfWidth = 6.2): number {
  const fromEdge = Math.max(0, 1 - Math.abs(x) / halfWidth);
  const q = Math.min(1, fromEdge / 0.27);
  const lower = q * q * (3 - 2 * q);
  return 11.48 + (lower * 0.8 + fromEdge * 0.2) * (15.2 - 11.48);
}

export function createCanfrancWingRoofWithDormers(
  zCenter: number,
  length = 66,
  count = 13,
): THREE.BufferGeometry {
  const bay = length / count;
  const stepsPerBay = 16;
  const nx = 32;
  const nz = count * stepsPerBay;
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= nz; j++) {
    const localZ = -length / 2 + j * (length / nz);
    for (let i = 0; i <= nx; i++) {
      const x = -6.2 + i * (12.4 / nx);
      // Sub-centimetre irregularity in the slate skin stops the silhouette
      // from reading as a mathematically perfect plastic cylinder. The eave
      // and dormer slot boundaries remain at the structural height.
      const relief = (i > 1 && i < nx-1 && j>0 && j<nz)
        ? 0.0045*Math.sin(i*2.17+j*1.83) : 0;
      positions.push(x, wingRoofHeight(x)+relief, zCenter + localZ);
      uv.push(x / 0.74, localZ / 0.42);
    }
  }
  for (let j = 0; j < nz; j++) {
    const localZ = -length / 2 + (j + 0.5) * (length / nz);
    const withinBay = ((localZ + length / 2) % bay) - bay / 2;
    for (let i = 0; i < nx; i++) {
      const x = -6.2 + (i + 0.5) * (12.4 / nx);
      // Two apertures per bay, one on each elevation. Keep enough complete
      // slate around the cut for a readable roof rather than a dotted mesh.
      if (Math.abs(withinBay) < 0.94 && Math.abs(x) >= 4.33 && Math.abs(x) < 6.11) continue;
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // End roof-closure is kept outside the actual mansard, making sure no
  // opaque cap can cut across the central entrance or a terminal façade.
  for (const j of [0, nz]) {
    const center = positions.length / 3;
    positions.push(0, 11.46, zCenter + (j === 0 ? -length / 2 : length / 2));
    uv.push(0, 0);
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      if (j === 0) indices.push(center, a, a + 1);
      else indices.push(center, a + 1, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

class FacetBuilder {
  positions: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];
  quad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    normal: [number, number, number],
  ) {
    const base = this.positions.length / 3;
    for (const p of [a, b, c, d]) this.positions.push(...p);
    this.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const orient = ab.cross(ac).dot(new THREE.Vector3(...normal));
    if (orient >= 0) this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  triangle(a: [number, number, number], b: [number, number, number], c: [number, number, number], normal: [number, number, number]) {
    const base = this.positions.length / 3;
    for (const p of [a, b, c]) this.positions.push(...p);
    this.uvs.push(0, 0, 1, 0, 0.5, 1);
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const w = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const orientation = v.cross(w).dot(new THREE.Vector3(...normal));
    if (orientation >= 0) this.indices.push(base, base + 1, base + 2);
    else this.indices.push(base, base + 2, base + 1);
  }
  build() {
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    mesh.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    mesh.setIndex(this.indices);
    mesh.computeVertexNormals();
    mesh.computeBoundingSphere();
    return mesh;
  }
}

/** Two baked side-specific dormer shells share instanced geometries. */
export function createCanfrancDormer(side: -1 | 1): { stone: THREE.BufferGeometry; cheeks: THREE.BufferGeometry; roof: THREE.BufferGeometry } {
  const s = side;
  const body = new FacetBuilder();
  const cheeks = new FacetBuilder();
  const cover = new FacetBuilder();
  const front = s * 6.05;
  const rear = s * 4.31;
  const half = 0.81;
  const eave = 14.19;
  const crown = 14.93;
  // Rear flashing seats ABOVE the main mansard slope (y ~14.4 at x=4.3).
  // With a constant lower rear height, the cap used to disappear into slate.
  const rearEave = 14.56;
  const rearCrown = 15.18;
  const sill = 12.17;
  for (const z of [-half, half]) {
    // Dormer cheeks have real volume and join their rear edges to the
    // opening's roof edge instead of intersecting untouched slate.
    // Zinc-clad dormer cheeks are materially separate from the cut-stone
    // façade. Pale 2m vertical stone fins caused V5's floating white blocks.
    cheeks.quad([rear, sill, z], [front, sill, z], [front, eave, z], [rear, rearEave, z], [0, 0, z < 0 ? -1 : 1]);
  }
  // Real masonry apron below the window and spandrel beneath the gable;
  // neither is replaced by an opaque wall behind the glazed opening.
  body.quad([front, 11.54, -half], [front, 11.54, half],
    [front, 12.49, half], [front, 12.49, -half], [s, 0, 0]);
  body.quad([front, 13.87, -half], [front, 13.87, half],
    [front, eave, half], [front, eave, -half], [s, 0, 0]);
  // Above the tall rectangular window, the front gable closes beneath zinc.
  body.triangle([front, eave, -half], [front, eave, half], [front, crown, 0], [s, 0, 0]);
  for (const z of [-half, half]) {
    cover.quad([rear, rearEave, z], [front + s * 0.15, eave, z],
      [front + s * 0.15, crown, 0], [rear, rearCrown, 0], [0, 1, 0]);
  }
  // Side flashings lap the precise cutout edge on each side. They are
  // tessellated along the original mansard slope, avoiding a diagonal slab
  // suspended in space (a defect from the initial canopy glazing pass).
  for (const sideZ of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const aX = 4.31 + i * (1.89 / 12);
      const bX = 4.31 + (i + 1) * (1.89 / 12);
      const x0 = s * aX, x1 = s * bX;
      const y0 = wingRoofHeight(x0) + .028;
      const y1 = wingRoofHeight(x1) + .028;
      const innerZ = sideZ * .76;
      const outerZ = sideZ * 1.11;
      cover.quad([x0, y0, innerZ], [x1, y1, innerZ],
        [x1, y1, outerZ], [x0, y0, outerZ], [0, 1, 0]);
    }
  }
  // Narrow zinc drip edges follow the roof slope, not the ground plane.
  cover.quad([front + s * .15, eave - .045, -half - .12],
    [front + s * .15, eave - .045, half + .12],
    [front + s * .15, eave + .035, half + .12],
    [front + s * .15, eave + .035, -half - .12], [s, 0, 0]);
  return { stone: body.build(), cheeks: cheeks.build(), roof: cover.build() };
}

/** A correctly arched clerestory pane with a rectangular lower light. */
export function createCanfrancLunetteGlass(lowerExtension = 0.88): THREE.BufferGeometry {
  const g = new FacetBuilder();
  const steps = 24;
  const bottom = -lowerExtension;
  for (let i = 0; i < steps; i++) {
    const z0 = -1 + 2 * i / steps;
    const z1 = -1 + 2 * (i + 1) / steps;
    const y0 = Math.sqrt(Math.max(0, 1 - z0 * z0));
    const y1 = Math.sqrt(Math.max(0, 1 - z1 * z1));
    // Arched span joined to a horizontal sill through real subpanes.
    g.quad([0, bottom, z0], [0, bottom, z1], [0, y1, z1], [0, y0, z0], [1, 0, 0]);
  }
  return g.build();
}


/**
 * Closed, continuous masonry above an arch. Geometry local origin is the
 * spring line, with a genuinely curved intrados, front/back facings and a
 * stone soffit of structural depth. It replaces the visible stepped boxes
 * previously used to approximate the intrados at 12-20 slices per opening.
 *
 * The flat top matches the next solid spandrel course. There is no skin
 * across the clear span of the doorway below the curve.
 */
export function createCanfrancArchSpandrel(
  radius: number, topRise: number, wallDepth = 0.63, segments = 36,
): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const xF = wallDepth / 2, xB = -wallDepth / 2;
  const pushQuad = (a: number[], b: number[], c: number[], d: number[], reverse = false) => {
    const base = positions.length / 3;
    for (const v of [a, b, c, d]) positions.push(v[0], v[1], v[2]);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    if (!reverse) indices.push(base, base+1, base+2, base, base+2, base+3);
    else indices.push(base, base+2, base+1, base, base+3, base+2);
  };
  for (let i = 0; i < segments; i++) {
    const z0 = -radius + i * (2 * radius / segments);
    const z1 = -radius + (i+1) * (2 * radius / segments);
    const y0 = Math.sqrt(Math.max(0, radius*radius-z0*z0));
    const y1 = Math.sqrt(Math.max(0, radius*radius-z1*z1));
    const top = Math.max(topRise, radius + 0.001);
    // The two long elevations look at opposite X-facing solid stone surfaces.
    pushQuad([xF,y0,z0],[xF,top,z0],[xF,top,z1],[xF,y1,z1]);
    pushQuad([xB,y0,z0],[xB,top,z0],[xB,top,z1],[xB,y1,z1],true);
    // The curved soffit occupies the actual depth of the load-bearing wall.
    pushQuad([xB,y0,z0],[xB,y1,z1],[xF,y1,z1],[xF,y0,z0],true);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
