import * as THREE from "three";
import { syncArchiveSurfaceResponse } from "./ArchiveSurfaceResponse";
import { partitionArchiveShadowGeometry } from "./ArchiveShadowPartition";
import { applyArchiveSpecularFootprint } from "./ArchiveSpecularFootprint";
import { applyArchiveMaterialAging, archiveAgeSurface } from "./ArchiveMaterialAging";

type Practical = THREE.PointLight | THREE.SpotLight;

/** Late-mounted practicals need a first native shadow draw even when the
 * renderer and existing practicals are cached. A null map binds an RGBA fallback,
 * which is invalid for sampler2DShadow/samplerCubeShadow in Three r186. */
export function ensureArchiveShadowMaps(lights: Practical[], renderer: THREE.WebGLRenderer) {
  for (const light of lights) if (light.castShadow && !light.shadow.map) {
    light.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
}

/** Match WebGLLights' stable shadow/cookie ordering exactly. */
function compareShadowLights(a: Practical, b: Practical) {
  return (b.castShadow ? 2 : 0) - (a.castShadow ? 2 : 0)
    + ((b as THREE.SpotLight).map ? 1 : 0) - ((a as THREE.SpotLight).map ? 1 : 0);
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
    if (light.distance <= 0 || light.userData.archiveDynamicShadow) { out.push(index); continue; }
    light.getWorldPosition(shadowScratchPosition);
    if (bounds.distanceToPoint(shadowScratchPosition) <= light.distance + .2) out.push(index);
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

export function installArchiveLocalShadowShader(material: THREE.Material, points: Practical[], spots: Practical[], pointIndices: number[], spotIndices: number[],
  pointLightIndices = points.map((_, index) => index), spotLightIndices = spots.map((_, index) => index)) {
  const original = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey.bind(material);
  const cookieIndices = spots.flatMap((light, i) => (light as THREE.SpotLight).map ? [i] : []);
  const structural=material.shadowSide===THREE.DoubleSide;
  const signature = `local-shadow-v6:b${structural}:p${pointIndices.join(',')}:s${spotIndices.join(',')}:c${cookieIndices.join(',')}:lp${pointLightIndices.join(',')}:ls${spotLightIndices.join(',')}`;
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    const definitions: string[] = [];
    const coordinates = {
      Point: pointIndices,
      Spot: [...new Set([...spotIndices, ...cookieIndices])].sort((a, b) => a - b),
    };
    let vertexPars = THREE.ShaderChunk.shadowmap_pars_vertex;
    let fragmentPars = THREE.ShaderChunk.shadowmap_pars_fragment;
    let vertex = THREE.ShaderChunk.shadowmap_vertex;
    if(structural)vertex=vertex.replace(/((?:point|spot)LightShadows\[ i \]\.shadowNormalBias)/g,'min($1,0.004)');
    for (const kind of ['Point', 'Spot'] as const) {
      const indices = coordinates[kind];
      const count = kind === 'Point' ? 'NUM_POINT_LIGHT_SHADOWS' : 'NUM_SPOT_LIGHT_COORDS';
      const declaration = `varying vec4 v${kind}ShadowCoord[ ${count} ];`;
      const oldName = kind === 'Point' ? 'vPointShadowCoord' : 'vSpotLightCoord';
      const oldDeclaration = kind === 'Point' ? declaration : `varying vec4 ${oldName}[ ${count} ];`;
      const compact = indices.length ? `varying vec4 archive${kind}Coord[ ${indices.length} ];` : '';
      vertexPars = vertexPars.replace(oldDeclaration, compact);
      fragmentPars = fragmentPars.replace(oldDeclaration, compact);
      const matrix = kind === 'Point' ? 'pointShadowMatrix' : 'spotLightMatrix';
      vertex = vertex.replace(`${oldName}[ i ] = ${matrix}[ i ] * shadowWorldPosition;`,
        indices.map((index, slot) => `#if UNROLLED_LOOP_INDEX == ${index}\narchive${kind}Coord[ ${slot} ] = ${matrix}[ i ] * shadowWorldPosition;\n#endif`).join('\n'));
    }
    for (const [kind, lights, indices] of [['Point', points, pointIndices], ['Spot', spots, spotIndices]] as const) {
      const point = kind === 'Point';
      const declarations = indices.map((index, slot) => {
        const name = `archive${kind}Map${slot}`;
        shader.uniforms[name] = { get value() {
          const map = lights[index].shadow.map;
          return map?.depthTexture ?? map?.texture ?? null;
        } };
        return `uniform ${point ? 'samplerCubeShadow' : 'sampler2DShadow'} ${name};`;
      }).join('\n');
      definitions.push(`#if defined(USE_SHADOWMAP) && NUM_${kind.toUpperCase()}_LIGHT_SHADOWS > 0
        ${declarations}
        #endif`);
    }
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_pars_vertex>', vertexPars)
      .replace('#include <shadowmap_vertex>', vertex);
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
      fragmentPars + '\n' + definitions.join('\n'));
    for (const chunk of ['lights_fragment_begin', 'shadowmask_pars_fragment'] as const) {
      // Select at preprocessing time. Runtime dispatch helpers expand into a
      // large branch tree when the driver inlines PCF for every global light.
      const select = (indices: number[], line: (index: number, slot: number) => string) => indices.length
        ? indices.map((index, slot) => `${slot ? '#elif' : '#if'} UNROLLED_LOOP_INDEX == ${index}\n${line(index, slot)}`).join('\n') + '\n#endif\n'
        : '';
      let source = THREE.ShaderChunk[chunk];
      source = source.replace(/(?:directLight\.color|shadow) \*= [^\n]*getPointShadow\([^\n]*;/g,
        line => select(pointIndices, (_, slot) => line.replace('pointShadowMap[ i ]', `archivePointMap${slot}`).replace('vPointShadowCoord[ i ]', `archivePointCoord[ ${slot} ]`)));
      source = source.replace(/(?:directLight\.color|shadow) \*= [^\n]*getShadow\( spotShadowMap[^\n]*;/g,
        line => select(spotIndices, (index, slot) => line.replace('spotShadowMap[ i ]', `archiveSpotMap${slot}`).replace('vSpotLightCoord[ i ]', `archiveSpotCoord[ ${coordinates.Spot.indexOf(index)} ]`)));
      source = source.replace(/spotLightCoord = vSpotLightCoord\[ i \][^\n]*;/g,
        line => select(coordinates.Spot, (_, slot) => line.replaceAll('vSpotLightCoord[ i ]', `archiveSpotCoord[ ${slot} ]`)));
      if (chunk === 'lights_fragment_begin') source = specializeArchiveLightLoops(source, pointLightIndices, spotLightIndices);
      shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, source);
    }
    if (!(material as THREE.ShadowMaterial).isShadowMaterial) compactArchiveLightUniforms(shader, pointLightIndices, spotLightIndices);
  };
  material.customProgramCacheKey = () => `${cacheKey()}:${signature}`;
}

export const ARCHIVE_ZONES = [
  { name: 'carrel', box: new THREE.Box3(new THREE.Vector3(-6, -1, -4), new THREE.Vector3(4, 5, 5.8)) },
  { name: 'repository', box: new THREE.Box3(new THREE.Vector3(-6, -1, 5.8), new THREE.Vector3(4, 5, 15.0)) },
  { name: 'corridor-west', box: new THREE.Box3(new THREE.Vector3(3.5, -1, 7.5), new THREE.Vector3(12.0, 5, 13.0)) },
  { name: 'corridor-east', box: new THREE.Box3(new THREE.Vector3(11.5, -1, 7.5), new THREE.Vector3(19.0, 5, 13.0)) },
  { name: 't-junction-north', box: new THREE.Box3(new THREE.Vector3(18.0, -1, 10.0), new THREE.Vector3(25.0, 5, 18.0)) },
  { name: 't-junction-south', box: new THREE.Box3(new THREE.Vector3(18.0, -1, 2.0), new THREE.Vector3(25.0, 5, 10.0)) },
  { name: 'records', box: new THREE.Box3(new THREE.Vector3(15.5, -1, -28.5), new THREE.Vector3(28.0, 5, 2.0)) },
  { name: 'stairwell-upper', box: new THREE.Box3(new THREE.Vector3(18.0, 0.0, 18.0), new THREE.Vector3(25.0, 6, 26.0)) },
  { name: 'stairwell-lower', box: new THREE.Box3(new THREE.Vector3(18.0, -8.0, 18.0), new THREE.Vector3(25.0, 0, 26.0)) },
] as const;
export const ARCHIVE_SPATIAL_ZONES = ARCHIVE_ZONES;

type Zone = (typeof ARCHIVE_ZONES)[number];

/** Cached zone light selection. Shared by every mesh inside the zone until the
 * light layout of that zone actually changes. */
type ZoneLightSet = { pi: number[]; si: number[]; pli: number[]; sli: number[] };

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

const sameIndices = (a: number[], b: number[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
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
  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const variants = new Map<string, THREE.Material>();
  const sources = new WeakMap<THREE.Material, THREE.Material>();
  const partitions = new Map<THREE.Mesh, { geometry: THREE.BufferGeometry; empty: THREE.BufferGeometry; meshes: THREE.Mesh[] }>();
  const containerMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  containerMaterial.name = 'archive-shadow-spatial-container';
  const cachedMeshes = new WeakMap<THREE.Mesh, MeshRecord>();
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

  /** One combined traversal for the common runtime case (root === light scene):
   * lights respect visible-subtree and camera-layer semantics exactly like
   * traverseVisible, while meshes are collected from the whole subtree exactly
   * like the previous root.traverse pass (invisible meshes still need their
   * material specialised before they are shown). */
  const scan = (root: THREE.Object3D, camera: THREE.Camera, lightScene: THREE.Object3D) => {
    lights.length = 0; points.length = 0; spots.length = 0; meshes.length = 0;
    areaLights = false; cookies = 0;
    let visited = 0;
    if (root === lightScene) {
      stats.graphWalks++;
      const walk = (object: THREE.Object3D, visible: boolean) => {
        visited++;
        const vis = visible && object.visible;
        if (vis) {
          const light = object as Practical;
          if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
            if (camera.layers.test(light.layers)) lights.push(light);
          } else if ((object as THREE.RectAreaLight).isRectAreaLight) areaLights = true;
        }
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
        const children = object.children;
        for (let i = 0; i < children.length; i++) walk(children[i], vis);
      };
      walk(root, true);
    } else {
      // Warmup passes a surrogate root whose traverse() enumerates a slice of
      // the real scene without reparenting. Preserve that contract by using the
      // object's own traversal; this path runs during loading, not per frame.
      stats.graphWalks += 2;
      lightScene.traverseVisible(object => {
        visited++;
        const light = object as Practical;
        if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
          if (camera.layers.test(light.layers)) lights.push(light);
        } else if ((object as THREE.RectAreaLight).isRectAreaLight) areaLights = true;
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

      const next: ZoneLightSet = {
        pi: cappedPi,
        si: cappedSi,
        pli: collectArchiveDirectLightIndices([], zone.box, points),
        sli: collectArchiveDirectLightIndices([], zone.box, spots),
      };
      const previous = zoneSets.get(zone.name);
      if (!previous || !sameIndices(previous.pi, next.pi) || !sameIndices(previous.si, next.si)
        || !sameIndices(previous.pli, next.pli) || !sameIndices(previous.sli, next.sli)) {
        zoneSets.set(zone.name, next);
        zoneRevisions.set(zone.name, (zoneRevisions.get(zone.name) ?? 0) + 1);
        stats.zoneRecomputes++;
      }
    }
    stats.zoneMs += now() - zoneMs;
    stats.zoneRevisions = Object.fromEntries(zoneRevisions);
    zonesBuilt = true;
  };

  const ensureShadowMaps = (context: { points: Practical[]; spots: Practical[] }) => {
    // A late-mounted practical needs its first native shadow draw even when the
    // renderer and existing practicals are cached.
    for (const list of [context.points, context.spots]) for (let i = 0; i < list.length; i++) {
      const light = list[i];
      if (light.castShadow && !light.shadow.map) {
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
      const source = sources.get(current) ?? current;
      if (!specializable(source)) return current;
      stats.variantLookups++;
      const key = `${source.uuid}:p${zoneLightSet.map(i => `${i}=${pointLights[i].id}`).join(',')}:s${spotLightSet.map(i => `${i}=${spotLights[i].id}`).join(',')}:lp${pointDirect.join(',')}:ls${spotDirect.join(',')}`;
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
        applyArchiveMaterialAging(variant);
        const surface = archiveAgeSurface(variant);
        if (surface === 'plaster' || surface === 'wood') variant.shadowSide = THREE.DoubleSide;
        installArchiveLocalShadowShader(variant, pointLights, spotLights, zoneLightSet, spotLightSet, pointDirect, spotDirect);
        variants.set(key, variant); sources.set(variant, source);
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
      // Deforming surfaces may leave their current bounds, so they keep the
      // whole zone's conservative shadow sets and every direct light. Their
      // record is layout-scoped, which is invalidated by any zone-set change.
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
        pli = deforming ? pointLights.map((_, i) => i) : zoneData.pli;
        sli = deforming ? spotLights.map((_, i) => i) : zoneData.sli;
        scope = deforming ? "layout" : "zone";
      } else {
        pi = collectArchiveShadowIndices([], bounds, pointLights, spotFrusta);
        si = collectArchiveShadowIndices([], bounds, spotLights, spotFrusta);
        pli = deforming ? pointLights.map((_, i) => i) : collectArchiveDirectLightIndices([], bounds, pointLights);
        sli = deforming ? spotLights.map((_, i) => i) : collectArchiveDirectLightIndices([], bounds, spotLights);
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
      if (!originals.has(mesh)) originals.set(mesh, mesh.material);
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(material => replace(material, pi, si, pli, sli))
        : replace(mesh.material, pi, si, pli, sli);
      cachedMeshes.set(mesh, {
        scope, zone: matchedZone, revision: scope === 'zone' && matchedZone ? (zoneRevisions.get(matchedZone.name) ?? 0) : layoutRevision,
        matrix: mesh.matrixWorld.clone(), geometry: mesh.geometry, material: mesh.material,
      });
    }
    stats.meshMs += now() - meshStart;

    const elapsed = now() - started;
    stats.prepareMs += elapsed;
    stats.lastPrepareMs = elapsed;
    if (elapsed > stats.maxPrepareMs) stats.maxPrepareMs = elapsed;
  };

  let preparedFrame = -1;
  const beforeRender: typeof scene.onBeforeRender = function (this: THREE.Scene, ...args) {
    previousBeforeRender.apply(this, args);
    const camera = args[2];
    if (scene.overrideMaterial) return;
    // Shadow/depth/probe/postprocess passes invoke onBeforeRender repeatedly
    // each frame. Local light/shadow specialization is frame-stable, so one
    // full traversal per frame is sufficient for the main render path.
    // Renderers always expose info.render.frame; a partial stub (tests, offline
    // harnesses) simply prepares on every call, as before the guard existed.
    const frame = renderer.info?.render?.frame ?? null;
    if (frame !== null && preparedFrame === frame) return;
    preparedFrame = frame;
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
  return () => {
    if (scene.onBeforeRender === beforeRender) scene.onBeforeRender = previousBeforeRender;
    if (renderer.compile === compile) renderer.compile = previousCompile;
    if (renderer.compileAsync === compileAsync) renderer.compileAsync = previousCompileAsync;
    delete (scene.userData as Record<string, unknown>).archiveLocalShadowsPrepare;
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
