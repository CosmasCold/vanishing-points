"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { terrainHeight, FLIGHTS, RUBBLE_RAMPS, onFlight, onCentralLanding } from "./hashimaLayout";
import { SURVEY_BUILDINGS } from "./hashimaSurvey";

const VEGETATION_FLIGHTS = [...FLIGHTS, ...RUBBLE_RAMPS];

function clearVegetationFootprint(x: number, z: number, radius: number) {
  if (VEGETATION_FLIGHTS.some((fl) => onFlight(x, z, fl, radius + 1.2) !== null)) return false;
  if (onCentralLanding(x, z, radius + 1.2)) return false;
  if (z > -10.5 - radius && z < -5.5 + radius && x > -43 - radius && x < -10 + radius) return false;
  return !SURVEY_BUILDINGS.some((b) =>
    x > b.x - b.width / 2 - radius - 0.8 &&
    x < b.x + b.width / 2 + radius + 0.8 &&
    z > b.z - b.depth / 2 - radius - 0.8 &&
    z < b.z + b.depth / 2 + radius + 0.8,
  );
}

/** Slender arched coastal pioneer grass & susuki weed tufts growing in
 * courtyard cracks, drainage seams, ruined wall bases, and rooftop soil pockets. */
export default function HashimaVegetation() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const baseCol = new THREE.Color("#2d3924");
    const tipCol = new THREE.Color("#6b734e");
    const tmpCol = new THREE.Color();

    for (let i = 0; i < 18; i++) {
      const a = i * 2.399963 + (i % 3) * 0.17;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const h = 0.24 + ((i * 37) % 10) * 0.036;
      const arch = 0.11 + ((i * 19) % 7) * 0.025;
      const w0 = 0.026;
      const r0 = 0.02 + (i % 5) * 0.032;

      const ringPts: [number, number, number, number][] = [
        [ca * r0, 0, sa * r0, w0],
        [ca * (r0 + arch * 0.32), h * 0.42, sa * (r0 + arch * 0.32), w0 * 0.72],
        [ca * (r0 + arch * 0.78), h * 0.78, sa * (r0 + arch * 0.78), w0 * 0.36],
        [ca * (r0 + arch * 1.25), h, sa * (r0 + arch * 1.25), 0.0],
      ];

      for (let seg = 0; seg < 3; seg++) {
        const [x0, y0, z0, wa] = ringPts[seg];
        const [x1, y1, z1, wb] = ringPts[seg + 1];
        const c0 = tmpCol
          .copy(baseCol)
          .lerp(tipCol, seg / 3)
          .toArray();
        const c1 = tmpCol
          .copy(baseCol)
          .lerp(tipCol, (seg + 1) / 3)
          .toArray();
        if (seg < 2) {
          positions.push(
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x0 + px * wa,
            y0,
            z0 + pz * wa,
            x1 + px * wb,
            y1,
            z1 + pz * wb,
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x1 + px * wb,
            y1,
            z1 + pz * wb,
            x1 - px * wb,
            y1,
            z1 - pz * wb,
          );
          colors.push(...c0, ...c0, ...c1, ...c0, ...c1, ...c1);
        } else {
          positions.push(
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x0 + px * wa,
            y0,
            z0 + pz * wa,
            x1,
            y1,
            z1,
          );
          colors.push(...c0, ...c0, ...c1);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();

    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.94,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.hashimaWind = { value: 0 };
      m.userData.shader = shader;
      shader.vertexShader =
        "uniform float hashimaWind;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        transformed.x += sin(hashimaWind * 1.85 + float(gl_InstanceID) * 2.17) * position.y * position.y * 0.16;`,
      );
    };
    m.customProgramCacheKey = () => "hashima-coastal-tufts-v3";

    const matrices: THREE.Matrix4[] = [];
    const instColors: THREE.Color[] = [];
    const o = new THREE.Object3D();
    let seed = 77;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const clusters: readonly [
      number,
      number,
      number,
      number,
      number,
      number,
    ][] = [
      [-11.2, -142.5, 4.02, 4.2, 3.2, 42],
      [-11.5, -163.2, 4.02, 4.8, 3.4, 42],
      [-23.0, -153.5, 4.02, 7.5, 6.2, 48],
      [-33.5, -152.5, 4.02, 5.2, 7.5, 45],
      [-6.5, 124.8, 4.02, 2.2, 2.0, 22],
      [-2.1, 130.6, 4.02, 2.0, 1.8, 18],
      [15.0, 146.5, 4.02, 8.0, 5.0, 38],
      [29.0, -142.0, 4.02, 10.0, 7.0, 42],
      [41.0, 16.0, 4.02, 8.0, 9.0, 32],
      [66.0, -124.0, 4.02, 7.0, 10.0, 30],
      [-57.0, 3.0, 4.02, 5.5, 7.0, 35],
      [-1.5, -133.5, 32.38, 3.4, 3.2, 24],
    ];

    for (const [cx, cz, baseY, sx, sz, count] of clusters) {
      for (let i = 0; i < count; i++) {
        const px = cx + (rand() - 0.5) * sx;
        const pz = cz + (rand() - 0.5) * sz;
        // The final pocket is an elevated roof planter; ground-level tufts must
        // also leave mapped circulation and building footprints clear.
        if (baseY < 10 && !clearVegetationFootprint(px, pz, 0.45)) continue;
        o.position.set(px, baseY, pz);
        o.rotation.set(
          (rand() - 0.5) * 0.12,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.12,
        );
        const s = 0.55 + rand() * 0.75;
        o.scale.set(s * (0.85 + rand() * 0.4), s, s * (0.85 + rand() * 0.4));
        o.updateMatrix();
        matrices.push(o.matrix.clone());
        instColors.push(
          new THREE.Color().setHSL(
            0.22 + (rand() - 0.5) * 0.05,
            0.22 + rand() * 0.12,
            0.44 + rand() * 0.16,
          ),
        );
      }
    }

    return { g, m, matrices, instColors };
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    data.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, data.instColors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [data]);

  useFrame(({ clock }) => {
    const s = data.m.userData.shader;
    if (s) s.uniforms.hashimaWind.value = clock.elapsedTime;
  });

  useEffect(
    () => () => {
      data.g.dispose();
      data.m.dispose();
    },
    [data],
  );

  return (
    <group name="hashima-pioneer-vegetation">
      <CoastalShrubCanopy />
      <CliffCreviceFoliage />
      <instancedMesh
        ref={ref}
        name="hashima-grass-tufts"
        args={[data.g, data.m, data.matrices.length]}
        receiveShadow
      />
    </group>
  );
}

