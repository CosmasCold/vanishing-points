import * as THREE from "three";

export interface HashimaMaterialSet {
  concrete: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  seawall: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  interior: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  whiteConcrete: THREE.MeshStandardMaterial;
  verdigris: THREE.MeshStandardMaterial;
  rubble: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  chalkboard: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const GLSL_NOISE = `
float hHash21(vec2 p){
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}
float hNoise2(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hHash21(i), hHash21(i + vec2(1.0, 0.0)), f.x),
    mix(hHash21(i + vec2(0.0, 1.0)), hHash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float hFbm(vec2 p){
  return hNoise2(p) * 0.55 + hNoise2(p * 2.13 + vec2(7.3, 4.1)) * 0.30 + hNoise2(p * 4.51 + vec2(13.1, 9.7)) * 0.15;
}
`;

function attachWorldShader(
  material: THREE.MeshStandardMaterial,
  cacheKey: string,
  colorSnippet: string,
  roughnessSnippet?: string,
  normalStrength = 0,
) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 hWorldPos;\nvarying vec3 hWorldNorm;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec4 hWp = vec4(transformed, 1.0);
      vec3 hWn = objectNormal;
      #ifdef USE_INSTANCING
        hWp = instanceMatrix * hWp;
        hWn = mat3(instanceMatrix) * hWn;
      #endif
      hWp = modelMatrix * hWp;
      hWorldPos = hWp.xyz;
      hWorldNorm = normalize(mat3(modelMatrix) * hWn);`,
    );
    shader.fragmentShader =
      "varying vec3 hWorldPos;\nvarying vec3 hWorldNorm;\n" +
      GLSL_NOISE +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>\n${colorSnippet}`,
    );
    if (roughnessSnippet) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>\n${roughnessSnippet}`,
      );
    }
    if (normalStrength > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        // World-space aggregate: scale remains constant across every instanced
        // wall, long slab and rotated corner, independent of box UVs.
        vec3 hBlend = pow(abs(normalize(hWorldNorm)), vec3(4.0));
        hBlend /= max(dot(hBlend, vec3(1.0)), 0.0001);
        float hAggregate = dot(vec3(
          hNoise2(hWorldPos.yz * 5.2),
          hNoise2(hWorldPos.xz * 5.2),
          hNoise2(hWorldPos.xy * 5.2)), hBlend);
        vec3 hDpX = dFdx(-vViewPosition);
        vec3 hDpY = dFdy(-vViewPosition);
        vec3 hRx = cross(hDpY, normal);
        vec3 hRy = cross(normal, hDpX);
        float hDet = dot(hDpX, hRx);
        if (abs(hDet) > 1e-10) {
          vec3 hGradient = sign(hDet) * (dFdx(hAggregate) * hRx + dFdy(hAggregate) * hRy);
          normal = normalize(abs(hDet) * normal - ${normalStrength.toFixed(4)} * hGradient);
        }`,
      );
    }
  };
  material.customProgramCacheKey = () => cacheKey;
}

