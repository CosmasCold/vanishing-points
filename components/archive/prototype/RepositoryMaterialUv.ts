import * as THREE from 'three';
import { repositoryMaterialDefaults } from './RepositoryMaterialFamily';

const textureFields = ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','displacementMap',
  'clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','specularIntensityMap','specularColorMap',
  'sheenColorMap','sheenRoughnessMap','anisotropyMap','iridescenceMap','iridescenceThicknessMap'] as const;

function coordinateLayout(mesh: THREE.Mesh, bakeChannel: number | null) {
  const currentChannel = (channel: number) => bakeChannel !== null && bakeChannel !== 1 ? channel === 1 ? bakeChannel : channel === bakeChannel ? 1 : channel : channel;
  const uv = (channel: number) => mesh.geometry.getAttribute(currentChannel(channel) === 0 ? 'uv' : `uv${currentChannel(channel)}`);
  const equalChannels = (a: number, b: number) => {
    if (a === b) return true;
    const x = uv(a), y = uv(b);
    if (!x || !y || x.count !== y.count) return false;
    if (x === y) return true;
    for (let i = 0; i < x.count; i++) if (x.getX(i) !== y.getX(i) || x.getY(i) !== y.getY(i)) return false;
    return true;
  };
  return { uv, equalChannels };
}

/** Material instances may share only when their meshes prove the same UV
 * equivalences. This is a CPU material bucket, never a forced GPU cache key. */
export function repositoryUvCoordinateSignature(mesh: THREE.Mesh, source: THREE.Material, bakeChannel: number | null) {
  const pbr = source as THREE.MeshPhysicalMaterial, { equalChannels } = coordinateLayout(mesh, bakeChannel);
  const channels = [...new Set(textureFields.flatMap(field => pbr[field] ? [pbr[field]!.channel] : []))].sort();
  return channels.map((a, i) => channels.slice(i + 1).map(b => equalChannels(a,b) ? '1' : '0').join('')).join(':');
}

/** Normalize UV *semantics*, never coordinates: diffuse/AO at 0, irradiance at
 * 1, packed roughness/metalness at 2, normal (standard) or specular (physical)
 * at 3. Unrepresentable layouts retain native specialization. */
export function normalizeRepositoryMaterialUv(mesh: THREE.Mesh, original: THREE.Material, material: THREE.Material, bakeChannel: number | null) {
  if (!(material instanceof THREE.MeshStandardMaterial) || Array.isArray(mesh.material)) return false;
  const source = original as THREE.MeshPhysicalMaterial, physical = material as THREE.MeshPhysicalMaterial;
  const base = source.map?.channel ?? source.roughnessMap?.channel ?? source.metalnessMap?.channel ?? 0;
  const packed = source.roughnessMap?.channel ?? source.metalnessMap?.channel ?? base;
  const normal = source.normalMap?.channel ?? base, specular = source.specularIntensityMap?.channel ?? base;
  // Exporters can assign distinct texCoord indices to byte-identical UV sets.
  // Compare the actual coordinates before declaring a layout incompatible.
  const { uv, equalChannels } = coordinateLayout(mesh, bakeChannel);
  if (source.roughnessMap && source.metalnessMap && !equalChannels(source.roughnessMap.channel, source.metalnessMap.channel)) return false;
  if (['aoMap','emissiveMap','alphaMap'].some(field => {
    const texture = source[field as 'aoMap']; return texture && !equalChannels(texture.channel, base);
  })) return false;
  if (physical.isMeshPhysicalMaterial && !equalChannels(normal, base)) return false;
  const third = physical.isMeshPhysicalMaterial ? specular : normal;
  const channelFor = (channel: number) => equalChannels(channel, base) ? 0 : equalChannels(channel, packed) ? 2 : equalChannels(channel, third) ? 3 : null;
  for (const field of textureFields) if (source[field] && channelFor(source[field]!.channel) === null) return false;
  const fallback = uv(base) ?? new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 2), 2);
  const primaryUv = uv(base) ?? fallback, packedUv = uv(packed) ?? fallback, thirdUv = uv(third) ?? fallback;
  const input = mesh.geometry, geometry = new THREE.BufferGeometry();
  geometry.index = input.index; geometry.attributes = { ...input.attributes, uv: primaryUv, uv2: packedUv, uv3: thirdUv };
  geometry.morphAttributes = input.morphAttributes; geometry.morphTargetsRelative = input.morphTargetsRelative;
  geometry.groups = input.groups.map(group => ({ ...group })); geometry.drawRange = { ...input.drawRange };
  geometry.boundingBox = input.boundingBox; geometry.boundingSphere = input.boundingSphere;
  mesh.geometry = geometry;
  if (!material.userData.repositoryUvSchema) {
    const m = material as THREE.MeshPhysicalMaterial;
    const fixed: Partial<Record<typeof textureFields[number], number>> = { map: 0, normalMap: physical.isMeshPhysicalMaterial ? 0 : 3,
      roughnessMap: 2, metalnessMap: 2, aoMap: 0, emissiveMap: 0, alphaMap: 0, specularIntensityMap: 3 };
    for (const field of textureFields) {
      const texture = m[field]; if (!texture) continue;
      const target = fixed[field] ?? channelFor(source[field]?.channel ?? base)!;
      if (texture.channel !== target) { m[field] = texture.clone(); m[field]!.channel = target; }
    }
    // Keep a conservative sampler budget for native shadows, flashlight cookie,
    // environment and atlas. Rare texture-heavy physical lobes stay specialized.
    const count = () => textureFields.filter(field => m[field] && (field.startsWith('clearcoat') ? m.clearcoat > 0 : field.startsWith('sheen') ? m.sheen > 0 : field.startsWith('iridescence') ? m.iridescence > 0 : field === 'anisotropyMap' ? m.anisotropy > 0 : true)).length;
    const { white } = repositoryMaterialDefaults();
    if (physical.isMeshPhysicalMaterial && !m.specularIntensityMap && count() < 8) { m.specularIntensityMap = white.clone(); m.specularIntensityMap.channel = 3; }
    if (!m.emissiveMap && count() < 8) m.emissiveMap = white;
    material.userData.repositoryUvSchema = true;
  }
  return true;
}
