"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { applyPhysicalMaterialFinish } from "@/components/shared/PhysicalMaterialFinish";

/**
 * ============================================================================
 * DYNAMIC WET PBR SURFACE SYSTEM (<WetSurfaceModifier />)
 * ============================================================================
 * Traverses exterior architectural and environmental meshes:
 * 1. Moisture Absorption: Darkens porous surfaces (diffuseColor.rgb *= uWetAbsorption).
 * 2. High-Specular Sheen: Lowers roughness and boosts clearcoat on wet stone/soil.
 * 3. Natural Rain Splashes: Non-repeating stochastic wave-packet ripples on horizontal surfaces.
 */

export interface WetSurfaceModifierOptions {
  /** Albedo absorption multiplier (default: 0.65) */
  absorptionFactor?: number;
  /** Maximum roughness clamp for wet surfaces (default: 0.24, strictly >= 0.22) */
  maxRoughness?: number;
  /** Minimum metalness/specular clamp (default: 0.12) */
  minMetalness?: number;
  /** Raindrop ripple perturbation strength on horizontal surfaces (default: 0.045) */
  rippleStrength?: number;
  /** Ripple expansion frequency and speed multiplier (default: 1.0) */
  rippleSpeed?: number;
  /** Target root object/mesh to modify (defaults to entire scene) */
  target?: THREE.Object3D | null;
}

/**
 * The canonical vegetation manager owns height-aware wind materials on its
 * generated InstancedMesh objects. The global wet-surface pass must not clone
 * and reassign those materials, because doing so can discard or override their
 * dedicated vertex-wind shader. Keep this guard intentionally limited to the
 * manager's generated vegetation so architecture still receives wet shading.
 */
function isManagedVegetationInstance(object: THREE.Object3D): boolean {
  if (!(object instanceof THREE.InstancedMesh)) return false;

  const name = (object.name || "").toLowerCase();
  if (
    name.startsWith("st-elmo-veg-") ||
    name.startsWith("st-elmo-bush-chunk-") ||
    name.startsWith("st-elmo-fern-chunk-") ||
    name.startsWith("st-elmo-authored-grass-") ||
    object.userData.stElmoUnderstoryChunk === true ||
    object.userData.stElmoTreeBaseGrassChunk === true ||
    object.userData.stElmoAuthoredGLBGrass === true
  ) {
    return true;
  }

  // The main tree meshes inherit their marker from a containing chunk group.
  let ancestor = object.parent;
  while (ancestor) {
    if (
      ancestor.userData.stElmoVegetationChunk === true ||
      ancestor.userData.stElmoTreeBaseGrassChunk === true ||
      ancestor.userData.stElmoAuthoredGLBGrass === true ||
      ancestor.userData.stElmoUnderstoryChunk === true
    ) {
      return true;
    }
    ancestor = ancestor.parent;
  }

  return false;
}

export const sharedWetUniforms = {
  uTime: { value: 0 },
  uWetAbsorption: { value: 0.72 },
  uMaxRoughness: { value: 0.38 },
  uMinMetalness: { value: 0.0 },
  uRippleStrength: { value: 0.045 },
  uRippleSpeed: { value: 1.0 },
};

const WET_SURFACE_MARKER = "ST_ELMO_WET_SURFACE_MODIFIER_V3_NATURAL";

/**
 * Patches a MeshStandardMaterial or MeshPhysicalMaterial with the wet PBR shader.
 */
