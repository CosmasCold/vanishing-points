"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RETAINING_PATCHES, rockHeight } from "./hashimaTopography";
import { createHashimaBedrockGeometry, createHashimaStratifiedOutcropGeometry } from "./hashimaGeology";
import { CENTRAL_LANDINGS, FLIGHTS, onFlight } from "./hashimaLayout";
import { BEACON, SHRINE, SURVEY_BUILDINGS, inBuilding } from "./hashimaSurvey";
import { createFracturedRockGeometry } from "./hashimaDetailGeometry";

function InstancedLayer({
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

const GLSL_ROCK_NOISE = `
float rHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float rNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rHash(i),rHash(i+vec2(1,0)),f.x),mix(rHash(i+vec2(0,1)),rHash(i+vec2(1,1)),f.x),f.y);}
float rFbm(vec2 p){return rNoise(p)*0.52+rNoise(p*2.15+vec2(5.2,1.3))*0.30+rNoise(p*4.7+vec2(9.1,4.8))*0.18;}
`;

/** Continuous weathered rock core and localized retaining structures. */
export default function HashimaLandforms() {
  const data = useMemo(() => {
    const coreGeo = createHashimaBedrockGeometry();

    // =========================================================================
    // 1. PALEOGENE SANDSTONE / MUDSTONE BEDROCK SHADER (WORLD-SPACE LINEAR RGB)
    // =========================================================================
    const bedrockMat = new THREE.MeshStandardMaterial({
      color: "#8a8272",
      roughness: 0.95,
      metalness: 0.0,
    });
    bedrockMat.onBeforeCompile = (s) => {
      s.vertexShader =
        "attribute vec3 rockFacies;\nvarying vec3 rFacies;\nvarying vec3 rockW;\nvarying vec3 rockN;\n" +
        s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 rWp = vec4(transformed, 1.0);
        vec3 rWn = objectNormal;
        #ifdef USE_INSTANCING
          rWp = instanceMatrix * rWp;
          rWn = mat3(instanceMatrix) * rWn;
        #endif
        rWp = modelMatrix * rWp;
        rFacies = rockFacies;
        rockW = rWp.xyz;
        rockN = normalize(mat3(modelMatrix) * rWn);`,
      );
      s.fragmentShader =
        "varying vec3 rFacies;\nvarying vec3 rockW;\nvarying vec3 rockN;\n" +
        GLSL_ROCK_NOISE +
        // Shared by the colour banding and the surface normal, so the painted
        // partings and the shaded ledges always sit on the same bed.
        `float hashimaBedWarp(vec2 p) {
          return (rFbm(p * 0.09 + vec2(4.3, 8.1)) - 0.5) * 0.5
            + rNoise(p * 0.31) * 0.14;
        }
        float hashimaBedFrac(vec3 p) {
          float run = p.x * 0.94 + p.z * 0.34;
          return (p.y + run * 0.13) / 1.72 + hashimaBedWarp(p.xz);
        }
        ` +
        s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float slope = 1.0 - clamp(rockN.y, 0.0, 1.0);
        // Blend side projections smoothly to avoid seams or directional bands.
        vec3 blend = pow(abs(rockN), vec3(2.0));
        blend /= max(dot(blend, vec3(1.0)), 0.001);
        float fineGrain = rNoise(rockW.yz * 2.3 + vec2(11.2, 3.7)) * blend.x
          + rNoise(rockW.xz * 2.3 + vec2(2.1, 7.4)) * blend.y
          + rNoise(rockW.xy * 2.3 + vec2(5.6, 13.8)) * blend.z;
        float weather = rFbm(rockW.xz * 0.13 + vec2(rockW.y * 0.07));
        float fracture = smoothstep(0.66, 0.82,
          rNoise(rockW.yz * 0.29 + vec2(8.1, 2.4)) * blend.x
          + rNoise(rockW.xz * 0.29 + vec2(4.8, 9.3)) * blend.y
          + rNoise(rockW.xy * 0.29 + vec2(1.7, 6.2)) * blend.z);
        float damp = 1.0 - smoothstep(4.0, 7.4, rockW.y);
        // Mineral seams follow the geological strike, while ferruginous staining
        // spills downward from fractures instead of following a UV axis.
        float run = rockW.x * 0.94 + rockW.z * 0.34;
        float joints = 1.0 - smoothstep(0.028, 0.15,
          abs(fract((run + rFbm(rockW.xz * 0.13) * 0.52) / 5.6) - 0.5));
        float seep = smoothstep(0.64, 0.84,
          rFbm(vec2(run * 0.24, rockW.y * 0.08) + vec2(4.1, 3.7)));
        float oxidized = seep * smoothstep(5.2, 12.0, rockW.y)
          * (1.0 - smoothstep(26.0, 36.0, rockW.y));

        // Muted grey-brown and ochre, guided by coastal photographs.
        vec3 warmSand = vec3(0.188, 0.148, 0.102);
        vec3 ochreVein = vec3(0.245, 0.186, 0.118);
        vec3 greyStone = vec3(0.098, 0.098, 0.094);
        vec3 darkMud = vec3(0.042, 0.045, 0.046);

        vec3 sandstone = mix(greyStone, mix(warmSand, ochreVein, smoothstep(0.40, 0.80, weather)), 0.68);
        float southWarm = smoothstep(30.0, 78.0, rockW.z);
        sandstone = mix(sandstone, mix(warmSand, ochreVein, 0.55), southWarm * 0.48);
        float mudMix = clamp(rFacies.x * 0.68 + weather * 0.15, 0.0, 0.82);
        vec3 rockCol = mix(sandstone, darkMud, mudMix);

        // Tilted bedding: alternating hard/soft beds plus a dark recessed parting.
        // The bed position is warped so the partings do not read as even stripes.
        float bedPos = hashimaBedFrac(rockW);
        float bedBand = smoothstep(0.02, 0.3, abs(fract(bedPos) - 0.5));
        float parting = (1.0 - bedBand) * smoothstep(0.16, 0.5, slope);

        rockCol *= (0.89 + fineGrain * 0.19) * (1.0 - rFacies.y * 0.27) * (1.0 - fracture * 0.14);
        rockCol *= 0.92 + bedBand * 0.12;
        rockCol = mix(rockCol, rockCol * vec3(0.74, 0.73, 0.69), parting * 0.45);
        rockCol = mix(rockCol, vec3(0.22, 0.114, 0.052), oxidized * 0.28);
        rockCol *= (1.0 - joints * 0.10 * smoothstep(0.25, 0.66, slope));

        // Organic earthy moss/coastal soil pockets on gentler north-central hillside
        float northLush = 1.0 - smoothstep(12.0, 58.0, rockW.z);
        float mossNoise = smoothstep(0.34, 0.72, rFbm(rockW.xz * 0.22 + vec2(3.1, -5.4)));
        float mossMask = clamp(
          (rFacies.z * 0.78 + (1.0 - smoothstep(0.22, 0.64, slope)) * mossNoise * (0.30 + northLush * 0.68)) *
          smoothstep(4.8, 9.5, rockW.y),
          0.0,
          0.88
        );
        vec3 mossCol = mix(vec3(0.036, 0.056, 0.024), vec3(0.068, 0.082, 0.038), fineGrain);
        rockCol = mix(rockCol, mossCol, mossMask * 0.84);

        diffuseColor.rgb = rockCol * (1.0 - damp * 0.28);
        `,
      );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(0.88 + rFacies.x * 0.07 + rNoise(rockW.xz * 4.5) * 0.05, 0.0, 1.0);`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        // Small mineral grain only; broad silhouette variation lives in the mesh.
        float bumpH = rNoise(rockW.yz * 6.0 + vec2(1.4, 8.2)) * blend.x
          + rNoise(rockW.xz * 6.0 + vec2(7.3, 2.6)) * blend.y
          + rNoise(rockW.xy * 6.0 + vec2(3.7, 5.1)) * blend.z;
        // Bedding partings catch light as a crisp horizontal ledge every 1.7 m.
        bumpH += (1.0 - smoothstep(0.02, 0.28,
          abs(fract(hashimaBedFrac(rockW)) - 0.5))) * 0.85;
        vec3 dpX = dFdx(-vViewPosition), dpY = dFdy(-vViewPosition);
        vec3 rX = cross(dpY, normal), rY = cross(normal, dpX);
        float rDet = dot(dpX, rX);
        vec3 surfaceGradient = sign(rDet) * (dFdx(bumpH) * rX + dFdy(bumpH) * rY);
        if (abs(rDet) > 1e-12) normal = normalize(abs(rDet) * normal - 0.035 * surfaceGradient);`,
      );
    };
    bedrockMat.customProgramCacheKey = () => "hashima-bedrock-continuous-v17-mineral-seams";

    // =========================================================================
    // 2. MEIJI AMAKAWA STONE ISHIGAKI & WEATHERED CONCRETE RETAINING MATERIALS
    // =========================================================================
    const ishigakiMat = new THREE.MeshStandardMaterial({
      color: "#57564e",
      roughness: 0.95,
      metalness: 0.04,
    });
    ishigakiMat.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec3 iW;\nvarying vec3 iN;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        iW = wp.xyz;
        iN = normalize(mat3(modelMatrix) * wn);`,
      );
      s.fragmentShader =
        "varying vec3 iW;\nvarying vec3 iN;\n" +
        GLSL_ROCK_NOISE +
        s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float run = (abs(iN.x) > abs(iN.z)) ? iW.z : iW.x;
        float row = floor(iW.y / 0.46);
        float col = floor((run + mod(row, 2.0) * 0.38) / 0.74);
        float fy = fract(iW.y / 0.46);
        float fx = fract((run + mod(row, 2.0) * 0.38) / 0.74);
        float joint = smoothstep(0.0, 0.08, fy) * smoothstep(0.0, 0.06, fx) * smoothstep(0.0, 0.08, 1.0 - fy) * smoothstep(0.0, 0.06, 1.0 - fx);
        float blockTone = rHash(vec2(row, col));
        float stain = 0.72 + 0.34 * rFbm(vec2(run * 0.30, iW.y * 0.24));
        float damp = 1.0 - smoothstep(4.0, 7.2, iW.y);
        float rainStreak = pow(rNoise(vec2(run * 1.45, iW.y * 0.15)), 3.0);
        vec3 stone = mix(vec3(0.072, 0.072, 0.066), vec3(0.185, 0.165, 0.132), blockTone);
        vec3 mortar = vec3(0.155, 0.148, 0.128);
        diffuseColor.rgb = mix(mortar, stone, joint) * stain * (1.0 - rainStreak * 0.28) * (1.0 - damp * 0.30);
        `,
      );
    };
    ishigakiMat.customProgramCacheKey = () => "hashima-ishigaki-v9";

    const retainingConcMat = new THREE.MeshStandardMaterial({
      color: "#6b6c63",
      roughness: 0.93,
      metalness: 0.03,
    });
    retainingConcMat.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 rcW;\nvarying vec3 rcN;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        rcW = wp.xyz;
        rcN = normalize(mat3(modelMatrix) * wn);`,
      );
      s.fragmentShader =
        "varying vec3 rcW;\nvarying vec3 rcN;\n" +
        GLSL_ROCK_NOISE +
        s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float run = (abs(rcN.x) > abs(rcN.z)) ? rcW.z : rcW.x;
        float lift = smoothstep(0.02, 0.06, abs(fract(rcW.y / 1.1) - 0.5));
        float expJ = smoothstep(0.015, 0.05, abs(fract(run / 3.8) - 0.5));
        float macro = 0.80 + 0.28 * rFbm(vec2(run * 0.18, rcW.y * 0.18));
        float streak = pow(rNoise(vec2(run * 1.8, rcW.y * 0.16)), 3.0);
        float damp = 1.0 - smoothstep(4.0, 7.2, rcW.y);
        diffuseColor.rgb *= macro * (0.90 + 0.10 * lift) * (0.92 + 0.08 * expJ) * (1.0 - streak * 0.24) * (1.0 - damp * 0.22);
        `,
      );
    };
    retainingConcMat.customProgramCacheKey = () => "hashima-retaining-conc-v8";

    // =========================================================================
    // 3. LOCALIZED CONTOUR-HUGGING RETAINING WALLS & SADDLE BUTTRESSES
    // =========================================================================
    const ishigakiMats: THREE.Matrix4[] = [];
    const concreteMats: THREE.Matrix4[] = [];

    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const push = (
      arr: THREE.Matrix4[],
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      e.set(rx, ry, rz, "YXZ");
      q.setFromEuler(e);
      pos.set(x, y, z);
      scl.set(sx, sy, sz);
      arr.push(new THREE.Matrix4().compose(pos, q, scl));
    };

    for (const p of RETAINING_PATCHES) {
      const target = p.material === "ishigaki" ? ishigakiMats : concreteMats;
      // Slightly battered lower retaining body (embedded back into slope)
      push(
        target,
        p.x,
        (p.top + p.bottom) / 2,
        p.z,
        p.sx,
        p.top - p.bottom,
        p.sz,
      );
      // Weathered concrete coping cap
      push(
        concreteMats,
        p.x,
        p.top + 0.12,
        p.z + p.capOffsetZ,
        p.sx + 0.18,
        0.24,
        p.sz + 0.18,
      );
    }

    // =========================================================================
    // 3B. TALUS APRON & OUTCROP BELTS
    //     Fractured rock masses seated on the steep flanks and at the toe. They
    //     are placed procedurally but never inside stairs, landings, buildings,
    //     retaining walls or the landmark pads.
    // =========================================================================
    const rockHash = (a: number, b: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const nearProtectedWork = (x: number, z: number) => {
      // Cut-slope stairs need a generous clear envelope: talus that creeps
      // inside it reads as a rockfall burying the parapet.
      if (FLIGHTS.some((fl) => onFlight(x, z, fl, 4.6) !== null)) return true;
      if (
        CENTRAL_LANDINGS.some(
          (l) => Math.hypot(x - l.x, z - l.z) < Math.max(l.rx, l.rz) + 4.2,
        )
      )
        return true;
      for (const b of SURVEY_BUILDINGS) {
        const extraE = b.id === "3" ? 5.2 : 1.6;
        if (
          x > b.x - b.width / 2 - 1.6 &&
          x < b.x + b.width / 2 + extraE &&
          z > b.z - b.depth / 2 - 1.6 &&
          z < b.z + b.depth / 2 + 1.6
        )
          return true;
        if (inBuilding(x, z, b)) return true;
      }
      for (const p of RETAINING_PATCHES) {
        if (
          Math.abs(x - p.x) < p.sx / 2 + 1.4 &&
          Math.abs(z - p.z) < p.sz / 2 + 1.4
        )
          return true;
      }
      if (Math.hypot(x - BEACON.x, z - BEACON.z) < 7.5) return true;
      if (Math.hypot(x - SHRINE.x, z - SHRINE.z) < 8) return true;
      // Summit approach staircase and reservoir access stairs corridor
      for (const [ax, az, bx, bz] of [
        [1.6, 33.8, 1.6, 56.5],
        [1.6, 56.5, 1.2, 59.8],
        [1.2, 59.8, 0.5, 76.2],
        [0.5, 76.2, -0.6, 78.2],
      ]) {
        const dx = bx - ax, dz = bz - az;
        const lenSq = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
        if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < 3.8) return true;
      }
      return false;
    };

    const talusMats: THREE.Matrix4[] = [];
    const outcropMats: THREE.Matrix4[] = [];
    const exposedButtressMats: THREE.Matrix4[] = [];
    const rockQ = new THREE.Quaternion();
    const rockE = new THREE.Euler();
    const rockPos = new THREE.Vector3();
    const rockScl = new THREE.Vector3();

    for (let gx = -35; gx <= 38; gx += 1.3) {
      for (let gz = -114; gz <= 111; gz += 1.3) {
        const hx = rockHash(gx * 0.37, gz * 0.61);
        const hz = rockHash(gz * 0.53 + 11.1, gx * 0.29 - 3.7);
        const pick = rockHash(gx * 0.11 + 5.3, gz * 0.13 - 7.9);
        // Broad patch field so rockfall gathers in fans instead of an even
        // contour ribbon that follows the slope threshold.
        const patch =
          0.5 + 0.5 * Math.sin(gx * 0.23 + 1.7) * Math.sin(gz * 0.19 - 2.3);
        const x = gx + (hx - 0.5) * 1.1;
        const z = gz + (hz - 0.5) * 1.1;
        const h = rockHeight(x, z);
        if (h < 4.6) continue;

        const e = 0.7;
        const gxs = (rockHeight(x + e, z) - rockHeight(x - e, z)) / (2 * e);
        const gzs = (rockHeight(x, z + e) - rockHeight(x, z - e)) / (2 * e);
        const slope = Math.hypot(gxs, gzs);

        const isTalus = h < 9.5 && slope > 0.24 && slope < 1.15;
        const isOutcrop = h > 9 && slope > 0.72;
        if (!isTalus && !isOutcrop) continue;
        if (nearProtectedWork(x, z)) continue;

        const yaw = pick * Math.PI * 2;
        if (isOutcrop) {
          if (pick > 0.05 + 0.26 * patch) continue;
          const s = 0.45 + rockHash(gx * 0.71, gz * 0.43) * 0.55;
          // Uniform instance scale: non-uniform scaling skews normals unless
          // the shader carries an inverse-transpose, so the mass is pre-shaped.
          rockPos.set(x, h - s * 0.34, z);
          rockE.set((hz - 0.5) * 0.5, yaw, (hx - 0.5) * 0.4, "YXZ");
          rockScl.set(s, s, s);
          rockQ.setFromEuler(rockE);
          outcropMats.push(new THREE.Matrix4().compose(rockPos, rockQ, rockScl));
        } else {
          if (pick > 0.1 + 0.34 * patch) continue;
          const s = 0.2 + rockHash(gx * 0.91 + 3.1, gz * 0.57) * 0.5;
          rockPos.set(x, h - s * 0.3, z);
          rockE.set((hx - 0.5) * 0.8, yaw, (hz - 0.5) * 0.7, "YXZ");
          rockScl.set(s, s, s);
          rockQ.setFromEuler(rockE);
          talusMats.push(new THREE.Matrix4().compose(rockPos, rockQ, rockScl));
        }
      }
    }

    // Very sparse embedded 2-4m jointed buttresses make the steep eastern and
    // southern escarpments read as one exposed mass rather than small loose stones.
    // Their uphill anchoring and exclusion envelopes protect all walking paths.
    for (let gx = -30; gx <= 30; gx += 5.6) {
      for (let gz = -104; gz <= 104; gz += 5.4) {
        const choice = rockHash(gx * 0.83 + 3.1, gz * 0.73 - 7.2);
        if (choice > 0.19) continue;
        const x = gx + (rockHash(gx + 17, gz) - 0.5) * 2.0;
        const z = gz + (rockHash(gx, gz + 21) - 0.5) * 2.0;
        const h = rockHeight(x, z);
        if (h < 13 || nearProtectedWork(x, z)) continue;
        const slope = Math.hypot(
          (rockHeight(x + 0.8, z) - rockHeight(x - 0.8, z)) / 1.6,
          (rockHeight(x, z + 0.8) - rockHeight(x, z - 0.8)) / 1.6,
        );
        if (slope < 0.86) continue;
        const scale = 1.45 + rockHash(x * 0.2, z * 0.37) * 1.2;
        rockPos.set(x, h - 0.39 * scale, z);
        rockE.set(0, 0.35 + (choice - 0.1) * 1.8, 0, "YXZ");
        rockQ.setFromEuler(rockE);
        rockScl.setScalar(scale);
        exposedButtressMats.push(new THREE.Matrix4().compose(rockPos, rockQ, rockScl));
      }
    }

    // Flattening is baked into the geometry so the instances stay uniformly
    // scaled and their normals remain correct.
    const talusGeo = createFracturedRockGeometry(13, 0.55);
    talusGeo.scale(1, 0.74, 1);
    talusGeo.computeVertexNormals();
    // Larger outcrops need a finer shell or their facets read as low-poly.
    const outcropGeo = createHashimaStratifiedOutcropGeometry(19);
    const buttressGeo = createHashimaStratifiedOutcropGeometry(41);
    // The bedrock shader expects a rockFacies attribute: damp, sparsely
    // vegetated talus below, exposed strata in the outcrop belts above.
    const applyFacies = (geo: THREE.BufferGeometry, base: number) => {
      const count = geo.getAttribute("position").count;
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        arr[i * 3] = base;
        arr[i * 3 + 1] = 0.12;
        arr[i * 3 + 2] = base * 0.3;
      }
      geo.setAttribute("rockFacies", new THREE.BufferAttribute(arr, 3));
    };
    applyFacies(talusGeo, 0.34);
    applyFacies(outcropGeo, 0.4);
    applyFacies(buttressGeo, 0.48);

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    return {
      coreGeo,
      boxGeo,
      talusGeo,
      outcropGeo,
      buttressGeo,
      talusMats,
      outcropMats,
      exposedButtressMats,
      bedrockMat,
      ishigakiMat,
      retainingConcMat,
      ishigakiMats,
      concreteMats,
    };
  }, []);

  useEffect(
    () => () => {
      data.coreGeo.dispose();
      data.boxGeo.dispose();
      data.talusGeo.dispose();
      data.outcropGeo.dispose();
      data.buttressGeo.dispose();
      data.bedrockMat.dispose();
      data.ishigakiMat.dispose();
      data.retainingConcMat.dispose();
    },
    [data],
  );

  return (
    <group name="hashima-original-rock-spine">
      {/* Continuous weathered bedrock core */}
      <mesh
        name="hashima-bedrock-core"
        geometry={data.coreGeo}
        material={data.bedrockMat}
        castShadow
        receiveShadow
      />
      {/* Fractured talus apron at the toe of the flanks */}
      <InstancedLayer
        name="hashima-talus-apron"
        geometry={data.talusGeo}
        material={data.bedrockMat}
        matrices={data.talusMats}
        castShadow={false}
      />
      {/* Protruding outcrop belts on the steep faces */}
      <InstancedLayer
        name="hashima-rock-outcrop-belts"
        geometry={data.outcropGeo}
        material={data.bedrockMat}
        matrices={data.outcropMats}
      />
      {/* Sparse large stratified crags, seeded only on inaccessible steep rock faces */}
      <InstancedLayer
        name="hashima-exposed-stratified-cliff-buttresses"
        geometry={data.buttressGeo}
        material={data.bedrockMat}
        matrices={data.exposedButtressMats}
      />
      {/* Localized Meiji Amakawa stone ishigaki retaining walls */}
      <InstancedLayer
        name="hashima-ishigaki-walls"
        geometry={data.boxGeo}
        material={data.ishigakiMat}
        matrices={data.ishigakiMats}
      />
      {/* Localized hillside concrete retaining buttresses & weathered coping */}
      <InstancedLayer
        name="hashima-retaining-concrete"
        geometry={data.boxGeo}
        material={data.retainingConcMat}
        matrices={data.concreteMats}
      />
    </group>
  );
}