export function createHashimaMaterials(): HashimaMaterialSet {
  // 1. Weathered poured reinforced concrete (organic FBM weathering, formwork lifts on walls only)
  const concrete = new THREE.MeshStandardMaterial({
    color: "#9a9b92",
    roughness: 0.92,
    metalness: 0.03,
  });
  attachWorldShader(
    concrete,
    "hashima-concrete-world-v8",
    `
    float isWall = 1.0 - smoothstep(0.45, 0.78, abs(hWorldNorm.y));
    float hRun = (abs(hWorldNorm.x) > abs(hWorldNorm.z)) ? hWorldPos.z : hWorldPos.x;
    vec2 wUv = isWall > 0.5 ? vec2(hRun, hWorldPos.y) : hWorldPos.xz;
    float liftSeam = mix(1.0, smoothstep(0.018, 0.058, abs(fract(hWorldPos.y / 1.15) - 0.5)), isWall);
    float joint = mix(1.0, smoothstep(0.014, 0.046, abs(fract(hRun / 3.4) - 0.5)), isWall);
    // Subtle cast-concrete tie-rod holes along wall formwork lifts
    vec2 tieCell = fract(vec2(hRun / 1.13, hWorldPos.y / 1.15)) - 0.5;
    float tieHole = isWall * (1.0 - smoothstep(0.022, 0.055, length(tieCell)));
    float macro = 0.82 + 0.30 * hFbm(wUv * 0.14);
    float fine = 0.89 + 0.20 * hNoise2(wUv * 1.15);
    float streak = isWall * pow(hNoise2(vec2(hRun * 1.6, hWorldPos.y * 0.18)), 2.8);
    float rustBleed = isWall * smoothstep(0.71, 0.89, hFbm(vec2(hRun * 0.45, hWorldPos.y * 0.22) + vec2(4.2, 1.7)));
    float damp = 1.0 - smoothstep(4.0, 8.0, hWorldPos.y);
    float grime = (1.0 - liftSeam) * 0.14 + (1.0 - joint) * 0.06 + tieHole * 0.24;
    diffuseColor.rgb *= macro * fine * (1.0 - grime) * (1.0 - streak * 0.25) * (1.0 - damp * 0.28);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.26, 0.17), rustBleed * 0.30);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.60, 0.68, 0.52), damp * 0.28);
    `,
    `roughnessFactor = clamp(roughnessFactor - damp * 0.26, 0.40, 0.98);`,
    0.011,
  );

  // 2. Salt-stained weathered plaster/mortar render (organic FBM peeling, ZERO diagonal waves!)
  const plaster = new THREE.MeshStandardMaterial({
    color: "#adaea2",
    roughness: 0.89,
    metalness: 0.02,
  });
  attachWorldShader(
    plaster,
    "hashima-plaster-world-v7",
    `
    float isWall = 1.0 - smoothstep(0.45, 0.78, abs(hWorldNorm.y));
    float pRun = (abs(hWorldNorm.x) > abs(hWorldNorm.z)) ? hWorldPos.z : hWorldPos.x;
    vec2 pUv = isWall > 0.5 ? vec2(pRun, hWorldPos.y) : hWorldPos.xz;
    float spall = smoothstep(0.56, 0.76, hFbm(pUv * 0.22));
    float rain = isWall * pow(hNoise2(vec2(pRun * 1.9, hWorldPos.y * 0.14)), 3.2);
    float band = mix(1.0, smoothstep(0.02, 0.08, abs(fract(hWorldPos.y / 3.15) - 0.5)), isWall);
    float damp = 1.0 - smoothstep(4.0, 6.8, hWorldPos.y);
    float salt = smoothstep(0.66, 0.86, hFbm(pUv * 0.35 + vec2(9.1, 2.3)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.54, 0.55, 0.50), spall * 0.34);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.79, 0.75), salt * 0.16);
    diffuseColor.rgb *= (0.91 + 0.09 * band) * (1.0 - rain * 0.24) * (1.0 - damp * 0.20);
    `,
    undefined,
    0.008,
  );

  // 3. Meiji/Taisho running-bond weathered coal-mine brick
  const brick = new THREE.MeshStandardMaterial({
    color: "#7e4d3a",
    roughness: 0.93,
    metalness: 0.03,
  });
  attachWorldShader(
    brick,
    "hashima-brick-v6",
    `
    float bRun = (abs(hWorldNorm.x) > abs(hWorldNorm.z)) ? hWorldPos.z : hWorldPos.x;
    float row = floor(hWorldPos.y / 0.11);
    float col = floor((bRun + mod(row, 2.0) * 0.13) / 0.26);
    float fy = fract(hWorldPos.y / 0.11);
    float fx = fract((bRun + mod(row, 2.0) * 0.13) / 0.26);
    float mortar = smoothstep(0.0, 0.12, fy) * smoothstep(0.0, 0.08, fx) * smoothstep(0.0, 0.12, 1.0 - fy) * smoothstep(0.0, 0.08, 1.0 - fx);
    float brickTone = hHash21(vec2(row, col));
    float soot = 0.72 + 0.30 * hFbm(vec2(bRun * 0.25, hWorldPos.y * 0.25));
    float damp = 1.0 - smoothstep(4.0, 6.2, hWorldPos.y);
    vec3 bCol = mix(vec3(0.42, 0.22, 0.15), vec3(0.60, 0.34, 0.24), brickTone);
    vec3 mCol = vec3(0.55, 0.54, 0.48);
    diffuseColor.rgb = mix(mCol, bCol, mortar) * soot * (1.0 - damp * 0.26);
    `,
  );

  // 4. Marine seawall (cast concrete & Amakawa masonry, expansion joints, dark wet intertidal algae)
  const seawall = new THREE.MeshStandardMaterial({
    color: "#85887e",
    roughness: 0.91,
    metalness: 0.04,
  });
  attachWorldShader(
    seawall,
    "hashima-seawall-world-v8",
    `
    float sRun = (abs(hWorldNorm.x) > abs(hWorldNorm.z)) ? hWorldPos.z : hWorldPos.x;
    float expJoint = smoothstep(0.014, 0.05, abs(fract(sRun / 4.2) - 0.5));
    float stoneCourse = smoothstep(0.02, 0.07, abs(fract(hWorldPos.y / 0.65) - 0.5));
    float splashNoise = hFbm(vec2(sRun * 0.28, hWorldPos.y * 0.35));
    float tideWet = 1.0 - smoothstep(0.4, 4.6 + splashNoise * 1.4, hWorldPos.y);
    float algae = (1.0 - smoothstep(0.0, 3.2, hWorldPos.y)) * (0.45 + 0.55 * hNoise2(vec2(sRun * 0.6, hWorldPos.y * 0.8)));
    float saltRim = smoothstep(3.2, 4.5, hWorldPos.y) * (1.0 - smoothstep(4.8, 7.2, hWorldPos.y)) * hFbm(vec2(sRun * 0.4, hWorldPos.y));
    float streak = pow(hNoise2(vec2(sRun * 1.4, hWorldPos.y * 0.2)), 3.0);
    diffuseColor.rgb *= (0.85 + 0.15 * expJoint) * (0.93 + 0.07 * stoneCourse) * (1.0 - streak * 0.22);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.20, 0.13), algae * 0.72);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.75, 0.70), saltRim * 0.26);
    diffuseColor.rgb *= 1.0 - tideWet * 0.44;
    `,
    `roughnessFactor = clamp(roughnessFactor - tideWet * 0.62, 0.20, 0.98);`,
    0.014,
  );

  // 5. Corroded coastal steel (organic FBM rust pitting, ZERO checkerboard spots!)
  const rust = new THREE.MeshStandardMaterial({
    color: "#6b412c",
    roughness: 0.76,
    metalness: 0.58,
  });
  attachWorldShader(
    rust,
    "hashima-rust-v6",
    `
    float flake = hFbm(hWorldPos.xz * 0.65 + vec2(hWorldPos.y * 0.8, hWorldPos.y * 0.4));
    diffuseColor.rgb = mix(vec3(0.26, 0.17, 0.13), vec3(0.55, 0.28, 0.16), flake);
    `,
  );

  const darkIron = new THREE.MeshStandardMaterial({
    color: "#363836",
    roughness: 0.68,
    metalness: 0.52,
  });

  const interior = new THREE.MeshStandardMaterial({
    color: "#2c302e",
    roughness: 0.97,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachWorldShader(
    interior,
    "hashima-interior-v6",
    `
    float roomShade = 0.78 + 0.26 * hNoise2(hWorldPos.xz * 0.35 + hWorldPos.y * 0.25);
    diffuseColor.rgb *= roomShade;
    `,
  );

  const wood = new THREE.MeshStandardMaterial({
    color: "#6b5c4b",
    roughness: 0.92,
    metalness: 0.02,
  });
  attachWorldShader(
    wood,
    "hashima-weathered-wood-world-v1",
    `
    vec2 timberUV = abs(hWorldNorm.y) > 0.65 ? hWorldPos.xz : vec2(hWorldPos.x + hWorldPos.z * 0.27, hWorldPos.y);
    float grain = hNoise2(vec2(timberUV.x * 11.0, timberUV.y * 0.34));
    float greyed = hFbm(timberUV * 0.11);
    float damp = 1.0 - smoothstep(4.0, 8.0, hWorldPos.y);
    diffuseColor.rgb *= 0.70 + grain * 0.18 + greyed * 0.20;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68,0.72,0.70), 0.28 + damp * 0.24);
    `,
    undefined,
    0.005,
  );

  const glass = new THREE.MeshStandardMaterial({
    color: "#526a72",
    roughness: 0.16,
    metalness: 0.34,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const whiteConcrete = new THREE.MeshStandardMaterial({
    color: "#c5c9c1",
    roughness: 0.86,
    metalness: 0.02,
  });
  attachWorldShader(
    whiteConcrete,
    "hashima-white-concrete-world-v7",
    `
    float streak = pow(hNoise2(vec2((hWorldPos.x + hWorldPos.z) * 2.2, hWorldPos.y * 0.22)), 3.2);
    float baseMoss = 1.0 - smoothstep(26.0, 29.0, hWorldPos.y);
    diffuseColor.rgb *= (1.0 - streak * 0.18);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.48, 0.40), baseMoss * 0.32);
    `,
    undefined,
    0.008,
  );

  const verdigris = new THREE.MeshStandardMaterial({
    color: "#4d6d60",
    roughness: 0.56,
    metalness: 0.42,
  });

  const rubble = new THREE.MeshStandardMaterial({
    color: "#73756c",
    roughness: 0.96,
    metalness: 0.02,
  });
  attachWorldShader(
    rubble,
    "hashima-fractured-concrete-world-v1",
    `
    vec3 aggregateAxis = pow(abs(normalize(hWorldNorm)), vec3(3.0));
    aggregateAxis /= max(dot(aggregateAxis, vec3(1.0)),0.0001);
    float aggregate = dot(vec3(hNoise2(hWorldPos.yz*9.0),hNoise2(hWorldPos.xz*9.0),hNoise2(hWorldPos.xy*9.0)),aggregateAxis);
    float dust = hFbm(hWorldPos.xz * 0.27 + hWorldPos.y * 0.04);
    diffuseColor.rgb *= 0.74 + aggregate * 0.24 + dust * 0.16;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.24,0.20), smoothstep(0.61,0.80,dust)*0.18);
    `,
    undefined,
    0.016,
  );

  // Aged Showa Japanese ceramic kitchen/washroom tile (procedural grout grid + damp grime)
  const tile = new THREE.MeshStandardMaterial({
    color: "#a7b1aa",
    roughness: 0.42,
    metalness: 0.08,
  });
  attachWorldShader(
    tile,
    "hashima-tile-v6",
    `
    float tRun = (abs(hWorldNorm.x) > abs(hWorldNorm.z)) ? hWorldPos.z : hWorldPos.x;
    float gx = smoothstep(0.03, 0.08, abs(fract(tRun / 0.14) - 0.5));
    float gy = smoothstep(0.03, 0.08, abs(fract(hWorldPos.y / 0.14) - 0.5));
    float grime = 0.72 + 0.30 * hFbm(vec2(tRun * 1.4, hWorldPos.y * 1.4));
    diffuseColor.rgb = mix(vec3(0.32, 0.33, 0.30), diffuseColor.rgb * grime, gx * gy);
    `,
  );

  // School 70 matte dark slate-green chalkboard with subtle chalk dust smudges
  const chalkboard = new THREE.MeshStandardMaterial({
    color: "#22312a",
    roughness: 0.88,
    metalness: 0.02,
  });
  attachWorldShader(
    chalkboard,
    "hashima-chalkboard-v6",
    `
    float dust = smoothstep(0.45, 0.82, hFbm(vec2(hWorldPos.x * 1.2, hWorldPos.y * 1.4)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.46, 0.43), dust * 0.28);
    `,
  );

  const all = [
    concrete,
    plaster,
    brick,
    seawall,
    rust,
    darkIron,
    interior,
    wood,
    glass,
    whiteConcrete,
    verdigris,
    rubble,
    tile,
    chalkboard,
  ];

  return {
    concrete,
    plaster,
    brick,
    seawall,
    rust,
    darkIron,
    interior,
    wood,
    glass,
    whiteConcrete,
    verdigris,
    rubble,
    tile,
    chalkboard,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}
