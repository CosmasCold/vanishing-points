import * as THREE from "three";
import { syncArchiveSurfaceResponse } from "./ArchiveSurfaceResponse";
import { partitionArchiveShadowGeometry } from "./ArchiveShadowPartition";
import { applyArchiveSpecularFootprint } from "./ArchiveSpecularFootprint";
import { applyArchiveMaterialAging, archiveAgeSurface } from "./ArchiveMaterialAging";
import { archiveMaterialSource, registerArchiveMaterialSource } from "./ArchiveMaterialSource";
import {
  ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS,
  ARCHIVE_DEPARTMENT_ROOMS,
  archiveDepartmentBounds,
} from "@/lib/archive/archiveDepartmentLayout";
import { ARCHIVE_FLOOR1_WORLD_BOUNDS, ARCHIVE_FLOOR1_ORIGIN } from "@/lib/archive/archiveFloor1Layout";
import { ARCHIVE_FLOOR2_WORLD_BOUNDS, ARCHIVE_FLOOR2_ORIGIN } from "@/lib/archive/archiveFloor2Layout";
import { ARCHIVE_FLOOR4_WORLD_BOUNDS, ARCHIVE_FLOOR4_ORIGIN } from "@/lib/archive/archiveFloor4Layout";
import { BASEMENT_BOUNDS, BASEMENT_ORIGIN } from "@/lib/archive/archiveBasementLayout";
import { isImmutableStaticTransform } from "@/lib/engine/engineLifecycle";
import { RegisteredTransformTracker, observeSubtreeTopology } from "@/lib/engine/trackedTransforms";
import { ArchiveLightDataTexture, ARCHIVE_LIGHT_DATA_GLSL } from "./ArchiveLightDataTexture";

type Practical = THREE.PointLight | THREE.SpotLight;

function isObjectChainVisible(object: THREE.Object3D): boolean {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    if (!cursor.visible) return false;
    cursor = cursor.parent;
  }
  return true;
}

function storeyBand(y: number): number {
  if (y < -9.8) return 0;
  if (y < -5.8) return 1;
  if (y < -1.8) return 2;
  if (y < 2.2) return 3;
  return 4;
}

function isInStairwellShaftBox(box: THREE.Box3): boolean {
  return box.min.x >= 18.2 && box.max.x <= 25.2 && box.min.z >= 18.9;
}

function isInStairwellShaftPoint(pos: THREE.Vector3): boolean {
  return pos.x >= 18.2 && pos.x <= 25.2 && pos.z >= 19.1;
}

function crossesOpaqueFloorSlab(bounds: THREE.Box3, lightPos: THREE.Vector3): boolean {
  if (isInStairwellShaftBox(bounds) && isInStairwellShaftPoint(lightPos)) return false;
  const lightBand = storeyBand(lightPos.y);
  const minBand = storeyBand(bounds.min.y + 0.05);
  const maxBand = storeyBand(bounds.max.y - 0.05);
  return lightBand < minBand || lightBand > maxBand;
}

const FLOOR3_DEPARTMENT_WALLS = (["east", "west"] as const).flatMap((wing) => {
  const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS[wing];
  const hallMinZ = wing === "east" ? 8.6 : 8.2;
  const hallMaxZ = wing === "east" ? 11.8 : 11.4;
  return ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
    const b = archiveDepartmentBounds(room, wing);
    const doorX = wing === "east" ? origin.x + room.centerX : origin.x - room.centerX;
    return {
      minX: b.minX,
      maxX: b.maxX,
      minZ: b.minZ,
      maxZ: b.maxZ,
      // Reach envelope: room interior + doorway apron directly onto the corridor hallway.
      reachMinX: Math.min(b.minX - 0.25, doorX - 2.1),
      reachMaxX: Math.max(b.maxX + 0.25, doorX + 2.1),
      reachMinZ: Math.min(b.minZ - 0.25, hallMinZ),
      reachMaxZ: Math.max(b.maxZ + 0.25, hallMaxZ),
      // External lights can illuminate inside the room via its doorway corridor zone.
      extMinX: doorX - 4.2,
      extMaxX: doorX + 4.2,
      extMinZ: Math.min(b.minZ - 0.2, hallMinZ),
      extMaxZ: Math.max(b.maxZ + 0.2, hallMaxZ),
    };
  });
});

function boxIntersectsRectXZ(box: THREE.Box3, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  return box.max.x >= minX && box.min.x <= maxX && box.max.z >= minZ && box.min.z <= maxZ;
}

function crossesOpaqueRoomWall(bounds: THREE.Box3, lightPos: THREE.Vector3, lightDistance: number): boolean {
  // Floor 3 masonry isolation (-0.5 <= y <= 4.1)
  if (lightPos.y < -0.5 || lightPos.y > 4.1 || bounds.max.y < -0.5 || bounds.min.y > 4.1) {
    return false;
  }

  // 1. Enclosed Department Rooms: contain interior lights to room + corridor doorway apron,
  // and block outside lights separated by solid masonry walls.
  for (let i = 0; i < FLOOR3_DEPARTMENT_WALLS.length; i++) {
    const r = FLOOR3_DEPARTMENT_WALLS[i];
    const lightInRoom =
      lightPos.x >= r.minX + 0.08 &&
      lightPos.x <= r.maxX - 0.08 &&
      lightPos.z >= r.minZ + 0.08 &&
      lightPos.z <= r.maxZ - 0.08;
    if (lightInRoom && !boxIntersectsRectXZ(bounds, r.reachMinX, r.reachMaxX, r.reachMinZ, r.reachMaxZ)) {
      return true;
    }
    const boundsStrictlyInRoom =
      bounds.min.x >= r.minX + 0.08 &&
      bounds.max.x <= r.maxX - 0.08 &&
      bounds.min.z >= r.minZ + 0.08 &&
      bounds.max.z <= r.maxZ - 0.08;
    if (
      boundsStrictlyInRoom &&
      !(
        lightPos.x >= r.extMinX &&
        lightPos.x <= r.extMaxX &&
        lightPos.z >= r.extMinZ &&
        lightPos.z <= r.extMaxZ
      )
    ) {
      return true;
    }
  }

  // 2. Carrel (|x| <= 4.5, z < 6.0) only opens North to Repository via |x| <= 1.25 at z = 6.0.
  const boundsInCarrel = bounds.max.z <= 5.95 && bounds.min.x >= -4.52 && bounds.max.x <= 4.52;
  if (boundsInCarrel) {
    if (lightPos.x > 4.55 || lightPos.x < -4.55 || lightPos.z > 14.5) return true;
    // Repository side lights blocked by the z = 6.0 masonry divider if they cannot reach the doorway segment [-1.25..1.25, 6.0].
    if (lightDistance > 0 && lightPos.z > 6.3 && Math.abs(lightPos.x) > 1.8) {
      const dxDoor = Math.max(0, Math.abs(lightPos.x) - 1.25);
      const dzDoor = lightPos.z - 6.0;
      if (Math.hypot(dxDoor, dzDoor) > lightDistance) return true;
    }
  }

  const lightInCarrelOnly = Math.abs(lightPos.x) < 4.45 && lightPos.z < 5.85;
  if (lightInCarrelOnly && (bounds.min.x > 4.55 || bounds.max.x < -4.55 || bounds.min.z > 14.5)) {
    return true;
  }

  // 3. East Wing (x >= 4.44) vs West Wing (x <= -4.44) and deep corridor wall cutoff into Repository.
  if (lightPos.x > 4.55) {
    if (bounds.max.x < 0.0) return true;
    if (lightPos.x > 9.5 && bounds.max.x <= 4.55) return true;
  }
  if (lightPos.x < -4.55) {
    if (bounds.min.x > 0.0) return true;
    if (lightPos.x < -9.5 && bounds.min.x >= -4.55) return true;
  }

  // 4. Records Room (x >= 15.5, z <= 1.35) only opens via T-Junction doorway around (21.64, 1.25).
  const lightInRecords = lightPos.x >= 15.4 && lightPos.z <= 1.0;
  if (lightInRecords && !boxIntersectsRectXZ(bounds, 15.0, 28.5, -29.0, 3.6)) {
    return true;
  }
  if (bounds.min.x >= 15.6 && bounds.max.z <= 0.8 && (lightPos.z > 4.2 || lightPos.x < 15.0)) {
    return true;
  }

  // 5. Stairwell tower (x >= 18.2, z >= 19.1) only opens via South doorway around x in [20.4, 22.9], z = 19.2.
  if (lightPos.z >= 19.15 && lightPos.x >= 18.2 && bounds.max.z < 16.5) {
    return true;
  }

  return false;
}

/** Late-mounted practicals need a first native shadow draw even when the
 * renderer and existing practicals are cached. A null map binds an RGBA fallback,
 * which is invalid for sampler2DShadow/samplerCubeShadow in Three r186. */
