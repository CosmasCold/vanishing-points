import * as THREE from 'three';

export interface RepositoryIrradianceSample { position: [number, number, number]; sh: number[][]; }

/** Interpolate the offline low-frequency field on the CPU for a movable prop.
 * The GPU evaluates the same native nine SH coefficients as a room LightProbe;
 * positions/coefficients are uniforms, never source specializations. */
export function bindRepositoryIrradiance(material: THREE.Material, mesh: THREE.Mesh, samples: RepositoryIrradianceSample[], sharedFamily = false) {
  if (!samples.length || !(material instanceof THREE.MeshStandardMaterial) || (material.lightMap && !sharedFamily)) return;
  const baked = sharedFamily && material.userData.repositoryBakedIrradiance;
  const uniform = { value: Array.from({ length: 9 }, () => new THREE.Vector3()) };
  const point = new THREE.Vector3(), previous = new THREE.Vector3(Infinity, Infinity, Infinity);
  if (!baked) mesh.geometry.computeBoundingBox();
  const center = baked ? new THREE.Vector3() : mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
  const update = () => {
    if (baked) return;
    point.copy(center).applyMatrix4(mesh.matrixWorld);
    if (point.distanceToSquared(previous) < 0.000001) return;
    previous.copy(point);
    const weights = samples.map(sample => {
      const dx = point.x - sample.position[0], dz = point.z - sample.position[2];
      return 1 / (0.25 + dx * dx + dz * dz) ** 2;
    });
    const total = weights.reduce((sum, value) => sum + value, 0);
    uniform.value.forEach((coefficient, i) => {
      coefficient.set(0, 0, 0);
      samples.forEach((sample, j) => {
        coefficient.x += sample.sh[i][0] * weights[j] / total;
        coefficient.y += sample.sh[i][1] * weights[j] / total;
        coefficient.z += sample.sh[i][2] * weights[j] / total;
      });
    });
  };
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.hybridIrradiance = uniform;
    shader.fragmentShader = 'uniform vec3 hybridIrradiance[ 9 ];\n' + shader.fragmentShader.replace(
      'getLightProbeIrradiance( lightProbe, geometryNormal )', 'getLightProbeIrradiance( hybridIrradiance, geometryNormal )');
  };
  material.customProgramCacheKey = () => `${key}:spatial`;
  material.onBeforeRender = update;
  update();
}
