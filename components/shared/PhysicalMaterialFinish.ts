import * as THREE from "three";

const installed = new WeakMap<THREE.Material, THREE.Material["onBeforeCompile"]>();

/** GGX lobe filtering in perceptual-roughness space. Texture assets and
 * material parameters remain intact; only subpixel normal variance widens it.
 * https://google.github.io/filament/Materials.md.html#materialproperties/specularantialiasing
 */
export const SPECULAR_FILTER_GLSL = /* glsl */ `
  vec3 finishDx = dFdx(normal);
  vec3 finishDy = dFdy(normal);
  float finishVariance = 0.15 * (dot(finishDx, finishDx) + dot(finishDy, finishDy));
  float finishKernel = min(2.0 * finishVariance, 0.12);
  float finishAlpha = material.roughness * material.roughness;
  material.roughness = sqrt(sqrt(min(1.0, finishAlpha * finishAlpha + finishKernel)));
`;

export function applyPhysicalMaterialFinish(material: THREE.Material) {
  if (!(material as THREE.MeshStandardMaterial).isMeshStandardMaterial || installed.get(material) === material.onBeforeCompile) return;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  const authoredKey = previousKey();
  // Recipe clones can already carry this exact shader hook. Weak identity
  // alone would append another program key on every scene re-creation.
  if (authoredKey.includes("|physical-finish-v1")) { installed.set(material, material.onBeforeCompile); return; }
  const customKey = material.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    if (shader.fragmentShader.includes("float finishVariance")) return;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFinishPosition;")
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        vec4 finishPosition = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          finishPosition = batchingMatrix * finishPosition;
        #endif
        #ifdef USE_INSTANCING
          finishPosition = instanceMatrix * finishPosition;
        #endif
        vFinishPosition = (modelMatrix * finishPosition).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFinishPosition;");
    const physical = THREE.ShaderChunk.lights_physical_fragment.replace(
      "material.roughness = min( material.roughness, 1.0 );",
      `material.roughness = min( material.roughness, 1.0 );\n${SPECULAR_FILTER_GLSL}`,
    ).replace("material.clearcoatRoughness += geometryRoughness;", `
      vec3 finishCoatDx = dFdx(clearcoatNormal);
      vec3 finishCoatDy = dFdy(clearcoatNormal);
      float finishCoatVariance = min(0.3 * (dot(finishCoatDx, finishCoatDx) + dot(finishCoatDy, finishCoatDy)), 0.12);
      float finishCoatAlpha = material.clearcoatRoughness * material.clearcoatRoughness;
      material.clearcoatRoughness = sqrt(sqrt(min(1.0, finishCoatAlpha * finishCoatAlpha + finishCoatVariance)));
      material.clearcoatRoughness += geometryRoughness;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", `
      // World-anchored finish variation, with original albedo/normal/roughness maps.
      float finishWear = sin(vFinishPosition.x * 0.91 + vFinishPosition.z * 0.43)
                       * sin(vFinishPosition.z * 0.61 + vFinishPosition.y * 0.77);
      roughnessFactor = clamp(roughnessFactor * (1.0 + 0.025 * finishWear), 0.0, 1.0);
      ${physical}`);
  };
  material.customProgramCacheKey = () => `${customKey ? previousKey() : authoredKey}|physical-finish-v1`;
  installed.set(material, material.onBeforeCompile);
  material.needsUpdate = true;
}