export function ensureArchiveShadowMaps(lights: Practical[], renderer: THREE.WebGLRenderer) {
  for (const light of lights) if (light.castShadow && !light.shadow.map && !light.userData.archiveSkipShadowEnsure && isObjectChainVisible(light)) {
    light.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
}

/** Match WebGLLights' stable shadow/cookie ordering exactly. */
function compareShadowLights(a: Practical, b: Practical) {
  return (b.castShadow ? 2 : 0) - (a.castShadow ? 2 : 0)
    + ((b as THREE.SpotLight).map ? 1 : 0) - ((a as THREE.SpotLight).map ? 1 : 0)
    || a.id - b.id;
}

/** Fragment samplers outside the selected shadow maps. Three r186 also samples
 * dfgLUT for every standard/physical material, independently of the environment.
 * Count bindings, rather than unique textures: ORM channels can occupy separate
 * sampler uniforms even when they reference the same texture object. */
export function archiveMaterialSamplerBudget(material: THREE.Material, scene: THREE.Scene, cookies: number, areaLights?: boolean) {
  const standard = material as THREE.MeshPhysicalMaterial;
  const maps = Object.values(material).filter(value => (value as THREE.Texture)?.isTexture).length;
  let count = maps + cookies;
  if (standard.isMeshStandardMaterial) {
    count += 1; // dfgLUT
    if (scene.environment && !standard.envMap) count += 1;
    if (standard.transmission > 0) count += 1;
  }
  // LTC lookup tables are bound for the entire light layout, not per receiver.
  if (areaLights === undefined) {
    areaLights = false;
    scene.traverseVisible(object => { if ((object as THREE.RectAreaLight).isRectAreaLight) areaLights = true; });
  }
  if (areaLights && standard.isMeshStandardMaterial) count += 2;
  return count;
}

export function archiveShadowLights(scene: THREE.Object3D, camera: THREE.Camera) {
  const lights: Practical[] = [];
  scene.traverseVisible(object => {
    const light = object as Practical;
    if ((light instanceof THREE.PointLight || light instanceof THREE.SpotLight) && camera.layers.test(light.layers)) lights.push(light);
  });
  return lights.sort(compareShadowLights);
}

const shadowScratchPosition = new THREE.Vector3();
const shadowScratchBox = new THREE.Box3();
const deformingBoundsScratch = new THREE.Box3();

/** Non-allocating light selection. `frusta` carries spot frusta already updated
 * for the current light layout, so a rebuild does not re-derive projection
 * matrices for every mesh. */
function collectArchiveShadowIndices(out: number[], bounds: THREE.Box3, lights: Practical[], frusta?: Map<THREE.SpotLight, THREE.Frustum>) {
  out.length = 0;
  for (let index = 0; index < lights.length; index++) {
    const light = lights[index];
    if (!light.castShadow) continue;
    // A handheld's cone moves continuously. Keep its one sampler bound so camera
    // turns do not compile alternating shadow variants throughout the Archive.
    if (light.userData.archiveDynamicShadow) { out.push(index); continue; }
    light.getWorldPosition(shadowScratchPosition);
    if (crossesOpaqueFloorSlab(bounds, shadowScratchPosition)) continue;
    if (crossesOpaqueRoomWall(bounds, shadowScratchPosition, light.distance)) continue;
    // Conservative sphere against the complete renderable bounds. No distance
    // approximation to a mesh origin and no camera-relative shadow selection.
    if (light.distance > 0 && bounds.distanceToPoint(shadowScratchPosition) > light.distance + 0.1) continue;
    if (light instanceof THREE.SpotLight && light.distance > 0) {
      let frustum = frusta?.get(light);
      if (!frustum) {
        light.shadow.updateMatrices(light);
        frustum = light.shadow.getFrustum();
      }
      shadowScratchBox.copy(bounds).expandByScalar(0.15);
      if (!frustum.intersectsBox(shadowScratchBox)) continue;
    }
    out.push(index);
  }
  return out;
}

function collectArchiveDirectLightIndices(out: number[], bounds: THREE.Box3, lights: Practical[]) {
  out.length = 0;
  for (let index = 0; index < lights.length; index++) {
    const light = lights[index];
    if (light.userData.archiveDynamicShadow) { out.push(index); continue; }
    // Intensity is a uniform, not shader topology. Probe muting and fixture
    // modulation must never create different material/light variants.
    light.getWorldPosition(shadowScratchPosition);
    if (crossesOpaqueFloorSlab(bounds, shadowScratchPosition)) continue;
    if (crossesOpaqueRoomWall(bounds, shadowScratchPosition, light.distance)) continue;
    if (light.distance <= 0 || bounds.distanceToPoint(shadowScratchPosition) <= light.distance + .2) out.push(index);
  }
  return out;
}

export function archiveLocalShadowIndices(bounds: THREE.Box3, lights: Practical[]) {
  return collectArchiveShadowIndices([], bounds, lights);
}

/** Finite lights contribute exactly zero beyond their authored attenuation
 * radius. A margin encloses fixture sway/quantization; moving torch is retained. */
export function archiveDirectLightIndices(bounds: THREE.Box3, lights: Practical[]) {
  return collectArchiveDirectLightIndices([], bounds, lights);
}

/** Expand only contributing iterations using Three's own unroll substitutions.
 * Do this before driver compilation, rather than asking the driver to optimize
 * dozens of repeated physical BRDF bodies whose attenuation is always zero. */
export function specializeArchiveLightLoops(source: string, pointIndices: number[], spotIndices: number[]) {
  for (const [kind, indices] of [['POINT', pointIndices], ['SPOT', spotIndices]] as const) {
    const pattern = new RegExp(`#pragma unroll_loop_start\\s+for\\s*\\(\\s*int\\s+i\\s*=\\s*0\\s*;\\s*i\\s*<\\s*NUM_${kind}_LIGHTS\\s*;\\s*i\\s*\\+\\+\\s*\\)\\s*{([\\s\\S]+?)}\\s+#pragma unroll_loop_end`,'g');
    source = source.replace(pattern, (_, body: string) => indices.map(index =>
      `{\n${body.replace(/\[\s*i\s*\]/g, `[ ${index} ]`).replace(/UNROLLED_LOOP_INDEX/g, String(index))}\n}`).join('\n'));
  }
  return source;
}

/** A reference to global light 19 otherwise makes the driver reflect/upload
 * every array element up to 19, even when a receiver uses only two lights.
 * Compact the binding, retaining the native view-space light objects and BRDF.
 * Shadow/cookie indices remain in the original registry and are untouched. */
export function compactArchiveLightUniforms(shader: THREE.WebGLProgramParametersWithUniforms,
  pointIndices: number[], spotIndices: number[]) {
  let pars = THREE.ShaderChunk.lights_pars_begin;
  for (const [kind, indices] of [['Point', pointIndices], ['Spot', spotIndices]] as const) {
    const nativeName = `${kind.toLowerCase()}Lights`, name = `archive${kind}Lights`;
    const native = shader.uniforms[nativeName];
    if (!native) continue;
    const values: unknown[] = new Array(indices.length);
    shader.uniforms[name] = { get value() {
      for (let slot = 0; slot < indices.length; slot++) values[slot] = native.value[indices[slot]];
      return values;
    } };
    pars = pars.replace(`uniform ${kind}Light ${nativeName}[ NUM_${kind.toUpperCase()}_LIGHTS ];`,
      indices.length ? `uniform ${kind}Light ${name}[ ${indices.length} ];` : '');
    shader.fragmentShader = shader.fragmentShader.replace(new RegExp(`\\b${nativeName}\\[\\s*(\\d+)\\s*\\]`, 'g'),
      (_, index: string) => {
        const slot = indices.indexOf(Number(index));
        if (slot < 0) throw new Error(`Archive light ${nativeName}[${index}] missing from compact registry`);
        return `${name}[ ${slot} ]`;
      });
  }
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_pars_begin>', pars);
}

const LIGHT_SLOT_BUCKETS = [4, 8, 12, 16, 24, 32] as const;
const NEUTRAL_POINT_LIGHT = {
  position: new THREE.Vector3(0, -9999, 0),
  color: new THREE.Color(0, 0, 0),
  distance: 1,
  decay: 2,
};
const NEUTRAL_SPOT_LIGHT = {
  position: new THREE.Vector3(0, -9999, 0),
  direction: new THREE.Vector3(0, -1, 0),
  color: new THREE.Color(0, 0, 0),
  distance: 1,
  coneCos: 0,
  penumbraCos: 0,
  decay: 2,
};

function padArchiveLightIndices(indices: number[]): number[] {
  if (indices.length === 0) return indices;
  let target = Math.ceil(indices.length / 8) * 8;
  for (let i = 0; i < LIGHT_SLOT_BUCKETS.length; i++) {
    if (LIGHT_SLOT_BUCKETS[i] >= indices.length) {
      target = LIGHT_SLOT_BUCKETS[i];
      break;
    }
  }
  if (target === indices.length) return indices;
  const padded = indices.slice();
  while (padded.length < target) padded.push(-1);
  return padded;
}

function orderCanonicalLocalLights(
  rawIndices: number[],
  priorityIndices: number[],
  secondaryIndices: number[] = [],
): number[] {
  if (rawIndices.length <= 1) return rawIndices;
  const rawSet = new Set(rawIndices);
  const ordered: number[] = [];
  const added = new Set<number>();
  const push = (idx: number) => {
    if (rawSet.has(idx) && !added.has(idx)) {
      added.add(idx);
      ordered.push(idx);
    }
  };
  for (let i = 0; i < priorityIndices.length; i++) push(priorityIndices[i]);
  for (let i = 0; i < secondaryIndices.length; i++) push(secondaryIndices[i]);
  for (let i = 0; i < rawIndices.length; i++) {
    if (!added.has(rawIndices[i])) {
      added.add(rawIndices[i]);
      ordered.push(rawIndices[i]);
    }
  }
  return ordered;
}

export function installArchiveLocalShadowShader(material: THREE.Material, points: Practical[], spots: Practical[], pointIndicesRaw: number[], spotIndicesRaw: number[],
  pointLightIndicesRaw = points.map((_, index) => index), spotLightIndicesRaw = spots.map((_, index) => index), textureMaxSize?: number, mode: 'A' | 'B' | 'C' = 'C') {
  const rawCookieIndices = spots.flatMap((light, i) => (light as THREE.SpotLight | undefined)?.map ? [i] : [])
    .filter(i => spotIndicesRaw.includes(i) || spotLightIndicesRaw.includes(i));
  // Put cookie-bearing shadow lights before shadow-only ones, and place all shadow/cookie
  // lights at leading local slots [0..k-1] so identical shadow counts share one shader program.
  const pointIndices = pointIndicesRaw.slice().sort((a, b) => a - b);
  const spotIndices = spotIndicesRaw.slice().sort((a, b) => {
    const aCookie = rawCookieIndices.includes(a) ? 0 : 1;
    const bCookie = rawCookieIndices.includes(b) ? 0 : 1;
    return aCookie !== bCookie ? aCookie - bCookie : a - b;
  });
  const pointLightIndices = padArchiveLightIndices(orderCanonicalLocalLights([...new Set([...pointIndices, ...pointLightIndicesRaw])], pointIndices));
  const orderedCookies = [...spotIndices.filter(i => rawCookieIndices.includes(i)), ...rawCookieIndices.filter(i => !spotIndices.includes(i))];
  const spotLightIndices = padArchiveLightIndices(orderCanonicalLocalLights([...new Set([...spotIndices, ...orderedCookies, ...spotLightIndicesRaw])], spotIndices, orderedCookies));
  const original = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey.bind(material);
  const pointShadowLights = pointIndices.map(index => points[index]);
  const spotShadowLights = spotIndices.map(index => spots[index]);
  const pointDirectLights = pointLightIndices.map(index => (index >= 0 ? points[index] : null));
  const spotDirectLights = spotLightIndices.map(index => (index >= 0 ? spots[index] : null));
  const cookieIndices = orderedCookies;
  const pointSpecialCount = pointIndices.length;
  const spotSpecialCount = new Set([...spotIndices, ...cookieIndices]).size;
  const pointActiveCount = pointLightIndices.filter(index => index >= 0).length;
  const spotActiveCount = spotLightIndices.filter(index => index >= 0).length;
  const ordinaryPoints = pointLightIndices.slice(pointSpecialCount).filter(i => i >= 0).map(i => points[i]);
  const ordinarySpots = spotLightIndices.slice(spotSpecialCount).filter(i => i >= 0).map(i => spots[i]);
  const ordinaryLights = [...ordinaryPoints, ...ordinarySpots];
  const lightData = textureMaxSize === undefined ? null : new ArchiveLightDataTexture(ordinaryLights.length, textureMaxSize);
  if (lightData) material.addEventListener('dispose', () => lightData.dispose());
  const spotCookieLights = cookieIndices.map(index => spots[index]);
  const structural = material.shadowSide === THREE.DoubleSide;
  // The stable Archive registry includes hidden storeys. Three's native uniform
  // arrays include only visible lights, so registry offsets cannot index them.
  // Keep bindings attached to fixtures and use the actual draw camera (including
  // each probe face) for the same view-space conversion as WebGLLights.
  let drawCamera: THREE.Camera | undefined;
  const beforeDraw = material.onBeforeRender;
  material.onBeforeRender = function (...args) {
    drawCamera = args[2];
    if (lightData) lightData.update(ordinaryLights, drawCamera, isObjectChainVisible);
    beforeDraw.apply(this, args);
  };
  const directUniforms = (bound: (Practical | null)[], neutral: typeof NEUTRAL_POINT_LIGHT | typeof NEUTRAL_SPOT_LIGHT) => {
    const values = bound.map(() => ({ ...NEUTRAL_SPOT_LIGHT,
      position: new THREE.Vector3(), direction: new THREE.Vector3(), color: new THREE.Color() }));
    const target = new THREE.Vector3();
    return { get value() {
      for (let i = 0; i < bound.length; i++) {
        const light = bound[i], value = values[i];
        if (!light || !drawCamera || !isObjectChainVisible(light) || !drawCamera.layers.test(light.layers)) {
          value.color.setRGB(0, 0, 0);
          value.position.copy(neutral.position);
          continue;
        }
        value.position.setFromMatrixPosition(light.matrixWorld).applyMatrix4(drawCamera.matrixWorldInverse);
        value.color.copy(light.color).multiplyScalar(light.intensity);
        value.distance = light.distance;
        value.decay = light.decay;
        if (light instanceof THREE.SpotLight) {
          value.direction.setFromMatrixPosition(light.matrixWorld)
            .sub(target.setFromMatrixPosition(light.target.matrixWorld)).transformDirection(drawCamera.matrixWorldInverse);
          value.coneCos = Math.cos(light.angle);
          value.penumbraCos = Math.cos(light.angle * (1 - light.penumbra));
        }
      }
      return values;
    } };
  };
  const shadowUniforms = (bound: Practical[]) => {
    const values = bound.map(() => ({ shadowIntensity: 0, shadowBias: 0, shadowNormalBias: 0,
      shadowRadius: 1, shadowMapSize: new THREE.Vector2(), shadowCameraNear: 1, shadowCameraFar: 1000 }));
    return { get value() {
      bound.forEach((light, i) => {
        const shadow = light.shadow, value = values[i];
        value.shadowIntensity = isObjectChainVisible(light) ? shadow.intensity : 0;
        value.shadowBias = shadow.bias;
        // Structural receivers use the same shader and sampler interface. Bias
        // is per-material data: clamp here rather than specializing vertex GLSL.
        value.shadowNormalBias = structural ? Math.min(shadow.normalBias, 0.004) : shadow.normalBias;
        value.shadowRadius = shadow.radius;
        value.shadowMapSize.copy(shadow.mapSize);
        value.shadowCameraNear = shadow.camera.near;
        value.shadowCameraFar = shadow.camera.far;
      });
      return values;
    } };
  };

  const coordinates = {
    Point: pointIndices,
    Spot: [...new Set([...spotIndices, ...cookieIndices])],
  };
  const spotCoordinateLights = coordinates.Spot.map(index => spots[index]);
  // Slot ordering is canonical: shadowed lights first, shared shadow/cookie
  // spots first within that group, then cookie-only spots. Fixture identity is
  // carried by uniform bindings, never by generated shader source or its key.
  const sharedSpotCount = spotIndices.filter(i => rawCookieIndices.includes(i)).length;
  // These are the counts used by the generated source and its uniform bindings,
  // independent of portal visibility. The pinned WebGLPrograms integration reads
  // them BEFORE both cache-key generation and native define substitution.
  // Do not normalize any material/geometry/pass features or other light families.
  if (mode === 'A' || mode === 'B') Object.defineProperty(material, Symbol.for('vp.archive.localLightLayout'), { configurable: true, value: Object.freeze({
    numPointLights: pointLightIndices.length,
    numSpotLights: spotLightIndices.length,
    numPointLightShadows: pointIndices.length,
    numSpotLightShadows: spotIndices.length,
    numSpotLightMaps: cookieIndices.length,
    numSpotLightShadowsWithMaps: sharedSpotCount,
  }) });
  const signature = `local-shadow-v10:${mode}:${lightData ? 'data-texture' : `p${pointLightIndices.length}:s${spotLightIndices.length}`}:ph${pointIndices.length}:sh${spotIndices.length}:cookies${cookieIndices.length}:shared${sharedSpotCount}`;

  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    const definitions: string[] = [];

    // Compact vertex & fragment shadow coordinate / matrix / struct arrays using local slots
    // so zones with matching local topology reuse one WebGLProgram regardless of global light IDs.
    let vertexPars = THREE.ShaderChunk.shadowmap_pars_vertex;
    let fragmentPars = THREE.ShaderChunk.shadowmap_pars_fragment;
    let vertex = THREE.ShaderChunk.shadowmap_vertex;

    for (const [kind, indices] of [['Point', coordinates.Point], ['Spot', coordinates.Spot]] as const) {
      const count = kind === 'Point' ? 'NUM_POINT_LIGHT_SHADOWS' : 'NUM_SPOT_LIGHT_COORDS';
      const oldName = kind === 'Point' ? 'vPointShadowCoord' : 'vSpotLightCoord';
      const oldDeclaration = `varying vec4 ${oldName}[ ${count} ];`;
      const compact = indices.length ? `varying vec4 archive${kind}Coord[ ${indices.length} ];` : '';
      vertexPars = vertexPars.replace(oldDeclaration, compact);
      fragmentPars = fragmentPars.replace(oldDeclaration, compact);
    }

    // Compact pointShadowMatrix / pointLightShadows in vertex & fragment
    if (coordinates.Point.length > 0) {
      vertexPars = vertexPars
        .replace('uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];', `uniform mat4 archivePointShadowMatrix[ ${coordinates.Point.length} ];`)
        .replace('uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];', `uniform PointLightShadow archivePointLightShadows[ ${coordinates.Point.length} ];`);
      fragmentPars = fragmentPars
        .replace('uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];', `uniform PointLightShadow archivePointLightShadows[ ${coordinates.Point.length} ];`);
      const nativePMat = shader.uniforms.pointShadowMatrix;
      if (nativePMat) {
        const vals: unknown[] = new Array(coordinates.Point.length);
        shader.uniforms.archivePointShadowMatrix = {
          get value() {
            for (let slot = 0; slot < coordinates.Point.length; slot++) vals[slot] = pointShadowLights[slot].shadow.matrix;
            return vals;
          },
        };
      }
      const nativePShad = shader.uniforms.pointLightShadows;
      if (nativePShad) {
        shader.uniforms.archivePointLightShadows = shadowUniforms(pointShadowLights);
      }
    } else {
      vertexPars = vertexPars
        .replace('uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];', '')
        .replace('uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];', '');
      fragmentPars = fragmentPars
        .replace('uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];', '');
    }

    // Compact spotLightMatrix / spotLightShadows / spotLightMap in vertex & fragment
    if (coordinates.Spot.length > 0) {
      vertexPars = vertexPars.replace('uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];', `uniform mat4 archiveSpotLightMatrix[ ${coordinates.Spot.length} ];`);
      const nativeSMat = shader.uniforms.spotLightMatrix;
      if (nativeSMat) {
        const vals: unknown[] = new Array(coordinates.Spot.length);
        shader.uniforms.archiveSpotLightMatrix = {
          get value() {
            for (let slot = 0; slot < coordinates.Spot.length; slot++) vals[slot] = spotCoordinateLights[slot].shadow.matrix;
            return vals;
          },
        };
      }
    } else {
      vertexPars = vertexPars.replace('uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];', '');
    }

    if (spotIndices.length > 0) {
      vertexPars = vertexPars.replace('uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];', `uniform SpotLightShadow archiveSpotLightShadows[ ${spotIndices.length} ];`);
      fragmentPars = fragmentPars.replace('uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];', `uniform SpotLightShadow archiveSpotLightShadows[ ${spotIndices.length} ];`);
      const nativeSShad = shader.uniforms.spotLightShadows;
      if (nativeSShad) {
        shader.uniforms.archiveSpotLightShadows = shadowUniforms(spotShadowLights);
      }
    } else {
      vertexPars = vertexPars.replace('uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];', '');
      fragmentPars = fragmentPars.replace('uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];', '');
    }

    const cookieDecls = spotCookieLights.map((boundSpot, slot) => {
      const name = `archiveSpotCookieMap${slot}`;
      shader.uniforms[name] = {
        get value() {
          return (boundSpot as THREE.SpotLight | undefined)?.map ?? null;
        },
      };
      return `uniform sampler2D ${name};`;
    }).join('\n');
    fragmentPars = fragmentPars.replace(
      /uniform sampler2D spotLightMap\[\s*NUM_SPOT_LIGHT_MAPS\s*\];/,
      cookieDecls,
    );

    // Replace unroll loops in shadowmap_vertex with exact local compact slot expansions
    vertex = vertex.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_POINT_LIGHT_SHADOWS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => coordinates.Point.map((_, slot) => {
        const bias = `archivePointLightShadows[ ${slot} ].shadowNormalBias`;
        return `{\nshadowWorldPosition = worldPosition + vec4( shadowWorldNormal * ${bias}, 0 );\narchivePointCoord[ ${slot} ] = archivePointShadowMatrix[ ${slot} ] * shadowWorldPosition;\n}`;
      }).join('\n'),
    );
    vertex = vertex.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_SPOT_LIGHT_COORDS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => coordinates.Spot.map((globalIndex, coordSlot) => {
        const shadowSlot = spotIndices.indexOf(globalIndex);
        const biasLine = shadowSlot >= 0
          ? `#if defined( USE_SHADOWMAP )\nshadowWorldPosition.xyz += shadowWorldNormal * archiveSpotLightShadows[ ${shadowSlot} ].shadowNormalBias;\n#endif`
          : '';
        return `{\nshadowWorldPosition = worldPosition;\n${biasLine}\narchiveSpotCoord[ ${coordSlot} ] = archiveSpotLightMatrix[ ${coordSlot} ] * shadowWorldPosition;\n}`;
      }).join('\n'),
    );

    for (const [kind, boundLights] of [['Point', pointShadowLights], ['Spot', spotShadowLights]] as const) {
      const point = kind === 'Point';
      const declarations = boundLights.map((boundLight, slot) => {
        const name = `archive${kind}Map${slot}`;
        shader.uniforms[name] = {
          get value() {
            const map = boundLight?.shadow?.map;
            return map?.depthTexture ?? map?.texture ?? null;
          },
        };
        return `uniform ${point ? 'samplerCubeShadow' : 'sampler2DShadow'} ${name};`;
      }).join('\n');
      if (declarations) {
        definitions.push(`#if defined(USE_SHADOWMAP) && NUM_${kind.toUpperCase()}_LIGHT_SHADOWS > 0\n${declarations}\n#endif`);
      }
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <shadowmap_pars_vertex>', vertexPars)
      .replace('#include <shadowmap_vertex>', vertex);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <shadowmap_pars_fragment>',
      fragmentPars + '\n' + definitions.join('\n'),
    );

    // Specialize lights_fragment_begin & shadowmask_pars_fragment using pure local slots
    let lightsBegin = THREE.ShaderChunk.lights_fragment_begin;
    lightsBegin = lightsBegin.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_POINT_LIGHTS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => pointLightIndices.slice(0, mode === 'A' ? pointLightIndices.length : pointSpecialCount).map((globalIndex, localSlot) => {
        const shadowSlot = pointIndices.indexOf(globalIndex);
        const shadowBlock = shadowSlot >= 0
          ? `#if defined( USE_SHADOWMAP ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
pointLightShadow = archivePointLightShadows[ ${shadowSlot} ];
directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( archivePointMap${shadowSlot}, pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, archivePointCoord[ ${shadowSlot} ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
#endif`
          : '';
        return `{\npointLight = archivePointLights[ ${localSlot} ];\ngetPointLightInfo( pointLight, geometryPosition, directLight );\n${shadowBlock}\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}`;
      }).join('\n') + (mode === 'A' ? '' : lightData ? `\nfor ( int archiveIndex = 0; archiveIndex < archivePointLightCount; ++archiveIndex ) {\npointLight = archiveDecodePoint( archiveIndex );\ngetPointLightInfo( pointLight, geometryPosition, directLight );\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}` : pointLightIndices.length ? `\nfor ( int archiveIndex = ${pointSpecialCount}; archiveIndex < ${pointLightIndices.length}; ++archiveIndex ) {\nif ( archiveIndex >= archivePointLightCount ) break;\npointLight = archivePointLights[ archiveIndex ];\ngetPointLightInfo( pointLight, geometryPosition, directLight );\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}` : ''),
    );
    lightsBegin = lightsBegin.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_SPOT_LIGHTS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => spotLightIndices.slice(0, mode === 'A' ? spotLightIndices.length : spotSpecialCount).map((globalIndex, localSlot) => {
        const cookieSlot = cookieIndices.indexOf(globalIndex);
        const shadowSlot = spotIndices.indexOf(globalIndex);
        const coordSlot = coordinates.Spot.indexOf(globalIndex);
        const cookieBlock = cookieSlot >= 0 && coordSlot >= 0
          ? `spotLightCoord = archiveSpotCoord[ ${coordSlot} ].xyz / archiveSpotCoord[ ${coordSlot} ].w;
inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
spotColor = texture2D( archiveSpotCookieMap${cookieSlot}, spotLightCoord.xy );
directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;`
          : '';
        const shadowBlock = shadowSlot >= 0 && coordSlot >= 0
          ? `#if defined( USE_SHADOWMAP )
spotLightShadow = archiveSpotLightShadows[ ${shadowSlot} ];
directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( archiveSpotMap${shadowSlot}, spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, archiveSpotCoord[ ${coordSlot} ] ) : 1.0;
#endif`
          : '';
        return `{\nspotLight = archiveSpotLights[ ${localSlot} ];\ngetSpotLightInfo( spotLight, geometryPosition, directLight );\n${cookieBlock}\n${shadowBlock}\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}`;
      }).join('\n') + (mode === 'A' ? '' : lightData ? `\nfor ( int archiveIndex = 0; archiveIndex < archiveSpotLightCount; ++archiveIndex ) {\nspotLight = archiveDecodeSpot( archivePointLightCount + archiveIndex );\ngetSpotLightInfo( spotLight, geometryPosition, directLight );\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}` : spotLightIndices.length ? `\nfor ( int archiveIndex = ${spotSpecialCount}; archiveIndex < ${spotLightIndices.length}; ++archiveIndex ) {\nif ( archiveIndex >= archiveSpotLightCount ) break;\nspotLight = archiveSpotLights[ archiveIndex ];\ngetSpotLightInfo( spotLight, geometryPosition, directLight );\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n}` : ''),
    );
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lightsBegin);

    let shadowMask = THREE.ShaderChunk.shadowmask_pars_fragment;
    shadowMask = shadowMask.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_SPOT_LIGHT_SHADOWS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => spotIndices.map((globalIndex, slot) => {
        const coordSlot = coordinates.Spot.indexOf(globalIndex);
        return `{\nspotLight = archiveSpotLightShadows[ ${slot} ];\nshadow *= receiveShadow ? getShadow( archiveSpotMap${slot}, spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, archiveSpotCoord[ ${coordSlot} ] ) : 1.0;\n}`;
      }).join('\n'),
    );
    shadowMask = shadowMask.replace(
      /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*NUM_POINT_LIGHT_SHADOWS\s*;\s*i\s*\+\+\s*\)\s*\{([\s\S]+?)\}\s+#pragma unroll_loop_end/,
      () => pointIndices.map((_, slot) =>
        `{\npointLight = archivePointLightShadows[ ${slot} ];\nshadow *= receiveShadow ? getPointShadow( archivePointMap${slot}, pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, archivePointCoord[ ${slot} ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;\n}`,
      ).join('\n'),
    );
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', shadowMask);

    if (!(material as THREE.ShadowMaterial).isShadowMaterial) {
      let pars = THREE.ShaderChunk.lights_pars_begin;
      for (const [kind, boundList, neutralLight] of [
        ['Point', pointDirectLights, NEUTRAL_POINT_LIGHT],
        ['Spot', spotDirectLights, NEUTRAL_SPOT_LIGHT],
      ] as const) {
        const nativeName = `${kind.toLowerCase()}Lights`;
        const name = `archive${kind}Lights`;
        const native = shader.uniforms[nativeName];
        const specialCount = kind === 'Point' ? pointSpecialCount : spotSpecialCount;
        const uniformList = lightData ? boundList.slice(0, specialCount) : boundList;
        if (native && uniformList.length) {
          shader.uniforms[name] = directUniforms(uniformList, neutralLight);
        }
        if (lightData || boundList.length) {
          const countName = `archive${kind}LightCount`;
          shader.uniforms[countName] = { value: lightData ? (kind === 'Point' ? ordinaryPoints.length : ordinarySpots.length) : (kind === 'Point' ? pointActiveCount : spotActiveCount) };
          pars += `\nuniform int ${countName};\n`;
        }
        pars = pars.replace(
          `uniform ${kind}Light ${nativeName}[ NUM_${kind.toUpperCase()}_LIGHTS ];`,
          uniformList.length ? `uniform ${kind}Light ${name}[ ${uniformList.length} ];` : '',
        );
      }
      if (lightData) { shader.uniforms.archiveOrdinaryLights = { value: lightData.texture }; pars += ARCHIVE_LIGHT_DATA_GLSL; }
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_pars_begin>', pars);
    }
  };
  material.customProgramCacheKey = () => `${cacheKey()}:${signature}`;
}

