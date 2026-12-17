"use client";

/**
 * Isolated in-engine integration test for the H-28 hydrophone.
 *
 * This is a development-only scene, not production integration. It mounts the
 * production GLB through the same drei `useGLTF` loader used by game props and
 * renders it with the project's real renderer conventions:
 *  - R3F <Canvas> configured like the case shells (PCF soft shadows, NoToneMapping
 *    on the renderer, dpr capped at 1.5, gameplay 55 degree FOV);
 *  - SharedPostProcessing with the canonical campaign "borovsko" preset;
 *  - RenderingFrameworkBinding;
 *  - the shared FlashlightRig with its default optics, cookie and viewmodel.
 *
 * The hydrophone hierarchy is cloned per instance and only castShadow /
 * receiveShadow are set. Materials, textures, UVs and culling flags are left
 * exactly as GLTFLoader produced them.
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

export const HYDROPHONE_TEST_GLB_URL = "/dev/hydrophone/hydrophone-glb";
export const DEFAULT_HYDROPHONE_SHOT_ID = "env-hero";

const BENCH_TOP_Y = 0.78;
const HYDROPHONE_Z = 0.02;
const HYDROPHONE_ROOT_Y = BENCH_TOP_Y + 0.014;
const BAY_ENVIRONMENT_INTENSITY = 0.32;
const TEST_HDRI = "/hdri/overcast_soil_puresky_1k.hdr";

const CONCRETE_DIFFUSE =
  "/textures/case03/concrete_floor_damaged_01_diff_2k.jpg";
const CONCRETE_NORMAL =
  "/textures/case03/concrete_floor_damaged_01_nor_gl_2k.jpg";
const CONCRETE_ARM = "/textures/case03/concrete_floor_damaged_01_arm_2k.jpg";

export type LightingMode = "environment" | "flashlight";
export type ShotGroup =
  | "required"
  | "gameplay"
  | "lighting"
  | "detail"
  | "orientation";

export interface ShotDefinition {
  id: string;
  short: string;
  label: string;
  group: ShotGroup;
  lighting: LightingMode;
  showRuler: boolean;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  note: string;
}

const HERO_CAMERA: [number, number, number] = [0.05, 0.99, 0.34];
const HERO_TARGET: [number, number, number] = [0.025, 0.795, -0.01];
const GAMEPLAY_1_5_CAMERA: [number, number, number] = [0.06, 1.55, 1.48];
const GAMEPLAY_1_5_TARGET: [number, number, number] = [0.02, 0.82, -0.01];

/**
 * Every camera stays at the gameplay 55 degree vertical FOV. Distances are
 * real scene distances; no focal-length or renderer overrides are used.
 */
export const HYDROPHONE_SHOT_LIST: readonly ShotDefinition[] = [
  {
    id: "env-hero",
    short: "A · Environment hero",
    label: "A · Normal environmental lighting — hero",
    group: "required",
    lighting: "environment",
    showRuler: true,
    cameraPosition: HERO_CAMERA,
    cameraTarget: HERO_TARGET,
    note: "Bench practical on, flashlight off. 55° FOV, camera about 0.38 m from the sensor.",
  },
  {
    id: "flashlight-hero",
    short: "B · Flashlight hero",
    label: "B · Flashlight illumination — hero",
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
    note: "Eye height 1.55 m, 55° FOV, about 1.5 m from the front edge of the bench. Entire sensor, cable, and 300 mm rule in frame.",
  },
  {
    id: "guard-env",
    short: "D · Guard close-up",
    label: "D · Acoustic guard and piezo stack — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [-0.021, 0.824, 0.088],
    cameraTarget: [-0.065, 0.794, 0.0],
    note: "Close-range camera about 0.095 m from the perforated guard, looking slightly down into the holes.",
  },
  {
    id: "connector-env",
    short: "D · Connector & cable",
    label: "D · Cable gland, strain relief and cable — close inspection",
    group: "required",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.138, 0.85, 0.132],
    cameraTarget: [0.08, 0.792, -0.01],
    note: "Close-range camera about 0.16 m from the gland, showing the rear cap, compression nut, seal, ferrule, boot and trailing cable.",
  },
  {
    id: "gameplay-1m",
    short: "1.0 m",
    label: "Gameplay distance — 1.0 m",
    group: "gameplay",
    lighting: "environment",
    showRuler: true,
    cameraPosition: [0.06, 1.32, 0.96],
    cameraTarget: [0.02, 0.805, -0.01],
    note: "One metre from the bench, eye height 1.32 m (slight lean-in).",
  },
  {
    id: "gameplay-2.5m",
    short: "2.5 m",
    label: "Gameplay distance — 2.5 m",
    group: "gameplay",
    lighting: "environment",
    showRuler: true,
    cameraPosition: [0.06, 1.6, 2.42],
    cameraTarget: [0.025, 0.85, -0.01],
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
    id: "guard-torch",
    short: "Guard · torch",
    label: "Acoustic guard under flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: false,
    cameraPosition: [-0.018, 0.838, 0.11],
    cameraTarget: [-0.065, 0.794, 0.0],
    note: "Close flashlight inspection of the guard perforations, inner mandrel and piezo rings.",
  },
  {
    id: "connector-torch",
    short: "Connector · torch",
    label: "Gland and cable entry under flashlight",
    group: "lighting",
    lighting: "flashlight",
    showRuler: false,
    cameraPosition: [0.13, 0.855, 0.15],
    cameraTarget: [0.082, 0.793, -0.01],
    note: "Close flashlight inspection of the anodized gland, wear edges and cable entry.",
  },
  {
    id: "nameplate",
    short: "Nameplate",
    label: "Identification nameplate — legibility",
    group: "detail",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.004, 0.8, 0.108],
    cameraTarget: [0.004, 0.795, 0.034],
    note: "Square-on view of the raised plate at about 0.074 m; checks whether etched markings stay legible up close.",
  },
  {
    id: "orientation-acoustic",
    short: "Acoustic end 3/4",
    label: "Orientation — acoustic end three-quarter view",
    group: "orientation",
    lighting: "environment",
    showRuler: true,
    cameraPosition: [-0.2, 0.98, 0.43],
    cameraTarget: [0.005, 0.797, -0.01],
    note: "Three-quarter view from the acoustic end, with the 300 mm rule for scale.",
  },
  {
    id: "orientation-top",
    short: "Top 3/4",
    label: "Orientation — top three-quarter view",
    group: "orientation",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.1, 1.27, 0.24],
    cameraTarget: [0.055, 0.79, -0.03],
    note: "High three-quarter view showing the cable loop and resting stance on its side.",
  },
  {
    id: "orientation-connector",
    short: "Connector end 3/4",
    label: "Orientation — connector end three-quarter view",
    group: "orientation",
    lighting: "environment",
    showRuler: false,
    cameraPosition: [0.32, 0.97, 0.28],
    cameraTarget: [0.035, 0.795, -0.02],
    note: "Three-quarter view from the cable end, showing how the boot and cable trail away from the bench.",
  },
];

export const HYDROPHONE_SHOTS: Record<string, ShotDefinition> = Object.fromEntries(
  HYDROPHONE_SHOT_LIST.map((shot) => [shot.id, shot]),
);