export function applyWetPBRToMaterial(
  material: THREE.Material,
  options: WetSurfaceModifierOptions = {}
): void {
  if (!material || !material.userData) return;

  // This shader patch relies on MeshStandardMaterial / MeshPhysicalMaterial
  // chunks (including metalnessmap_fragment). MeshPhongMaterial does not
  // provide those chunks, so patching it leaves later references such as
  // standingWater undeclared and causes shader compilation to fail.
  if (
    !(material instanceof THREE.MeshStandardMaterial) &&
    !(material instanceof THREE.MeshPhysicalMaterial)
  ) {
    return;
  }

  // CRITICAL: Skip puddles to avoid double-processing and uniform collision
  if (material.userData.isPuddle || material.userData.stElmoPuddleWater) {
    return;
  }

  if (material.userData.stElmoWetPbrApplied) return;
  material.userData.stElmoWetPbrApplied = true;

  const isPhysical = material instanceof THREE.MeshPhysicalMaterial;
  const isStd = material instanceof THREE.MeshStandardMaterial;

  if (isStd || isPhysical) {
    const matName = (material.name || "").toLowerCase();
    const isTrunk = Boolean(
      material.userData.isTrunk ||
      matName.includes("bark") ||
      matName.includes("trunk")
    );
    const isCanopy = Boolean(
      material.userData.stElmoCoastalTree ||
      matName.includes("needle") ||
      matName.includes("canopy") ||
      matName.includes("leave")
    );

    if (isTrunk) {
      material.roughness = Math.max(0.75, material.roughness);
      material.metalness = 0.0;
      if (isPhysical) {
        const physMat = material as THREE.MeshPhysicalMaterial;
        physMat.clearcoat = 0.0;
        physMat.clearcoatRoughness = 0.85;
        physMat.ior = 1.333;
        physMat.reflectivity = 0.20;
      }
    } else if (isCanopy) {
      material.roughness = Math.max(0.58, material.roughness);
      material.metalness = 0.0;
      if (isPhysical) {
        const physMat = material as THREE.MeshPhysicalMaterial;
        physMat.clearcoat = 0.0;
      }
    } else {
      // Wetness lowers roughness, but must never turn plaster, wood or stone into metal.
      // Keep the authored base/roughness map. The shader applies moisture once.
      // Water is a dielectric coating. It does not change the metal underneath
      // into a nonmetal or give porous plaster the same finish as polished stone.

      if (isPhysical) {
        const physMat = material as THREE.MeshPhysicalMaterial;
        physMat.clearcoat = Math.max(physMat.clearcoat, 0.35);
        physMat.clearcoatRoughness = Math.max(0.18, Math.min(physMat.clearcoatRoughness, 0.30));
      }

    }
  }

  const originalOnBeforeCompile = material.onBeforeCompile;
  const originalCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(material) : "";
    return `${prev}|${WET_SURFACE_MARKER}-v3`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(material, shader, renderer);
    if (shader.fragmentShader.includes(WET_SURFACE_MARKER)) return;

    // 1. Synchronize Shared Uniforms
    shader.uniforms.uTime = sharedWetUniforms.uTime;
    shader.uniforms.uWetAbsorption = sharedWetUniforms.uWetAbsorption;
    shader.uniforms.uRippleStrength = sharedWetUniforms.uRippleStrength;
    shader.uniforms.uRippleSpeed = sharedWetUniforms.uRippleSpeed;

    // 2. Vertex Shader: Export world position and normal
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vWetWorldPosition;
varying vec3 vWetWorldNormal;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 stElmoWetPos = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  stElmoWetPos = batchingMatrix * stElmoWetPos;
#endif
#ifdef USE_INSTANCING
  stElmoWetPos = instanceMatrix * stElmoWetPos;
#endif
stElmoWetPos = modelMatrix * stElmoWetPos;
vWetWorldPosition = stElmoWetPos.xyz;
vWetWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);
`
    );

    // 3. Fragment Shader: Natural stochastic splash ripples (No grid artifacts)
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
// ${WET_SURFACE_MARKER}
varying vec3 vWetWorldPosition;
varying vec3 vWetWorldNormal;
uniform float uTime;
uniform float uWetAbsorption;
uniform float uRippleStrength;
uniform float uRippleSpeed;

// Fast analytical wave packet: expands, oscillates, and naturally dampens out
// Moving value-noise field that carves standing puddles into upward faces.
float wetNoiseHash(vec2 p) {
  p = fract(p * vec2(127.11, 311.7));
  p += dot(p, p + 43.17);
  return fract(p.x * p.y);
}

float wetNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = wetNoiseHash(i);
  float b = wetNoiseHash(i + vec2(1.0, 0.0));
  float c = wetNoiseHash(i + vec2(0.0, 1.0));
  float d = wetNoiseHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float wetFbm(vec2 p) {
  float v = 0.0;
  v += 0.5333 * wetNoise2D(p); p = p * 2.03 + 11.7;
  v += 0.2667 * wetNoise2D(p); p = p * 2.01 + 5.3;
  v += 0.1333 * wetNoise2D(p);
  return v * 1.0714;
}

vec2 computeOrganicSplash(vec2 uv, vec2 center, float time, float speed, float lifetime, float maxRadius) {
  vec2 delta = uv - center;
  float dist = length(delta);

  // Individual asynchronous lifecycle
  float progress = fract(time / lifetime);
  float radius = progress * maxRadius;

  float ringDelta = abs(dist - radius);
  float envelope = exp(-pow(ringDelta / 0.045, 2.0));
  float wave = sin((dist - radius) * 55.0);

  // Sudden impact shockwave with smooth exponential decay
  float birth = smoothstep(0.0, 0.08, progress);
  float death = pow(1.0 - progress, 2.8);
  float intensity = envelope * wave * birth * death;

  return (delta / max(dist, 0.001)) * intensity;
}
`
    );

    // Porous Albedo Darkening (Internal Light Scattering) & Non-Metal Preservation
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
float slopeFactor = clamp(vWetWorldNormal.y, 0.0, 1.0);
float standingWater = smoothstep(0.60, 0.92, slopeFactor);
float verticalRunoff = (1.0 - slopeFactor) * 0.45;
float effectiveWetness = mix(verticalRunoff, 1.0, standingWater);