/** One light zone per storey, the same granularity as the authoring-era zones
 * (records already spans 12.5 x 30 m). Splitting a storey into cells multiplies
 * material variants without improving the light set a plate can see. */
const floorLightZone = (
  prefix: string,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  elevation: number,
) => ({
  name: prefix,
  box: new THREE.Box3(
    new THREE.Vector3(bounds.minX, elevation - 0.6, bounds.minZ),
    new THREE.Vector3(bounds.maxX, elevation + 3.9, bounds.maxZ),
  ),
});

const departmentLightZones = (["east", "west"] as const).flatMap((wing) =>
  ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
    const b = archiveDepartmentBounds(room, wing);
    return {
      name: `department-${room.id}`,
      box: new THREE.Box3(
        new THREE.Vector3(b.minX, -0.5, b.minZ),
        new THREE.Vector3(b.maxX, 4.2, b.maxZ),
      ),
    };
  }),
);

export const ARCHIVE_ZONES = [
  { name: 'carrel', box: new THREE.Box3(new THREE.Vector3(-4.48, -1, -3.5), new THREE.Vector3(4.48, 5, 5.95)) },
  { name: 'repository', box: new THREE.Box3(new THREE.Vector3(-4.48, -1, 5.95), new THREE.Vector3(4.48, 5, 14.5)) },
  // East Wing corridor & per-room departments (per-room zones keep each room shader to ~3-6 local lights)
  { name: 'corridor-west', box: new THREE.Box3(new THREE.Vector3(4.48, -1, 8.5), new THREE.Vector3(12.0, 5, 11.9)) },
  { name: 'corridor-east', box: new THREE.Box3(new THREE.Vector3(12.0, -1, 8.5), new THREE.Vector3(19.0, 5, 11.9)) },
  { name: 't-junction-north', box: new THREE.Box3(new THREE.Vector3(19.0, -1, 10.2), new THREE.Vector3(24.5, 5, 19.1)) },
  { name: 't-junction-south', box: new THREE.Box3(new THREE.Vector3(19.0, -1, 1.3), new THREE.Vector3(24.5, 5, 10.2)) },
  // West Wing mirror corridor
  { name: 'west-corridor-east', box: new THREE.Box3(new THREE.Vector3(-12.0, -1, 8.1), new THREE.Vector3(-4.48, 5, 11.5)) },
  { name: 'west-corridor-west', box: new THREE.Box3(new THREE.Vector3(-19.0, -1, 8.1), new THREE.Vector3(-12.0, 5, 11.5)) },
  { name: 'west-t-junction-north', box: new THREE.Box3(new THREE.Vector3(-24.5, -1, 9.8), new THREE.Vector3(-19.0, 5, 18.8)) },
  { name: 'west-t-junction-south', box: new THREE.Box3(new THREE.Vector3(-24.5, -1, 1.2), new THREE.Vector3(-19.0, 5, 9.8)) },
  ...departmentLightZones,
  // Records (split north/mid/south to avoid compiling all 28 lights across 30m) & Stairwell
  { name: 'records-north', box: new THREE.Box3(new THREE.Vector3(15.5, -1, -8.5), new THREE.Vector3(28.0, 5, 1.4)) },
  { name: 'records-mid', box: new THREE.Box3(new THREE.Vector3(15.5, -1, -18.5), new THREE.Vector3(28.0, 5, -8.5)) },
  { name: 'records-south', box: new THREE.Box3(new THREE.Vector3(15.5, -1, -28.5), new THREE.Vector3(28.0, 5, -18.5)) },
  { name: 'stairwell-upper', box: new THREE.Box3(new THREE.Vector3(18.2, -0.2, 19.1), new THREE.Vector3(25.2, 8.2, 26.0)) },
  { name: 'stairwell-lower', box: new THREE.Box3(new THREE.Vector3(18.2, -12.4, 19.1), new THREE.Vector3(25.2, -0.2, 26.0)) },
  // Below-ground and upper storeys split cleanly into south/north halves so each shader stays compact.
  floorLightZone('basement-south', {
    minX: BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[0],
    maxX: BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[2],
    minZ: BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[1],
    maxZ: BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[1] / 2,
  }, BASEMENT_ORIGIN.elevation),
  floorLightZone('basement-north', {
    minX: BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[0],
    maxX: BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[2],
    minZ: BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[1] / 2,
    maxZ: BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[3],
  }, BASEMENT_ORIGIN.elevation),
  floorLightZone('floor1-south', { ...ARCHIVE_FLOOR1_WORLD_BOUNDS, maxZ: 9.6 }, ARCHIVE_FLOOR1_ORIGIN.elevation),
  floorLightZone('floor1-north', { ...ARCHIVE_FLOOR1_WORLD_BOUNDS, minZ: 9.6 }, ARCHIVE_FLOOR1_ORIGIN.elevation),
  floorLightZone('floor2-south', { ...ARCHIVE_FLOOR2_WORLD_BOUNDS, maxZ: 9.6 }, ARCHIVE_FLOOR2_ORIGIN.elevation),
  floorLightZone('floor2-north', { ...ARCHIVE_FLOOR2_WORLD_BOUNDS, minZ: 9.6 }, ARCHIVE_FLOOR2_ORIGIN.elevation),
  floorLightZone('floor4', ARCHIVE_FLOOR4_WORLD_BOUNDS, ARCHIVE_FLOOR4_ORIGIN.elevation),
] as const;
export const ARCHIVE_SPATIAL_ZONES = ARCHIVE_ZONES;

