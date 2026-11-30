import * as THREE from "three";

/**
 * Shared ground-contact treatment, extracted from the deposit logic that seats
 * Borovsko's bridge into its banks (components/case03/BorovskoEnvironment.tsx,
 * the `contactDirt` / `parapetFoot` / `depositTint` block).
 *
 * Borovsko computes contact darkening from genuine structural interfaces:
 * a vertical falloff from the contact plane multiplied by a noise field, then
 * tints the surface towards damp soil. That is the same rule here, generalised
 * to world-space height so it works on any static or instanced geometry without
 * decals, extra draw calls or per-object data.
 *
 * The darkening only applies above `groundY` (a band of `reach` metres): the
 * underground complex sits far below the datum and is left untouched.
 */
export interface GroundContactOptions {
  /** World Y of the ground plane the surface stands on. */
  groundY?: number;
  /** Height of the contact band in metres. */
  reach?: number;
  /** Peak darkening, 0..1. Keep restrained: 0.3-0.45 reads as damp footing. */
  strength?: number;
  /** Soil / damp concrete tint the surface fades towards at the base. */
  tint?: [number, number, number];
  /** Adds vertical damp streaking above the band (foundation staining). */
  streaks?: number;
  /** Cache tag so shader variants stay distinct. */
  key: string;
}

const FRAGMENT_NOISE = `
  float gcHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float gcNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = gcHash(i);
    float b = gcHash(i + vec2(1.0, 0.0));
    float c = gcHash(i + vec2(0.0, 1.0));
    float d = gcHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
`;

/**
 * Seats a material into the ground: a damp, noise-broken contact band at its
 * base plus optional shallow staining above it. No circular decal, no ring.
 */
export function applyGroundContact(material: THREE.Material, options: GroundContactOptions) {
  const groundY = options.groundY ?? 0;
  const reach = options.reach ?? 1.15;
  const strength = options.strength ?? 0.4;
  const tintValue = options.tint ?? [0.62, 0.59, 0.52];
  const streaks = options.streaks ?? 0.35;
  const tint = new THREE.Color(tintValue[0], tintValue[1], tintValue[2]);

  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey?.bind(material);

  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);

    shader.uniforms.uGcGround = { value: groundY };
    shader.uniforms.uGcReach = { value: reach };
    shader.uniforms.uGcStrength = { value: strength };
    shader.uniforms.uGcTint = { value: tint };
    shader.uniforms.uGcStreaks = { value: streaks };

    shader.vertexShader = `
      varying vec3 vGcWorldPos;
      ${shader.vertexShader}
    `;

    if (shader.vertexShader.includes("#include <project_vertex>")) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `vec4 gcWorldPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gcWorldPosition = instanceMatrix * gcWorldPosition;
        #endif
        gcWorldPosition = modelMatrix * gcWorldPosition;
        vGcWorldPos = gcWorldPosition.xyz;
        #include <project_vertex>`,
      );
    }

    shader.fragmentShader = `
      varying vec3 vGcWorldPos;
      uniform float uGcGround;
      uniform float uGcReach;
      uniform float uGcStrength;
      uniform vec3 uGcTint;
      uniform float uGcStreaks;
      ${FRAGMENT_NOISE}
      ${shader.fragmentShader}
    `;

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float gcHeight = vGcWorldPos.y - uGcGround;
        // Only surfaces standing on this ground plane; the basement levels sit
        // far below the datum and keep their own interior treatment.
        float gcValid = step(-0.65, gcHeight);
        float gcBand = 1.0 - smoothstep(0.0, uGcReach, max(gcHeight, 0.0));
        float gcFine = gcNoise(vGcWorldPos.xz * 1.9 + vGcWorldPos.y * 0.7);
        float gcBroad = gcNoise(vGcWorldPos.xz * 0.33);
        float gcBreak = gcFine * 0.62 + gcBroad * 0.38;
        float gcContact = gcBand * (0.42 + 0.58 * gcBreak) * uGcStrength * gcValid;

        // Damp staining running a short way up the wall from the footing.
        float gcStreakField = gcNoise(vec2((vGcWorldPos.x + vGcWorldPos.z) * 2.6, 3.7));
        float gcStreak = (1.0 - smoothstep(0.0, uGcReach * 2.6, max(gcHeight, 0.0)))
          * smoothstep(0.45, 0.85, gcStreakField) * uGcStreaks * uGcStrength * gcValid;

        float gcMask = clamp(gcContact + gcStreak * 0.55, 0.0, 0.7);
        diffuseColor.rgb *= mix(vec3(1.0), uGcTint, gcMask);
      }`,
    );

    // Damp footing reads slightly smoother than the dry wall above it, without
    // touching the authored roughness map response elsewhere.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        float gcHeightR = vGcWorldPos.y - uGcGround;
        float gcDamp = (1.0 - smoothstep(0.0, uGcReach * 1.4, max(gcHeightR, 0.0)))
          * step(-0.65, gcHeightR);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.86, gcDamp * uGcStrength);
      }`,
    );
  };

  material.customProgramCacheKey = () => `${previousKey ? previousKey() : "base"}-ground-contact-${options.key}`;
  return material;
}
