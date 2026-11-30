import * as THREE from "three";

/**
 * VANISHING POINTS - MASTER ENVIRONMENT REALISM SHADER UTILITIES
 * 
 * Physically plausible, material-specific aging shaders for:
 * 1. Directional upward dust accumulation (Repository & Records Room)
 * 2. Desk forearm wear, tea rings, and paper inspection marks (Carrel 7-B)
 * 3. Differential brass oxidation (polished contact vs olive-green patina)
 * 4. Corridor baseboard & wainscoting horizontal cart/shoe scuffs
 * 5. Low-rack ground grime accumulation
 * 6. Ceiling fixture soot halos
 */

const COMMON_VARYINGS_HEADER = `
#include <common>
#ifndef AGING_VARYINGS_DECLARED
#define AGING_VARYINGS_DECLARED
varying vec3 vAgingWorldPosition;
varying vec3 vAgingWorldNormal;
#endif
`;

const VERTEX_WORLD_CALCULATION = `
#include <worldpos_vertex>
vAgingWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_NORMAL
vAgingWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
#else
vAgingWorldNormal = vec3(0.0, 1.0, 0.0);
#endif
`;

function getBaseMaterialKey(material: THREE.Material): string {
  if (
    Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey") &&
    typeof material.customProgramCacheKey === "function"
  ) {
    try {
      return material.customProgramCacheKey.call(material);
    } catch {
      return material.name || "";
    }
  }
  return material.name || "";
}

/**
 * 1. Directional Dust Shader
 * Accumulates fine paper dust (#9E9586) on upward-facing surfaces (worldNormal.y > 0.65).
 * Increases surface roughness and reduces intact specular reflection.
 */
