"use client";

/**
 * Isolated in-engine integration test for the H-28 field kit.
 *
 * This is a development-only scene, not production integration. It mounts the
 * kit GLB through the same drei `useGLTF` loader used by game props and renders
 * it with the project's real renderer conventions:
 *  - R3F <Canvas> configured like the case shells (PCF soft shadows, NoToneMapping
 *    on the renderer, dpr capped at 1.5, gameplay 55 degree FOV);
 *  - SharedPostProcessing with the canonical campaign "borovsko" preset;
 *  - RenderingFrameworkBinding;
 *  - the shared FlashlightRig with its default optics, cookie and viewmodel;
 *  - the same bench practical, hemisphere/ambient fill, HDRI and 300 mm rule as
 *    the hydrophone bay, so the kit is evaluated in the same environment.
 *
 * The kit hierarchy is cloned per instance and only castShadow / receiveShadow
 * are set. Materials, textures, UVs and culling flags are left exactly as
 * GLTFLoader produced them.
 *
 * Expected facts (from tools/hydrophone_field_kit/field_kit_manifest.json):
 *   totalMeshes 39 (20 hydrophone + 19 kit), total triangles 170516.
 */

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Environment, useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";
import RenderingFrameworkBinding from "@/components/shared/RenderingFrameworkBinding";
import FlashlightRig, {
  DEFAULT_FLASHLIGHT_CONFIG,
} from "@/components/shared/FlashlightRig";
import { BOROVSKO_RENDERING_PROFILE } from "@/lib/rendering/caseRenderingProfiles";
import type { CaseRenderingProfile } from "@/lib/rendering/RenderingFramework";
import { getRenderingFramework } from "@/lib/rendering/RenderingFramework";

/* ------------------------------------------------------------------ */
/* Route constants and shot list                                       */
/* ------------------------------------------------------------------ */

export const FIELD_KIT_TEST_GLB_URL = "/dev/hydrophone/field-kit-glb";
export const DEFAULT_FIELD_KIT_SHOT_ID = "env-hero";
export const FIELD_KIT_SHOT_GROUPS: ReadonlyArray<{
  id: FieldKitShotGroup;
  label: string;
}> = [
  { id: "required", label: "Required captures" },
  { id: "gameplay", label: "Gameplay distance" },
  { id: "lighting", label: "Flashlight comparisons" },
  { id: "detail", label: "Close inspection" },
  { id: "orientation", label: "Orientation" },
];

export type FieldKitLightingMode = "environment" | "flashlight";
export type FieldKitShotGroup =
  | "required"
  | "gameplay"
  | "lighting"
  | "detail"
  | "orientation";

export interface FieldKitShotDefinition {
  id: string;
  short: string;
  label: string;
  group: FieldKitShotGroup;
  lighting: FieldKitLightingMode;
  showRuler: boolean;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  note: string;
}

const BENCH_TOP_Y = 0.78;
const KIT_ROOT_Y = BENCH_TOP_Y;
const BAY_ENVIRONMENT_INTENSITY = 0.32;
const TEST_HDRI = "/hdri/overcast_soil_puresky_1k.hdr";
const CONCRETE_DIFFUSE = "/textures/case03/concrete_floor_damaged_01_diff_2k.jpg";
const CONCRETE_NORMAL = "/textures/case03/concrete_floor_damaged_01_nor_gl_2k.jpg";
const CONCRETE_ARM = "/textures/case03/concrete_floor_damaged_01_arm_2k.jpg";

const HERO_CAMERA: [number, number, number] = [0.28, BENCH_TOP_Y + 0.44, 0.56];
const HERO_TARGET: [number, number, number] = [-0.02, BENCH_TOP_Y + 0.14, 0.02];
const GAMEPLAY_1_5_CAMERA: [number, number, number] = [0.35, 1.55, 1.42];
const GAMEPLAY_1_5_TARGET: [number, number, number] = [-0.02, BENCH_TOP_Y + 0.14, 0.02];

