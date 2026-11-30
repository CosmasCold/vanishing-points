import * as THREE from "three";

/** Shipped shed footprint including eaves, with trunk clearance. */
export function insideMaintenanceShed(x: number, z: number) {
  return Math.abs(x - 30) <= 5.2 && Math.abs(z + 31) <= 3.6;
}

/** Opaque accumulated salt, soot and runoff over the existing glass maps. */
export function installShedWindowGrime(material: THREE.MeshStandardMaterial) {
  if (material.userData.stElmoShedWindowGrime) return;
  material.userData.stElmoShedWindowGrime = true;
  material.transparent = false;
  material.opacity = 1;
  material.alphaTest = 0;
  material.depthWrite = true;
  material.metalness = 0;
  material.roughness = 0.86;
  if ((material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
    (material as THREE.MeshPhysicalMaterial).transmission = 0;
    (material as THREE.MeshPhysicalMaterial).clearcoat = 0.12;
    (material as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.35;
  }
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  // Capture the default key before replacing onBeforeCompile.
  const authoredKey = previousKey();
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
varying vec3 vShedGrimePosition;`).replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
vShedGrimePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vShedGrimePosition;
float shedGrimeHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float shedGrimeNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(shedGrimeHash(i), shedGrimeHash(i + vec2(1,0)), f.x),
    mix(shedGrimeHash(i + vec2(0,1)), shedGrimeHash(i + vec2(1,1)), f.x), f.y);
}`).replace("#include <map_fragment>", `#include <map_fragment>
vec2 grimeUv = vec2(vShedGrimePosition.x + vShedGrimePosition.z, vShedGrimePosition.y);
float grimeBroad = shedGrimeNoise(grimeUv * 1.9);
float grimeFine = shedGrimeNoise(grimeUv * 31.0);
float grimeRunoff = smoothstep(0.48, 0.78, shedGrimeNoise(grimeUv * vec2(22.0, 0.65)));
float grimeCrust = clamp(grimeBroad * 0.75 + grimeFine * 0.25, 0.0, 1.0);
vec3 grimeTint = mix(vec3(0.022, 0.026, 0.019), vec3(0.078, 0.073, 0.054), grimeCrust);
grimeTint *= mix(1.0, 0.70, grimeRunoff);
diffuseColor.rgb = mix(diffuseColor.rgb, grimeTint, 0.92);
diffuseColor.a = 1.0;`).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(0.94, 0.64, grimeRunoff * 0.65 + grimeFine * 0.20);`);
  };
  material.customProgramCacheKey = () => `${authoredKey}|shed-opaque-grime-v1`;
  material.needsUpdate = true;
}
