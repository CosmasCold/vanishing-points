import * as THREE from 'three';

let defaults: { white: THREE.DataTexture; normal: THREE.DataTexture; blackAtlas: THREE.DataTexture } | undefined;
export function repositoryMaterialDefaults() {
  if (!defaults) {
    const white = new THREE.DataTexture(new Uint8Array([255,255,255,255]), 1, 1);
    // Exact neutral tangent-space normal; avoid the tilt of 128/255 encodings.
    const normal = new THREE.DataTexture(new Uint16Array([0x3800,0x3800,0x3c00,0x3c00]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
    const blackAtlas = new THREE.DataTexture(new Uint8Array([0,0,0,255]), 1, 1);
    blackAtlas.channel = 1;
    for (const texture of [white, normal, blackAtlas]) { texture.generateMipmaps = false; texture.needsUpdate = true; }
    defaults = { white, normal, blackAtlas };
  }
  return defaults;
}

/** Missing maps use mathematical identities, so native sampler requirements
 * match without replacing authored maps or changing their scalar response. */
export function standardizeRepositoryFamily(material: THREE.MeshStandardMaterial) {
  const { white, normal, blackAtlas } = repositoryMaterialDefaults();
  material.map ??= white;
  material.normalMap ??= normal;
  material.roughnessMap ??= white;
  material.metalnessMap ??= white;
  material.aoMap ??= white;
  material.userData.repositoryBakedIrradiance = Boolean(material.lightMap);
  if (!material.lightMap) { material.lightMap = blackAtlas; material.lightMapIntensity = 0; }
}
