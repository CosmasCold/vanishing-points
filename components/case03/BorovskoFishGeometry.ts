import * as THREE from "three";

/** Smooth chub/roach silhouette, in metres; nose faces local -Z. */
export function createBorovskoFishGeometry(count: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const parts: number[] = [];
  const indices: number[] = [];
  const profile = [
    [-0.43, 0.004, 0.010, -0.018],
    [-0.39, 0.026, 0.034, -0.009],
    [-0.31, 0.047, 0.061, 0.000],
    [-0.21, 0.061, 0.087, 0.008],
    [-0.06, 0.065, 0.104, 0.010],
    [0.08, 0.052, 0.088, 0.006],
    [0.22, 0.029, 0.049, 0.000],
    [0.33, 0.012, 0.024, -0.001],
    [0.39, 0.009, 0.020, 0.000],
  ];
  const sampleProfile = (z: number) => {
    let segment = 0;
    while (segment < profile.length - 2 && z > profile[segment + 1][0]) segment++;
    const a = profile[segment];
    const b = profile[segment + 1];
    const t = THREE.MathUtils.smoothstep(z, a[0], b[0]);
    return [THREE.MathUtils.lerp(a[1], b[1], t),
      THREE.MathUtils.lerp(a[2], b[2], t), THREE.MathUtils.lerp(a[3], b[3], t)];
  };
  const rings = 56;
  const sides = 28;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const z = THREE.MathUtils.lerp(-0.43, 0.39, t);
    const [width, height, center] = sampleProfile(z);
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * Math.PI * 2;
      const sy = Math.sin(angle);
      positions.push(Math.cos(angle) * width, center + sy * height * (sy < 0 ? 0.77 : 1), z);
      uvs.push(t, j / sides);
      parts.push(0);
      normals.push(0, 0, 0);
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  // Close the snout and narrow peduncle; smooth normals are computed before
  // adding thin fins, which retain their own normals at the body junction.
  for (const end of [0, rings]) {
    const start = end * (sides + 1);
    const center = positions.length / 3;
    const z = end === 0 ? -0.431 : 0.391;
    positions.push(0, sampleProfile(z)[2], z);
    uvs.push(end === 0 ? 0 : 1, 0.5);
    parts.push(0);
    normals.push(0, 0, 0);
    for (let j = 0; j < sides; j++) {
      if (end === 0) indices.push(center, start + j, start + j + 1);
      else indices.push(center, start + j + 1, start + j);
    }
  }
  const body = new THREE.BufferGeometry();
  for (let i = 0; i < indices.length; i += 3) {
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  }
  body.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  body.setIndex(indices);
  body.computeVertexNormals();
  const bodyNormals = body.attributes.normal;
  for (let i = 0; i <= rings; i++) {
    const a = i * (sides + 1);
    const b = a + sides;
    const normal = new THREE.Vector3(bodyNormals.getX(a) + bodyNormals.getX(b),
      bodyNormals.getY(a) + bodyNormals.getY(b), bodyNormals.getZ(a) + bodyNormals.getZ(b)).normalize();
    bodyNormals.setXYZ(a, normal.x, normal.y, normal.z);
    bodyNormals.setXYZ(b, normal.x, normal.y, normal.z);
  }
  normals.splice(0, normals.length, ...Array.from(body.attributes.normal.array));
  body.dispose();

  const append = (geometry: THREE.BufferGeometry, part: number) => {
    const offset = positions.length / 3;
    const p = geometry.attributes.position;
    const n = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      parts.push(part);
    }
    if (geometry.index) {
      for (const index of geometry.index.array) indices.push(offset + index);
    } else {
      for (let i = 0; i < p.count; i++) indices.push(offset + i);
    }
    geometry.dispose();
  };

  const fin = (root: THREE.Vector3, edge: THREE.Vector3[], part: number) => {
    const curve = new THREE.CatmullRomCurve3(edge);
    const p: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const rays = 16;
    const spans = 4;
    for (let j = 0; j <= rays; j++) {
      const tip = curve.getPoint(j / rays);
      for (let k = 0; k <= spans; k++) {
        const t = k / spans;
        const point = root.clone().lerp(tip, t);
        point.x += Math.sin(t * Math.PI) * 0.002;
        p.push(point.x, point.y, point.z);
        uv.push(t, j / rays);
        if (j < rays && k < spans) {
          const a = j * (spans + 1) + k;
          const b = a + spans + 1;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    append(geometry, part);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // Forked tail, with curved lobes and a narrow central notch.
  fin(v(0, 0, 0.35), [v(0, 0.021, 0.38), v(0, 0.125, 0.55),
    v(0, 0.080, 0.54), v(0, 0.004, 0.47), v(0, -0.075, 0.54),
    v(0, -0.112, 0.55), v(0, -0.02, 0.38)], 1);
  fin(v(0, 0.085, 0.00), [v(0, 0.10, -0.09), v(0, 0.19, -0.015),
    v(0, 0.17, 0.065), v(0, 0.065, 0.18)], 0.7);
  fin(v(0, -0.042, 0.18), [v(0, -0.042, 0.14), v(0, -0.105, 0.21),
    v(0, -0.085, 0.30), v(0, -0.026, 0.32)], 0.7);
  for (const side of [-1, 1]) {
    fin(v(side * 0.052, -0.015, -0.20), [v(side * 0.054, -0.01, -0.23),
      v(side * 0.13, -0.054, -0.08), v(side * 0.12, -0.065, -0.015),
      v(side * 0.055, -0.025, -0.12)], 0.4);
    fin(v(side * 0.028, -0.058, 0.04), [v(side * 0.027, -0.059, 0.02),
      v(side * 0.065, -0.096, 0.12), v(side * 0.05, -0.084, 0.15)], 0.4);

    const eye = new THREE.SphereGeometry(0.0085, 14, 10);
    eye.scale(0.52, 1, 1);
    eye.translate(side * 0.0455, 0.025, -0.325);
    append(eye, 2);
    const pupil = new THREE.SphereGeometry(0.0054, 12, 8);
    pupil.scale(0.38, 1, 1);
    pupil.translate(side * 0.050, 0.025, -0.325);
    append(pupil, 3);

    const gill = new THREE.CatmullRomCurve3([v(side * 0.030, 0.062, -0.23),
      v(side * 0.060, 0.025, -0.21), v(side * 0.054, -0.026, -0.215),
      v(side * 0.020, -0.055, -0.235)]);
    append(new THREE.TubeGeometry(gill, 14, 0.0011, 4, false), 4);
  }
  const mouth = new THREE.CatmullRomCurve3([v(-0.014, -0.017, -0.421),
    v(0, -0.022, -0.434), v(0.014, -0.017, -0.421)]);
  append(new THREE.TubeGeometry(mouth, 12, 0.0015, 5, false), 4);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aFinType", new THREE.Float32BufferAttribute(parts, 1));
  geometry.setIndex(indices);
  for (const name of ["aDorsalColor", "aFlankColor", "aBellyColor", "aFishMotion"]) {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  }
  geometry.computeBoundingSphere();
  return geometry;
}
