import * as THREE from "three";

/**
 * Shared deterministic mineral/grime atlas. This is **not** a light map: all
 * changes remain in the surface BRDF, so shadows, exposure and shared colour
 * grading still work. World-space triplanar projection avoids stretching the
 * same UV tile across every instanced 5m box and every curved roof slope.
 *
 * One 256x256 RGBA8 texture is shared by the entire case and disposed on exit.
 */
export function createCanfrancSurfaceAtlas(): THREE.DataTexture {
  const size = 256;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 0x0ca6f2ac;
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const hash = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ 0x5f3759df;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const value = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const a = x - xi, b = y - yi;
    const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    const m0 = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
    const m1 = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
    return m0 * (1 - v) + m1 * v;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = (y * size + x) * 4;
    const macro = value(x / 39, y / 43);
    const meso = value(x / 9.3 + 17.8, y / 11.7 - 9.1);
    const grains = value(x / 2.8 + 3.9, y / 3.2 + 19.5);
    // Independent channels: aggregate/mineral, salt/mildew, microsurface.
    bytes[p] = Math.round(255 * (macro * .48 + meso * .30 + grains * .22));
    bytes[p + 1] = Math.round(255 * (.63 * value(x / 23 + 11, y / 17 - 4) + .37 * meso));
    bytes[p + 2] = Math.round(255 * (.52 * grains + .24 * meso + .24 * random()));
    bytes[p + 3] = 255;
  }
  const atlas = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}

export type CanfrancSurface = "masonry" | "foundation" | "cutstone" | "slate" | "zinc" | "platform" | "soil" | "asphalt" | "plaster" | "terrazzo" | "timber";