/** Low coastal scrub: irregular mats, wind-swept sprays and taller broken shoots
 * on the northern knoll, central east hillside and sparse southern shelves. */
function CoastalShrubCanopy() {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const data = useMemo(() => {
    const makeGeometry = (variant: number) => {
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const coreCol = new THREE.Color("#25311a");
    const midCol = new THREE.Color("#3b4a27");
    const sunCol = new THREE.Color("#576639");
    const cTmp = new THREE.Color();

    // Distinct low mat, wind-swept spray, and broken upright scrub outlines.
    // Rounded polygon lobes overlap; the edge does not end in pointed cards.
    const lobeCounts = [10, 8, 12];
    for (let i = 0; i < lobeCounts[variant]; i++) {
      const theta = i * 2.3999632 + variant * 0.71;
      const rad = 0.12 + ((i * 37) % 7) * 0.047;
      const cx = Math.cos(theta) * rad + (variant === 1 ? 0.17 : 0);
      const cy = 0.13 + (i % 4) * (variant === 2 ? 0.075 : 0.038);
      const cz = Math.sin(theta) * rad * (variant === 0 ? 1.2 : 0.78);

      const w = 0.24 + ((i * 19) % 5) * 0.025;
      const h = 0.18 + ((i * 23) % 5) * 0.025;
      const liftT = Math.max(0, Math.min(1, cy / 0.65));
      const cCenter = cTmp.copy(coreCol).lerp(midCol, liftT * 0.7).toArray();
      const cOuter = cTmp.copy(midCol).lerp(sunCol, liftT).toArray();
      const center: [number, number, number] = [cx, cy + (variant === 2 ? 0.2 : 0.13), cz];
      const edge: [number, number, number][] = [];
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2 + theta * 0.25;
        const ripple = 1 + 0.06 * Math.sin(j * 3 + i);
        edge.push([cx + Math.cos(a) * w * ripple, cy + 0.025 + (j % 3) * 0.015, cz + Math.sin(a) * h * ripple]);
      }
      for (let j = 0; j < 8; j++) {
        const vertices = [center, edge[j], edge[(j + 1) % 8]];
        for (const [x, y, z] of vertices) {
          positions.push(x, y, z);
          const dx = (x - cx) / w;
          const dz = (z - cz) / h;
          const ny = 1;
          const len = Math.hypot(dx * 0.45, ny, dz * 0.45);
          normals.push(dx * 0.45 / len, ny / len, dz * 0.45 / len);
        }
        colors.push(...cCenter, ...cOuter, ...cOuter);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
    };
    const geometries = [0, 1, 2].map(makeGeometry);

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const matrices: THREE.Matrix4[][] = [[], [], []];
    const instColors: THREE.Color[][] = [[], [], []];
    const o = new THREE.Object3D();
    let seed = 41927;
    const r = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Hand-located sheltered seams and soil pockets, avoiding an even hillside
    // scatter. The southern shelves intentionally receive fewer plants.
    const pockets: readonly [number, number, number, number, number, number, number][] = [
      [-10, -98, 5, 4, 27, 0.95, 1.8], [8, -94, 5, 5, 29, 1, 1.9],
      [-9, -76, 5, 4, 22, 1, 1.8], [13, -72, 5, 5, 31, 1, 2],
      [23, -55, 4, 6, 29, 1.05, 2.05], [14, -43, 4, 6, 31, 1.05, 2],
      [25, -28, 4, 6, 29, 1, 2], [15, -17, 5, 5, 24, 1, 1.85],
      [25, -6, 4, 6, 27, 1, 1.9], [13, 7, 4, 6, 24, 1, 1.8],
      [27, 24, 3, 5, 15, 0.8, 1.35], [11, 43, 4, 4, 13, 0.8, 1.35],
      [17, 60, 4, 4, 12, 0.7, 1.2], [-2, 72, 4, 4, 10, 0.7, 1.2],
      [22, 85, 3, 4, 9, 0.7, 1.15],
    ];

    for (const [cx, cz, rx, rz, count, minScale, maxScale] of pockets) {
      let placed = 0;
      for (let attempt = 0; attempt < count * 12 && placed < count; attempt++) {
        // Center-biased jitter gives ragged thickets and bare rock between pockets.
        const x = cx + (r() + r() + r() - 1.5) * rx;
        const z = cz + (r() + r() + r() - 1.5) * rz;
        const s = minScale + r() * (maxScale - minScale);
        if (!clearVegetationFootprint(x, z, s * 1.25)) continue;
        const h = terrainHeight(x, z);
        if (h < 5.3 || h > 34.2) continue;
        const gx = (terrainHeight(x + 0.5, z) - terrainHeight(x - 0.5, z)) / 1.0;
        const gz = (terrainHeight(x, z + 0.5) - terrainHeight(x, z - 0.5)) / 1.0;
        const grad = Math.hypot(gx, gz);
        if (grad > 1.75) continue;

        const variant = (placed + Math.floor(r() * 3)) % 3;
        // Embed base gently into the slope & tilt slightly with terrain normal
        o.position.set(x, h - 0.22 * s, z);
        o.rotation.set(
          Math.max(-0.4, Math.min(0.4, gz * 0.28)),
          r() * Math.PI * 2,
          Math.max(-0.4, Math.min(0.4, -gx * 0.28)),
        );
        o.scale.set(
          s * (0.9 + r() * 0.45),
          s * (0.72 + r() * 0.42),
          s * (0.9 + r() * 0.45),
        );
        o.updateMatrix();
        matrices[variant].push(o.matrix.clone());
        // Rich muted coastal olive-green to deep cypress-green variation
        instColors[variant].push(
          new THREE.Color().setHSL(
            0.24 + (r() - 0.5) * 0.06,
            0.22 + r() * 0.14,
            0.55 + r() * 0.24,
          ),
        );
        placed++;
      }
    }

    return { geometries, material, matrices, instColors };
  }, []);

  useLayoutEffect(() => {
    data.matrices.forEach((matrices, variant) => {
      const mesh = refs.current[variant];
      if (!mesh) return;
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, data.instColors[variant][i]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [data]);

  useEffect(
    () => () => {
      data.geometries.forEach((geometry) => geometry.dispose());
      data.material.dispose();
    },
    [data],
  );

  return (
    <group name="hashima-coastal-shrub-canopy">
      {data.geometries.map((geometry, variant) => (
        <instancedMesh
          key={variant}
          ref={(mesh) => { refs.current[variant] = mesh; }}
          name={`hashima-coastal-shrub-${variant}`}
          args={[geometry, data.material, data.matrices[variant].length]}
          receiveShadow
        />
      ))}
    </group>
  );
}

/** Small coastal ferns and trailing shoots in sheltered crevice pockets. */
function CliffCreviceFoliage() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    // Organic radiating multi-frond coastal brush & trailing ivy spray
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const stemCol = new THREE.Color("#29331f");
    const leafCol = new THREE.Color("#4f5d38");
    const dryTip = new THREE.Color("#6b6b45");
    const cTmp = new THREE.Color();

    // 22 delicate arching leafy fronds per crevice cluster (some upright, some cascading over ledges)
    for (let i = 0; i < 22; i++) {
      const a = i * 2.399963 + (i % 4) * 0.19;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const cascading = i % 3 === 0;
      const len = 0.45 + ((i * 29) % 10) * 0.065;
      const lift = cascading ? 0.14 : 0.36 + ((i * 17) % 8) * 0.055;
      const drop = cascading ? -0.42 - ((i * 13) % 5) * 0.08 : 0.22;
      const w = 0.095 + (i % 3) * 0.025;

      const pts: [number, number, number, number][] = [
        [ca * 0.04, 0, sa * 0.04, w * 0.45],
        [ca * (len * 0.45), lift, sa * (len * 0.45), w],
        [
          ca * (len * 0.85),
          lift * 0.6 + drop * 0.45,
          sa * (len * 0.85),
          w * 0.65,
        ],
        [ca * (len * 1.15), drop, sa * (len * 1.15), 0.0],
      ];

      for (let seg = 0; seg < 3; seg++) {
        const [x0, y0, z0, wa] = pts[seg];
        const [x1, y1, z1, wb] = pts[seg + 1];
        const nVec = new THREE.Vector3(ca * 0.4, 0.85, sa * 0.4).normalize();
        const colA = cTmp
          .copy(stemCol)
          .lerp(seg === 0 ? leafCol : dryTip, seg * 0.45)
          .toArray();
        const colB = cTmp
          .copy(stemCol)
          .lerp(seg < 2 ? leafCol : dryTip, (seg + 1) * 0.33)
          .toArray();

        if (seg < 2) {
          positions.push(
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x0 + px * wa,
            y0,
            z0 + pz * wa,
            x1 + px * wb,
            y1,
            z1 + pz * wb,
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x1 + px * wb,
            y1,
            z1 + pz * wb,
            x1 - px * wb,
            y1,
            z1 - pz * wb,
          );
          for (let k = 0; k < 6; k++) normals.push(nVec.x, nVec.y, nVec.z);
          colors.push(...colA, ...colA, ...colB, ...colA, ...colB, ...colB);
        } else {
          positions.push(
            x0 - px * wa,
            y0,
            z0 - pz * wa,
            x0 + px * wa,
            y0,
            z0 + pz * wa,
            x1,
            y1,
            z1,
          );
          for (let k = 0; k < 3; k++) normals.push(nVec.x, nVec.y, nVec.z);
          colors.push(...colA, ...colA, ...colB);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const matrices: THREE.Matrix4[] = [];
    const instColors: THREE.Color[] = [];
    const o = new THREE.Object3D();
    let seed = 7023;
    const r = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const pushCluster = (
      x: number,
      y: number,
      z: number,
      scaleBase: number,
    ) => {
      if (!clearVegetationFootprint(x, z, scaleBase * 1.25)) return;
      o.position.set(x, y, z);
      o.rotation.set((r() - 0.5) * 0.16, r() * Math.PI * 2, (r() - 0.5) * 0.16);
      const sx = scaleBase * (0.8 + r() * 0.65);
      const sy = scaleBase * (0.75 + r() * 0.55);
      const sz = scaleBase * (0.8 + r() * 0.65);
      o.scale.set(sx, sy, sz);
      o.updateMatrix();
      matrices.push(o.matrix.clone());
      instColors.push(
        new THREE.Color().setHSL(
          0.23 + (r() - 0.5) * 0.05,
          0.2 + r() * 0.12,
          0.56 + r() * 0.22,
        ),
      );
    };

    // Small delicate cliff-crevice fern & grass tufts (strictly modest scale 0.45-0.85
    // tucked into soil seams so they never look like oversized spiky black stars!)
    const crevicePockets: readonly [number, number, number, number, number, number, number, number][] = [
      [-8, -96, 4, 3, 13, 0.45, 0.75, 1.6], [12, -80, 4, 3, 15, 0.45, 0.78, 1.6],
      [18, -51, 3, 5, 13, 0.45, 0.82, 1.6], [18, -26, 3, 5, 13, 0.45, 0.82, 1.6],
      [23, 4, 3, 4, 11, 0.45, 0.8, 1.6], [16, 67, 3, 4, 9, 0.42, 0.7, 1.5],
      [1, 82, 3, 4, 8, 0.42, 0.7, 1.5],
    ];

    for (const [cx, cz, rx, rz, count, minScale, maxScale, maxGrad] of crevicePockets) {
      let placed = 0;
      for (let attempt = 0; attempt < count * 10 && placed < count; attempt++) {
        const x = cx + (r() + r() + r() - 1.5) * rx;
        const z = cz + (r() + r() + r() - 1.5) * rz;
        const sc = minScale + r() * (maxScale - minScale);
        if (!clearVegetationFootprint(x, z, sc * 1.25)) continue;
        const h = terrainHeight(x, z);
        if (h < 5.2 || h > 34.8) continue;
        const gradient =
          Math.max(
            Math.abs(terrainHeight(x + 0.35, z) - h),
            Math.abs(terrainHeight(x, z + 0.35) - h),
          ) / 0.35;
        if (gradient > maxGrad) continue;
        pushCluster(x, h - 0.08, z, sc);
        placed++;
      }
    }

    return { geometry, material, matrices, instColors };
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    data.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, data.instColors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [data]);

  useEffect(
    () => () => {
      data.geometry.dispose();
      data.material.dispose();
    },
    [data],
  );

  return (
    <instancedMesh
      ref={ref}
      name="hashima-cliff-crevice-foliage"
      args={[data.geometry, data.material, data.matrices.length]}
      receiveShadow
    />
  );
}