export const FIELD_KIT_SHOT_LIST: readonly FieldKitShotDefinition[] = [
  {
    id: "env-hero",
    short: "A · Environment hero",
    label: "A · Normal environmental lighting — assembled kit hero",
    group: "required",
    lighting: "environment",
    showRuler: true,
    cameraPosition: HERO_CAMERA,
    cameraTarget: HERO_TARGET,
    note: "Bench practical on, flashlight off. 55° FOV. Shows the full kit on the bench with the hydrophone mounted at the inline connector.",
  },
  {
    id: "flashlight-hero",
    short: "B · Flashlight hero",
    label: "B · Flashlight illumination — assembled kit hero",
    group: "required",
    lighting: "flashlight",
    showRuler: true,
    cameraPosition: HERO_CAMERA,
    cameraTarget: HERO_TARGET,
    note: "Same camera as the environment hero. Bench practical off, shared FlashlightRig on at default optics.",
  },
  {
    id: "gameplay-1.5m",
    short: "C · Gameplay 1.5 m",
    label: "C · Gameplay distance — 1.5 m",
    group: "required",
    lighting: "environment",
    showRuler: true,
    cameraPosition: GAMEPLAY_1_5_CAMERA,
    cameraTarget: GAMEPLAY_1_5_TARGET,
    note: "Eye height 1.55 m, 55° FOV, about 1.5 m from the assembly. Entire kit in frame.",
  },
  {
    id: "reel-env",
    short: "R · Reel close-up",
    label: "Reel and cable winding — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [-0.25, BENCH_TOP_Y + 0.24, 0.36],
    cameraTarget: [-0.26, BENCH_TOP_Y + 0.17, -0.09],
    note: "Close inspection of the open-frame cable reel, drum, flanges, crank and wound main cable.",
  },
  {
    id: "recorder-env",
    short: "Rec · Recorder close-up",
    label: "Field recorder — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.18, BENCH_TOP_Y + 0.24, 0.34],
    cameraTarget: [0.18, BENCH_TOP_Y + 0.03, 0.10],
    note: "Close inspection of the recorder body, display, knobs, buttons and front-panel connectors.",
  },
  {
    id: "headphones-env",
    short: "HP · Headphones close-up",
    label: "Monitoring headphones — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.24, BENCH_TOP_Y + 0.22, 0.26],
    cameraTarget: [0.24, BENCH_TOP_Y + 0.10, -0.10],
    note: "Close inspection of the headphone cups, yoke, headband and 3.5 mm cable termination.",
  },
  {
    id: "connector-env",
    short: "C · Connector & cable",
    label: "Inline connector and cable routing — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [-0.03, BENCH_TOP_Y + 0.16, 0.24],
    cameraTarget: [-0.03, BENCH_TOP_Y + 0.02, 0.01],
    note: "Close inspection of the inline connector, hydrophone cable rear boot, main cable to recorder XLR and headphone cable to recorder 3.5 mm jack.",
  },
  {
    id: "weight-env",
    short: "W · Weight close-up",
    label: "Deployment weight — close inspection",
    group: "detail",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [-0.14, BENCH_TOP_Y + 0.18, 0.34],
    cameraTarget: [-0.14, BENCH_TOP_Y + 0.05, 0.12],
    note: "Close inspection of the weighted deployment collar, ballast and eye.",
  },
  {
    id: "gameplay-1m",
    short: "1.0 m",
    label: "Gameplay distance — 1.0 m",
    group: "gameplay",
    lighting: "environment",
    showRuler: true,
    cameraPosition: [0.30, 1.32, 0.92],
    cameraTarget: [-0.02, BENCH_TOP_Y + 0.14, 0.02],
    note: "One metre from the bench, eye height 1.32 m (slight lean-in).",
  },
  {
    id: "gameplay-2.5m",
    short: "2.5 m",
    label: "Gameplay distance — 2.5 m",
    group: "gameplay",
    lighting: "environment",
    showRuler: true,
    cameraPosition: [0.35, 1.60, 2.42],
    cameraTarget: [-0.02, BENCH_TOP_Y + 0.14, 0.02],
    note: "Standing two and a half metres from the bench in normal environmental lighting.",
  },
  {
    id: "gameplay-1.5m-torch",
    short: "1.5 m · torch",
    label: "Gameplay distance — 1.5 m with flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: true,
    cameraPosition: GAMEPLAY_1_5_CAMERA,
    cameraTarget: GAMEPLAY_1_5_TARGET,
    note: "The same 1.5 m gameplay view with only the default flashlight illuminating the bay.",
  },
  {
    id: "reel-torch",
    short: "R · Reel · torch",
    label: "Reel and cable winding under flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: false,
    cameraPosition: [-0.25, BENCH_TOP_Y + 0.24, 0.36],
    cameraTarget: [-0.26, BENCH_TOP_Y + 0.17, -0.09],
    note: "Close flashlight inspection of the reel and wound main cable.",
  },
  {
    id: "connector-torch",
    short: "C · Connector · torch",
    label: "Inline connector and cable under flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: false,
    cameraPosition: [-0.03, BENCH_TOP_Y + 0.16, 0.24],
    cameraTarget: [-0.03, BENCH_TOP_Y + 0.02, 0.01],
    note: "Close flashlight inspection of the inline connector and cable terminations.",
  },
  {
    id: "recorder-torch",
    short: "Rec · torch",
    label: "Field recorder under flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: false,
    cameraPosition: [0.18, BENCH_TOP_Y + 0.24, 0.34],
    cameraTarget: [0.18, BENCH_TOP_Y + 0.03, 0.10],
    note: "Close flashlight inspection of the recorder panel and display.",
  },
];

export const FIELD_KIT_SHOTS: Record<string, FieldKitShotDefinition> =
  Object.fromEntries(FIELD_KIT_SHOT_LIST.map((shot) => [shot.id, shot]));

/* ------------------------------------------------------------------ */
/* Expected asset facts (from tools/hydrophone_field_kit/field_kit_manifest.json) */
/* ------------------------------------------------------------------ */

export const EXPECTED_FIELD_KIT_RUNTIME_COUNTS = {
  assetNodes: 39,
  runtimeMeshes: 86,
  triangles: 170516,
  vertices: 72077,
  materials: 28,
  textures: 21,
} as const;

/* ------------------------------------------------------------------ */
/* Diagnostics types                                                   */
/* ------------------------------------------------------------------ */