export function applyDirectionalDust(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  options: {
    intensity?: number;
    color?: string;
    roughnessTarget?: number;
    contactFadeHeight?: number;
    keySuffix?: string;
  } = {}
) {
  const intensity = options.intensity ?? 0.52;
  const dustColorHex = options.color ?? "#9e9586";
  const dustRgb = new THREE.Color(dustColorHex);
  const roughnessTarget = options.roughnessTarget ?? 0.92;
  const keySuffix = options.keySuffix ?? "v1";

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    // Inject varyings into vertex shader
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    // Inject dust calculation into fragment shader
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      float hashAging(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      `
    );

    // In roughnesmap_fragment or before lights
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        vec3 wNorm = normalize(vAgingWorldNormal);
        float upDot = clamp(dot(wNorm, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
        float dustBase = smoothstep(0.65, 0.98, upDot);
        
        // Micro-variation in dust density (settling pockets)
        float microNoise = hashAging(floor(vAgingWorldPosition.xz * 120.0));
        float dustMask = dustBase * (0.82 + 0.18 * microNoise) * ${intensity.toFixed(3)};
        
        vec3 dustCol = vec3(${dustRgb.r.toFixed(3)}, ${dustRgb.g.toFixed(3)}, ${dustRgb.b.toFixed(3)});
        diffuseColor.rgb = mix(diffuseColor.rgb, dustCol, dustMask * 0.72);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        vec3 wNorm = normalize(vAgingWorldNormal);
        float upDot = clamp(dot(wNorm, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
        float dustMask = smoothstep(0.65, 0.98, upDot) * ${intensity.toFixed(3)};
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, ${roughnessTarget.toFixed(2)}), dustMask * 0.85);
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-aging-dust-${keySuffix}`;
  material.needsUpdate = true;
}

/**
 * 2. Desk Aging Shader (Carrel 7-B)
 * Implements:
 * - Subtle 30-40cm wide forearm friction wear band along front bullnose edge (lighter, worn varnish, higher roughness)
 * - Concentric water / tea rings near the inspection area beneath banker's lamp
 * - Fine handling scratches and ink marks
 */
export function applyDeskAging(
  material: THREE.MeshPhysicalMaterial,
  options: {
    wearBandXMin?: number;
    wearBandXMax?: number;
    frontZ?: number;
    teaRingCenter?: [number, number];
  } = {}
) {
  const xMin = options.wearBandXMin ?? -0.65;
  const xMax = options.wearBandXMax ?? 0.65;
  const frontZ = options.frontZ ?? 0.46;
  const teaCenter = options.teaRingCenter ?? [-0.22, 0.12];

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      float hashDesk(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        vec3 wNorm = normalize(vAgingWorldNormal);
        // Only affect top, roughly horizontal surfaces
        float isTopSurface = smoothstep(0.70, 0.95, wNorm.y);

        // 1. Forearm Contact Wear Band along the front bullnose edge
        float inXSpan = smoothstep(${xMin.toFixed(2)} - 0.12, ${xMin.toFixed(2)} + 0.08, vAgingWorldPosition.x) * 
                        (1.0 - smoothstep(${xMax.toFixed(2)} - 0.08, ${xMax.toFixed(2)} + 0.12, vAgingWorldPosition.x));
        float distToFront = abs(vAgingWorldPosition.z - ${frontZ.toFixed(2)});
        float wearBand = isTopSurface * inXSpan * smoothstep(0.24, 0.04, distToFront);

        // Worn varnish reveals slightly lighter, warmer raw wood core
        vec3 rawWoodTone = diffuseColor.rgb * vec3(1.18, 1.12, 1.02);
        diffuseColor.rgb = mix(diffuseColor.rgb, rawWoodTone, wearBand * 0.42);

        // 2. Subtle Water / Tea Ring near inspection area
        vec2 teaCenter = vec2(${teaCenter[0].toFixed(2)}, ${teaCenter[1].toFixed(2)});
        float ringDist = length(vAgingWorldPosition.xz - teaCenter);
        // Outer ring: radius 0.042m (4.2cm mug), width 2mm
        float outerRing = smoothstep(0.0035, 0.0005, abs(ringDist - 0.042));
        // Inner faint shadow pool
        float innerPuddle = smoothstep(0.042, 0.038, ringDist) * 0.15;
        // Secondary overlapping ring (previous day)
        float secondRing = smoothstep(0.0030, 0.0005, abs(length(vAgingWorldPosition.xz - (teaCenter + vec2(0.022, -0.015))) - 0.042)) * 0.55;
        
        float stainMask = isTopSurface * clamp(outerRing * 0.65 + innerPuddle + secondRing * 0.45, 0.0, 1.0);
        // Tea / water tannin darkening
        vec3 tanninColor = diffuseColor.rgb * vec3(0.68, 0.58, 0.48);
        diffuseColor.rgb = mix(diffuseColor.rgb, tanninColor, stainMask * 0.55);

        // 3. Sparse fine ink scratches & handling scuffs
        vec2 deskGrid = vAgingWorldPosition.xz * 80.0;
        float scratchHash = hashDesk(floor(deskGrid));
        float isScratch = step(0.985, scratchHash) * smoothstep(0.1, 0.0, abs(fract(deskGrid.x + deskGrid.y * 0.4) - 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35, isScratch * isTopSurface * 0.45);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        vec3 wNorm = normalize(vAgingWorldNormal);
        float isTopSurface = smoothstep(0.70, 0.95, wNorm.y);
        
        // Forearm wear band: intact shiny varnish (roughness ~0.32) worn to matte finish (roughness ~0.48)
        float inXSpan = smoothstep(${xMin.toFixed(2)} - 0.12, ${xMin.toFixed(2)} + 0.08, vAgingWorldPosition.x) * 
                        (1.0 - smoothstep(${xMax.toFixed(2)} - 0.08, ${xMax.toFixed(2)} + 0.12, vAgingWorldPosition.x));
        float distToFront = abs(vAgingWorldPosition.z - ${frontZ.toFixed(2)});
        float wearBand = isTopSurface * inXSpan * smoothstep(0.24, 0.04, distToFront);
        roughnessFactor = mix(roughnessFactor, 0.48, wearBand * 0.75);

        // Clearcoat dulling in forearm wear zone
        #ifdef USE_CLEARCOAT
        clearcoat = mix(clearcoat, 0.06, wearBand * 0.85);
        clearcoatRoughness = mix(clearcoatRoughness, 0.55, wearBand * 0.80);
        #endif
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-desk-friction-tea-aging-v1`;
  material.needsUpdate = true;
}

/**
 * 3. Differential Brass Oxidation Shader
 * Touch points maintain warm polished golden sheen (~0.22 roughness, 0.90 metalness).
 * Recessed crevices, seams, and perimeter edges develop olive-brown/green patina (~0.85 roughness, 0.25 metalness).
 */
export function applyBrassPatina(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  options: {
    polishedColor?: string;
    patinaColor?: string;
    creviceStrength?: number;
    keySuffix?: string;
  } = {}
) {
  const polishedHex = options.polishedColor ?? "#d8b248";
  const patinaHex = options.patinaColor ?? "#3a3e26";
  const polishedRgb = new THREE.Color(polishedHex);
  const patinaRgb = new THREE.Color(patinaHex);
  const creviceStrength = options.creviceStrength ?? 1.8;
  const keySuffix = options.keySuffix ?? "v1";

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        // Geometric crevice / curvature estimate using screen-space normal derivatives
        vec3 dNx = dFdx(vAgingWorldNormal);
        vec3 dNy = dFdy(vAgingWorldNormal);
        float curvature = length(dNx) + length(dNy);
        float crevicePatina = clamp(curvature * ${creviceStrength.toFixed(2)}, 0.0, 1.0);
        
        vec3 polishedCol = vec3(${polishedRgb.r.toFixed(3)}, ${polishedRgb.g.toFixed(3)}, ${polishedRgb.b.toFixed(3)});
        vec3 patinaCol = vec3(${patinaRgb.r.toFixed(3)}, ${patinaRgb.g.toFixed(3)}, ${patinaRgb.b.toFixed(3)});
        
        // Base tone is polished brass, edges/crevices transition to oxidized olive patina
        diffuseColor.rgb = mix(polishedCol, patinaCol, crevicePatina * 0.88);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        vec3 dNx = dFdx(vAgingWorldNormal);
        vec3 dNy = dFdy(vAgingWorldNormal);
        float curvature = length(dNx) + length(dNy);
        float crevicePatina = clamp(curvature * ${creviceStrength.toFixed(2)}, 0.0, 1.0);
        
        // Polished brass: 0.22; Patina: 0.85
        roughnessFactor = mix(0.22, 0.85, crevicePatina * 0.90);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
      {
        vec3 dNx = dFdx(vAgingWorldNormal);
        vec3 dNy = dFdy(vAgingWorldNormal);
        float curvature = length(dNx) + length(dNy);
        float crevicePatina = clamp(curvature * ${creviceStrength.toFixed(2)}, 0.0, 1.0);
        
        // Polished brass: 0.90; Oxidized patina: 0.25
        metalnessFactor = mix(0.90, 0.25, crevicePatina * 0.88);
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-brass-patina-${keySuffix}`;
  material.needsUpdate = true;
}

/**
 * 4. Corridor Baseboard & Wainscoting Scuffing Shader
 * Simulates horizontal shoe and cart contact scuffs 5cm to 18cm above the floor level.
 */
export function applyBaseboardScuffs(
  material: THREE.MeshStandardMaterial,
  options: {
    floorY?: number;
    scuffMinY?: number;
    scuffMaxY?: number;
    intensity?: number;
  } = {}
) {
  const floorY = options.floorY ?? 0.01;
  const minY = options.scuffMinY ?? 0.05;
  const maxY = options.scuffMaxY ?? 0.16;
  const intensity = options.intensity ?? 0.65;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      float hashScuff(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float relY = vAgingWorldPosition.y - ${floorY.toFixed(3)};
        // Band of shoe/cart scuffs between 5cm and 16cm
        float scuffZone = smoothstep(${minY.toFixed(3)} - 0.02, ${minY.toFixed(3)} + 0.02, relY) * 
                          (1.0 - smoothstep(${maxY.toFixed(3)} - 0.02, ${maxY.toFixed(3)} + 0.02, relY));

        if (scuffZone > 0.01) {
          // Horizontal streak hash along wall
          float uCoord = abs(vAgingWorldNormal.x) > 0.5 ? vAgingWorldPosition.z : vAgingWorldPosition.x;
          vec2 scuffGrid = vec2(uCoord * 14.0, relY * 90.0);
          float scuffPattern = hashScuff(floor(scuffGrid));
          // Fine horizontal scuff lines
          float horizontalStreak = smoothstep(0.82, 0.98, scuffPattern) * (0.65 + 0.35 * sin(uCoord * 65.0));
          
          float scuffDarkening = scuffZone * horizontalStreak * ${intensity.toFixed(3)};
          // Shoe rubber / cart edge dark grayish-brown transfer
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.48, 0.42), scuffDarkening);
        }
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-baseboard-scuffs-v1`;
  material.needsUpdate = true;
}

/**
 * 5. Low-Rack Ground Grime Shader (Records Room & Repository)
 * Darkens the bottom 15cm beneath inaccessible storage racks and shelving units.
 */
export function applyUnderRackGrime(
  material: THREE.MeshStandardMaterial,
  options: {
    floorY?: number;
    grimeHeight?: number;
    intensity?: number;
  } = {}
) {
  const floorY = options.floorY ?? 0.0;
  const grimeHeight = options.grimeHeight ?? 0.16;
  const intensity = options.intensity ?? 0.58;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float relY = vAgingWorldPosition.y - ${floorY.toFixed(3)};
        float groundGrime = smoothstep(${grimeHeight.toFixed(3)}, 0.01, relY) * ${intensity.toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.48, 0.44, 0.38), groundGrime);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        float relY = vAgingWorldPosition.y - ${floorY.toFixed(3)};
        float groundGrime = smoothstep(${grimeHeight.toFixed(3)}, 0.01, relY);
        roughnessFactor = mix(roughnessFactor, 0.96, groundGrime * 0.75);
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-underrack-grime-v1`;
  material.needsUpdate = true;
}

/**
 * 6. Ceiling Fixture Soot Halo Shader (Corridor Network)
 * Produces subtle, diffuse, irregular radial soot halos above incandescent lamps.
 */
export function applyCeilingSootHalos(
  material: THREE.MeshStandardMaterial,
  fixtureWorldPositions: [number, number][],
  intensity: number = 0.42
) {
  const count = fixtureWorldPositions.length;
  if (count === 0) return;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      COMMON_VARYINGS_HEADER
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      VERTEX_WORLD_CALCULATION
    );

    const positionsArray = fixtureWorldPositions
      .map(([x, z]) => `vec2(${x.toFixed(3)}, ${z.toFixed(3)})`)
      .join(", ");

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `${COMMON_VARYINGS_HEADER}
      const int FIXTURE_COUNT = ${count};
      const vec2 FIXTURE_POSITIONS[${count}] = vec2[${count}](${positionsArray});
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float totalSoot = 0.0;
        for (int i = 0; i < FIXTURE_COUNT; i++) {
          float dist = length(vAgingWorldPosition.xz - FIXTURE_POSITIONS[i]);
          // Radial halo fading from fixture mount out to 0.55m
          float halo = smoothstep(0.55, 0.08, dist) * (0.75 + 0.25 * sin(dist * 28.0));
          totalSoot += halo;
        }
        totalSoot = clamp(totalSoot * ${intensity.toFixed(3)}, 0.0, 0.65);
        // Carbon soot discoloration
        vec3 sootTint = vec3(0.24, 0.22, 0.19);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * sootTint, totalSoot);
      }
      `
    );
  };

  const prevKey = getBaseMaterialKey(material);
  material.customProgramCacheKey = () => `${prevKey}-ceiling-soot-halos-v1`;
  material.needsUpdate = true;
}