type Zone = (typeof ARCHIVE_ZONES)[number];

/** Cached zone light selection. Shared by every mesh inside the zone until the
 * light layout of that zone actually changes. */
type ZoneLightSet = { pi: number[]; si: number[]; pli: number[]; sli: number[]; fixtures: string };

type MeshRecord = {
  /** `zone` records only depend on that zone's cached sets; `layout` records
   * (large, deforming or budget-limited surfaces) depend on the whole layout. */
  scope: "zone" | "layout";
  zone: Zone | null;
  revision: number;
  matrix: THREE.Matrix4;
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
};

export type ArchiveLocalShadowStats = {
  prepares: number; graphWalks: number; objectsScanned: number; lights: number;
  zoneRebuilds: number; zoneRecomputes: number; spotFrustumUpdates: number;
  meshes: number; meshRecomputes: number; meshCacheHits: number;
  materialSyncs: number; variantLookups: number; variantsCreated: number;
  scanMs: number; zoneMs: number; meshMs: number; prepareMs: number;
  maxPrepareMs: number; lastPrepareMs: number; layoutRevision: number;
  zoneRevisions: Record<string, number>;
};

/** Retain native light output, PCF filtering, shadow cameras and cached maps.
 * Only omit shadow samplers for lights with provably zero influence on a mesh.
 * Variants share all authored textures and preserve existing shader hooks.
 *
 * Runtime work is split by stability:
 * - one scene scan per prepared frame (lights + area lights + meshes),
 * - a versioned light-layout signature that alone can invalidate zone sets,
 * - per-zone revisions, so an unrelated room's light change keeps every other
 *   room's material specialisation untouched,
 * - per-mesh records keyed by revision, geometry, material and world matrix.
 */