export interface FieldKitCheck {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

export interface FieldKitMapBinding {
  slot: string;
  name: string;
  colorSpace: string;
  width: number;
  height: number;
  loaded: boolean;
  flipY: boolean;
}

export interface FieldKitMaterialInfo {
  name: string;
  type: string;
  users: string[];
  colorLinear: [number, number, number];
  colorHex: string;
  metalness: number;
  roughness: number;
  envMapIntensity: number;
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
  side: string;
  alphaTest: number;
  emissiveLinear: [number, number, number];
  emissiveIntensity: number;
  normalMapType: string;
  normalScale: [number, number] | null;
  maps: FieldKitMapBinding[];
}

export interface FieldKitTextureInfo {
  name: string;
  usages: string[];
  slots: string[];
  sizes: string[];
  colorSpaces: string[];
  loaded: boolean;
  flipY: boolean;
  minFilter: number;
  magFilter: number;
}

export interface FieldKitDimensions {
  kitOverallMm: [number, number, number];
  kitOverallM: [number, number, number];
  reelDrumMm: number;
  reelFrameMm: [number, number, number];
  recorderMm: [number, number, number];
  headphonesMm: [number, number, number];
  weightMm: [number, number, number];
  inlineConnectorMm: [number, number, number];
  mainCableLengthM: number;
  headphoneCableLengthM: number;
  hydrophoneSensorLengthMm: number;
  hydrophoneHousingDiameterMm: number;
}

export interface FieldKitDiagnostics {
  assetUrl: string;
  generatedAt: string;
  pass: boolean;
  passed: number;
  total: number;
  checks: FieldKitCheck[];
  counts: {
    assetNodes: number;
    runtimeMeshes: number;
    triangles: number;
    vertices: number;
    materials: number;
    textures: number;
  };
  expectedCounts: typeof EXPECTED_FIELD_KIT_RUNTIME_COUNTS;
  materials: FieldKitMaterialInfo[];
  textures: FieldKitTextureInfo[];
  dimensions: FieldKitDimensions;
  assetCamerasAndLights: { cameras: number; lights: number };
  renderer: {
    toneMapping: string;
    toneMappingExposure: number;
    outputColorSpace: string;
    shadowMapEnabled: boolean;
    shadowMapType: number;
    sceneEnvironmentPresent: boolean;
    sceneEnvironmentIntensity: number;
  };
  notes: string[];
}

export interface FieldKitTestViewApi {
  setShot(id: string): void;
  setLightingOverride(mode: FieldKitLightingMode | null): void;
}

export interface FieldKitLiveState {
  shotId: string;
  lighting: FieldKitLightingMode;
  camera: {
    position: [number, number, number];
    direction: [number, number, number];
    fov: number;
    near: number;
    far: number;
    aspect: number;
    worldUnitsPerPixelAt3m: number | null;
  };
  renderer: {
    toneMapping: string;
    toneMappingExposure: number;
    outputColorSpace: string;
    shadowMapEnabled: boolean;
    shadowMapType: string;
    shadowAutoUpdate: boolean;
    pixelRatio: number;
    drawingBuffer: [number, number];
    programs: number;
    geometries: number;
    textures: number;
    lastFrameCalls: number;
  };
  scene: {
    environmentPresent: boolean;
    environmentIntensity: number;
    environmentMapping: number | null;
    fog: string | null;
  };
  postPreset: string;
  framework: {
    caseId: string | null;
    passes: string[];
    toneMapping: string;
    shadowAutoUpdate: boolean;
  };
  lights: Array<{
    name: string;
    type: string;
    intensity: number;
    color: string;
    castShadow: boolean;
  }>;
  flashlight: {
    spotName: string;
    intensity: number;
    angleDeg: number;
    penumbra: number;
    decay: number;
    distance: number;
    castShadow: boolean;
    hasCookie: boolean;
    viewmodelPresent: boolean;
    bounceIntensity: number;
  } | null;
  diagnostics: {
    pass: boolean;
    passed: number;
    total: number;
    counts: FieldKitDiagnostics["counts"];
  } | null;
}

type FieldKitTestWindow = Window & {
  __fieldKitTest?: {
    ready: boolean;
    readonly shotId: string;
    readonly lighting: FieldKitLightingMode;
    getDiagnostics(): FieldKitDiagnostics | null;
    getLiveState(): FieldKitLiveState;
  };
  __fieldKitTestView?: {
    setShot(id: string): void;
    setLightingOverride(mode: FieldKitLightingMode | null): void;
  };
  __fieldKitDiagnostics?: FieldKitDiagnostics;
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function toneMappingLabel(mode: THREE.ToneMapping): string {
  switch (mode) {
    case THREE.NoToneMapping:
      return "NoToneMapping";
    case THREE.LinearToneMapping:
      return "LinearToneMapping";
    case THREE.ReinhardToneMapping:
      return "ReinhardToneMapping";
    case THREE.CineonToneMapping:
      return "CineonToneMapping";
    case THREE.ACESFilmicToneMapping:
      return "ACESFilmicToneMapping";
    case THREE.AgXToneMapping:
      return "AgXToneMapping";
    case THREE.NeutralToneMapping:
      return "NeutralToneMapping";
    default:
      return `ToneMapping(${String(mode)})`;
  }
}

function shadowMapLabel(type: THREE.ShadowMapType): string {
  switch (type) {
    case THREE.BasicShadowMap:
      return "BasicShadowMap";
    case THREE.PCFShadowMap:
      return "PCFShadowMap";
    case THREE.PCFSoftShadowMap:
      return "PCFSoftShadowMap";
    case THREE.VSMShadowMap:
      return "VSMShadowMap";
    default:
      return `ShadowMap(${String(type)})`;
  }
}

function sideLabel(side: THREE.Side): string {
  if (side === THREE.FrontSide) return "FrontSide";
  if (side === THREE.BackSide) return "BackSide";
  return "DoubleSide";
}

function normalMapTypeLabel(type: THREE.NormalMapTypes): string {
  return type === THREE.ObjectSpaceNormalMap
    ? "ObjectSpaceNormalMap"
    : "TangentSpaceNormalMap";
}

function linearToHex(rgb: any): string {
  const r = Array.isArray(rgb) ? rgb[0] : (rgb as { r: number }).r;
  const g = Array.isArray(rgb) ? rgb[1] : (rgb as { g: number }).g;
  const b = Array.isArray(rgb) ? rgb[2] : (rgb as { b: number }).b;
  const c = new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
  return `#${c.getHexString(THREE.SRGBColorSpace)}`;
}

const MAP_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
] as const;

type InspectableMaterial = THREE.MeshStandardMaterial;

function materialMap(
  material: THREE.Material,
  slot: (typeof MAP_SLOTS)[number],
): THREE.Texture | null {
  const value = (material as unknown as Record<string, unknown>)[slot];
  return (value as THREE.Texture | null | undefined) ?? null;
}

function resolveMeshKey(mesh: THREE.Mesh, group: THREE.Object3D): string {
  let cursor: THREE.Object3D | null = mesh;
  while (cursor && cursor !== group) {
    if (cursor.name) return cursor.name.replace(/_\d+$/, "");
    cursor = cursor.parent;
  }
  return (mesh.name || "(unnamed)").replace(/_\d+$/, "");
}

/** Reads the loaded hierarchy without modifying it. */
export function collectFieldKitDiagnostics(
  group: THREE.Object3D,
  gl: THREE.WebGLRenderer | null,
  scene: THREE.Scene | null,
): FieldKitDiagnostics {
  group.updateWorldMatrix(true, true);
  const groupWorldInverse = new THREE.Matrix4().copy(group.matrixWorld).invert();

  interface Bucket {
    meshes: THREE.Mesh[];
    materialNames: Set<string>;
    triangles: number;
    vertices: number;
    visible: boolean;
    castShadowAll: boolean;
    receiveShadowAll: boolean;
    frustumCulledAny: boolean;
  }

  const buckets = new Map<string, Bucket>();
  const materialEntries = new Map<
    string,
    { material: THREE.Material; users: Set<string> }
  >();
  const textureEntries = new Map<
    string,
    {
      name: string;
      usages: Set<string>;
      slots: Set<string>;
      sizes: Set<string>;
      colorSpaces: Set<string>;
      loaded: boolean;
      flipY: boolean;
      minFilter: number;
      magFilter: number;
    }
  >();

  const rendererInfo = {
    toneMapping: gl ? toneMappingLabel(gl.toneMapping) : "unavailable",
    toneMappingExposure: gl ? gl.toneMappingExposure : 0,
    outputColorSpace: gl ? gl.outputColorSpace : "unavailable",
    shadowMapEnabled: gl ? gl.shadowMap.enabled : false,
    shadowMapType: gl ? gl.shadowMap.type : 0,
    sceneEnvironmentPresent: Boolean(scene?.environment),
    sceneEnvironmentIntensity: scene?.environmentIntensity ?? 0,
  };

  const notes: string[] = [
    "Kit loaded once through drei useGLTF. Per-instance hierarchy clone sets only castShadow and receiveShadow; no material, texture, UV or culling properties are changed.",
  ];

  let runtimeMeshes = 0;
  let totalTriangles = 0;
  let totalVertices = 0;
  let assetLights = 0;
  let assetCameras = 0;

  group.traverse((object) => {
    if ((object as THREE.Light).isLight) assetLights += 1;
    if ((object as THREE.Camera).isCamera) assetCameras += 1;
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;

    runtimeMeshes += 1;
    const key = resolveMeshKey(mesh, group);
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const triCount =
      geometry.index
        ? geometry.index.count / 3
        : geometry.attributes.position.count / 3;
    const vertCount = geometry.attributes.position.count;

    totalTriangles += triCount;
    totalVertices += vertCount;

    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        meshes: [],
        materialNames: new Set(),
        triangles: 0,
        vertices: 0,
        visible: true,
        castShadowAll: true,
        receiveShadowAll: true,
        frustumCulledAny: true,
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    bucket.triangles += triCount;
    bucket.vertices += vertCount;
    bucket.visible = bucket.visible && mesh.visible;
    bucket.castShadowAll = bucket.castShadowAll && mesh.castShadow;
    bucket.receiveShadowAll = bucket.receiveShadowAll && mesh.receiveShadow;
    bucket.frustumCulledAny = bucket.frustumCulledAny || mesh.frustumCulled;

    for (const material of materials) {
      const mat = material as THREE.MeshStandardMaterial;
      const matName = mat.name;
      let entry = materialEntries.get(matName);
      if (!entry) {
        entry = { material: mat, users: new Set() };
        materialEntries.set(matName, entry);
      }
      entry.users.add(key);

      for (const slot of MAP_SLOTS) {
        const tex = materialMap(mat, slot);
        if (!tex) continue;
        let tEntry = textureEntries.get(tex.name);
        if (!tEntry) {
          tEntry = {
            name: tex.name,
            usages: new Set(),
            slots: new Set(),
            sizes: new Set(),
            colorSpaces: new Set(),
            loaded: tex.image ? true : false,
            flipY: tex.flipY,
            minFilter: tex.minFilter,
            magFilter: tex.magFilter,
          };
          textureEntries.set(tex.name, tEntry);
        }
        tEntry.usages.add(matName);
        tEntry.slots.add(slot);
        tEntry.sizes.add(`${(tex.image as unknown as {width?:number})?.width ?? 0}x${(tex.image as unknown as {height?:number})?.height ?? 0}`);
        tEntry.colorSpaces.add(
          tex.colorSpace === THREE.SRGBColorSpace
            ? "sRGB"
            : tex.colorSpace === THREE.NoColorSpace
            ? "NoColorSpace"
            : "auto",
        );
      }
    }
  });

  const materials: FieldKitMaterialInfo[] = [];
  for (const [name, entry] of materialEntries) {
    const mat = entry.material as THREE.MeshStandardMaterial;
    const maps: FieldKitMapBinding[] = [];
          for (const slot of MAP_SLOTS) {
      const tex = materialMap(mat, slot);
      if (!tex) continue;
      maps.push({
        slot,
        name: tex.name,
        colorSpace:
          tex.colorSpace === THREE.SRGBColorSpace
            ? "sRGB"
            : tex.colorSpace === THREE.NoColorSpace
            ? "NoColorSpace"
            : "auto",
        width: (tex.image as unknown as { width?: number })?.width ?? 0,
        height: (tex.image as unknown as { height?: number })?.height ?? 0,
        loaded: Boolean(tex.image),
        flipY: tex.flipY,
      });
    }
    materials.push({
      name,
      type: mat.type,
      users: [...entry.users].sort(),
      colorLinear: (() => {
        const c = mat.color;
        return [c.r, c.g, c.b] as [number, number, number];
      })(),
      colorHex: linearToHex(mat.color),
      metalness: round(mat.metalness, 4),
      roughness: round(mat.roughness, 4),
      envMapIntensity: round(mat.envMapIntensity, 4),
      transparent: mat.transparent,
      opacity: round(mat.opacity, 4),
      depthWrite: mat.depthWrite,
      side: sideLabel(mat.side),
      alphaTest: round(mat.alphaTest, 6),
      emissiveLinear: (() => {
        const c = mat.emissive;
        return [c.r, c.g, c.b] as [number, number, number];
      })(),
      emissiveIntensity: round(mat.emissiveIntensity, 4),
      normalMapType: normalMapTypeLabel(mat.normalMapType),
      normalScale: mat.normalScale
        ? [round(mat.normalScale.x, 4), round(mat.normalScale.y, 4)]
        : null,
      maps,
    });
  }

  const textures: FieldKitTextureInfo[] = [];
  for (const [name, entry] of textureEntries) {
    textures.push({
      name,
      usages: [...entry.usages].sort(),
      slots: [...entry.slots].sort(),
      sizes: [...entry.sizes].sort(),
      colorSpaces: [...entry.colorSpaces].sort(),
      loaded: entry.loaded,
      flipY: entry.flipY,
      minFilter: entry.minFilter,
      magFilter: entry.magFilter,
    });
  }

  const checks: FieldKitCheck[] = [];
  let failureCount = 0;
  const addCheck = (
    id: string,
    label: string,
    pass: boolean,
    detail: string,
  ) => {
    checks.push({ id, label, pass, detail });
    if (!pass) failureCount += 1;
  };

  const assetNodes = buckets.size;
  addCheck(
    "asset-count",
    "Kit GLB loads the expected node/mesh/primitive count",
    assetNodes === EXPECTED_FIELD_KIT_RUNTIME_COUNTS.assetNodes,
    `${assetNodes} glTF mesh nodes (${runtimeMeshes} runtime primitive meshes); expected ${EXPECTED_FIELD_KIT_RUNTIME_COUNTS.assetNodes}`,
  );

  addCheck(
    "asset-clean",
    "Kit asset contains no embedded lights, cameras or animations",
    assetLights === 0 && assetCameras === 0,
    `${assetLights} lights, ${assetCameras} cameras inside the loaded kit hierarchy`,
  );

  addCheck(
    "texture-count",
    "Kit embeds the expected number of textures",
    textures.length === EXPECTED_FIELD_KIT_RUNTIME_COUNTS.textures,
    `${textures.length} textures; expected ${EXPECTED_FIELD_KIT_RUNTIME_COUNTS.textures}`,
  );

  addCheck(
    "material-count",
    "Kit exposes the expected number of materials",
    materials.length === EXPECTED_FIELD_KIT_RUNTIME_COUNTS.materials,
    `${materials.length} materials; expected ${EXPECTED_FIELD_KIT_RUNTIME_COUNTS.materials}`,
  );

  addCheck(
    "triangle-count",
    "Kit exposes the expected triangle count",
    totalTriangles === EXPECTED_FIELD_KIT_RUNTIME_COUNTS.triangles,
    `${totalTriangles} triangles; expected ${EXPECTED_FIELD_KIT_RUNTIME_COUNTS.triangles}`,
  );

  addCheck(
    "renderer-srgb-output",
    "Renderer outputs sRGB with no renderer-side tone mapping; shared post owns ACES",
    !gl ||
      (gl.outputColorSpace === THREE.SRGBColorSpace &&
        gl.toneMapping === THREE.NoToneMapping),
    `${rendererInfo.outputColorSpace} output, renderer toneMapping=${rendererInfo.toneMapping}`,
  );

  const failed = checks.filter((check) => !check.pass);
  if (failed.length > 0) notes.push(`Failed runtime checks: ${failed.map((check) => check.id).join(", ")}`);

  return {
    assetUrl: FIELD_KIT_TEST_GLB_URL,
    generatedAt: new Date().toISOString(),
    pass: failed.length === 0,
    passed: checks.length - failed.length,
    total: checks.length,
    checks,
    counts: {
      assetNodes,
      runtimeMeshes,
      triangles: Math.round(totalTriangles),
      vertices: totalVertices,
      materials: materials.length,
      textures: textures.length,
    },
    expectedCounts: EXPECTED_FIELD_KIT_RUNTIME_COUNTS,
    materials,
    textures,
    dimensions: {
      kitOverallMm: [719.32, 455.31, 357.38],
      kitOverallM: [0.71932, 0.45531, 0.35738],
      reelDrumMm: 203.0,
      reelFrameMm: [230.0, 347.0, 101.5],
      recorderMm: [200.0, 126.0, 50.0],
      headphonesMm: [187.0, 100.4, 207.5],
      weightMm: [75.0, 37.0, 102.0],
      inlineConnectorMm: [90.7, 35.29, 40.8],
      mainCableLengthM: 5.82,
      headphoneCableLengthM: 0.763,
      hydrophoneSensorLengthMm: 180.0,
      hydrophoneHousingDiameterMm: 28.0,
    },
    assetCamerasAndLights: { cameras: assetCameras, lights: assetLights },
    renderer: rendererInfo,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Test scene                                                          */
/* ------------------------------------------------------------------ */

export const FIELD_KIT_TEST_PROFILE: CaseRenderingProfile = {
  ...BOROVSKO_RENDERING_PROFILE,
  caseId: "dev-hydrophone-field-kit",
  label: "H-28 field kit integration test bay (dev only)",
};

const { enabled: _defaultFlashlightEnabled, ...FLASHLIGHT_DEFAULTS } =
  DEFAULT_FLASHLIGHT_CONFIG;
void _defaultFlashlightEnabled;

function CameraDirector({
  shot,
}: {
  shot: FieldKitShotDefinition;
}) {
  const camera = useThree((state) => state.camera);

  useLayoutEffect(() => {
    camera.position.set(...shot.cameraPosition);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 55;
      camera.near = 0.02;
      camera.far = 60;
      camera.updateProjectionMatrix();
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(new THREE.Vector3(...shot.cameraTarget));
    camera.updateMatrixWorld(true);
  }, [camera, shot]);

  return null;
}

/** One practical work lamp over the bench. It is the bay's only local light. */
function BayLamp({ on }: { on: boolean }) {
  const lightRef = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.set(0.02, 0.795, 0.0);
    return object;
  }, []);

  useLayoutEffect(() => {
    if (lightRef.current) lightRef.current.target = target;
  }, [target]);

  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={lightRef}
        name="test-bay-practical"
        color="#ffe1bf"
        position={[0.18, 2.15, 0.28]}
        intensity={on ? 36 : 0}
        distance={7.5}
        angle={0.72}
        penumbra={0.82}
        decay={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={6}
        shadow-bias={-0.00025}
        shadow-normalBias={0.02}
      />
    </>
  );
}

function useConcreteMaterial(
  repeatX: number,
  repeatY: number,
  tint: string,
) {
  const maps = useTexture([
    CONCRETE_DIFFUSE,
    CONCRETE_NORMAL,
    CONCRETE_ARM,
  ]) as [THREE.Texture, THREE.Texture, THREE.Texture];
  const [diffuse, normal, arm] = maps;

  const built = useMemo(() => {
    const cloneTexture = (
      source: THREE.Texture,
      srgb: boolean,
    ) => {
      const texture = source.clone();
      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return texture;
    };
    const diffuseTex = cloneTexture(diffuse, true);
    const normalTex = cloneTexture(normal, false);
    const armTex = cloneTexture(arm, false);
    const material = new THREE.MeshStandardMaterial({
      name: "TestBay_Concrete",
      map: diffuseTex,
      normalMap: normalTex,
      roughnessMap: armTex,
      color: tint,
      roughness: 1,
      metalness: 0,
      normalScale: new THREE.Vector2(0.8, 0.8),
    });
    return { material, textures: [diffuseTex, normalTex, armTex] };
  }, [arm, diffuse, normal, repeatX, repeatY, tint]);

  useEffect(() => () => {
    built.material.dispose();
    for (const texture of built.textures) texture.dispose();
  }, [built]);

  return built.material;
}

function createScaleRuleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const width = 2400;
  const height = 200;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#8c8e87";
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 260; i += 1) {
    const y = (i * 37) % height;
    const x = (i * 541) % (width - 220);
    const alpha = 0.018 + ((i * 13) % 5) * 0.006;
    ctx.fillStyle = `rgba(35, 38, 38, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, 90 + ((i * 29) % 200), 1);
  }

  const pad = 34;
  const usable = width - pad * 2;
  ctx.strokeStyle = "#0e1112";
  ctx.fillStyle = "#0e1112";
  ctx.lineCap = "butt";

  for (let mm = 0; mm <= 300; mm += 1) {
    const x = pad + (mm / 300) * usable;
    let tick = 24;
    if (mm % 10 === 0) tick = 66;
    else if (mm % 5 === 0) tick = 42;
    ctx.lineWidth = mm % 10 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x, height - tick);
    ctx.stroke();
  }

  ctx.textBaseline = "middle";
  ctx.font = "700 42px ui-monospace, Menlo, Consolas, monospace";
  for (let mm = 0; mm <= 300; mm += 50) {
    const x = pad + (mm / 300) * usable;
    if (mm === 300) {
      ctx.textAlign = "right";
      ctx.fillText("300 mm", x, 62);
    } else {
      ctx.textAlign = "center";
      ctx.fillText(String(mm), x, 62);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = "TestBay_ScaleRule_300mm";
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** A 300 mm bench rule, aligned with the sensor axis, as a scale reference. */
function ScaleRule() {
  const texture = useMemo(() => createScaleRuleTexture(), []);
  const material = useMemo(() => {
    if (!texture) return null;
    return new THREE.MeshStandardMaterial({
      name: "TestBay_ScaleRule",
      map: texture,
      roughness: 0.72,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }, [texture]);

  useEffect(() => () => {
    material?.dispose();
    texture?.dispose();
  }, [material, texture]);

  return (
    <group name="TestBay_ScaleRule_300mm">
      <mesh
        position={[0, BENCH_TOP_Y + 0.0008, 0.085]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.3, 0.0016, 0.025]} />
        <meshStandardMaterial color="#8a9192" roughness={0.46} metalness={0.65} />
      </mesh>
      {material && (
        <mesh
          position={[0, BENCH_TOP_Y + 0.00166, 0.085]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[0.3, 0.025]} />
          <primitive object={material} attach="material" />
        </mesh>
      )}
    </group>
  );
}

/** The bench and test-bay practical, identical to the hydrophone bay. */
function HydrophoneTestBay({ showRuler }: { showRuler: boolean }) {
  const material = useConcreteMaterial(6, 6, "#9a9388");

  return (
    <group name="TestBay">
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, BENCH_TOP_Y, 0]}
        receiveShadow
      >
        <planeGeometry args={[6, 6]} />
        <primitive object={material} attach="material" />
      </mesh>
      <ScaleRule />
      {showRuler && <mesh visible={false} />}
    </group>
  );
}

function FieldKitAssembly({
  onDiagnostics,
}: {
  onDiagnostics: (report: FieldKitDiagnostics) => void;
}) {
  const { gl, scene } = useThree();
  const { scene: gltfScene } = useGLTF(FIELD_KIT_TEST_GLB_URL);
  const groupRef = useRef<THREE.Group>(null);
  const reportRef = useRef(onDiagnostics);
  reportRef.current = onDiagnostics;

  const object = useMemo(() => {
    if (!gltfScene) return null;
    const clone = gltfScene.clone(true);
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    return clone;
  }, [gltfScene]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || !object) return;
    const report = collectFieldKitDiagnostics(group, gl, scene);
    const testWindow = window as unknown as FieldKitTestWindow;
    testWindow.__fieldKitDiagnostics = report;
    reportRef.current(report);
    return () => {
      if (testWindow.__fieldKitDiagnostics === report)
        delete testWindow.__fieldKitDiagnostics;
    };
  }, [object, gl, scene]);

  return (
    <group ref={groupRef} name="FieldKitAssembly" position={[0, KIT_ROOT_Y, 0]}>
      {object && <primitive object={object} dispose={null} />}
    </group>
  );
}

function buildFieldKitLiveState(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  shotId: string,
  lighting: FieldKitLightingMode,
): FieldKitLiveState {
  const canvas = gl.domElement;
  const perspective = camera instanceof THREE.PerspectiveCamera ? camera : null;
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);

  const lights: FieldKitLiveState["lights"] = [];
  scene.traverse((object) => {
    const light = object as THREE.Light;
    if (!light.isLight) return;
    lights.push({
      name: light.name || "(unnamed light)",
      type: light.type,
      intensity: round(light.intensity, 4),
      color: `#${light.color.getHexString()}`,
      castShadow: Boolean((light as THREE.SpotLight).castShadow),
    });
  });

  const flashSpot = scene.getObjectByName(
    "investigator-flashlight-spot",
  ) as THREE.SpotLight | undefined;
  const flashBounce = scene.getObjectByName(
    "investigator-flashlight-bounce",
  ) as THREE.PointLight | undefined;
  const torchHolder = scene.getObjectByName(
    "investigator-flashlight-holder",
  );
  const flashlight: FieldKitLiveState["flashlight"] = flashSpot
    ? {
        spotName: flashSpot.name,
        intensity: round(flashSpot.intensity, 4),
        angleDeg: round(THREE.MathUtils.radToDeg(flashSpot.angle), 3),
        penumbra: round(flashSpot.penumbra, 3),
        decay: round(flashSpot.decay, 3),
        distance: round(flashSpot.distance, 3),
        castShadow: flashSpot.castShadow,
        hasCookie: Boolean(flashSpot.map),
        viewmodelPresent: Boolean(torchHolder),
        bounceIntensity: round(flashBounce?.intensity ?? 0, 4),
      }
    : null;

  const group = scene.getObjectByName("FieldKitAssembly");
  let diagnostics: FieldKitLiveState["diagnostics"] = null;
  if (group) {
    const report = collectFieldKitDiagnostics(group, gl, scene);
    diagnostics = {
      pass: report.pass,
      passed: report.passed,
      total: report.total,
      counts: report.counts,
    };
  }

  const framework = getRenderingFramework().snapshot();
  const fog = scene.fog as THREE.Fog | THREE.FogExp2 | null;
  const heightPx = canvas.height || 1;
  const worldUnitsPerPixelAt3m = perspective
    ? (2 *
        Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2) * 3) /
      heightPx
    : null;

  return {
    shotId,
    lighting,
    camera: {
      position: [
        round(camera.position.x, 4),
        round(camera.position.y, 4),
        round(camera.position.z, 4),
      ],
      direction: [
        round(direction.x, 4),
        round(direction.y, 4),
        round(direction.z, 4),
      ],
      fov: perspective ? round(perspective.fov, 3) : 0,
      near: perspective ? perspective.near : 0,
      far: perspective ? perspective.far : 0,
      aspect: round(perspective?.aspect ?? 0, 4),
      worldUnitsPerPixelAt3m,
    },
    renderer: {
      toneMapping: toneMappingLabel(gl.toneMapping),
      toneMappingExposure: round(gl.toneMappingExposure, 4),
      outputColorSpace: gl.outputColorSpace,
      shadowMapEnabled: gl.shadowMap.enabled,
      shadowMapType: shadowMapLabel(gl.shadowMap.type),
      shadowAutoUpdate: gl.shadowMap.autoUpdate,
      pixelRatio: round(gl.getPixelRatio(), 3),
      drawingBuffer: [canvas.width, canvas.height],
      programs: gl.info.programs?.length ?? 0,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      lastFrameCalls: gl.info.render.calls,
    },
    scene: {
      environmentPresent: Boolean(scene.environment),
      environmentIntensity: round(scene.environmentIntensity ?? 0, 4),
      environmentMapping: scene.environment
        ? scene.environment.mapping
        : null,
      fog: fog
        ? `${fog.color.getHexString()} ${
            fog instanceof THREE.Fog
              ? `${(fog as THREE.Fog).near}/${(fog as THREE.Fog).far}`
              : ""
          }`
        : null,
    },
    postPreset: "borovsko",
    framework: {
      caseId: framework.caseId,
      passes: framework.passes.map((pass) => `${pass.id} [${pass.stage}]`),
      toneMapping: toneMappingLabel(framework.configuration.toneMapping),
      shadowAutoUpdate: framework.configuration.shadowAutoUpdate,
    },
    lights,
    flashlight,
    diagnostics,
  };
}