export const HYDROPHONE_SHOT_GROUPS: ReadonlyArray<{
  id: ShotGroup;
  label: string;
}> = [
  { id: "required", label: "Required captures" },
  { id: "gameplay", label: "Gameplay distance" },
  { id: "lighting", label: "Flashlight comparisons" },
  { id: "detail", label: "Close inspection" },
  { id: "orientation", label: "Orientation" },
];

export interface HydrophoneTestViewApi {
  setShot(id: string): void;
  setLightingOverride(mode: LightingMode | null): void;
}

/* ------------------------------------------------------------------ */
/* Expected asset facts (from tools/hydrophone_manifest.json)          */
/* ------------------------------------------------------------------ */

interface ExpectedMeshSpec {
  name: string;
  parent: string;
  materials: readonly string[];
}

const EXPECTED_MESH_SPECS: readonly ExpectedMeshSpec[] = [
  { name: "Acoustic_Core_Electrodes", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_Brass_Electrode"] },
  { name: "Acoustic_Core_Isolators", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_Core_Polymer"] },
  { name: "Acoustic_Core_Mandrel", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_Core_Polymer"] },
  { name: "Acoustic_Core_PiezoStack", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_Piezo_Ceramic"] },
  { name: "Acoustic_Guard_CollarFront", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_316L_Brushed"] },
  { name: "Acoustic_Guard_CollarRear", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_316L_Brushed"] },
  { name: "Acoustic_Guard_PerforatedTube", parent: "Assembly_AcousticSection", materials: ["M_Hydrophone_316L_Perforated"] },
  { name: "Cable_MarineGrade", parent: "Assembly_Cable", materials: ["M_Hydrophone_Rubber_Cable"] },
  { name: "EndCap_Front", parent: "Assembly_EndFittings", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "EndCap_Rear", parent: "Assembly_EndFittings", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "Gland_CompressionNut", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "Gland_Ferrule", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "Gland_NutCollar", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "Gland_ORing_RearCap", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Seal_EPDM"] },
  { name: "Gland_SealRing", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Seal_EPDM"] },
  { name: "Gland_StrainReliefBoot", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Rubber_Boot"] },
  { name: "Gland_ThreadedBody", parent: "Assembly_CableGland", materials: ["M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear"] },
  { name: "Housing_MainBarrel", parent: "Assembly_MainHousing", materials: ["M_Hydrophone_316L_Brushed"] },
  { name: "ID_Markings_Etched", parent: "Assembly_Identification", materials: ["M_Hydrophone_Mark_Etched"] },
  { name: "ID_Plate_EtchedSteel", parent: "Assembly_Identification", materials: ["M_Hydrophone_316L_Plate"] },
];

const EXPECTED_MESH_MAP = new Map(
  EXPECTED_MESH_SPECS.map((spec) => [spec.name, spec] as const),
);

const EXPECTED_MATERIALS = [
  "M_Hydrophone_316L_Brushed",
  "M_Hydrophone_316L_Perforated",
  "M_Hydrophone_Anodized_Black",
  "M_Hydrophone_Anodized_EdgeWear",
  "M_Hydrophone_316L_Plate",
  "M_Hydrophone_Mark_Etched",
  "M_Hydrophone_Rubber_Cable",
  "M_Hydrophone_Rubber_Boot",
  "M_Hydrophone_Seal_EPDM",
  "M_Hydrophone_Piezo_Ceramic",
  "M_Hydrophone_Brass_Electrode",
  "M_Hydrophone_Core_Polymer",
] as const;

const EXPECTED_ASSEMBLIES = [
  "Hydrophone_H28",
  "Assembly_AcousticSection",
  "Assembly_Cable",
  "Assembly_CableGland",
  "Assembly_EndFittings",
  "Assembly_Identification",
  "Assembly_MainHousing",
] as const;

const EXPECTED_TEXTURE_SIZES: Record<string, readonly [number, number]> = {
  T_Hydrophone_Steel_BaseColor: [1024, 1024],
  T_Hydrophone_Steel_Roughness: [1024, 1024],
  T_Hydrophone_Guard_Roughness: [1024, 1024],
  T_Hydrophone_Steel_Normal: [1024, 1024],
  T_Hydrophone_Anodized_Roughness: [512, 512],
  T_Hydrophone_Anodized_Normal: [512, 512],
  T_Hydrophone_Cable_Roughness: [512, 512],
  T_Hydrophone_Boot_Roughness: [512, 512],
  T_Hydrophone_Rubber_Normal: [512, 512],
};

const EXPECTED_RUNTIME_COUNTS = {
  assetNodes: 20,
  runtimeMeshes: 26,
  triangles: 77628,
  vertices: 65856,
  materials: 12,
  textures: 9,
} as const;

const EXPECTED_ROUGHNESS_MAPS: Record<string, string> = {
  M_Hydrophone_316L_Brushed: "T_Hydrophone_Steel_Roughness",
  M_Hydrophone_316L_Perforated: "T_Hydrophone_Guard_Roughness",
  M_Hydrophone_Anodized_Black: "T_Hydrophone_Anodized_Roughness",
  M_Hydrophone_Rubber_Cable: "T_Hydrophone_Cable_Roughness",
  M_Hydrophone_Rubber_Boot: "T_Hydrophone_Boot_Roughness",
};

/* ------------------------------------------------------------------ */
/* Diagnostics types                                                   */
/* ------------------------------------------------------------------ */

export interface HydrophoneCheck {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

export interface HydrophoneAssetNodeInfo {
  name: string;
  assembly: string;
  materials: string[];
  primitives: number;
  triangles: number;
  vertices: number;
  visible: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  frustumCulled: boolean;
  localTransformIsIdentity: boolean;
}

export interface HydrophoneMapBinding {
  slot: string;
  name: string;
  colorSpace: string;
  width: number;
  height: number;
  loaded: boolean;
  flipY: boolean;
}

export interface HydrophoneMaterialInfo {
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
  maps: HydrophoneMapBinding[];
}

export interface HydrophoneTextureInfo {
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

export interface HydrophoneDimensions {
  sensorLengthMm: number;
  housingDiameterYMm: number;
  housingDiameterZMm: number;
  bodyHeightMm: number;
  bodyWidthWithPlateMm: number;
  cableDiameterMm: number;
  cableDiameterSpreadMm: number;
  cableSampleCount: number;
  bodyBoundsMinMm: [number, number, number];
  bodyBoundsMaxMm: [number, number, number];
  allBoundsMinMm: [number, number, number];
  allBoundsMaxMm: [number, number, number];
  rootLocalPositionM: [number, number, number];
  rootScale: [number, number, number];
}

export interface HydrophoneDiagnostics {
  assetUrl: string;
  generatedAt: string;
  pass: boolean;
  passed: number;
  total: number;
  checks: HydrophoneCheck[];
  counts: {
    assetNodes: number;
    runtimeMeshes: number;
    triangles: number;
    vertices: number;
    materials: number;
    textures: number;
  };
  expectedCounts: typeof EXPECTED_RUNTIME_COUNTS;
  assemblies: string[];
  assetNodes: HydrophoneAssetNodeInfo[];
  materials: HydrophoneMaterialInfo[];
  textures: HydrophoneTextureInfo[];
  dimensions: HydrophoneDimensions;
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

export interface HydrophoneLiveState {
  shotId: string;
  lighting: LightingMode;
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
  cable: {
    meshCount: number;
    frustumCulled: boolean;
    inFrustum: boolean;
    nodePresent: boolean;
  };
  diagnostics: {
    pass: boolean;
    passed: number;
    total: number;
    counts: HydrophoneDiagnostics["counts"];
  } | null;
}

type TestWindow = Window & {
  __hydrophoneTest?: {
    ready: boolean;
    readonly shotId: string;
    readonly lighting: LightingMode;
    getDiagnostics(): HydrophoneDiagnostics | null;
    getLiveState(): HydrophoneLiveState;
  };
  __hydrophoneTestView?: HydrophoneTestViewApi;
  __hydrophoneDiagnostics?: HydrophoneDiagnostics;
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function toMillimetres(vector: THREE.Vector3, digits = 3): [number, number, number] {
  return [round(vector.x * 1000, digits), round(vector.y * 1000, digits), round(vector.z * 1000, digits)];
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

function linearToHex(rgb: [number, number, number]): string {
  const c = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace);
  return `#${c.getHexString(THREE.SRGBColorSpace)}`;
}

/* ------------------------------------------------------------------ */
/* Hydrophone material/texture/dimension diagnostics                   */
/* ------------------------------------------------------------------ */

const MAP_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
] as const;

type InspectableMaterial = THREE.MeshStandardMaterial;

function materialMap(material: THREE.Material, slot: (typeof MAP_SLOTS)[number]): THREE.Texture | null {
  const value = (material as unknown as Record<string, unknown>)[slot];
  return (value as THREE.Texture | null | undefined) ?? null;
}

function resolveMeshKey(mesh: THREE.Mesh, group: THREE.Object3D): string {
  let cursor: THREE.Object3D | null = mesh;
  while (cursor && cursor !== group) {
    if (EXPECTED_MESH_MAP.has(cursor.name)) return cursor.name;
    const stripped = cursor.name.replace(/_\d+$/, "");
    if (EXPECTED_MESH_MAP.has(stripped)) return stripped;
    cursor = cursor.parent;
  }
  const stripped = mesh.name.replace(/_\d+$/, "");
  return stripped || "(unnamed)";
}

function resolveAssembly(mesh: THREE.Mesh, group: THREE.Object3D): string {
  let cursor: THREE.Object3D | null = mesh.parent;
  while (cursor && cursor !== group) {
    if (cursor.name.startsWith("Assembly_") || cursor.name === "Hydrophone_H28") {
      return cursor.name;
    }
    cursor = cursor.parent;
  }
  return mesh.parent?.name || "(none)";
}

/**
 * Reads the loaded hierarchy without modifying it. Returns a complete runtime
 * report used by the HUD and by the delivered validation evidence.
 */
export function collectHydrophoneDiagnostics(
  group: THREE.Object3D,
  gl: THREE.WebGLRenderer | null,
  scene: THREE.Scene | null,
): HydrophoneDiagnostics {
  group.updateWorldMatrix(true, true);
  const groupWorldInverse = new THREE.Matrix4().copy(group.matrixWorld).invert();

  interface Bucket {
    meshes: THREE.Mesh[];
    assembly: string;
    materialNames: Set<string>;
    triangles: number;
    vertices: number;
    bounds: THREE.Box3;
    visible: boolean;
    castShadowAll: boolean;
    receiveShadowAll: boolean;
    frustumCulledAny: boolean;
    localTransformIsIdentity: boolean;
  }

  const buckets = new Map<string, Bucket>();
  const materialEntries = new Map<string, { material: THREE.Material; users: Set<string> }>();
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
    "Asset loaded once through drei useGLTF. Per-instance hierarchy clone sets only castShadow and receiveShadow; no material, texture, UV or culling properties are changed.",
  ];

  let runtimeMeshes = 0;
  let totalTriangles = 0;
  let totalVertices = 0;
  let assetLights = 0;
  let assetCameras = 0;
  const assemblies = new Set<string>();

  group.traverse((object) => {
    if (object.name === "Hydrophone_H28" || object.name.startsWith("Assembly_")) {
      assemblies.add(object.name);
    }
    if ((object as THREE.Light).isLight) assetLights += 1;
    if ((object as THREE.Camera).isCamera) assetCameras += 1;
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;

    runtimeMeshes += 1;
    const key = resolveMeshKey(mesh, group);
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const triCount = geometry.index
      ? geometry.index.count / 3
      : geometry.attributes.position.count / 3;
    const vertCount = geometry.attributes.position.count;

    const localMeshMatrix = new THREE.Matrix4()
      .copy(groupWorldInverse)
      .multiply(mesh.matrixWorld);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    localMeshMatrix.decompose(position, quaternion, scale);
    const isIdentity =
      position.length() < 1e-6 &&
      Math.abs(quaternion.w) > 0.999999 &&
      Math.abs(scale.x - 1) < 1e-5 &&
      Math.abs(scale.y - 1) < 1e-5 &&
      Math.abs(scale.z - 1) < 1e-5;

    const localBox = (geometry.boundingBox as THREE.Box3).clone();
    if (localBox.isEmpty()) localBox.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3());
    localBox.applyMatrix4(localMeshMatrix);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        meshes: [],
        assembly: resolveAssembly(mesh, group),
        materialNames: new Set(),
        triangles: 0,
        vertices: 0,
        bounds: new THREE.Box3(),
        visible: true,
        castShadowAll: true,
        receiveShadowAll: true,
        frustumCulledAny: true,
        localTransformIsIdentity: true,
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    bucket.triangles += triCount;
    bucket.vertices += vertCount;
    bucket.bounds.union(localBox);
    bucket.visible = bucket.visible && mesh.visible;
    bucket.castShadowAll = bucket.castShadowAll && mesh.castShadow;
    bucket.receiveShadowAll = bucket.receiveShadowAll && mesh.receiveShadow;
    bucket.frustumCulledAny = bucket.frustumCulledAny || mesh.frustumCulled;
    bucket.localTransformIsIdentity = bucket.localTransformIsIdentity && isIdentity;

    totalTriangles += triCount;
    totalVertices += vertCount;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      const materialName = material.name || `(unnamed:${material.uuid.slice(0, 8)})`;
      bucket.materialNames.add(materialName);
      let entry = materialEntries.get(materialName);
      if (!entry) {
        entry = { material, users: new Set<string>() };
        materialEntries.set(materialName, entry);
      }
      entry.users.add(key);

      for (const slot of MAP_SLOTS) {
        const texture = materialMap(material, slot);
        if (!texture) continue;
        const image = texture.image as
          | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
          | undefined;
        const width = Number(image?.naturalWidth ?? image?.width ?? 0);
        const height = Number(image?.naturalHeight ?? image?.height ?? 0);
        const loaded = Boolean(image) && width > 0 && height > 0;
        let textureEntry = textureEntries.get(texture.uuid);
        if (!textureEntry) {
          textureEntry = {
            name: texture.name || "(unnamed texture)",
            usages: new Set(),
            slots: new Set(),
            sizes: new Set(),
            colorSpaces: new Set(),
            loaded: true,
            flipY: texture.flipY,
            minFilter: texture.minFilter,
            magFilter: texture.magFilter,
          };
          textureEntries.set(texture.uuid, textureEntry);
        }
        textureEntry.usages.add(materialName);
        textureEntry.slots.add(slot);
        textureEntry.sizes.add(`${width}x${height}`);
        textureEntry.colorSpaces.add(texture.colorSpace);
        textureEntry.loaded = textureEntry.loaded && loaded;
      }
    }
  });

  const assetNodes: HydrophoneAssetNodeInfo[] = [...buckets.entries()]
    .map(([name, bucket]) => ({
      name,
      assembly: bucket.assembly,
      materials: [...bucket.materialNames].sort(),
      primitives: bucket.meshes.length,
      triangles: bucket.triangles,
      vertices: bucket.vertices,
      visible: bucket.visible,
      castShadow: bucket.castShadowAll,
      receiveShadow: bucket.receiveShadowAll,
      frustumCulled: bucket.frustumCulledAny,
      localTransformIsIdentity: bucket.localTransformIsIdentity,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const materials: HydrophoneMaterialInfo[] = [...materialEntries.entries()]
    .map(([name, { material, users }]) => {
      const std = material as InspectableMaterial;
      const color = std.color ?? new THREE.Color(1, 1, 1);
      const emissive = std.emissive ?? new THREE.Color(0, 0, 0);
      const maps: HydrophoneMapBinding[] = [];
      for (const slot of MAP_SLOTS) {
        const texture = materialMap(material, slot);
        if (!texture) continue;
        const image = texture.image as
          | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
          | undefined;
        const width = Number(image?.naturalWidth ?? image?.width ?? 0);
        const height = Number(image?.naturalHeight ?? image?.height ?? 0);
        maps.push({
          slot,
          name: texture.name || "(unnamed texture)",
          colorSpace: texture.colorSpace,
          width,
          height,
          loaded: Boolean(image) && width > 0 && height > 0,
          flipY: texture.flipY,
        });
      }
      const colorLinear: [number, number, number] = [round(color.r, 5), round(color.g, 5), round(color.b, 5)];
      const emissiveLinear: [number, number, number] = [
        round(emissive.r, 5),
        round(emissive.g, 5),
        round(emissive.b, 5),
      ];
      return {
        name,
        type: material.type,
        users: [...users].sort(),
        colorLinear,
        colorHex: linearToHex(colorLinear),
        metalness: typeof std.metalness === "number" ? round(std.metalness, 4) : Number.NaN,
        roughness: typeof std.roughness === "number" ? round(std.roughness, 4) : Number.NaN,
        envMapIntensity: typeof std.envMapIntensity === "number" ? round(std.envMapIntensity, 4) : Number.NaN,
        transparent: material.transparent,
        opacity: round(material.opacity, 4),
        depthWrite: material.depthWrite,
        side: sideLabel(material.side),
        alphaTest: round(material.alphaTest, 4),
        emissiveLinear,
        emissiveIntensity: typeof std.emissiveIntensity === "number" ? round(std.emissiveIntensity, 4) : Number.NaN,
        normalMapType: std.normalMap ? normalMapTypeLabel(std.normalMapType) : "(no normal map)",
        normalScale: std.normalScale
          ? ([round(std.normalScale.x, 4), round(std.normalScale.y, 4)] as [number, number])
          : null,
        maps,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const textures: HydrophoneTextureInfo[] = [...textureEntries.values()]
    .map((entry) => ({
      name: entry.name,
      usages: [...entry.usages].sort(),
      slots: [...entry.slots].sort(),
      sizes: [...entry.sizes].sort(),
      colorSpaces: [...entry.colorSpaces].sort(),
      loaded: entry.loaded,
      flipY: entry.flipY,
      minFilter: entry.minFilter,
      magFilter: entry.magFilter,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  /* ---------------- dimensions ---------------- */

  const bodyBox = new THREE.Box3();
  const allBox = new THREE.Box3();
  for (const spec of EXPECTED_MESH_SPECS) {
    const bucket = buckets.get(spec.name);
    if (!bucket) continue;
    allBox.union(bucket.bounds);
    if (spec.name !== "Cable_MarineGrade") bodyBox.union(bucket.bounds);
  }
  const housingBox = buckets.get("Housing_MainBarrel")?.bounds ?? new THREE.Box3();
  const cableBucket = buckets.get("Cable_MarineGrade");

  const cableRadii: number[] = [];
  if (cableBucket) {
    const localPosition = new THREE.Vector3();
    for (const mesh of cableBucket.meshes) {
      const localMeshMatrix = new THREE.Matrix4()
        .copy(groupWorldInverse)
        .multiply(mesh.matrixWorld);
      const positions = mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i += 1) {
        localPosition.fromBufferAttribute(positions, i).applyMatrix4(localMeshMatrix);
        // Straight cable exit from the strain-relief boot: local x 0.094..0.1005 m,
        // centreline on the sensor axis (glTF y = z = 0).
        if (localPosition.x >= 0.094 && localPosition.x <= 0.1005) {
          cableRadii.push(Math.hypot(localPosition.y, localPosition.z));
        }
      }
    }
  }
  const cableMeanRadius = cableRadii.length > 0
    ? cableRadii.reduce((sum, value) => sum + value, 0) / cableRadii.length
    : 0;
  const cableMinRadius = cableRadii.length > 0 ? Math.min(...cableRadii) : 0;
  const cableMaxRadius = cableRadii.length > 0 ? Math.max(...cableRadii) : 0;
  const rootPosition = new THREE.Vector3();
  const rootQuaternion = new THREE.Quaternion();
  const rootScale = new THREE.Vector3();
  group.matrixWorld.decompose(rootPosition, rootQuaternion, rootScale);

  const bodySize = bodyBox.getSize(new THREE.Vector3());
  const housingSize = housingBox.getSize(new THREE.Vector3());
  const allSize = allBox.getSize(new THREE.Vector3());

  const dimensions: HydrophoneDimensions = {
    sensorLengthMm: round(bodySize.x * 1000, 3),
    housingDiameterYMm: round(Math.max(housingSize.y, 0) * 1000, 3),
    housingDiameterZMm: round(Math.max(housingSize.z, 0) * 1000, 3),
    bodyHeightMm: round(bodySize.y * 1000, 3),
    bodyWidthWithPlateMm: round(bodySize.z * 1000, 3),
    cableDiameterMm: round(cableMeanRadius * 2000, 3),
    cableDiameterSpreadMm: round((cableMaxRadius - cableMinRadius) * 2000, 4),
    cableSampleCount: cableRadii.length,
    bodyBoundsMinMm: toMillimetres(bodyBox.min),
    bodyBoundsMaxMm: toMillimetres(bodyBox.max),
    allBoundsMinMm: toMillimetres(allBox.min),
    allBoundsMaxMm: toMillimetres(allBox.max),
    rootLocalPositionM: [round(group.position.x, 4), round(group.position.y, 4), round(group.position.z, 4)],
    rootScale: [round(rootScale.x, 5), round(rootScale.y, 5), round(rootScale.z, 5)],
  };

  /* ---------------- checks ---------------- */

  const checks: HydrophoneCheck[] = [];
  const addCheck = (id: string, label: string, pass: boolean, detail: string) => {
    checks.push({ id, label, pass, detail });
  };

  const missingNodes = EXPECTED_MESH_SPECS.filter((spec) => !buckets.has(spec.name)).map((spec) => spec.name);
  const unexpectedNodes = [...buckets.keys()].filter((name) => !EXPECTED_MESH_MAP.has(name));
  addCheck(
    "asset-nodes",
    "All 20 asset mesh nodes are present after loading",
    missingNodes.length === 0 && unexpectedNodes.length === 0 && buckets.size === EXPECTED_RUNTIME_COUNTS.assetNodes,
    `${buckets.size}/${EXPECTED_RUNTIME_COUNTS.assetNodes} nodes; missing: ${missingNodes.join(", ") || "none"}; unexpected: ${unexpectedNodes.join(", ") || "none"}`,
  );

  addCheck(
    "runtime-primitives",
    "GLB primitives are loaded as 26 runtime draw meshes",
    runtimeMeshes === EXPECTED_RUNTIME_COUNTS.runtimeMeshes,
    `${runtimeMeshes} runtime mesh primitives (expected ${EXPECTED_RUNTIME_COUNTS.runtimeMeshes})`,
  );

  addCheck(
    "triangles",
    "Triangle count matches the exported asset (77,628)",
    totalTriangles === EXPECTED_RUNTIME_COUNTS.triangles,
    `${Math.round(totalTriangles)} triangles (expected ${EXPECTED_RUNTIME_COUNTS.triangles})`,
  );

  addCheck(
    "vertices",
    "Loaded vertex count matches the GLB position count (65,856)",
    totalVertices === EXPECTED_RUNTIME_COUNTS.vertices,
    `${totalVertices} vertices (expected ${EXPECTED_RUNTIME_COUNTS.vertices})`,
  );

  const missingAssemblies = EXPECTED_ASSEMBLIES.filter((name) => !assemblies.has(name));
  addCheck(
    "assembly-hierarchy",
    "Root and all six logical assembly groups survived loading",
    missingAssemblies.length === 0,
    `present: ${[...assemblies].sort().join(", ")}; missing: ${missingAssemblies.join(", ") || "none"}`,
  );

  const materialNames = materials.map((material) => material.name);
  const missingMaterials = EXPECTED_MATERIALS.filter((name) => !materialNames.includes(name));
  const extraMaterials = materialNames.filter(
    (name) => !(EXPECTED_MATERIALS as readonly string[]).includes(name),
  );
  addCheck(
    "materials",
    "All 12 hydrophone materials loaded with no extra or renamed materials",
    missingMaterials.length === 0 && extraMaterials.length === 0 && materials.length === EXPECTED_RUNTIME_COUNTS.materials,
    `${materials.length}/${EXPECTED_RUNTIME_COUNTS.materials} materials; missing: ${missingMaterials.join(", ") || "none"}; extra: ${extraMaterials.join(", ") || "none"}`,
  );

  const assignmentProblems: string[] = [];
  const parentProblems: string[] = [];
  for (const spec of EXPECTED_MESH_SPECS) {
    const node = assetNodes.find((entry) => entry.name === spec.name);
    if (!node) {
      assignmentProblems.push(`${spec.name}: missing`);
      continue;
    }
    const expected = [...spec.materials].sort().join("|");
    const actual = [...node.materials].sort().join("|");
    if (expected !== actual) assignmentProblems.push(`${spec.name}: expected [${expected}] got [${actual}]`);
    if (node.assembly !== spec.parent) parentProblems.push(`${spec.name}: expected ${spec.parent} got ${node.assembly}`);
    if (!node.visible || !node.castShadow || !node.receiveShadow) {
      assignmentProblems.push(`${spec.name}: visibility/shadow flag not set`);
    }
  }
  addCheck(
    "material-assignments",
    "Per-mesh material slots and assembly parents match the manifest",
    assignmentProblems.length === 0 && parentProblems.length === 0,
    assignmentProblems.length === 0 && parentProblems.length === 0
      ? `${EXPECTED_MESH_SPECS.length} mesh nodes match their manifest material slots and parent groups`
      : [...assignmentProblems, ...parentProblems].join("; "),
  );

  const missingTextures = Object.keys(EXPECTED_TEXTURE_SIZES).filter(
    (name) => !textures.some((texture) => texture.name === name),
  );
  const badTextureSizes = textures
    .filter((texture) => {
      const expected = EXPECTED_TEXTURE_SIZES[texture.name];
      if (!expected) return false;
      const wanted = `${expected[0]}x${expected[1]}`;
      return texture.sizes.some((size) => size !== wanted);
    })
    .map((texture) => texture.name);
  const unloadedTextures = textures.filter((texture) => !texture.loaded).map((texture) => texture.name);
  addCheck(
    "textures-loaded",
    "All nine embedded PNG textures decode at their expected sizes",
    textures.length === EXPECTED_RUNTIME_COUNTS.textures &&
      missingTextures.length === 0 &&
      badTextureSizes.length === 0 &&
      unloadedTextures.length === 0,
    `${textures.length}/${EXPECTED_RUNTIME_COUNTS.textures} unique textures; missing: ${missingTextures.join(", ") || "none"}; bad size: ${badTextureSizes.join(", ") || "none"}; undecoded: ${unloadedTextures.join(", ") || "none"}`,
  );

  const colorSpaceProblems: string[] = [];
  let colorTextureBindings = 0;
  let dataTextureBindings = 0;
  for (const material of materials) {
    for (const binding of material.maps) {
      const expectsSrgb = binding.slot === "map" || binding.slot === "emissiveMap";
      if (expectsSrgb) colorTextureBindings += 1;
      else dataTextureBindings += 1;
      if (expectsSrgb && binding.colorSpace !== THREE.SRGBColorSpace) {
        colorSpaceProblems.push(`${material.name}.${binding.slot}=${binding.colorSpace}`);
      }
      if (!expectsSrgb && binding.colorSpace !== THREE.NoColorSpace) {
        colorSpaceProblems.push(`${material.name}.${binding.slot}=${binding.colorSpace || "(none)"}`);
      }
    }
  }
  addCheck(
    "texture-colorspaces",
    "Base-colour textures use sRGB; roughness/normal data maps use NoColorSpace",
    colorSpaceProblems.length === 0 && colorTextureBindings > 0 && dataTextureBindings > 0,
    `${colorTextureBindings} sRGB colour bindings, ${dataTextureBindings} linear data bindings; problems: ${colorSpaceProblems.join(", ") || "none"}`,
  );

  const normalMaterials = materials.filter((material) =>
    material.maps.some((binding) => binding.slot === "normalMap"),
  );
  const normalProblems: string[] = [];
  for (const material of normalMaterials) {
    const binding = material.maps.find((entry) => entry.slot === "normalMap");
    if (!binding) continue;
    if (material.normalMapType !== "TangentSpaceNormalMap") {
      normalProblems.push(`${material.name}: ${material.normalMapType}`);
    }
    // GLTFLoader applies glTF's flipped green-channel convention as [s, -s].
    if (!material.normalScale || material.normalScale[0] <= 0 || material.normalScale[1] >= 0) {
      normalProblems.push(`${material.name}: normalScale=${JSON.stringify(material.normalScale)}`);
    }
    if (binding.colorSpace !== THREE.NoColorSpace) {
      normalProblems.push(`${material.name}: colorSpace=${binding.colorSpace || "(none)"}`);
    }
    if (binding.flipY) {
      normalProblems.push(`${material.name}: flipY=true`);
    }
  }
  addCheck(
    "normal-maps",
    "Normal maps use tangent-space interpretation, linear colour space and glTF [s, -s] orientation",
    normalMaterials.length === 9 && normalProblems.length === 0,
    `${normalMaterials.length} materials with normal maps; normalScale is [s, -s] (glTF green-channel convention); problems: ${normalProblems.join(", ") || "none"}`,
  );

  const pbrProblems: string[] = [];
  const materialByName = new Map(materials.map((material) => [material.name, material] as const));
  for (const material of materials) {
    if (material.type !== "MeshStandardMaterial") pbrProblems.push(`${material.name}: type=${material.type}`);
    if (!Number.isFinite(material.metalness) || material.metalness < 0 || material.metalness > 1) {
      pbrProblems.push(`${material.name}: metalness=${material.metalness}`);
    }
    if (!Number.isFinite(material.roughness) || material.roughness <= 0 || material.roughness > 1) {
      pbrProblems.push(`${material.name}: roughness=${material.roughness}`);
    }
    if (material.transparent || Math.abs(material.opacity - 1) > 1e-4) {
      pbrProblems.push(`${material.name}: transparent=${material.transparent} opacity=${material.opacity}`);
    }
    if (!material.depthWrite) pbrProblems.push(`${material.name}: depthWrite=false`);
    if (material.side !== "FrontSide" && material.side !== "DoubleSide") {
      pbrProblems.push(`${material.name}: side=${material.side}`);
    }
    if (Math.abs(material.alphaTest) > 1e-6) pbrProblems.push(`${material.name}: alphaTest=${material.alphaTest}`);
    const emissiveEnergy = material.emissiveLinear[0] + material.emissiveLinear[1] + material.emissiveLinear[2];
    if (emissiveEnergy > 1e-5) pbrProblems.push(`${material.name}: emissive=${JSON.stringify(material.emissiveLinear)}`);
    if (!Number.isFinite(material.envMapIntensity)) pbrProblems.push(`${material.name}: envMapIntensity not finite`);
  }
  const requireMetalness = (name: string, min: number, max: number) => {
    const material = materialByName.get(name);
    if (!material || material.metalness < min - 1e-4 || material.metalness > max + 1e-4) {
      pbrProblems.push(`${name}: metalness ${material?.metalness ?? "missing"} outside ${min}..${max}`);
    }
  };
  requireMetalness("M_Hydrophone_316L_Brushed", 0.99, 1.0);
  requireMetalness("M_Hydrophone_316L_Perforated", 0.99, 1.0);
  requireMetalness("M_Hydrophone_Anodized_Black", 0.7, 0.85);
  requireMetalness("M_Hydrophone_Anodized_EdgeWear", 0.8, 0.95);
  requireMetalness("M_Hydrophone_316L_Plate", 0.85, 0.98);
  requireMetalness("M_Hydrophone_Brass_Electrode", 0.9, 1.0);
  requireMetalness("M_Hydrophone_Rubber_Cable", 0.0, 0.05);
  requireMetalness("M_Hydrophone_Rubber_Boot", 0.0, 0.05);
  requireMetalness("M_Hydrophone_Seal_EPDM", 0.0, 0.05);
  requireMetalness("M_Hydrophone_Piezo_Ceramic", 0.0, 0.05);
  requireMetalness("M_Hydrophone_Core_Polymer", 0.0, 0.05);
  requireMetalness("M_Hydrophone_Mark_Etched", 0.05, 0.3);
  const anodized = materialByName.get("M_Hydrophone_Anodized_Black");
  if (!anodized) {
    pbrProblems.push("M_Hydrophone_Anodized_Black: missing");
  } else {
    const luminance = 0.2126 * anodized.colorLinear[0] + 0.7152 * anodized.colorLinear[1] + 0.0722 * anodized.colorLinear[2];
    if (luminance > 0.08) pbrProblems.push(`M_Hydrophone_Anodized_Black: base luminance ${luminance.toFixed(4)} is not dark`);
  }
  const doubleSidedMaterials = materials.filter((material) => material.side === "DoubleSide");
  if (doubleSidedMaterials.length > 0) {
    notes.push(
      `${doubleSidedMaterials.length} of ${materials.length} materials load with side=DoubleSide because the GLB exports doubleSided=true. This is the asset's authored state, not a game-pipeline override; it carries extra overdraw for closed meshes and is recorded as an asset-level optimization note.`,
    );
  }
  addCheck(
    "pbr-opaque-response",
    "Opaque PBR metal/roughness response survived loading with expected metalness classes",
    pbrProblems.length === 0,
    pbrProblems.length === 0
      ? `12 MeshStandardMaterials: opaque, depth-writing, non-emissive; steel=metal, anodized dark, rubber/polymer/ceramic=dielectric; side as exported: ${materials.length - doubleSidedMaterials.length} FrontSide, ${doubleSidedMaterials.length} DoubleSide`
      : pbrProblems.join("; "),
  );

  const mapProblems: string[] = [];
  for (const [materialName, expectedMap] of Object.entries(EXPECTED_ROUGHNESS_MAPS)) {
    const material = materialByName.get(materialName);
    const actual = material?.maps.find((binding) => binding.slot === "roughnessMap")?.name ?? "missing";
    if (actual !== expectedMap) mapProblems.push(`${materialName}: roughnessMap=${actual} (expected ${expectedMap})`);
  }
  const steelBase = materialByName.get("M_Hydrophone_316L_Brushed")?.maps.find((binding) => binding.slot === "map")?.name;
  if (steelBase !== "T_Hydrophone_Steel_BaseColor") {
    mapProblems.push(`M_Hydrophone_316L_Brushed: map=${steelBase ?? "missing"}`);
  }
  addCheck(
    "pbr-texture-binding",
    "Steel, guard, anodized, cable and boot use their intended roughness/base-colour maps",
    mapProblems.length === 0,
    mapProblems.length === 0
      ? "Steel_BaseColor + Steel/Guard/Anodized/Cable/Boot roughness maps are bound to the correct materials"
      : mapProblems.join("; "),
  );

  addCheck(
    "sensor-length",
    "Sensor length stays 180.0 mm after loading",
    Math.abs(dimensions.sensorLengthMm - 180) <= 0.1 && cableBucket !== undefined,
    `${dimensions.sensorLengthMm.toFixed(3)} mm (X ${dimensions.bodyBoundsMinMm[0].toFixed(2)}..${dimensions.bodyBoundsMaxMm[0].toFixed(2)} mm)`,
  );
  addCheck(
    "housing-diameter",
    "Main housing diameter stays 28.0 mm after loading",
    Math.abs(dimensions.housingDiameterYMm - 28) <= 0.05 && Math.abs(dimensions.housingDiameterZMm - 28) <= 0.05,
    `Y ${dimensions.housingDiameterYMm.toFixed(3)} mm, Z ${dimensions.housingDiameterZMm.toFixed(3)} mm`,
  );
  addCheck(
    "body-envelope",
    "Body envelope is 28.0 mm high; raised nameplate adds 0.285 mm",
    Math.abs(dimensions.bodyHeightMm - 28) <= 0.05 && Math.abs(dimensions.bodyWidthWithPlateMm - 28.285) <= 0.05,
    `height ${dimensions.bodyHeightMm.toFixed(3)} mm, width with plate ${dimensions.bodyWidthWithPlateMm.toFixed(3)} mm`,
  );
  addCheck(
    "cable-diameter",
    "Cable diameter stays 5.0 mm nominal at the straight exit",
    dimensions.cableSampleCount > 20 && Math.abs(dimensions.cableDiameterMm - 5.0) <= 0.1,
    `${dimensions.cableDiameterMm.toFixed(3)} mm from ${dimensions.cableSampleCount} vertices (spread ${dimensions.cableDiameterSpreadMm.toFixed(4)} mm)`,
  );
  addCheck(
    "cable-connector-present",
    "Cable and rear cable-entry assembly are present and intact",
    Boolean(cableBucket) &&
      cableBucket?.materialNames.has("M_Hydrophone_Rubber_Cable") === true &&
      (cableBucket?.triangles ?? 0) === 9120 &&
      ["Gland_ThreadedBody", "Gland_NutCollar", "Gland_CompressionNut", "Gland_SealRing", "Gland_Ferrule", "Gland_StrainReliefBoot"].every((name) => buckets.has(name)),
    `Cable_MarineGrade present with ${cableBucket?.triangles ?? 0} triangles and M_Hydrophone_Rubber_Cable; six gland/fitting nodes present; full bounds X ${dimensions.allBoundsMinMm[0].toFixed(1)}..${dimensions.allBoundsMaxMm[0].toFixed(1)} mm, Z ${dimensions.allBoundsMinMm[2].toFixed(1)}..${dimensions.allBoundsMaxMm[2].toFixed(1)} mm`,
  );
  addCheck(
    "asset-clean",
    "Asset contains no embedded lights, cameras or animations",
    assetLights === 0 && assetCameras === 0,
    `${assetLights} lights, ${assetCameras} cameras inside the loaded hydrophone hierarchy (GLB JSON has 0 animations/skins)`,
  );
  addCheck(
    "renderer-srgb-output",
    "Renderer outputs sRGB with no renderer-side tone mapping; shared post owns ACES",
    !gl || (gl.outputColorSpace === THREE.SRGBColorSpace && gl.toneMapping === THREE.NoToneMapping),
    `${rendererInfo.outputColorSpace} output, renderer toneMapping=${rendererInfo.toneMapping}; visual exposure ${gl ? gl.toneMappingExposure : "n/a"} and ACES are handled by UnifiedSensorGradePass inside SharedPostProcessing`,
  );

  const failed = checks.filter((check) => !check.pass);
  if (failed.length > 0) notes.push(`Failed runtime checks: ${failed.map((check) => check.id).join(", ")}`);

  return {
    assetUrl: HYDROPHONE_TEST_GLB_URL,
    generatedAt: new Date().toISOString(),
    pass: failed.length === 0,
    passed: checks.length - failed.length,
    total: checks.length,
    checks,
    counts: {
      assetNodes: assetNodes.length,
      runtimeMeshes,
      triangles: Math.round(totalTriangles),
      vertices: totalVertices,
      materials: materials.length,
      textures: textures.length,
    },
    expectedCounts: EXPECTED_RUNTIME_COUNTS,
    assemblies: [...assemblies].sort(),
    assetNodes,
    materials,
    textures,
    dimensions,
    assetCamerasAndLights: { cameras: assetCameras, lights: assetLights },
    renderer: rendererInfo,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Test scene                                                          */
/* ------------------------------------------------------------------ */

const HYDROPHONE_TEST_PROFILE: CaseRenderingProfile = {
  ...BOROVSKO_RENDERING_PROFILE,
  caseId: "dev-hydrophone",
  label: "H-28 hydrophone integration test bay (dev only)",
};

const { enabled: _defaultFlashlightEnabled, ...FLASHLIGHT_DEFAULTS } = DEFAULT_FLASHLIGHT_CONFIG;
void _defaultFlashlightEnabled;

function CameraDirector({ shot }: { shot: ShotDefinition }) {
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

function useConcreteMaterial(repeatX: number, repeatY: number, tint: string) {
  const maps = useTexture([
    CONCRETE_DIFFUSE,
    CONCRETE_NORMAL,
    CONCRETE_ARM,
  ]) as [THREE.Texture, THREE.Texture, THREE.Texture];
  const [diffuse, normal, arm] = maps;

  const built = useMemo(() => {
    const cloneTexture = (source: THREE.Texture, srgb: boolean) => {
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

  useEffect(
    () => () => {
      built.material.dispose();
      for (const texture of built.textures) texture.dispose();
    },
    [built],
  );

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

  // Subtle brushed streaks so the rule does not read as a flat UI card.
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

  useEffect(
    () => () => {
      material?.dispose();
      texture?.dispose();
    },
    [material, texture],
  );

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

function HydrophoneTestBay({ showRuler }: { showRuler: boolean }) {
  const floorMat = useConcreteMaterial(6, 5, "#808b88");
  const wallMat = useConcreteMaterial(5, 1.8, "#75807c");

  return (
    <group name="TestBay">
      {/* Small wet-service / sump test chamber. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.0]} receiveShadow>
        <planeGeometry args={[8, 7]} />
        <primitive object={floorMat} attach="material" />
      </mesh>
      <mesh position={[0, 1.5, -0.53]} receiveShadow>
        <planeGeometry args={[8, 3.0]} />
        <primitive object={wallMat} attach="material" />
      </mesh>
      <mesh position={[-2.6, 1.5, 1.0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[7, 3.0]} />
        <primitive object={wallMat} attach="material" />
      </mesh>
      <mesh position={[2.6, 1.5, 1.0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[7, 3.0]} />
        <primitive object={wallMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.9, 1.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 7]} />
        <primitive object={wallMat} attach="material" />
      </mesh>

      {/* Epoxy-topped service bench, 0.78 m high. */}
      <group name="TestBay_Bench">
        <mesh position={[0, 0.7575, -0.11]} castShadow receiveShadow>
          <boxGeometry args={[1.92, 0.045, 0.82]} />
          <meshStandardMaterial color="#1d282b" roughness={0.58} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.7795, 0.3]} castShadow>
          <boxGeometry args={[1.92, 0.006, 0.008]} />
          <meshStandardMaterial color="#8a9192" roughness={0.42} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.355, -0.14]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.71, 0.66]} />
          <meshStandardMaterial color="#11191c" roughness={0.62} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.54, 0.192]}>
          <boxGeometry args={[1.8, 0.006, 0.006]} />
          <meshStandardMaterial color="#050809" roughness={0.8} />
        </mesh>
        <mesh position={[-0.3, 0.355, 0.192]}>
          <boxGeometry args={[0.006, 0.7, 0.006]} />
          <meshStandardMaterial color="#050809" roughness={0.8} />
        </mesh>
        <mesh position={[0.35, 0.355, 0.192]}>
          <boxGeometry args={[0.006, 0.7, 0.006]} />
          <meshStandardMaterial color="#050809" roughness={0.8} />
        </mesh>
      </group>

      {showRuler && <ScaleRule />}
    </group>
  );
}

function HydrophoneAssembly({ onDiagnostics }: { onDiagnostics: (report: HydrophoneDiagnostics) => void }) {
  const { gl, scene } = useThree();
  const { scene: gltfScene } = useGLTF(HYDROPHONE_TEST_GLB_URL);
  const groupRef = useRef<THREE.Group>(null);
  const reportRef = useRef(onDiagnostics);
  reportRef.current = onDiagnostics;

  const object = useMemo(() => {
    if (!gltfScene) return null;
    const clone = gltfScene.clone(true);
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Only draw flags are set, exactly as game prop loaders do. Materials,
      // textures, UVs and culling flags stay as GLTFLoader produced them.
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    return clone;
  }, [gltfScene]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || !object) return;
    const report = collectHydrophoneDiagnostics(group, gl, scene);
    const testWindow = window as unknown as TestWindow;
    testWindow.__hydrophoneDiagnostics = report;
    reportRef.current(report);
    return () => {
      if (testWindow.__hydrophoneDiagnostics === report) delete testWindow.__hydrophoneDiagnostics;
    };
  }, [object, gl, scene]);

  return (
    <group ref={groupRef} name="HydrophoneAssembly" position={[0, HYDROPHONE_ROOT_Y, HYDROPHONE_Z]}>
      {object && <primitive object={object} dispose={null} />}
    </group>
  );
}

function buildLiveState(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  shotId: string,
  lighting: LightingMode,
): HydrophoneLiveState {
  const canvas = gl.domElement;
  const perspective = camera instanceof THREE.PerspectiveCamera ? camera : null;
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);

  const lights: HydrophoneLiveState["lights"] = [];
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

  const flashSpot = scene.getObjectByName("investigator-flashlight-spot") as THREE.SpotLight | undefined;
  const flashBounce = scene.getObjectByName("investigator-flashlight-bounce") as THREE.PointLight | undefined;
  const torchHolder = scene.getObjectByName("investigator-flashlight-holder");
  const flashlight: HydrophoneLiveState["flashlight"] = flashSpot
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

  const group = scene.getObjectByName("HydrophoneAssembly");
  let diagnostics: HydrophoneLiveState["diagnostics"] = null;
  if (group) {
    const report = collectHydrophoneDiagnostics(group, gl, scene);
    diagnostics = {
      pass: report.pass,
      passed: report.passed,
      total: report.total,
      counts: report.counts,
    };
  }

  const cableRoot = scene.getObjectByName("Cable_MarineGrade");
  let cableMeshes = 0;
  let cableFrustumCulled = true;
  cableRoot?.traverse((object) => {
    if (!(object as THREE.Mesh).isMesh) return;
    cableMeshes += 1;
    cableFrustumCulled = cableFrustumCulled && (object as THREE.Mesh).frustumCulled;
  });
  let cableInFrustum = false;
  if (cableRoot) {
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const box = new THREE.Box3().setFromObject(cableRoot);
    cableInFrustum = frustum.intersectsBox(box);
  }

  const framework = getRenderingFramework().snapshot();
  const fog = scene.fog as THREE.Fog | THREE.FogExp2 | null;
  const heightPx = canvas.height || 1;
  const worldUnitsPerPixelAt3m = perspective
    ? (2 * Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2) * 3) / heightPx
    : null;

  return {
    shotId,
    lighting,
    camera: {
      position: [round(camera.position.x, 4), round(camera.position.y, 4), round(camera.position.z, 4)],
      direction: [round(direction.x, 4), round(direction.y, 4), round(direction.z, 4)],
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
      environmentMapping: scene.environment ? scene.environment.mapping : null,
      fog: fog ? `${fog.color.getHexString()} ${fog instanceof THREE.Fog ? `${(fog as THREE.Fog).near}/${(fog as THREE.Fog).far}` : ""}` : null,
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
    cable: {
      meshCount: cableMeshes,
      frustumCulled: cableFrustumCulled,
      inFrustum: cableInFrustum,
      nodePresent: Boolean(cableRoot),
    },
    diagnostics,
  };
}

/**
 * Publishes the dev diagnostics API and the HTML dataset flags the visual
 * capture workflow waits on. It adds no rendering of its own.
 */
function HydrophoneTestApi({
  shotId,
  lighting,
}: {
  shotId: string;
  lighting: LightingMode;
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
    const state = stateRef.current;
    state.framesSinceChange = 0;
    state.settled = false;
    document.documentElement.dataset.hydrophoneSettled = "0";
  }, [shotId, lighting]);

  useEffect(() => {
    const testWindow = window as unknown as TestWindow;
    const html = document.documentElement;
    html.dataset.hydrophoneReady = "0";
    html.dataset.hydrophoneSettled = "0";

    const api: NonNullable<TestWindow["__hydrophoneTest"]> = {
      ready: false,
      get shotId() {
        return stateRef.current.shotId;
      },
      get lighting() {
        return stateRef.current.lighting;
      },
      getDiagnostics() {
        const group = scene.getObjectByName("HydrophoneAssembly");
        return group ? collectHydrophoneDiagnostics(group, gl, scene) : null;
      },
      getLiveState() {
        return buildLiveState(gl, scene, camera, stateRef.current.shotId, stateRef.current.lighting);
      },
    };
    testWindow.__hydrophoneTest = api;

    return () => {
      if (testWindow.__hydrophoneTest === api) delete testWindow.__hydrophoneTest;
      delete html.dataset.hydrophoneReady;
      delete html.dataset.hydrophoneSettled;
    };
  }, [gl, scene, camera]);

  useFrame(() => {
    const testWindow = window as unknown as TestWindow;
    const state = stateRef.current;
    const api = testWindow.__hydrophoneTest;
    const diagnostics = testWindow.__hydrophoneDiagnostics;
    const group = scene.getObjectByName("HydrophoneAssembly");
    if (!api || !diagnostics || !group || !scene.environment) return;

    state.framesSinceChange += 1;

    if (!api.ready) {
      state.framesReady += 1;
      if (state.framesReady >= 30) {
        api.ready = true;
        document.documentElement.dataset.hydrophoneReady = "1";
      }
    }

    if (!state.settled && state.framesSinceChange >= 18) {
      state.settled = true;
      document.documentElement.dataset.hydrophoneSettled = "1";
    }
  });

  return null;
}

export default function HydrophoneTestScene({
  shotId,
  lightingOverride,
  onDiagnostics,
}: {
  shotId: string;
  lightingOverride: LightingMode | null;
  onDiagnostics: (report: HydrophoneDiagnostics) => void;
}) {
  const shot = HYDROPHONE_SHOTS[shotId] ?? HYDROPHONE_SHOTS[DEFAULT_HYDROPHONE_SHOT_ID];
  const lighting: LightingMode = lightingOverride ?? shot.lighting;

  const handleDiagnostics = useCallback(
    (report: HydrophoneDiagnostics) => {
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

      {/* Low ambient/hemisphere fill follows the campaign case convention. */}
      <hemisphereLight args={["#93a6b5", "#17120e", 0.22]} />
      <ambientLight color="#93a4ae" intensity={0.05} />

      <Suspense fallback={null}>
        <HydrophoneTestBay showRuler={shot.showRuler} />
      </Suspense>
      <BayLamp on={lighting === "environment"} />

      <RenderingFrameworkBinding caseId="dev-hydrophone" profile={HYDROPHONE_TEST_PROFILE} />

      <Suspense fallback={null}>
        <HydrophoneAssembly onDiagnostics={handleDiagnostics} />
      </Suspense>

      {/* Keyed by lighting mode so the shared rig starts settled in each condition. */}
      <FlashlightRig
        key={`torch-${lighting}`}
        {...FLASHLIGHT_DEFAULTS}
        enabled={lighting === "flashlight"}
        enableFlicker={false}
        waterInteraction={false}
      />

      <SharedPostProcessing preset="borovsko" />

      <HydrophoneTestApi shotId={shot.id} lighting={lighting} />
    </>
  );
}