// Porous albedo darkening: internal light scattering only applies to non-metals
float porosity = clamp(1.0 - metalnessFactor * 2.0, 0.0, 1.0);
float wetDarkening = pow(effectiveWetness, 1.35) * (1.0 - uWetAbsorption) * porosity;
// Fractional powers require nonnegative reflectance. In particular, MSAA edge
// interpolation on thin vertex-coloured ground patches can extrapolate below
// zero. Feeding that into pow creates NaNs which spread through HDR bloom.
// Keep values above one intact; this is a reflectance-domain bound, not HDR clipping.
diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 + 0.45 * wetDarkening)) * mix(1.0, 0.65, wetDarkening);
`
    );

    // Adaptive puddles + smooth wet sheen
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
roughnessFactor = max(roughnessFactor * mix(0.88, 0.72, smoothstep(0.60, 0.92, clamp(vWetWorldNormal.y, 0.0, 1.0))), 0.12);

// Standing water: a slowly drifting noise field gates puddle interiors on
// upward-facing geometry. Interiors snap to near-mirror roughness (0.05) and
// their albedo darkens from physical wet absorption.
float puddleField = wetFbm(vWetWorldPosition.xz * 0.34);
float puddleOccupancy = smoothstep(0.53, 0.70, puddleField);
puddleOccupancy *= smoothstep(0.78, 0.96, vWetWorldNormal.y);
if (puddleOccupancy > 0.001) {
  roughnessFactor = mix(roughnessFactor, 0.05, puddleOccupancy);
  diffuseColor.rgb *= mix(1.0, 0.52, puddleOccupancy);
}
`
    );

    // The shared finish filters the final perturbed normal, including rain.

    // Add natural splashes on horizontal surfaces & gravity runoff on vertical surfaces
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
{
  // "normal" here is the view-space shading normal produced by
  // normal_fragment_begin (and perturbed by normal_fragment_maps).
  // normalMatrix / objectNormal are vertex-only in three's
  // MeshStandardMaterial, so they must never be referenced here.
  vec3 wetSurfaceNormal = normalize(normal);
  if (vWetWorldNormal.y > 0.68) {
    vec2 p = vWetWorldPosition.xz;
    float t = uTime * uRippleSpeed;

    // Staggered irrational offsets: completely eliminates synchronized grid pulses
    vec2 splashAcc = vec2(0.0);
    splashAcc += computeOrganicSplash(p, vec2(floor(p.x * 0.8) / 0.8 + 0.35, floor(p.y * 0.8) / 0.8 + 0.22), t, 1.0, 1.27, 0.65);
    splashAcc += computeOrganicSplash(p, vec2(floor((p.x + 1.4) * 0.6) / 0.6 - 0.42, floor((p.y - 1.1) * 0.6) / 0.6 + 0.51), t + 0.47, 1.1, 1.53, 0.80);
    splashAcc += computeOrganicSplash(p, vec2(floor((p.x - 2.3) * 0.9) / 0.9 + 0.18, floor((p.y + 1.8) * 0.9) / 0.9 - 0.31), t + 0.93, 0.95, 1.71, 0.70);
    splashAcc += computeOrganicSplash(p, vec2(floor((p.x + 3.1) * 1.1) / 1.1 - 0.27, floor((p.y - 2.5) * 1.1) / 1.1 + 0.19), t + 1.31, 1.2, 1.19, 0.55);

    // Micro wind agitation across the wet surface
    float windFlutter = sin(p.x * 8.0 + p.y * 6.0 + t * 2.5) * 0.015;

    // Dual-octave capillary streaks aligned to the coastal gale + a finer
    // cross ripple so wet ground shimmers under the flashlight beam.
    float windStreak = sin(p.x * 1.2 + p.y * 0.65 + t * 0.55) * 1.0
                     + cos(p.y * 0.85 - p.x * 0.45 + t * 0.42) * 0.6;
    vec2 streakGrad = vec2(
      cos(p.x * 1.2 + p.y * 0.65 + t * 0.55) * 1.2 + sin(p.y * 0.85 - p.x * 0.45 + t * 0.42) * 0.5,
      cos(p.y * 0.65 - p.x * 1.2 + t * 0.42) * 0.7 - sin(p.x * 0.85 + p.y * 0.45 + t * 0.55) * 0.4
    ) * 0.004;

    float horizMask = smoothstep(0.68, 0.92, vWetWorldNormal.y) * uRippleStrength;
    vec3 normalPerturb = vec3((splashAcc.x + windFlutter + streakGrad.x) * horizMask, 0.0, (splashAcc.y + windFlutter + streakGrad.y) * horizMask);
    // Perturbation is authored in world space; rotate it into view space so it
    // composes correctly with the view-space shading normal.
    vec3 normalPerturbView = mat3(viewMatrix) * normalPerturb;

    // Normal Flattening & Puddle Water-Leveling (Anti-Wax Effect)
    vec3 flatUpView = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
    wetSurfaceNormal = normalize(mix(wetSurfaceNormal + normalPerturbView, flatUpView, puddleOccupancy * 0.75));
  } else {
    // Steep angles: subtle vertical gravity runoff streaks
    float streak = sin(vWetWorldPosition.x * 32.0 + vWetWorldPosition.z * 22.0) *
                   cos(vWetWorldPosition.y * 12.0 - uTime * 1.8);
    vec3 runoffPerturb = vec3(0.0, streak * 0.018 * (1.0 - vWetWorldNormal.y), 0.0);
    wetSurfaceNormal = normalize(wetSurfaceNormal + mat3(viewMatrix) * runoffPerturb);
  }
  normal = normalize(wetSurfaceNormal);
}
`
    );
  };

  material.needsUpdate = true;
  applyPhysicalMaterialFinish(material);
}

/**
 * React Three Fiber Component that applies wet downpour PBR shaders
 * to exterior scene architecture and ground surfaces.
 */
export default function WetSurfaceModifier({
  absorptionFactor = 0.65,
  maxRoughness = 0.38,
  minMetalness = 0.0,
  rippleStrength = 0.045,
  rippleSpeed = 1.0,
  target = null,
}: WetSurfaceModifierOptions) {
  const { scene } = useThree();

  useEffect(() => {
    sharedWetUniforms.uWetAbsorption.value = absorptionFactor;
    sharedWetUniforms.uMaxRoughness.value = maxRoughness;
    sharedWetUniforms.uMinMetalness.value = minMetalness;
    sharedWetUniforms.uRippleStrength.value = rippleStrength;
    sharedWetUniforms.uRippleSpeed.value = rippleSpeed;

    const root = target || scene;

    const ownedMaterialBySource = new Map<THREE.Material, THREE.Material>();
    const ownedMeshes = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const authoredDampMaterials = new Map<THREE.Material, {
      roughness: number;
      clearcoat?: number;
      clearcoatRoughness?: number;
    }>();

    // Moss-bearing materials are deliberately excluded from the global shader
    // rewrite so the authored moss stays intact. Give those materials a small,
    // native-PBR wet sheen instead: alter only surface response, never their
    // shader, albedo, textures, or material assignment.
    const applyProtectedMaterialDampness = (material: THREE.Material) => {
      if (
        !(material instanceof THREE.MeshStandardMaterial) ||
        material.userData.stElmoDampMaterialApplied
      ) {
        return;
      }

      const name = (material.name || "").toLowerCase();
      // Pure moss and foliage remain more porous than wet timber, stone, or soil.
      const isMossOverlay = name.includes("moss");
      const isFoliage = Boolean(
        material.userData.isFoliage ||
        material.userData.stElmoUnderstoryFoliage ||
        /leaf|needle|fern|frond|foliage|bush/.test(name)
      );
      const targetRoughness = isMossOverlay ? 0.72 : isFoliage ? 0.58 : 0.48;
      const state: {
        roughness: number;
        clearcoat?: number;
        clearcoatRoughness?: number;
      } = { roughness: material.roughness };

      if (material instanceof THREE.MeshPhysicalMaterial) {
        state.clearcoat = material.clearcoat;
        state.clearcoatRoughness = material.clearcoatRoughness;
        const coatTarget = isMossOverlay ? 0.08 : isFoliage ? 0.14 : 0.22;
        const coatRoughnessTarget = isMossOverlay ? 0.62 : isFoliage ? 0.50 : 0.42;
        material.clearcoat = Math.max(material.clearcoat, coatTarget);
        material.clearcoatRoughness = Math.min(
          Math.max(material.clearcoatRoughness, coatRoughnessTarget),
          0.68,
        );
      }

      authoredDampMaterials.set(material, state);
      material.roughness = Math.min(material.roughness, targetRoughness);
      material.userData.stElmoDampMaterialApplied = true;
      material.needsUpdate = true;
    };

    const getOwnedMaterial = (source: THREE.Material): THREE.Material => {
      const existing = ownedMaterialBySource.get(source);
      if (existing) return existing;

      const owned = source.clone();
      if (source.onBeforeCompile) owned.onBeforeCompile = source.onBeforeCompile;
      if (source.customProgramCacheKey) owned.customProgramCacheKey = source.customProgramCacheKey;
      owned.userData.stElmoWetSurfaceOwned = true;
      ownedMaterialBySource.set(source, owned);
      return owned;
    };

    const applyWetness = () => {
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        let ancestor: THREE.Object3D | null = obj;
        while (ancestor) {
          if (ancestor.name === "investigator-flashlight-holder" || ancestor.name === "investigator-flashlight-mesh") return;
          ancestor = ancestor.parent;
        }

        // Do not replace the vegetation manager's wind-enabled instanced
        // materials. Other objects, including all architecture, use the normal
        // wet PBR path below.
        if (isManagedVegetationInstance(obj)) return;

        const name = (obj.name || "").toLowerCase();
        if (
          name.includes("interior") ||
          name.includes("cellar") ||
          name.includes("sky") ||
          name.includes("ocean") ||
          name.includes("water") ||
          name.includes("reservoir") ||
          name.includes("rain") ||
          name.includes("cone") ||
          name.includes("puddle") ||
          obj.userData?.isInterior ||
          obj.userData?.isPuddle ||
          obj.userData?.stElmoPuddleWater ||
          (obj.material && (obj.material.userData?.isPuddle || obj.material.userData?.stElmoPuddleWater))
        ) {
          return;
        }

        const sourceMaterials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];

        if (
          sourceMaterials.some((mat) =>
            Boolean(
              mat?.transparent ||
              mat?.opacity < 0.999 ||
              mat?.userData?.borovskoSkipGlobalWetPass,
            ),
          )
        ) {
          return;
        }

        // Some objects (notably the custom puddle water and Keeper's House)
        // already compose wetness/weathering in their own shader. Do not apply
        // or replace those materials during this pass or its delayed rescans.
        if (
          sourceMaterials.length > 0 &&
          sourceMaterials.some((mat) => Boolean(mat?.userData?.stElmoSkipGlobalWetPass))
        ) {
          sourceMaterials.forEach((mat) => {
            if (mat?.userData?.stElmoSkipGlobalWetPass) {
              applyProtectedMaterialDampness(mat);
            }
          });
          return;
        }

        // This mesh was already converted to modifier-owned materials during
        // an earlier pass. Leave it alone so delayed scans do not clone the
        // already-owned material again.
        if (ownedMeshes.has(obj)) return;
        const ownedMaterials = sourceMaterials.map(getOwnedMaterial);
        const ownedMaterial = Array.isArray(obj.material)
          ? ownedMaterials
          : ownedMaterials[0];

        if (!ownedMaterial) return;

        if (!ownedMeshes.has(obj)) {
          ownedMeshes.set(obj, obj.material);
        }
        obj.material = ownedMaterial;

        ownedMaterials.forEach((mat) => {
          applyWetPBRToMaterial(mat, {
            absorptionFactor,
            maxRoughness,
            minMetalness,
            rippleStrength,
            rippleSpeed,
          });
        });
      });
    };

    applyWetness();
    const t1 = setTimeout(applyWetness, 800);
    const t2 = setTimeout(applyWetness, 2500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);

      ownedMeshes.forEach((originalMaterial, mesh) => {
        mesh.material = originalMaterial;
      });

      ownedMaterialBySource.forEach((material) => {
        material.dispose();
      });

      authoredDampMaterials.forEach((state, material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.roughness = state.roughness;
          if (material instanceof THREE.MeshPhysicalMaterial) {
            if (state.clearcoat !== undefined) material.clearcoat = state.clearcoat;
            if (state.clearcoatRoughness !== undefined) {
              material.clearcoatRoughness = state.clearcoatRoughness;
            }
          }
          delete material.userData.stElmoDampMaterialApplied;
          material.needsUpdate = true;
        }
      });
      authoredDampMaterials.clear();
    };
  }, [scene, target, absorptionFactor, maxRoughness, minMetalness, rippleStrength, rippleSpeed]);

  useFrame((_, delta) => {
    sharedWetUniforms.uTime.value += delta;
  });

  return null;
}