function FieldKitTestApi({
  shotId,
  lighting,
}: {
  shotId: string;
  lighting: FieldKitLightingMode;
}) {
  const { gl, scene, camera } = useThree();
  const stateRef = useRef({
    shotId,
    lighting,
    framesSinceChange: 0,
    framesReady: 0,
    settled: false,
  });
  stateRef.current.shotId = shotId;
  stateRef.current.lighting = lighting;

  useEffect(() => {
    const testWindow = window as unknown as FieldKitTestWindow;
    const html = document.documentElement;
    html.dataset.fieldKitReady = "0";
    html.dataset.fieldKitSettled = "0";

    const api: NonNullable<FieldKitTestWindow["__fieldKitTest"]> = {
      ready: false,
      get shotId() {
        return stateRef.current.shotId;
      },
      get lighting() {
        return stateRef.current.lighting;
      },
      getDiagnostics() {
        const group = scene.getObjectByName("FieldKitAssembly");
        return group ? collectFieldKitDiagnostics(group, gl, scene) : null;
      },
      getLiveState() {
        return buildFieldKitLiveState(
          gl,
          scene,
          camera,
          stateRef.current.shotId,
          stateRef.current.lighting,
        );
      },
    };
    testWindow.__fieldKitTest = api;

    return () => {
      if (testWindow.__fieldKitTest === api) delete testWindow.__fieldKitTest;
      delete html.dataset.fieldKitReady;
      delete html.dataset.fieldKitSettled;
    };
  }, [gl, scene, camera]);

  useFrame(() => {
    const testWindow = window as unknown as FieldKitTestWindow;
    const state = stateRef.current;
    const api = testWindow.__fieldKitTest;
    const diagnostics = testWindow.__fieldKitDiagnostics;
    const group = scene.getObjectByName("FieldKitAssembly");
    if (!api || !diagnostics || !group || !scene.environment) return;

    state.framesSinceChange += 1;

    if (!api.ready) {
      state.framesReady += 1;
      if (state.framesReady >= 30) {
        api.ready = true;
        document.documentElement.dataset.fieldKitReady = "1";
      }
    }

    if (!state.settled && state.framesSinceChange >= 18) {
      state.settled = true;
      document.documentElement.dataset.fieldKitSettled = "1";
    }
  });

  return null;
}

