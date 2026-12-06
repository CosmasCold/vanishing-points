import * as THREE from 'three';
import { applyPhysicalMaterialFinish } from '@/components/shared/PhysicalMaterialFinish';
import { standardizeRepositoryFamily } from './RepositoryMaterialFamily';
import { applyCorridorWainscotResponse, applyPlasteredWallResponse } from '../corridor/ArchiveCorridorMaterials';
import { archiveWoodTargets, detectArchiveWoodRole } from '../room/ArchiveWoodFinish';

/** Prototype adapter over the existing native PBR/physical-finish system.
 * Authored maps, normal detail, opacity cuts and material parameters remain;
 * source-specific direct-light code is replaced by a small native light set.
 */
export function repositoryHybridMaterial(source: THREE.Material, lightMap: THREE.Texture | null, authoredBakeChannel = 1, refined = false, sharedFamily = false, experiment: { physicalFamily?: boolean; singlePass?: boolean; agedWoodFamily?: boolean } = {}) {
  const authored = source as THREE.MeshPhysicalMaterial;
  if (!authored.isMeshStandardMaterial) return source.clone();
  // A physical material with no active extra lobes still enables PHYSICAL's
  // dielectric/specular path. Use the native standard family when its authored
  // response has no extra lobe; retain physical clearcoat and nondefault IOR.
  const physical = experiment.physicalFamily || !refined || (authored.isMeshPhysicalMaterial && (authored.clearcoat > 0 || authored.ior !== 1.5 || authored.sheen > 0 || authored.anisotropy > 0 || authored.iridescence > 0 || authored.specularIntensity !== 1 || !authored.specularColor.equals(new THREE.Color(1,1,1)) || authored.specularIntensityMap || authored.specularColorMap));
  const material = physical ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial();
  material.userData = { ...authored.userData };
  material.name = `repository-hybrid:${source.name}`;
  material.color.copy(authored.color);
  material.emissive.copy(authored.emissive);
  material.normalScale.copy(authored.normalScale);
  material.roughness = authored.roughness;
  material.metalness = authored.metalness;
  material.opacity = authored.opacity;
  material.transparent = authored.transparent;
  material.alphaTest = authored.alphaTest;
  material.side = authored.side;
  material.depthWrite = authored.depthWrite;
  material.vertexColors = authored.vertexColors;
  material.flatShading = authored.flatShading;
  material.normalMapType = authored.normalMapType;
  material.emissiveIntensity = authored.emissiveIntensity;
  material.aoMapIntensity = authored.aoMapIntensity;
  material.bumpScale = authored.bumpScale;
  material.displacementScale = authored.displacementScale; material.displacementBias = authored.displacementBias;
  for (const field of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','displacementMap'] as const) {
    const texture = authored[field];
    if (lightMap && authoredBakeChannel !== 1 && texture && (texture.channel === 1 || texture.channel === authoredBakeChannel)) {
      material[field] = texture.clone();
      material[field]!.channel = texture.channel === 1 ? authoredBakeChannel : 1;
    } else material[field] = texture;
  }
  if (authored.isMeshPhysicalMaterial && material instanceof THREE.MeshPhysicalMaterial) {
    material.clearcoat = authored.clearcoat; material.clearcoatRoughness = authored.clearcoatRoughness;
    material.clearcoatMap = authored.clearcoatMap; material.clearcoatNormalMap = authored.clearcoatNormalMap;
    material.clearcoatRoughnessMap = authored.clearcoatRoughnessMap; material.clearcoatNormalScale.copy(authored.clearcoatNormalScale);
    material.ior = authored.ior;
    if (refined) {
      material.specularIntensity = authored.specularIntensity; material.specularColor.copy(authored.specularColor);
      material.specularIntensityMap = authored.specularIntensityMap; material.specularColorMap = authored.specularColorMap;
      material.sheen = authored.sheen; material.sheenColor.copy(authored.sheenColor); material.sheenRoughness = authored.sheenRoughness;
      material.sheenColorMap = authored.sheenColorMap; material.sheenRoughnessMap = authored.sheenRoughnessMap;
      material.anisotropy = authored.anisotropy; material.anisotropyRotation = authored.anisotropyRotation; material.anisotropyMap = authored.anisotropyMap;
      material.iridescence = authored.iridescence; material.iridescenceIOR = authored.iridescenceIOR; material.iridescenceMap = authored.iridescenceMap;
      material.iridescenceThicknessRange = [...authored.iridescenceThicknessRange]; material.iridescenceThicknessMap = authored.iridescenceThicknessMap;
    }
    for (const field of ['clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','specularIntensityMap','specularColorMap','sheenColorMap','sheenRoughnessMap','anisotropyMap','iridescenceMap','iridescenceThicknessMap'] as const) {
      const texture = material[field];
      if (lightMap && authoredBakeChannel !== 1 && texture && (texture.channel === 1 || texture.channel === authoredBakeChannel)) {
        material[field] = texture.clone(); material[field]!.channel = texture.channel === 1 ? authoredBakeChannel : 1;
      }
    }
  }
  const glass = authored.transmission > 0 || /glass|glaz/i.test(source.name);
  if (glass) {
    if (material instanceof THREE.MeshPhysicalMaterial) material.transmission = 0;
    material.transparent = true;
    material.opacity = Math.min(authored.opacity, 0.24);
    material.roughness = Math.min(authored.roughness, 0.16);
    material.depthWrite = false;
    material.forceSinglePass = true;
    material.envMapIntensity = 0.9;
  } else material.envMapIntensity = authored.envMapIntensity ?? 1;
  const woodRole = experiment.agedWoodFamily ? detectArchiveWoodRole(source) : null;
  if (woodRole && material instanceof THREE.MeshPhysicalMaterial && material.clearcoat === 0 && !glass) {
    const finish = archiveWoodTargets(woodRole, source.name);
    material.clearcoat = finish.clearcoat;
    material.clearcoatRoughness = finish.clearcoatRoughness;
  }
  if (experiment.singlePass && material.transparent && material.side === THREE.DoubleSide) material.forceSinglePass = true;
  // Thin reflected glass must not receive opaque baked diffuse illumination
  // from the nearby shade emitters. Its reflection and live light remain.
  // Emission and reflected diffuse light are separate terms. A practical's
  // metal body still needs the static illumination replacing its old fills.
  material.lightMap = glass || (!refined && authored.userData.archivePendantEmission) ? null : lightMap;
  // Cycles' colorless diffuse bake stores reflected radiance for a white
  // Lambertian surface; native Three expects irradiance before its 1/PI BRDF.
  material.lightMapIntensity = Math.PI * 1.5;
  if (sharedFamily) standardizeRepositoryFamily(material);
  const wainscot = refined && source.name === 'archive-corridor-wainscot';
  if (wainscot) {
    applyCorridorWainscotResponse(material);
    const surface = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      surface.call(material, shader, renderer);
      shader.vertexShader = shader.vertexShader
        .replace('vWainscotWorldNormal = normalize(mat3(modelMatrix) * objectNormal);', '')
        .replace('vWainscotWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vWainscotWorldPosition = (modelMatrix * finishPosition).xyz;\nvWainscotWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);');
    };
  }
  const plaster = source.name === 'archive-carrel-antique-olive-plaster' ? '#535840'
    : source.name === 'archive-corridor-smoky-mushroom-plaster' ? '#70695F' : null;
  if (refined && plaster) {
    applyPlasteredWallResponse(material, { targetHex: plaster, keySuffix: 'hybrid', tileSize: 1.6 });
    material.color.set(plaster);
    const surface = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      surface.call(material, shader, renderer);
      // Retain the authored response with a native colour uniform so the two
      // room palettes share source. The shared finish supplies batch transforms.
      shader.fragmentShader = shader.fragmentShader.replace(/diffuseColor\.rgb = vec3\([^)]*\) \* plasterRelief/, 'diffuseColor.rgb = diffuse * plasterRelief');
      shader.vertexShader = shader.vertexShader
        .replace('vPlasterWorldNormal = normalize(mat3(modelMatrix) * objectNormal);', '')
        .replace('vPlasterWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vPlasterWorldPosition = (modelMatrix * finishPosition).xyz;\nvPlasterWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);');
    };
  }
  applyPhysicalMaterialFinish(material);
  const finish = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    finish.call(material, shader, renderer);
    const begin = material.lightMap && !sharedFamily ? THREE.ShaderChunk.lights_fragment_begin.replace(
      'irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );',
      '// static receiver already contains baked irradiance') : THREE.ShaderChunk.lights_fragment_begin;
    const maps = THREE.ShaderChunk.lights_fragment_maps.replace(
      'iblIrradiance += getIBLIrradiance( geometryNormal );',
      '// diffuse environment is baked / sampled by the irradiance probe');
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', begin)
      .replace('#include <lights_fragment_maps>', maps);
  };
  material.customProgramCacheKey = () => (sharedFamily ? 'repository-hybrid-pbr-v2:shared' : `repository-hybrid-pbr-v1:${material.lightMap ? 'baked' : 'probe'}`) + (refined && plaster ? ':plaster' : wainscot ? ':wainscot' : '');
  return material;
}
