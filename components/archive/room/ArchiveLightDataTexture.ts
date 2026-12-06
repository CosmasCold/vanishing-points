import * as THREE from 'three';

export type ArchiveOrdinaryLight = THREE.PointLight | THREE.SpotLight;

/** Three RGBA32F texels per light: position/distance, color/decay,
 * direction/cone cosine. Spot penumbra cosine is stored in a fourth texel. */
export class ArchiveLightDataTexture {
  readonly texture: THREE.DataTexture;
  private data: Float32Array;
  private capacity: number;
  private readonly target = new THREE.Vector3();
  private readonly vector = new THREE.Vector3();
  private stats(): { bindings: number; updates: number; uploads: number; uploadedBytes: number; packingMs: number } | null {
    if (typeof window === 'undefined') return null;
    const host = window as unknown as { __archivePerfRecorderActive?: boolean; __archiveLightTextureStats?: Record<string, { bindings: number; updates: number; uploads: number; uploadedBytes: number; packingMs: number }> };
    if (!host.__archivePerfRecorderActive) return null;
    return (host.__archiveLightTextureStats ??= {})[this.texture.uuid] ??= { bindings: 0, updates: 0, uploads: 0, uploadedBytes: 0, packingMs: 0 };
  }

  constructor(capacity: number, maxTextureSize: number) {
    if (!Number.isInteger(capacity) || capacity < 0 || !Number.isInteger(maxTextureSize) || maxTextureSize < 4 || Math.max(1, capacity) > maxTextureSize) {
      throw new RangeError('Archive light data exceeds the supported texture size');
    }
    this.capacity = Math.max(1, capacity);
    this.data = new Float32Array(this.capacity * 16);
    this.texture = new THREE.DataTexture(this.data, 4, this.capacity, THREE.RGBAFormat, THREE.FloatType);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.flipY = false;
    this.texture.needsUpdate = true;
    this.texture.onUpdate = () => { const s = this.stats(); if (s) { s.uploads++; s.uploadedBytes += this.data.byteLength; } };
  }

  update(lights: readonly ArchiveOrdinaryLight[], camera: THREE.Camera, visible: (light: ArchiveOrdinaryLight) => boolean): boolean {
    const stats = this.stats();
    const start = stats ? performance.now() : 0;
    if (stats) stats.bindings++;
    if (lights.length > this.capacity) throw new RangeError('Archive light data texture capacity exceeded');
    let changed = false;
    const write = (index: number, value: number) => {
      const f = Math.fround(value);
      if (this.data[index] !== f) { this.data[index] = f; changed = true; }
    };
    for (let i = 0; i < this.capacity; i++) {
      const light = lights[i];
      const offset = i * 16;
      if (!light || !visible(light) || !camera.layers.test(light.layers)) {
        for (let j = 0; j < 16; j++) write(offset + j, 0);
        continue;
      }
      this.vector.setFromMatrixPosition(light.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      write(offset, this.vector.x); write(offset + 1, this.vector.y); write(offset + 2, this.vector.z); write(offset + 3, light.distance);
      write(offset + 4, light.color.r * light.intensity); write(offset + 5, light.color.g * light.intensity);
      write(offset + 6, light.color.b * light.intensity); write(offset + 7, light.decay);
      if (light instanceof THREE.SpotLight) {
        this.vector.setFromMatrixPosition(light.matrixWorld).sub(this.target.setFromMatrixPosition(light.target.matrixWorld)).transformDirection(camera.matrixWorldInverse);
        write(offset + 8, this.vector.x); write(offset + 9, this.vector.y); write(offset + 10, this.vector.z);
        write(offset + 11, Math.cos(light.angle)); write(offset + 12, Math.cos(light.angle * (1 - light.penumbra)));
      } else for (let j = 8; j < 13; j++) write(offset + j, 0);
      for (let j = 13; j < 16; j++) write(offset + j, 0);
    }
    if (changed) { this.texture.needsUpdate = true; if (stats) stats.updates++; }
    if (stats) stats.packingMs += performance.now() - start;
    return changed;
  }

  dispose(): void { this.texture.dispose(); }
}

/** GLSL 3 / WebGL2 decoder; rows are indexed independently of shader size. */
export const ARCHIVE_LIGHT_DATA_GLSL = `
uniform highp sampler2D archiveOrdinaryLights;
vec4 archiveLightTexel(int row, int column) {
  return texelFetch(archiveOrdinaryLights, ivec2(column, row), 0);
}
#if NUM_POINT_LIGHTS > 0
PointLight archiveDecodePoint(int row) {
  vec4 p = archiveLightTexel(row, 0), c = archiveLightTexel(row, 1);
  PointLight light; light.position = p.xyz; light.distance = p.w;
  light.color = c.xyz; light.decay = c.w; return light;
}
#endif
#if NUM_SPOT_LIGHTS > 0
SpotLight archiveDecodeSpot(int row) {
  vec4 p = archiveLightTexel(row, 0), c = archiveLightTexel(row, 1);
  vec4 d = archiveLightTexel(row, 2), extra = archiveLightTexel(row, 3);
  SpotLight light; light.position = p.xyz; light.distance = p.w;
  light.color = c.xyz; light.decay = c.w; light.direction = d.xyz;
  light.coneCos = d.w; light.penumbraCos = extra.x; return light;
}
#endif`;