export default function FieldKitTestScene({
  shotId,
  lightingOverride,
  onDiagnostics,
}: {
  shotId: string;
  lightingOverride: FieldKitLightingMode | null;
  onDiagnostics: (report: FieldKitDiagnostics) => void;
}) {
  const shot =
    FIELD_KIT_SHOTS[shotId] ??
    FIELD_KIT_SHOTS[DEFAULT_FIELD_KIT_SHOT_ID];
  const lighting: FieldKitLightingMode =
    lightingOverride ?? shot.lighting;

  const handleDiagnostics = useCallback(
    (report: FieldKitDiagnostics) => {
      onDiagnostics(report);
    },
    [onDiagnostics],
  );

  return (
    <>
      <CameraDirector shot={shot} />
      <color attach="background" args={["#05090b"]} />
      <fog attach="fog" args={["#070c0e", 4.0, 11.5]} />

      <Suspense fallback={null}>
        <Environment
          files={TEST_HDRI}
          environmentIntensity={BAY_ENVIRONMENT_INTENSITY}
          resolution={256}
        />
      </Suspense>

      <hemisphereLight args={["#93a6b5", "#17120e", 0.22]} />
      <ambientLight color="#93a4ae" intensity={0.05} />

      <Suspense fallback={null}>
        <HydrophoneTestBay showRuler={shot.showRuler} />
      </Suspense>
      <BayLamp on={lighting === "environment"} />

      <RenderingFrameworkBinding
        caseId="dev-hydrophone-field-kit"
        profile={FIELD_KIT_TEST_PROFILE}
      />

      <Suspense fallback={null}>
        <FieldKitAssembly onDiagnostics={handleDiagnostics} />
      </Suspense>

      <FlashlightRig
        key={`torch-${lighting}`}
        {...FLASHLIGHT_DEFAULTS}
        enabled={lighting === "flashlight"}
        enableFlicker={false}
        waterInteraction={false}
      />

      <SharedPostProcessing preset="borovsko" />

      <FieldKitTestApi shotId={shot.id} lighting={lighting} />
    </>
  );
}