/** PBR-preserving, static shader injection; no per-frame uniforms or allocation. */
export function applyCanfrancSurfaceWeathering(
  material: THREE.MeshStandardMaterial,
  atlas: THREE.Texture,
  surface: CanfrancSurface,
) {
  const sample = `
    vec3 canSurfNormal = pow(abs(normalize(canSurfWN)), vec3(3.0));
    canSurfNormal /= max(dot(canSurfNormal, vec3(1.0)), 0.0001);
    // Oblique world-space projections break the visible cube-per-object repeat.
    vec3 canTxy = texture2D(canfrancAtlas, canSurfWP.xy * 0.17 + canSurfWP.z * 0.013).rgb;
    vec3 canTyz = texture2D(canfrancAtlas, canSurfWP.yz * 0.17 + canSurfWP.x * 0.017).rgb;
    vec3 canTxz = texture2D(canfrancAtlas, canSurfWP.xz * 0.17 + canSurfWP.y * 0.011).rgb;
    vec3 canTex = canTyz * canSurfNormal.x + canTxz * canSurfNormal.y + canTxy * canSurfNormal.z;
    float canMineral = canTex.r - 0.5;
    float canWeather = canTex.g;
    float canMicroRough = canTex.b - 0.5;
  `;
  const treatments: Record<CanfrancSurface, string> = {
    masonry: `
      float mortar = 1.0 - smoothstep(0.010, 0.031, abs(fract(canSurfWP.y / 0.71) - 0.5));
      float offsetCourse = floor(canSurfWP.y / 0.71) * 0.5;
      float stoneEnd = 1.0 - smoothstep(0.008, 0.024, abs(fract(canSurfWP.z / 1.48 + offsetCourse) - 0.5));
      float joint = clamp(mortar + stoneEnd * (0.10 + mortar * 0.9), 0.0, 1.0);
      float salt = (1.0 - smoothstep(0.45, 2.8, canSurfWP.y)) * smoothstep(0.38, 0.75, canWeather);
      float soiling = smoothstep(0.54, 0.81, canWeather) * 0.13;
      // Diffuse runoff below exposed ledges makes the masonry feel built and
      // weathered; joints are deliberately restrained so the whole wall does
      // not read as a tiled procedural grid in the distance.
      float wash = smoothstep(0.48,0.87,canTex.g*0.65+canTex.b*0.35)
        * (1.0-smoothstep(0.3,2.2,mod(canSurfWP.y+0.71,5.62)));
      diffuseColor.rgb *= 0.94 + canMineral * 0.20 - soiling - joint * 0.07 - salt * 0.10 - wash * 0.055;
    `,
    foundation: `
      float sediment = smoothstep(0.35, 0.77, canWeather);
      float damp = 1.0 - smoothstep(0.1, 1.75, canSurfWP.y);
      diffuseColor.rgb *= 0.85 + canMineral * 0.20 - sediment * 0.11 - damp * 0.14;
    `,
    cutstone: `
      float deposit = smoothstep(0.60, 0.86, canWeather);
      diffuseColor.rgb *= 0.99 + canMineral * 0.16 - deposit * 0.10;
    `,
    slate: `
      float slateCourse = 1.0 - smoothstep(0.006,0.026,abs(fract(canSurfWP.x / 0.34)-0.5));
      float slateLap = 1.0 - smoothstep(0.006,0.023,abs(fract(canSurfWP.z / 0.62 + mod(floor(canSurfWP.x / 0.34),2.0)*0.5)-0.5));
      float oxidation = smoothstep(0.59,0.86,canWeather);
      diffuseColor.rgb *= 0.94 + canMineral * 0.21 - 0.10 * slateCourse - 0.07 * slateLap - oxidation * 0.12;
    `,
    zinc: `
      float runoff = pow(max(0.0, canWeather - 0.42), 1.8);
      float seams = 1.0 - smoothstep(0.003,0.013,abs(fract(canSurfWP.z / 1.35)-0.5));
      diffuseColor.rgb *= 0.96 + canMineral * 0.14 - runoff * 0.23 - seams * 0.09;
    `,
    plaster: `
      float wash = smoothstep(0.56, 0.84, canWeather);
      float age = smoothstep(0.63, 0.90, canTex.b);
      diffuseColor.rgb *= 0.95 + canMineral * 0.19 - wash * 0.16 - age * 0.065;
    `,
    terrazzo: `
      // Human-scale mineral floor tiles, with irregular grout and abrasion.
      // No oversized 1m checkerboard grids or razor-straight black outlines.
      float stagger = mod(floor(canSurfWP.z / 0.44),2.0)*0.5;
      float mortar = 1.0 - smoothstep(0.008,0.028,abs(fract(canSurfWP.z / 0.44)-0.5));
      float grout = 1.0 - smoothstep(0.008,0.028,abs(fract(canSurfWP.x / 0.44 + stagger)-0.5));
      float abrasion = smoothstep(0.39,0.79,canWeather);
      diffuseColor.rgb *= 0.96 + canMineral * 0.16 - clamp(mortar+grout,0.0,1.0)*0.052 - abrasion*0.035;
    `,
    timber: `
      float grain = sin(canSurfWP.z * 18.0 + canTex.r * 2.9 + canSurfWP.y * 0.3);
      float age = smoothstep(0.54,0.83,canWeather);
      diffuseColor.rgb *= 0.90 + grain * 0.025 + canMineral * 0.20 - age * 0.10;
    `,
    soil: `
      float grit = smoothstep(0.50, 0.90, canWeather);
      diffuseColor.rgb *= 0.90 + canMineral * 0.32 - grit * 0.08;
    `,
    asphalt: `
      float patches = smoothstep(0.49,0.87,canWeather);
      float cracks = 1.0-smoothstep(0.002,0.012,abs(fract(canSurfWP.z / 9.3 + canWeather * 0.11)-0.5));
      diffuseColor.rgb *= 0.90 + canMineral * 0.20 - patches * 0.10 - cracks * 0.06;
    `,
    platform: `
      float row = floor(canSurfWP.z / 0.83) * 0.5;
      float longJoint = 1.0-smoothstep(0.010,0.027,abs(fract(canSurfWP.x / 0.9 + row)-0.5));
      float crossJoint = 1.0-smoothstep(0.011,0.034,abs(fract(canSurfWP.z / 0.83)-0.5));
      float joint = clamp(longJoint+crossJoint,0.0,1.0);
      float grime = smoothstep(0.56,0.88,canWeather);
      diffuseColor.rgb *= 0.89 + canMineral * 0.28 - joint * 0.13 - grime * 0.14;
    `,
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.canfrancAtlas = { value: atlas };
    shader.vertexShader = `varying vec3 canSurfWP; varying vec3 canSurfWN;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 canLocalPosition = vec4(transformed,1.0);
      vec3 canLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        canLocalPosition = instanceMatrix * canLocalPosition;
        canLocalNormal = mat3(instanceMatrix) * canLocalNormal;
      #endif
      canSurfWP = (modelMatrix * canLocalPosition).xyz;
      canSurfWN = normalize(mat3(modelMatrix) * canLocalNormal);
    `);
    shader.fragmentShader = `uniform sampler2D canfrancAtlas; varying vec3 canSurfWP; varying vec3 canSurfWN;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${sample}\n${treatments[surface]}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + canMicroRough * ${surface === "slate" ? "0.12" : "0.09"}, 0.15, 1.0);
    `);
  };
  material.customProgramCacheKey = () => `canfranc-world-pbr-${surface}-v7`;
}