export function installArchiveLocalShadows(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const params = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search);
  const requested = params?.get('archiveLighting');
  const mode: 'A' | 'B' | 'C' = params?.get('archiveDiagnostics') === '1' && (requested === 'A' || requested === 'B' || requested === 'C') ? requested : 'A';
  scene.userData.archiveLightingMode = mode;
  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const variants = new Map<string, THREE.Material>();
  const sources = new WeakMap<THREE.Material, THREE.Material>();
  const agingSurfaces = new WeakMap<THREE.Material, ReturnType<typeof archiveAgeSurface>>();
  const partitions = new Map<THREE.Mesh, { geometry: THREE.BufferGeometry; empty: THREE.BufferGeometry; meshes: THREE.Mesh[] }>();
  const containerMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  containerMaterial.name = 'archive-shadow-spatial-container';
  const cachedMeshes = new WeakMap<THREE.Mesh, MeshRecord>();
  // Registered shadow receivers, checked for transform changes. Bounded by
  // registered receivers (never a full-scene walk), and authored-immutable
  // plates are exempt from the per-frame sweep: they can only be re-checked by
  // a full invalidation pass, so the recurring cost tracks movable props only.
  const tracker = new RegisteredTransformTracker<MeshRecord>();
  const bounds = new THREE.Box3();
  const meshCenter = new THREE.Vector3();
  const synced = new Set<THREE.Material>();

  // Reusable scan buffers: never allocated on the hot path.
  const lights: Practical[] = [];
  const points: Practical[] = [];
  const spots: Practical[] = [];
  const meshes: THREE.Mesh[] = [];
  let areaLights = false;
  let cookies = 0;

  // Versioned light layout. `layoutRevision` only advances when the light
  // registry, its shadow/cookie configuration or a static light's 50 cm
  // position cell changes, which is the only thing that can change a zone set.
  let layoutFields: number[] = [];
  let previousLayout: number[] = [];
  let layoutRevision = 0;
  const zoneSets = new Map<string, ZoneLightSet>();
  const zoneRevisions = new Map<string, number>();
  let zonesBuilt = false;
  let spotFrusta = new Map<THREE.SpotLight, THREE.Frustum>();

  // Static fixtures sway a few millimetres with their pendant response. Grid
  // quantization of their position flips cells at cell borders, rebuilds every
  // zone on that frame, invalidates every mesh record and creates new shader
  // variants that link during play (measured 0.45-3.2 s freezes). Track a
  // hysteresis baseline instead: a fixture counts as moved only after 35 cm, so
  // ordinary sway leaves the layout, zone sets and compiled variants untouched.
  const lightLayoutEpoch = new Map<number, number>();
  const lightLayoutBaseline = new Map<number, THREE.Vector3>();

  // Material sampler budgets only change with the light layout, environment and
  // the material's own texture bindings.
  const samplerBudgets = new WeakMap<THREE.Material, { stamp: number; budget: number }>();
  const referenceTexturePath = new WeakMap<THREE.Material, boolean>();
  const referenceSelections: Array<Record<string, unknown>> = [];
  (scene.userData as Record<string, unknown>).archiveWainscotTextureSelections = referenceSelections;

  // Authored material state copied by syncArchiveSurfaceResponse. Variants of
  // the same source share one fingerprint per prepare, so nine zone variants
  // of an unchanged surface cost one comparison instead of nine synchronisations.
  const sourceHashes = new Map<THREE.Material, number>();
  const variantHashes = new WeakMap<THREE.Material, number>();
  const SYNC_PROPERTIES = ['opacity', 'emissiveIntensity', 'roughness', 'metalness', 'clearcoat',
    'clearcoatRoughness', 'transmission', 'ior', 'envMapIntensity'] as const;
  const authoredHash = (material: THREE.Material) => {
    const m = material as THREE.MeshPhysicalMaterial;
    let hash = 2166136261;
    const mix = (value: number) => { hash = Math.imul(hash ^ Math.round(value * 10000), 16777619); };
    if (m.color) { mix(m.color.r); mix(m.color.g); mix(m.color.b); }
    if (m.emissive) { mix(m.emissive.r); mix(m.emissive.g); mix(m.emissive.b); }
    for (let i = 0; i < SYNC_PROPERTIES.length; i++) {
      const value = m[SYNC_PROPERTIES[i]];
      if (typeof value === 'number') mix(value);
    }
    mix(m.userData.archiveTextile ? 1 : 0);
    mix(m.userData.archiveGlass ? 1 : 0);
    return hash >>> 0;
  };

  const stats: ArchiveLocalShadowStats = {
    prepares: 0, graphWalks: 0, objectsScanned: 0, lights: 0,
    zoneRebuilds: 0, zoneRecomputes: 0, spotFrustumUpdates: 0,
    meshes: 0, meshRecomputes: 0, meshCacheHits: 0,
    materialSyncs: 0, variantLookups: 0, variantsCreated: 0,
    scanMs: 0, zoneMs: 0, meshMs: 0, prepareMs: 0,
    maxPrepareMs: 0, lastPrepareMs: 0, layoutRevision: 0, zoneRevisions: {},
  };
  const debugScene = scene.userData as Record<string, unknown>;
  const debugHost = globalThis as { __archiveLocalShadowStats?: ArchiveLocalShadowStats };
  debugScene.archiveLocalShadowStats = stats;
  debugHost.__archiveLocalShadowStats = stats;

  const now = () => performance.now();

  const specializable = (material: THREE.Material) =>
    (material as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
    (material as THREE.MeshPhongMaterial).isMeshPhongMaterial ||
    (material as THREE.ShadowMaterial).isShadowMaterial;

  const hasSpecializableMaterial = (material: THREE.Material | THREE.Material[]) => {
    if (Array.isArray(material)) {
      for (let i = 0; i < material.length; i++) if (specializable(material[i])) return true;
      return false;
    }
    return specializable(material);
  };

  const hasDisplacement = (material: THREE.Material | THREE.Material[]) => {
    if (Array.isArray(material)) {
      for (let i = 0; i < material.length; i++) if ((material[i] as THREE.MeshStandardMaterial).displacementMap) return true;
      return false;
    }
    return Boolean((material as THREE.MeshStandardMaterial).displacementMap);
  };

  /** The authored fixture registry is independent of render visibility. Runtime
   * uniforms gate inactive fixtures; hiding a mesh ancestor must not remove a
   * fixture or reindex the layouts of unrelated receivers. */
  const scanObjs: THREE.Object3D[] = [];

  const scan = (root: THREE.Object3D, camera: THREE.Camera, lightScene: THREE.Object3D) => {
    lights.length = 0; points.length = 0; spots.length = 0; meshes.length = 0;
    areaLights = false; cookies = 0;
    let visited = 0;
    if (root === lightScene) {
      stats.graphWalks++;
      scanObjs.length = 1;
      scanObjs[0] = root;
      while (scanObjs.length > 0) {
        const object = scanObjs.pop()!;
        visited++;
        const light = object as Practical;
        if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
          if (camera.layers.test(light.layers)) lights.push(light);
        } else if ((object as THREE.RectAreaLight).isRectAreaLight && camera.layers.test(object.layers)) areaLights = true;
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
        const children = object.children;
        for (let i = children.length - 1; i >= 0; i--) {
          scanObjs.push(children[i]);
        }
      }
    } else {
      // Warmup passes a surrogate root whose traverse() enumerates a slice of
      // the real scene without reparenting. Preserve that contract by using the
      // object's own traversal; this path runs during loading, not per frame.
      stats.graphWalks += 2;
      lightScene.traverse(object => {
        visited++;
        const light = object as Practical;
        if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
          if (camera.layers.test(light.layers)) lights.push(light);
        } else if ((object as THREE.RectAreaLight).isRectAreaLight && camera.layers.test(object.layers)) areaLights = true;
      });
      root.traverse(object => {
        visited++;
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
      });
    }
    stats.objectsScanned += visited;
    lights.sort(compareShadowLights);
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      // Archive practicals are static fixtures: their shadow maps are valid
      // until something explicitly invalidates them. A light left on the
      // native per-frame autoUpdate re-renders its entire caster set whenever
      // any other shadow (the handheld beam) needs refreshing.
      if (!light.userData.archiveDynamicShadow && light.shadow.autoUpdate) light.shadow.autoUpdate = false;
      if (light instanceof THREE.PointLight) points.push(light);
      else if (light instanceof THREE.SpotLight) {
        spots.push(light);
        if ((light as THREE.SpotLight).map) cookies++;
      }
    }
    stats.lights += lights.length;
  };

  /** Advance the layout revision only when the light registry really changed. */
  const updateLayout = () => {
    layoutFields.length = 0;
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      layoutFields.push(light.id, light.castShadow ? 1 : 0,
        (light as THREE.SpotLight).map?.id ?? 0, light.distance,
        light.userData.archiveDynamicShadow ? 1 : 0);
      if (light.userData.archiveDynamicShadow) layoutFields.push(0);
      else {
        const elements = light.matrixWorld.elements;
        let baseline = lightLayoutBaseline.get(light.id);
        if (!baseline) {
          baseline = new THREE.Vector3(elements[12], elements[13], elements[14]);
          lightLayoutBaseline.set(light.id, baseline);
          lightLayoutEpoch.set(light.id, 0);
        } else {
          const dx = elements[12] - baseline.x;
          const dy = elements[13] - baseline.y;
          const dz = elements[14] - baseline.z;
          if (dx * dx + dy * dy + dz * dz > 0.35 * 0.35) {
            baseline.set(elements[12], elements[13], elements[14]);
            lightLayoutEpoch.set(light.id, (lightLayoutEpoch.get(light.id) ?? 0) + 1);
          }
        }
        // The epoch, never the instantaneous position: uninterrupted sway keeps
        // the same value, so the layout revision (and every compiled variant)
        // stays stable while the player moves through the Archive.
        layoutFields.push(lightLayoutEpoch.get(light.id) ?? 0);
      }
    }
    let changed = layoutFields.length !== previousLayout.length;
    if (!changed) for (let i = 0; i < layoutFields.length; i++) {
      if (layoutFields[i] !== previousLayout[i]) { changed = true; break; }
    }
    if (!changed) return false;
    previousLayout = layoutFields.slice();
    layoutFields = [];
    layoutRevision++;
    zonesBuilt = false;
    stats.layoutRevision = layoutRevision;
    return true;
  };

  /** Recompute the nine zone light sets. Spot shadow frusta are updated once
   * here, never per mesh, and only for a changed layout. */
  const rebuildZones = () => {
    stats.zoneRebuilds++;
    const nextFrusta = new Map<THREE.SpotLight, THREE.Frustum>();
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i] as THREE.SpotLight;
      if (!spot.castShadow || spot.userData.archiveDynamicShadow || !(spot.distance > 0)) continue;
      spot.shadow.updateMatrices(spot);
      nextFrusta.set(spot, spot.shadow.getFrustum());
      stats.spotFrustumUpdates++;
    }
    spotFrusta = nextFrusta;
    const zoneMs = now();
    const zoneCenter = new THREE.Vector3();
    const lightWorldPos = new THREE.Vector3();
    for (let i = 0; i < ARCHIVE_ZONES.length; i++) {
      const zone = ARCHIVE_ZONES[i];
      zone.box.getCenter(zoneCenter);
      const rawPi = collectArchiveShadowIndices([], zone.box, points, spotFrusta);
      const rawSi = collectArchiveShadowIndices([], zone.box, spots, spotFrusta);

      // Prioritize shadow casters closest to the zone center
      rawPi.sort((a, b) => {
        points[a].getWorldPosition(lightWorldPos);
        const distA = zoneCenter.distanceToSquared(lightWorldPos);
        points[b].getWorldPosition(lightWorldPos);
        const distB = zoneCenter.distanceToSquared(lightWorldPos);
        return distA - distB || a - b;
      });

      rawSi.sort((a, b) => {
        const aDyn = spots[a].userData.archiveDynamicShadow ? 1 : 0;
        const bDyn = spots[b].userData.archiveDynamicShadow ? 1 : 0;
        if (aDyn !== bDyn) return bDyn - aDyn;
        spots[a].getWorldPosition(lightWorldPos);
        const distA = zoneCenter.distanceToSquared(lightWorldPos);
        spots[b].getWorldPosition(lightWorldPos);
        const distB = zoneCenter.distanceToSquared(lightWorldPos);
        // Stable tie-break: equal distances must not reorder differently
        // authored variants between layouts.
        return distA - distB || a - b;
      });

      // Cap at 3 point shadows and 3 spot shadows so combined samplers stay <= 6
      const cappedPi = rawPi.slice(0, 3);
      const cappedSi = rawSi.slice(0, 3);
      const orderShadowFirst = (direct: number[], shadows: number[]) => {
        if (shadows.length === 0) return direct;
        const ordered = shadows.slice();
        for (let k = 0; k < direct.length; k++) {
          if (!ordered.includes(direct[k])) ordered.push(direct[k]);
        }
        return ordered;
      };
      const rawPli = collectArchiveDirectLightIndices([], zone.box, points);
      const rawSli = collectArchiveDirectLightIndices([], zone.box, spots);

      const next: ZoneLightSet = {
        pi: cappedPi,
        si: cappedSi,
        pli: orderShadowFirst(rawPli, cappedPi),
        sli: orderShadowFirst(rawSli, cappedSi),
        fixtures: '',
      };
      const identities = (indices: number[], registry: Practical[]) => indices
        .map(index => `${registry[index].id}:${(registry[index] as THREE.SpotLight).map ? 1 : 0}`)
        .sort().join(',');
      next.fixtures = [identities(next.pi, points), identities(next.si, spots),
        identities(next.pli, points), identities(next.sli, spots)].join('|');
      const previous = zoneSets.get(zone.name);
      // Refresh registry offsets even when membership is unchanged. Offsets
      // may shift when an unrelated fixture mounts on another floor; they are
      // not a reason to replace a receiver's material or shader layout.
      zoneSets.set(zone.name, next);
      if (!previous || previous.fixtures !== next.fixtures) {
        zoneRevisions.set(zone.name, (zoneRevisions.get(zone.name) ?? 0) + 1);
        stats.zoneRecomputes++;
      }
    }
    stats.zoneMs += now() - zoneMs;
    stats.zoneRevisions = Object.fromEntries(zoneRevisions);
    zonesBuilt = true;
  };

  const ensureShadowMaps = (context: { points: Practical[]; spots: Practical[] }) => {
    // Only visible active practicals need immediate shadow map allocation;
    // hidden/off-floor deferred lights bake via stepArchiveStaticShadows on entry.
    for (const list of [context.points, context.spots]) for (let i = 0; i < list.length; i++) {
      const light = list[i];
      if (light.castShadow && !light.shadow.map && !light.userData.archiveSkipShadowEnsure && isObjectChainVisible(light)) {
        light.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
      }
    }
  };

  const materialBudget = (material: THREE.Material, cookieCount: number, hasAreaLights: boolean, stamp: number) => {
    const cached = samplerBudgets.get(material);
    if (cached && cached.stamp === stamp) return cached.budget;
    const budget = archiveMaterialSamplerBudget(material, scene, cookieCount, hasAreaLights);
    samplerBudgets.set(material, { stamp, budget });
    return budget;
  };

  const sync = (variant: THREE.Material) => {
    if (synced.has(variant)) return;
    synced.add(variant);
    const authored = sources.get(variant);
    if (!authored) return;
    let hash = sourceHashes.get(authored);
    if (hash === undefined) { hash = authoredHash(authored); sourceHashes.set(authored, hash); }
    if (variantHashes.get(variant) === hash) return;
    variantHashes.set(variant, hash);
    syncArchiveSurfaceResponse(variant, authored);
    stats.materialSyncs++;
  };

  const previousBeforeRender = scene.onBeforeRender;
  const previousCompile = renderer.compile;
  const previousCompileAsync = renderer.compileAsync;
  // A warmup slice is synchronous between yields. Its registry/selection key
  // cannot change within that slice. Weak keys cannot retain completed warmups.
  const compileContexts = new WeakMap<THREE.Object3D, {
    version: number; camera: THREE.Camera; lightScene: THREE.Object3D; layoutRevision: number;
    points: Practical[]; spots: Practical[]; cookies: number; areaLights: boolean;
  }>();

  const prepare = (root: THREE.Object3D, camera: THREE.Camera, lightScene: THREE.Object3D = scene) => {
    const started = now();
    stats.prepares++;
    synced.clear();
    sourceHashes.clear();
    const version = root.userData.archiveWarmupContextVersion as number | undefined;
    let context: { points: Practical[]; spots: Practical[]; cookies: number; areaLights: boolean } = { points, spots, cookies, areaLights };
    if (version === undefined) {
      const scanStart = now();
      scan(root, camera, lightScene);
      stats.scanMs += now() - scanStart;
      updateLayout();
    } else {
      let cached = compileContexts.get(root);
      if (!cached || cached.version !== version || cached.camera !== camera || cached.lightScene !== lightScene
        || cached.layoutRevision !== layoutRevision) {
        const scanStart = now();
        scan(root, camera, lightScene);
        stats.scanMs += now() - scanStart;
        updateLayout();
        cached = { version, camera, lightScene, layoutRevision,
          points: points.slice(), spots: spots.slice(), cookies, areaLights };
        compileContexts.set(root, cached);
      } else if (root !== lightScene) {
        // Essential fix: Even when lights are cached for this warmup slice,
        // we MUST re-collect the mesh from `root` because `subset.children[0]`
        // changes on every iteration!
        meshes.length = 0;
        root.traverse(object => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
        });
      }
      context = cached;
    }
    const pointLights = context.points, spotLights = context.spots, cookieCount = context.cookies;
    ensureShadowMaps(context);
    if (!zonesBuilt) rebuildZones();

    const meshStart = now();
    const stamp = cookieCount * 4 + (context.areaLights ? 2 : 0) + (scene.environment ? 1 : 0);
    const maxTextures = renderer.capabilities.maxTextures;

    const replace = (current: THREE.Material, zoneLightSet: number[], spotLightSet: number[], pointDirect: number[], spotDirect: number[]) => {
      const source = archiveMaterialSource(current);
      if (!specializable(source)) return current;
      if (source.name === 'archive-corridor-wainscot' && !referenceTexturePath.has(source)) {
        const maps = Object.values(source).filter(value => (value as THREE.Texture)?.isTexture).length;
        const standard = source as THREE.MeshPhysicalMaterial;
        const environment = standard.isMeshStandardMaterial && scene.environment && !standard.envMap ? 1 : 0;
        const lighting = (standard.isMeshStandardMaterial ? 1 + (standard.transmission > 0 ? 1 : 0) : 0) +
          (context.areaLights && standard.isMeshStandardMaterial ? 2 : 0);
        let maxZoneSamplers = 0, shadowSamplers = 0, cookieSamplers = 0, limitingZone = '';
        for (const [name, zone] of zoneSets) {
          const shadows = zone.pi.length + zone.si.length;
          const cookies = new Set([...zone.si, ...zone.sli].filter(i => Boolean((spotLights[i] as THREE.SpotLight | undefined)?.map))).size;
          if (shadows + cookies > maxZoneSamplers) {
            maxZoneSamplers = shadows + cookies; shadowSamplers = shadows; cookieSamplers = cookies; limitingZone = name;
          }
        }
        const reserve = maps + environment + lighting + maxZoneSamplers + 1;
        const maxTextureSize = renderer.capabilities.maxTextureSize;
        const reason = !Number.isFinite(maxTextureSize) ? 'texture-size-unavailable' :
          pointLights.length + spotLights.length > maxTextureSize ? 'texture-height-exceeded' :
          maxTextures < reserve ? 'insufficient-fragment-samplers' : null;
        const selected = mode === 'C' && reason === null;
        referenceTexturePath.set(source, selected);
        referenceSelections.push({ sourceMaterial: source.name, selected, reason: mode !== 'C' ? 'diagnostic-mode' : reason, maxTextures, maxTextureSize,
          materialSamplers: maps, environmentSamplers: environment, lightingSamplers: lighting,
          cookieSamplers, shadowSamplers, numericalSamplers: 1, requiredSamplers: reserve,
          remainingSamplers: maxTextures - reserve, limitingZone, shaderGenerationCount: 0 });
      }
      stats.variantLookups++;
      // A scan can return the same fixtures in a different order after scene
      // topology changes. Material bindings retain fixture objects, so reuse
      // the existing material for an identical set instead of cloning again.
      const fixtureSet = (indices: number[], registry: Practical[]) =>
        indices.map(i => `${registry[i].id}:${(registry[i] as THREE.SpotLight).map ? 1 : 0}`).sort().join(',');
      const key = `${source.uuid}:p${fixtureSet(zoneLightSet, pointLights)}:s${fixtureSet(spotLightSet, spotLights)}:lp${fixtureSet(pointDirect, pointLights)}:ls${fixtureSet(spotDirect, spotLights)}`;
      let variant = variants.get(key);
      if (!variant) {
        // Shader instrumentation in userData can contain whole uniform/texture
        // graphs. Material.clone JSON-serializes that data (including images).
        // Copy physical properties/maps without serializing runtime objects.
        const copySource = Object.create(source) as THREE.Material;
        copySource.userData = {};
        variant = new (source.constructor as new () => THREE.Material)().copy(copySource);
        variant.onBeforeCompile = source.onBeforeCompile;
        variant.customProgramCacheKey = source.customProgramCacheKey.bind(source);
        variant.userData = source.userData;
        applyArchiveSpecularFootprint(variant);
        // Native aging is an authored surface classification, not an animated
        // emissive state. Preserve the same lobe before and after GPU eviction.
        let surface = agingSurfaces.get(source);
        if (surface === undefined) { surface = archiveAgeSurface(source); agingSurfaces.set(source, surface); }
        applyArchiveMaterialAging(variant, surface);
        if (surface === 'plaster' || surface === 'wood') variant.shadowSide = THREE.DoubleSide;
        installArchiveLocalShadowShader(variant, pointLights, spotLights, zoneLightSet, spotLightSet, pointDirect, spotDirect,
          referenceTexturePath.get(source) ? renderer.capabilities.maxTextureSize : undefined, mode);
        if (source.name === 'archive-corridor-wainscot') {
          const selection = referenceSelections.find(entry => entry.sourceMaterial === source.name);
          const originalCompile = variant.onBeforeCompile;
          variant.onBeforeCompile = function (...args) {
            if (selection) selection.shaderGenerationCount = Number(selection.shaderGenerationCount) + 1;
            return originalCompile.apply(this, args);
          };
        }
        variants.set(key, variant); sources.set(variant, source);
        registerArchiveMaterialSource(variant, source);
        stats.variantsCreated++;
      }
      sync(variant);
      return variant;
    };

    for (let meshIndex = 0; meshIndex < meshes.length; meshIndex++) {
      const mesh = meshes[meshIndex];
      stats.meshes++;
      const partition = partitions.get(mesh);
      if (partition) {
        if (mesh.geometry !== partition.empty) mesh.geometry = partition.empty;
        if (mesh.material !== containerMaterial) mesh.material = containerMaterial;
        continue;
      }
      // Normal/depth passes temporarily substitute unlit materials. They do
      // not need lights and must not evict the cached main-view assignment.
      if (!hasSpecializableMaterial(mesh.material)) continue;
      const record = cachedMeshes.get(mesh);
      if (record) {
        const revision = record.scope === 'layout' || !record.zone ? layoutRevision : (zoneRevisions.get(record.zone.name) ?? 0);
        if (record.revision === revision && record.geometry === mesh.geometry
          && record.material === mesh.material && record.matrix.equals(mesh.matrixWorld)) {
          stats.meshCacheHits++;
          // A detached subtree may have been reattached with an otherwise valid cache entry.
          tracker.register(mesh, record, isImmutableStaticTransform(mesh));
          if (Array.isArray(mesh.material)) {
            for (let i = 0; i < mesh.material.length; i++) sync(mesh.material[i]);
          } else sync(mesh.material);
          continue;
        }
      }
      stats.meshRecomputes++;
      const batched = mesh as THREE.BatchedMesh;
      if (batched.isBatchedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) {
        if (!batched.boundingBox) batched.computeBoundingBox();
        bounds.copy(batched.boundingBox!);
      } else {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bounds.copy(mesh.geometry.boundingBox!);
      }
      bounds.applyMatrix4(mesh.matrixWorld);
      bounds.getCenter(meshCenter);

      const sizeX = bounds.max.x - bounds.min.x;
      const sizeY = bounds.max.y - bounds.min.y;
      const sizeZ = bounds.max.z - bounds.min.z;
      const isLarge = sizeX > 6.0 || sizeY > 5.0 || sizeZ > 6.0;
      const deforming = (mesh as THREE.SkinnedMesh).isSkinnedMesh || Boolean(mesh.geometry.morphAttributes.position?.length)
        || hasDisplacement(mesh.material);

      let mapBudget = 0;
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) mapBudget = Math.max(mapBudget, materialBudget(mesh.material[i], cookieCount, context.areaLights, stamp));
      } else mapBudget = materialBudget(mesh.material, cookieCount, context.areaLights, stamp);
      const maxAllowedShadows = maxTextures - mapBudget;

      let matchedZone: Zone | null = null;
      for (let i = 0; i < ARCHIVE_ZONES.length; i++) {
        const zone = ARCHIVE_ZONES[i];
        if (zone.box.containsPoint(meshCenter)) {
          matchedZone = zone;
          break;
        }
      }
      if (!matchedZone) {
        let closestDist = Infinity;
        for (let i = 0; i < ARCHIVE_ZONES.length; i++) {
          const zone = ARCHIVE_ZONES[i];
          const dist = zone.box.distanceToPoint(meshCenter);
          if (dist < closestDist) {
            closestDist = dist;
            matchedZone = zone;
          }
        }
      }
      const zoneData = matchedZone ? zoneSets.get(matchedZone.name) : null;
      let pi: number[], si: number[], pli: number[], sli: number[];
      let scope: MeshRecord["scope"] = "layout";
      // Non-skinned morph props stay anchored in their zone and keep that zone's
      // conservative light list (instead of pulling all 4-floor lights like Folder_1Shape
      // did); skinned meshes widen bounds slightly rather than compiling every light in the building.
      if (zoneData) {
        // Enforce the material texture budget: slice shadow lists if needed so every mesh in the zone
        // deterministically shares the exact same zone variant.
        const allowed = Math.max(0, maxAllowedShadows);
        if (zoneData.pi.length + zoneData.si.length <= allowed) {
          pi = zoneData.pi;
          si = zoneData.si;
        } else {
          // Keep dynamic torch and closest lights within budget
          const spotBudget = Math.min(zoneData.si.length, Math.ceil(allowed / 2));
          const pointBudget = Math.max(0, allowed - spotBudget);
          pi = zoneData.pi.slice(0, pointBudget);
          si = zoneData.si.slice(0, spotBudget);
        }
        const canShareZone = !deforming || !(mesh as THREE.SkinnedMesh).isSkinnedMesh;
        if (canShareZone) {
          // Share the zone's canonical bucketed light layout across all compatible
          // meshes in the zone so per-mesh bounds never multiply shader variants.
          pli = zoneData.pli;
          sli = zoneData.sli;
          scope = "zone";
        } else {
          deformingBoundsScratch.copy(bounds).expandByScalar(1.0);
          pli = collectArchiveDirectLightIndices([], deformingBoundsScratch, pointLights);
          sli = collectArchiveDirectLightIndices([], deformingBoundsScratch, spotLights);
          scope = "layout";
        }
      } else {
        const evalBounds = deforming ? deformingBoundsScratch.copy(bounds).expandByScalar(1.0) : bounds;
        pi = collectArchiveShadowIndices([], evalBounds, pointLights, spotFrusta);
        si = collectArchiveShadowIndices([], evalBounds, spotLights, spotFrusta);
        pli = collectArchiveDirectLightIndices([], evalBounds, pointLights);
        sli = collectArchiveDirectLightIndices([], evalBounds, spotLights);
      }
      if (!batched.isBatchedMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh &&
        !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !mesh.geometry.morphAttributes.position?.length &&
        pi.length + si.length + mapBudget > maxTextures && !mesh.userData.archiveShadowPartition) {
        const geometries = partitionArchiveShadowGeometry(mesh.geometry, mesh.matrixWorld, Array.isArray(mesh.material));
        if (geometries.length > 1) {
          const parts = geometries.map((geometry, i) => {
            const part = new THREE.Mesh(geometry, mesh.material);
            part.name = `${mesh.name || 'archive-surface'}:shadow-region-${i}`;
            part.castShadow = mesh.castShadow; part.receiveShadow = mesh.receiveShadow;
            part.layers.mask = mesh.layers.mask; part.renderOrder = mesh.renderOrder;
            part.userData.archiveShadowPartition = true;
            mesh.add(part); part.updateWorldMatrix(true, false);
            return part;
          });
          const empty = new THREE.BufferGeometry();
          empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
          empty.computeBoundingBox(); empty.computeBoundingSphere();
          partitions.set(mesh, { geometry: mesh.geometry, empty, meshes: parts });
          if (!originals.has(mesh)) originals.set(mesh, mesh.material);
          mesh.geometry = empty;
          mesh.material = containerMaterial;
          continue;
        }
        geometries.forEach(geometry => geometry.dispose());
      }
      // Authored bindings can change after the first preparation (for example
      // the fixture emission effect). Restore that current source on release,
      // rather than the transient material seen on the first rendered frame.
      originals.set(mesh, Array.isArray(mesh.material)
        ? mesh.material.map(archiveMaterialSource) : archiveMaterialSource(mesh.material));
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(material => replace(material, pi, si, pli, sli))
        : replace(mesh.material, pi, si, pli, sli);
      cachedMeshes.set(mesh, {
        scope, zone: matchedZone, revision: scope === 'zone' && matchedZone ? (zoneRevisions.get(matchedZone.name) ?? 0) : layoutRevision,
        matrix: mesh.matrixWorld.clone(), geometry: mesh.geometry, material: mesh.material,
      });
      tracker.register(mesh, cachedMeshes.get(mesh)!, isImmutableStaticTransform(mesh));
    }
    stats.meshMs += now() - meshStart;

    const elapsed = now() - started;
    stats.prepareMs += elapsed;
    stats.lastPrepareMs = elapsed;
    if (elapsed > stats.maxPrepareMs) stats.maxPrepareMs = elapsed;
  };

  let preparedFrame = -1;
  let mainSceneDirty = true;
  const markMainDirty = () => {
    mainSceneDirty = true;
    (scene.userData as Record<string, unknown>).__archiveLocalShadowsDirty = true;
  };
  const disposeTopologyObserver = observeSubtreeTopology(scene, markMainDirty, subtree => tracker.unregisterSubtree(subtree));
  // Subscene release occurs before React detaches the hierarchy. Restore source
  // bindings and drop strong receiver references; program ownership is separate.
  debugScene.archiveLocalShadowsRelease = (root: THREE.Object3D) => {
    const removed = new Set<THREE.Object3D>();
    root.traverse(object => removed.add(object));
    tracker.unregisterSubtree(root);
    for (const [mesh, partition] of partitions) if (removed.has(mesh)) {
      mesh.geometry = partition.geometry;
      for (const part of partition.meshes) { part.removeFromParent(); part.geometry.dispose(); }
      partition.empty.dispose(); partitions.delete(mesh);
    }
    for (const [mesh, material] of originals) if (removed.has(mesh)) {
      mesh.material = material; originals.delete(mesh); cachedMeshes.delete(mesh);
    }
    const used = new Set<THREE.Material>();
    for (const mesh of originals.keys()) {
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) used.add(material);
    }
    for (const [key, material] of variants) if (!used.has(material)) {
      material.dispose(); variants.delete(key); synced.delete(material);
    }
    markMainDirty();
  };
  const DIRTY_EVENTS = ["shadows:update", "scene:loaded", "subscene:changed"] as const;
  if (typeof window !== "undefined") {
    for (const ev of DIRTY_EVENTS) window.addEventListener(ev, markMainDirty);
  }
  const beforeRender: typeof scene.onBeforeRender = function (this: THREE.Scene, ...args) {
    previousBeforeRender.apply(this, args);
    const camera = args[2];
    if (scene.overrideMaterial) return;
    // Shadow/depth/probe/postprocess passes invoke onBeforeRender repeatedly
    // each frame. Local light/shadow specialization is frame-stable, so one
    // full traversal per frame is sufficient for the main render path.
    const frame = renderer.info?.render?.frame ?? null;
    if (frame !== null && preparedFrame === frame) return;
    preparedFrame = frame;

    const userDirty = Boolean((scene.userData as Record<string, unknown>).__archiveLocalShadowsDirty);
    // A registered receiver can be moved or reparented without any topology or
    // dirty event. Observe its registered transform instead of walking the
    // whole scene again: this is bounded by the shadow receivers we recorded.
    if (
      !mainSceneDirty &&
      !userDirty &&
      !tracker.anyChanged()
    ) {
      return;
    }
    mainSceneDirty = false;
    (scene.userData as Record<string, unknown>).__archiveLocalShadowsDirty = false;
    prepare(scene, camera);
  };

  const prepareCompile = (root: THREE.Object3D, camera: THREE.Camera, targetScene?: THREE.Scene | null) => {
    // The sliced warmup updates the world once per time slice. Repeating that
    // full-scene walk for every individual mesh made submission quadratic.
    if (!root.userData.archiveWarmupWorldMatricesCurrent) (targetScene ?? scene).updateWorldMatrix(true, true);
    prepare(root, camera, targetScene ?? scene);
  };
  const compile: typeof renderer.compile = function (this: THREE.WebGLRenderer, root, camera, targetScene) {
    prepareCompile(root, camera, targetScene);
    return previousCompile.call(this, root, camera, targetScene);
  };
  const compileAsync: typeof renderer.compileAsync = function (this: THREE.WebGLRenderer, root, camera, targetScene) {
    // Native compileAsync calls this.compile, so preparation occurs there once.
    if (typeof previousCompile !== 'function') prepareCompile(root, camera, targetScene);
    return previousCompileAsync.call(this, root, camera, targetScene);
  };
  scene.onBeforeRender = beforeRender;
  if (typeof previousCompile === 'function') renderer.compile = compile;
  renderer.compileAsync = compileAsync;
  (scene.userData as Record<string, unknown>).archiveLocalShadowsPrepare = (root?: THREE.Object3D, cam?: THREE.Camera) => {
    if (cam) prepare(root ?? scene, cam, scene);
  };
  (scene.userData as Record<string, unknown>).archiveLocalShadowsInvalidate = () => {
    preparedFrame = -1;
    previousLayout.length = 0;
    markMainDirty();
  };
  return () => {
    disposeTopologyObserver();
    if (typeof window !== "undefined") {
      for (const ev of DIRTY_EVENTS) window.removeEventListener(ev, markMainDirty);
    }
    if (scene.onBeforeRender === beforeRender) scene.onBeforeRender = previousBeforeRender;
    if (renderer.compile === compile) renderer.compile = previousCompile;
    if (renderer.compileAsync === compileAsync) renderer.compileAsync = previousCompileAsync;
    delete (scene.userData as Record<string, unknown>).archiveLocalShadowsPrepare;
    delete (scene.userData as Record<string, unknown>).archiveLocalShadowsInvalidate;
    delete debugScene.archiveLocalShadowsRelease;
    tracker.clear();
    originals.forEach((material, mesh) => { mesh.material = material; });
    variants.forEach(material => material.dispose());
    partitions.forEach((partition, mesh) => {
      mesh.geometry = partition.geometry;
      partition.meshes.forEach(part => { part.removeFromParent(); part.geometry.dispose(); });
      partition.empty.dispose();
    });
    partitions.clear();
    containerMaterial.dispose();
    originals.clear(); variants.clear();
    lightLayoutEpoch.clear(); lightLayoutBaseline.clear();
    if (debugScene.archiveLocalShadowStats === stats) delete debugScene.archiveLocalShadowStats;
    if (debugHost.__archiveLocalShadowStats === stats) delete debugHost.__archiveLocalShadowStats;
  };
}
