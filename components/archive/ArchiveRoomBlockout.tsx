
import {
  PerspectiveCamera,
  useGLTF,
} from "@react-three/drei";
import {
  Canvas,
  useFrame,
  useThree,
} from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import styles from "./ArchiveShell.module.css";
import Case01FolderObject from "./Case01FolderObject";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { useGameStore } from "@/stores/gameStore";
import FirstPersonHands from "@/components/shared/FirstPersonHands";
import ArchiveCorridorNetwork, { buildFlowerStyleCeilingLamp, clearFlowerLampTemplate } from "./corridor/ArchiveCorridorNetwork";
import ArchivePostProcessing from "./ArchivePostProcessing";
import ArchiveEnvironmentProbe from "./ArchiveEnvironmentProbe";
import { getArchiveLampCookieTexture } from "./shaders/archiveLightCookies";
import { applyArchivalPaperShader, archivePaperDraftUniforms } from "./shaders/archiveMaterialEnhancer";
import {
  applyBrassPatina,
} from "./shaders/ArchiveAgingShaders";
import { getSharedTexture, capTextureResolution, clearSharedTextureCache } from "@/lib/sharedTextureCache";
import { deepDisposeScene } from "@/lib/sceneDisposer";

const ROOM_FLOOR_Y = 0.0;

const STATIC_ASSET_BAKE_CACHE = new Map<string, THREE.Group>();
const DESK_DRESSING_TEMPLATE_CACHE = new Map<string, THREE.Group>();
const REPOSITORY_SHELF_PROP_TEMPLATE_CACHE = new Map<string, THREE.Group>();

export function clearArchiveBakeCache() {
  STATIC_ASSET_BAKE_CACHE.forEach((group) => {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });
  });
  STATIC_ASSET_BAKE_CACHE.clear();
  DESK_DRESSING_TEMPLATE_CACHE.clear();
  REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.clear();
  clearFlowerLampTemplate();
  clearSharedTextureCache();
}

export const ARCHIVE_GLB_PATHS = [
  "/objects/archive/cornices.glb",
  "/objects/archive/fancy_crown_moulding.glb",
  "/objects/archive/old_desk_lamp.glb",
  "/objects/archive/wooden_double_hung_window.glb",
  "/objects/archive/antique_wall_light.glb",
  "/objects/archive/late_1800s_ceiling_lamps_type_a.glb",
  "/objects/archive/door_wooden_old_-9mb.glb",
  "/objects/archive/victorian_style_tabledesk.glb",
  "/objects/archive/victorian_chair.glb",
  "/objects/archive/victorian_bookshelf.glb",
  "/objects/archive/persian_tabriz_pictorial_carpet.glb",
  "/objects/archive/desk_lamp.glb",
  "/objects/archive/computer_terminal.glb",
  "/objects/archive/wall_lamp_light.glb",
  "/objects/archive/antique_leather_book_aged_low-poly.glb",
  "/objects/archive/corner_cupboard.glb",
  "/objects/archive/victorian_cabinet.glb",
  "/objects/archive/ps1_investigation_board.glb",
  "/objects/archive/inkwell_and_nibpen.glb",
  "/objects/archive/vintage_mantel_clock.glb",
  "/objects/archive/wall_lamp.glb",
  "/objects/archive/box_for_documents_or_other_papers..glb",
  "/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb",
  "/objects/archive/old_books_props.glb",
  "/objects/archive/stack_of_papers.glb",
  "/objects/archive/victorian_framed_painting_-_pbr_game_ready.glb",
  "/assets/archive/case-01-field-folder.glb",
];

function getCachedStaticAsset(
  path: string,
  scene: THREE.Object3D,
): THREE.Group {
  const cached = STATIC_ASSET_BAKE_CACHE.get(path);
  if (cached) {
    return cached;
  }

  scene.updateMatrixWorld(true);
  const baked = new THREE.Group();

  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;

    const geometry = node.geometry;
    const material = node.material;

    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrix.copy(node.matrixWorld);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    baked.add(mesh);
  });

  baked.updateMatrixWorld(true);
  STATIC_ASSET_BAKE_CACHE.set(path, baked);
  return baked;
}

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const CROWN_MOULDING_MODEL_PATH = "/objects/archive/fancy_crown_moulding.glb";
const CORNICE_WOOD_DIFFUSE_PATH =
  "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg";
const CORNICE_WOOD_NORMAL_PATH =
  "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg";

function liftMaterialValue(
  material: THREE.Material,
  amount: number,
): THREE.Material {
  const cloned = material.clone();
  const candidate = cloned as THREE.Material & {
    color?: THREE.Color;
  };

  if (candidate.color instanceof THREE.Color) {
    candidate.color.multiplyScalar(1 + amount);
  }

  return cloned;
}

function liftMeshMaterials(
  material: THREE.Material | THREE.Material[],
  amount: number,
): THREE.Material | THREE.Material[] {
  if (Array.isArray(material)) {
    return material.map((entry) => liftMaterialValue(entry, amount));
  }
  return liftMaterialValue(material, amount);
}

function optimizeArchivalMaterial(
  material: THREE.Material,
  options?: {
    roughness?: number;
    metalness?: number;
    normalScale?: number;
    anisotropy?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    aoMapIntensity?: number;
    specularAntiAliasing?: boolean;
  },
): void {
  const std = material as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial) return;

  const aniso = Math.min(options?.anisotropy ?? 4, 8);
  const optimizeTex = (tex: THREE.Texture | null) => {
    if (!tex) return;
    tex.anisotropy = aniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    capTextureResolution(tex, 1024);
  };

  optimizeTex(std.map);
  optimizeTex(std.normalMap);
  optimizeTex(std.roughnessMap);
  optimizeTex(std.metalnessMap);
  optimizeTex(std.aoMap);

  if (options?.roughness !== undefined) {
    std.roughness = options.roughness;
  }
  if (options?.metalness !== undefined) {
    std.metalness = options.metalness;
  }
  if (options?.aoMapIntensity !== undefined) {
    std.aoMapIntensity = options.aoMapIntensity;
  }
  if (options?.emissive !== undefined) {
    std.emissive.set(options.emissive);
  }
  if (options?.emissiveIntensity !== undefined) {
    std.emissiveIntensity = options.emissiveIntensity;
  }
  if (std.normalMap && options?.normalScale !== undefined) {
    std.normalScale.set(options.normalScale, options.normalScale);
  }

  const physical = material as THREE.MeshPhysicalMaterial;
  if (physical.isMeshPhysicalMaterial) {
    let stripped = false;
    const matName = (material.name || "").toLowerCase();
    const isGlass = matName.includes("glass") || physical.transmission > 0.05;

    // Strip redundant physical maps that push shaders over MAX_TEXTURE_IMAGE_UNITS(16)
    if (physical.clearcoatNormalMap) { physical.clearcoatNormalMap = null; stripped = true; }
    if (physical.clearcoatRoughnessMap) { physical.clearcoatRoughnessMap = null; stripped = true; }
    if (physical.clearcoatMap) { physical.clearcoatMap = null; stripped = true; }
    if (physical.sheenColorMap) { physical.sheenColorMap = null; stripped = true; }
    if (physical.sheenRoughnessMap) { physical.sheenRoughnessMap = null; stripped = true; }
    if (physical.iridescenceMap) { physical.iridescenceMap = null; stripped = true; }
    if (physical.iridescenceThicknessMap) { physical.iridescenceThicknessMap = null; stripped = true; }
    if (physical.specularIntensityMap) { physical.specularIntensityMap = null; stripped = true; }
    if (physical.specularColorMap) { physical.specularColorMap = null; stripped = true; }
    if (physical.transmissionMap) { physical.transmissionMap = null; stripped = true; }
    if (physical.thicknessMap) { physical.thicknessMap = null; stripped = true; }

    // Eliminate expensive WebGLTransmissionPass which forces redundant full-scene offscreen render passes
    if (physical.transmission !== 0) {
      physical.transmission = 0;
      stripped = true;
    }
    if (physical.thickness !== 0) {
      physical.thickness = 0;
      stripped = true;
    }

    if (isGlass) {
      physical.transparent = true;
      physical.opacity = 0.35;
      physical.roughness = 0.08;
      physical.metalness = 0.12;
      physical.clearcoat = 0.95;
      physical.clearcoatRoughness = 0.05;
      stripped = true;
    } else {
      if (physical.clearcoat !== 0) { physical.clearcoat = 0; stripped = true; }
      if (physical.clearcoatRoughness !== 0) { physical.clearcoatRoughness = 0; stripped = true; }
      if (physical.sheen !== 0) { physical.sheen = 0; stripped = true; }
      if (physical.iridescence !== 0) { physical.iridescence = 0; stripped = true; }
    }

    if (options?.clearcoat !== undefined) {
      physical.clearcoat = options.clearcoat;
    }
    if (options?.clearcoatRoughness !== undefined) {
      physical.clearcoatRoughness = options.clearcoatRoughness;
    }
    // Tame microfacet specular singularity while preserving specular sheen & reflection
    if (physical.specularIntensity > 0.25) {
      physical.specularIntensity = 0.22;
    }

    if (stripped) {
      physical.needsUpdate = true;
    }
  }

  if (std.lightMap) {
    std.lightMap = null;
    std.needsUpdate = true;
  }

  if (options?.specularAntiAliasing) {
    const prevCompile = std.onBeforeCompile;
    std.onBeforeCompile = (shader, renderer) => {
      prevCompile?.(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        "material.roughness += geometryRoughness;",
        `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
        vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
        float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
        geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
        #endif
        material.roughness += geometryRoughness;`
      );
    };
    std.customProgramCacheKey = () => (std.name || "archival") + "-spec-aa-v2";
  }
}

const ROOM_WIDTH = 7.0;
const ROOM_HEIGHT = 3.6;
const BACK_WALL_Z = -1.9;
const FRONT_WALL_Z = 6.0;
const ROOM_DEPTH = FRONT_WALL_Z - BACK_WALL_Z;

const DOOR_OPENING_WIDTH = 1.39;
const DOOR_OPENING_HEIGHT = 2.72;
const PLAYER_EYE_HEIGHT = 1.9484; // Matches St. Elmo standing eye height
const PLAYER_CROUCH_EYE_HEIGHT = 1.2784; // Matches St. Elmo crouched eye height
const WALK_SPEED = 2.4;
const CROUCH_SPEED = 1.4;

const WALK_CYCLE_SPEED = 1.65;
const WALK_BOB_VERTICAL = 0.014;
const WALK_BOB_LATERAL = 0.0045;
const WALK_BOB_FORWARD = 0.003;
const WALK_SWAY_PITCH = THREE.MathUtils.degToRad(0.08);
const WALK_SWAY_ROLL = THREE.MathUtils.degToRad(0.15);
const WALK_SWAY_YAW = THREE.MathUtils.degToRad(0.07);

// Physical chair cushion geometry & adult investigator seated ergonomics:
// - victor_chair.glb cushion top surface bounds: Y = 0.52m (min 0.48m, max backrest 1.428m)
// - Standing investigator eye height: PLAYER_EYE_HEIGHT = 1.9484m
// - Adult seated torso/neck/eye height above chair cushion: 0.94m (leg drop ~0.49m)
// - Resulting seated eye height: 0.52m + 0.94m = 1.46m (0.33m - 0.42m above desk surfaces, exactly at adult eye level)
const CHAIR_SEAT_CUSHION_Y = 0.52;
const ADULT_SEATED_TORSO_EYE_OFFSET = 0.94;
const REALISTIC_SEATED_EYE_HEIGHT = CHAIR_SEAT_CUSHION_Y + ADULT_SEATED_TORSO_EYE_OFFSET; // 1.46m

export interface ArchiveChairConfig {
  id: string;
  label: string;
  seatPos: [number, number, number];
  facingYaw: number;
  pitch: number;
  deskPos: [number, number, number];
}

const ARCHIVE_CHAIR_CONFIGS: Record<string, ArchiveChairConfig> = {
  "archive-chair-7b": {
    id: "archive-chair-7b",
    label: "CARREL 7-B",
    seatPos: [0.05, REALISTIC_SEATED_EYE_HEIGHT, 0.78],
    facingYaw: 0.0,
    pitch: -0.08,
    deskPos: [0.05, 1.04, -0.34],
  },
  "archive-chair-reel": {
    id: "archive-chair-reel",
    label: "REEL STATION",
    seatPos: [-2.0, REALISTIC_SEATED_EYE_HEIGHT, 7.86],
    facingYaw: 0.0,
    pitch: -0.08,
    deskPos: [-2.0, 1.128, 6.92],
  },
  "archive-chair-exam": {
    id: "archive-chair-exam",
    label: "EXAMINATION DESK",
    seatPos: [-0.10, REALISTIC_SEATED_EYE_HEIGHT, 10.06],
    facingYaw: Math.PI,
    pitch: -0.08,
    deskPos: [0.0, 1.128, 11.0],
  },
};

const ARCHIVE_CHAIR_IDS = new Set(Object.keys(ARCHIVE_CHAIR_CONFIGS));

const RAYCAST_CENTER = new THREE.Vector2(0, 0);

// Lightweight pub/sub for interaction HUD prompts to prevent full 3D scene re-renders on hover
type InteractableCallback = (id: string | null) => void;
const interactableSubscribers = new Set<InteractableCallback>();
export function setGlobalInteractable(id: string | null) {
  interactableSubscribers.forEach((fn) => fn(id));
}

function useGlobalInteractable() {
  const [interactable, setInteractable] = useState<string | null>(null);
  useEffect(() => {
    interactableSubscribers.add(setInteractable);
    return () => {
      interactableSubscribers.delete(setInteractable);
    };
  }, []);
  return interactable;
}

function ArchiveHUDPrompt({
  deskLampOn: initialDeskLampOn = false,
  storageDrawerOpen,
  dossierRetrieved,
  doorOpen,
  corridorDoorOpen = true,
  isSeated,
}: {
  deskLampOn?: boolean;
  storageDrawerOpen: boolean;
  dossierRetrieved: boolean;
  doorOpen: boolean;
  corridorDoorOpen?: boolean;
  isSeated: boolean;
}) {
  const activeInteractable = useGlobalInteractable();
  const [lampOn, setLampOn] = useState(initialDeskLampOn);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      if (typeof custom.detail?.on === "boolean") {
        setLampOn(custom.detail.on);
      } else {
        setLampOn((prev) => !prev);
      }
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  if (
    !(
      activeInteractable === "archive-door" ||
      activeInteractable === "repository-corridor-door" ||
      activeInteractable === "sublevel-archive-door" ||
      activeInteractable === "upper-archive-door" ||
      activeInteractable === "basement-vault-door" ||
      activeInteractable === "repository-uv-lamp" ||
      activeInteractable === "desk-lamp" ||
      activeInteractable === "field-case-storage" ||
      activeInteractable === "case-01-folder" ||
      activeInteractable === "archive-speaker" ||
      activeInteractable === "archive-map" ||
      activeInteractable === "archive-terminal" ||
      activeInteractable === "hallway-door" ||
      (activeInteractable && ARCHIVE_CHAIR_IDS.has(activeInteractable)) ||
      isSeated
    )
  ) {
    return null;
  }

  const promptText = isSeated
    ? activeInteractable === "desk-lamp"
      ? lampOn
        ? "SWITCH OFF DESK LAMP [CLICK]"
        : "TURN ON DESK LAMP [CLICK]"
      : activeInteractable === "case-01-folder"
      ? dossierRetrieved
        ? "EXAMINE CASE 01 DOSSIER [CLICK]"
        : "RETRIEVE DOSSIER: CASE 01 [CLICK]"
      : "STAND UP [CLICK]"
    : activeInteractable && ARCHIVE_CHAIR_IDS.has(activeInteractable)
    ? `SIT AT ${ARCHIVE_CHAIR_CONFIGS[activeInteractable]?.label ?? "DESK"} [CLICK]`
    : activeInteractable === "desk-lamp"
    ? lampOn
      ? "SWITCH OFF DESK LAMP [CLICK]"
      : "TURN ON DESK LAMP [CLICK]"
    : activeInteractable === "field-case-storage"
    ? storageDrawerOpen
      ? "CLOSE STORAGE COMPARTMENT [CLICK]"
      : "FIELD-CASE STORAGE [CLICK]"
    : activeInteractable === "case-01-folder"
    ? dossierRetrieved
      ? "EXAMINE CASE 01 DOSSIER [CLICK]"
      : "RETRIEVE DOSSIER: CASE 01 [CLICK]"
    : activeInteractable === "archive-speaker"
    ? "ARCHIVE SPEAKER [CLICK]"
    : activeInteractable === "archive-map"
    ? "CONSULT ARCHIVE WALL MAP [CLICK]"
    : activeInteractable === "archive-terminal"
    ? "ACCESS CARREL 7-B CRT TERMINAL [CLICK]"
    : activeInteractable === "archive-door"
    ? doorOpen
      ? "CLOSE REPOSITORY DOOR [CLICK]"
      : "OPEN REPOSITORY DOOR [CLICK]"
    : activeInteractable === "repository-corridor-door"
    ? corridorDoorOpen
      ? "CLOSE CORRIDOR DOORS [CLICK]"
      : "OPEN CORRIDOR DOORS [CLICK]"
    : activeInteractable === "sublevel-archive-door"
    ? "GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED [LOCKED]"
    : activeInteractable === "upper-archive-door"
    ? "UPPER OBSERVATORY LEVEL 2 · LOCKED"
    : activeInteractable === "basement-vault-door"
    ? "SUB-BASEMENT ARCHIVAL VAULT · SECURED [LOCKED]"
    : activeInteractable === "repository-uv-lamp"
    ? "TOGGLE UV EXAMINATION LAMP [CLICK]"
    : activeInteractable === "hallway-door"
    ? "OPEN / CLOSE DOOR [CLICK]"
    : "Click to interact";

  return (
    <>
      <div
        data-testid="archive-hud-prompt"
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: "calc(50% + 22px)",
          transform: "translateX(-50%)",
          zIndex: 25,
          padding: "5px 8px",
          border: "1px solid rgba(220, 205, 170, 0.20)",
          background: "rgba(12, 10, 8, 0.58)",
          color: "rgba(235, 225, 205, 0.88)",
          fontSize: 10,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {promptText}
      </div>
      <div
        role="status"
        aria-live="polite"
        className="sr-only"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {promptText}
      </div>
    </>
  );
}

const DOOR_OPENING_CENTER_X = 0.0;
const ROOM_CENTER_Z = (BACK_WALL_Z + FRONT_WALL_Z) / 2;
const SIDE_WALL_X = ROOM_WIDTH / 2;

const WINDOW_CENTER_X = 0.0;
const WINDOW_WIDTH = 1.98965419;
const WINDOW_HEIGHT = 2.25;
const WINDOW_CENTER_Y = ROOM_HEIGHT / 2;

const WINDOW_DEPTH = 0.41;
const WINDOW_INNER_WIDTH = WINDOW_WIDTH - 0.12;
const WINDOW_INNER_HEIGHT = WINDOW_HEIGHT;

/* ============================================================
   CONTACT SHADOW AO DECAL COMPONENT (PREVENTS FLOATING ARTIFACTS)
   ============================================================ */
function ContactShadowDecal({
  position,
  scale = [0.3, 0.3],
  opacity = 0.75,
}: {
  position: [number, number, number];
  scale?: [number, number];
  opacity?: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
    grad.addColorStop(0, "rgba(0, 0, 0, 1.0)");
    grad.addColorStop(0.32, "rgba(0, 0, 0, 0.82)");
    grad.addColorStop(0.68, "rgba(0, 0, 0, 0.28)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }, []);

  if (!texture) return null;

  return (
    <mesh
      position={[position[0], position[1] + 0.001, position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[scale[0], scale[1]]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={opacity}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}

/* ============================================================
   FEATHERED VOLUMETRIC OPTICAL LAMP CONE (NO HARSH GEOMETRY WEDGES)
   ============================================================ */

/* ============================================================
   DESK LAMP 60HZ FILAMENT CURRENT & SURGE SIMULATION
   ============================================================ */

/* ============================================================
   INSTANCED VOLUMETRIC DUST DISCS (CLEARLY VISIBLE IN LIGHT POOL)
   ============================================================ */

/* ============================================================
   OPTICAL HALATION CORONA (WARM INCANDESCENT FILM BLOOM)
   ============================================================ */
function HalationCorona({
  position,
  scale = [0.75, 0.75],
  color = "#ffb055",
  intensity = 0.35,
  visible = true,
}: {
  position: [number, number, number];
  scale?: [number, number];
  color?: string;
  intensity?: number;
  visible?: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.18, "rgba(255, 240, 200, 0.82)");
    grad.addColorStop(0.42, "rgba(255, 180, 100, 0.42)");
    grad.addColorStop(0.72, "rgba(255, 120, 50, 0.14)");
    grad.addColorStop(1.0, "rgba(255, 80, 20, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, []);

  const meshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.quaternion.copy(camera.quaternion);
    }
  });

  if (!texture || !visible || intensity <= 0.001) return null;

  return (
    <mesh ref={meshRef} position={position} renderOrder={10}>
      <planeGeometry args={scale} />
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        opacity={intensity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/* ============================================================
   DESK LAMP PRACTICAL LIGHT
   Physical lamp stays; only the exaggerated volumetric cone is removed.
   ============================================================ */
function AnimatedDeskLampPractical({ on: propOn = true }: { on?: boolean }) {
  const lightRef = useRef<THREE.PointLight>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const coronaMeshRef = useRef<THREE.Mesh>(null);
  const surgeTimeRef = useRef(0);
  const { camera } = useThree();
  const onRef = useRef(propOn);

  useEffect(() => {
    onRef.current = propOn;
    if (propOn) {
      surgeTimeRef.current = 0.06;
      if (spotRef.current) spotRef.current.shadow.needsUpdate = true;
    }
  }, [propOn]);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn = typeof custom.detail?.on === "boolean" ? custom.detail.on : !onRef.current;
      onRef.current = nextOn;
      if (nextOn) {
        surgeTimeRef.current = 0.06;
      }
      if (spotRef.current) {
        spotRef.current.shadow.needsUpdate = true;
      }
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  const deskTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(1.10, -0.42, -0.18);
    return target;
  }, []);

  const halationTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, "rgba(255, 248, 225, 0.65)");
    grad.addColorStop(0.20, "rgba(255, 238, 185, 0.32)");
    grad.addColorStop(0.45, "rgba(255, 218, 130, 0.12)");
    grad.addColorStop(0.70, "rgba(255, 188, 90, 0.02)");
    grad.addColorStop(1.0, "rgba(255, 150, 50, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    return new THREE.CanvasTexture(canvas);
  }, []);

  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);

  useFrame((state, delta) => {
    if (!lightRef.current) return;
    const isLampOn = onRef.current;

    if (!isLampOn) {
      lightRef.current.intensity = 0;
      if (spotRef.current) {
        spotRef.current.intensity = 0.00001; // Imperceptible micro-intensity keeps shadow pipeline active and pre-warmed
        spotRef.current.shadow.autoUpdate = false;
      }
      if (coronaMeshRef.current) {
        coronaMeshRef.current.visible = false;
      }
      return;
    }

    const t = state.clock.getElapsedTime();
    const acHum = 1.0 + Math.sin(t * 120.0 * Math.PI) * 0.014;

    let targetIntensity = 4.25 * acHum;
    if (surgeTimeRef.current > 0) {
      surgeTimeRef.current -= delta;
      targetIntensity *= 0.55;
    }

    lightRef.current.intensity = targetIntensity;
    if (spotRef.current) {
      // The point practical provides the warm pool; this weaker aimed beam
      // contributes readable object shadows without doubling desk exposure.
      spotRef.current.intensity = targetIntensity * 0.30;
      spotRef.current.shadow.autoUpdate = false;
    }

    if (coronaMeshRef.current) {
      coronaMeshRef.current.visible = true;
      coronaMeshRef.current.quaternion.copy(camera.quaternion);
      const mat = coronaMeshRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = 0.12 * (targetIntensity / 4.25);
      }
    }
  });

  return (
    <group position={[-1.05, 1.4, -0.16]}>
      <primitive object={deskTarget} />
      <pointLight
        ref={lightRef}
        intensity={0}
        distance={3.35}
        decay={2}
        color="#fae49d"
        castShadow={false}
      />
      <spotLight
        ref={spotRef}
        target={deskTarget}
        map={lampCookie ?? undefined}
        intensity={0.00001}
        visible={true}
        distance={2.9}
        angle={Math.PI / 3.25}
        penumbra={0.82}
        decay={2}
        color="#fae49d"
        castShadow={true}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.00005}
        shadow-normalBias={0.018}
        shadow-camera-near={0.05}
        shadow-camera-far={3.0}
      />
      {halationTexture && (
        <mesh
          ref={coronaMeshRef}
          position={[0, -0.06, -0.46]}
          renderOrder={10}
          visible={false}
        >
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial
            map={halationTexture}
            color="#fae8ba"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={true}
          />
        </mesh>
      )}
    </group>
  );
}

function ArchiveCamera({
  speedRef,
  onInteractableChange,
  onInteract,
  isSeated = false,
  seatedChairId = null,
  onStand,
  doorOpen = false,
  corridorDoorOpen = true,
  deskLampOn = false,
}: {
  speedRef: { current: number };
  onInteractableChange?: (id: string | null) => void;
  onInteract: (id: string) => void;
  isSeated?: boolean;
  seatedChairId?: string | null;
  onStand?: () => void;
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
  deskLampOn?: boolean;
}) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const currentInteractableRef = useRef<string | null>(null);
  const interactRef = useRef(onInteract);
  const interactionClockRef = useRef(0);
  const interactableRootsRef = useRef<THREE.Object3D[]>([]);

  const isSeatedRef = useRef(isSeated);
  useEffect(() => {
    isSeatedRef.current = isSeated;
  }, [isSeated]);

  const seatedChairIdRef = useRef(seatedChairId);
  useEffect(() => {
    seatedChairIdRef.current = seatedChairId;
  }, [seatedChairId]);

  const doorOpenRef = useRef(doorOpen);
  useEffect(() => {
    doorOpenRef.current = doorOpen;
  }, [doorOpen]);

  const corridorDoorOpenRef = useRef(corridorDoorOpen);
  useEffect(() => {
    corridorDoorOpenRef.current = corridorDoorOpen;
  }, [corridorDoorOpen]);

  const deskLampOnRef = useRef(deskLampOn);
  useEffect(() => {
    deskLampOnRef.current = deskLampOn;
  }, [deskLampOn]);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      deskLampOnRef.current =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !deskLampOnRef.current;
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  const inspectingRef = useRef(false);
  useEffect(() => {
    const handleInspectStart = () => { inspectingRef.current = true; };
    const handleInspectEnd = () => { inspectingRef.current = false; };
    window.addEventListener("archive:inspection-start" as any, handleInspectStart);
    window.addEventListener("archive:inspection-end" as any, handleInspectEnd);
    return () => {
      window.removeEventListener("archive:inspection-start" as any, handleInspectStart);
      window.removeEventListener("archive:inspection-end" as any, handleInspectEnd);
    };
  }, []);

  const onStandRef = useRef(onStand);
  useEffect(() => {
    onStandRef.current = onStand;
  }, [onStand]);

  // Transition state: 'sitting' | 'standing' | 'none'
  const transitionPhaseRef = useRef<"sitting" | "standing" | "none">("none");
  const transitionProgressRef = useRef(0);
  const transitionStartPosRef = useRef(new THREE.Vector3());
  const transitionTargetPosRef = useRef(new THREE.Vector3());
  const transitionStartYawRef = useRef(0);
  const transitionTargetYawRef = useRef(0);
  const transitionStartPitchRef = useRef(0);
  const transitionTargetPitchRef = useRef(0);

  const wasSeatedRef = useRef(false);
  const previousChairIdRef = useRef<string | null>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0.211);
  const pitchRef = useRef(-0.055);
  const mouseDeltaRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const basePositionRef = useRef(new THREE.Vector3(0.9, PLAYER_EYE_HEIGHT, 4.2));
  const currentEyeHeightRef = useRef(PLAYER_EYE_HEIGHT);
  const stairFloorElevationRef = useRef(0.0);
  const walkPhaseRef = useRef(0);
  const bobIntensityRef = useRef(0);
  const isCrouchedRef = useRef(false);

  const lastYawRef = useRef(0.211);
  const yawVelocityRef = useRef(0);
  const headBankRollRef = useRef(0);
  const stairPitchBiasRef = useRef(0);
  const lastStairFloorElevationRef = useRef(0.0);

  useEffect(() => {
    const was = wasSeatedRef.current;
    if (isSeated && !was) {
      // Begin deliberate sitting transition
      const chairId = seatedChairIdRef.current || "archive-chair-7b";
      const config = ARCHIVE_CHAIR_CONFIGS[chairId] || ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];
      previousChairIdRef.current = chairId;

      transitionPhaseRef.current = "sitting";
      transitionProgressRef.current = 0;
      transitionStartPosRef.current.copy(basePositionRef.current);
      transitionTargetPosRef.current.set(...config.seatPos);

      transitionStartYawRef.current = yawRef.current;
      transitionTargetYawRef.current = config.facingYaw;

      transitionStartPitchRef.current = pitchRef.current;
      transitionTargetPitchRef.current = config.pitch;

      velocityRef.current.set(0, 0);
    } else if (!isSeated && was) {
      // Begin deliberate standing transition
      const chairId = previousChairIdRef.current || "archive-chair-7b";
      const config = ARCHIVE_CHAIR_CONFIGS[chairId] || ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];

      transitionPhaseRef.current = "standing";
      transitionProgressRef.current = 0;
      transitionStartPosRef.current.copy(basePositionRef.current);
      // Stand directly at chair position raised to standard standing eye height
      transitionTargetPosRef.current.set(config.seatPos[0], PLAYER_EYE_HEIGHT, config.seatPos[2]);

      transitionStartYawRef.current = yawRef.current;
      transitionTargetYawRef.current = yawRef.current;

      transitionStartPitchRef.current = pitchRef.current;
      transitionTargetPitchRef.current = 0.0;

      velocityRef.current.set(0, 0);
    }
    wasSeatedRef.current = isSeated;
  }, [isSeated]);

  useEffect(() => {
    interactRef.current = onInteract;
  }, [onInteract]);

  const { gl, scene } = useThree();

  const refreshInteractables = useCallback(() => {
    const roots: THREE.Object3D[] = [];
    scene.traverse((node) => {
      if (typeof node.userData.interactable === "string") {
        roots.push(node);
      }
    });
    interactableRootsRef.current = roots;
  }, [scene]);

  useEffect(() => {
    refreshInteractables();
    const t1 = setTimeout(refreshInteractables, 1000);
    const t2 = setTimeout(refreshInteractables, 2500);
    const t3 = setTimeout(refreshInteractables, 5000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [refreshInteractables]);


  useEffect(() => {
    (window as unknown as { __archiveScene?: unknown }).__archiveScene = scene;
    (window as unknown as { __archiveGl?: unknown }).__archiveGl = gl;
  }, [scene, gl]);

  useEffect(() => {
    (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls = {
      getPosition: () => ({
        x: basePositionRef.current.x,
        y: basePositionRef.current.y,
        z: basePositionRef.current.z,
      }),
      getYaw: () => yawRef.current,
      getPitch: () => pitchRef.current,
      getStairFloorElevation: () => stairFloorElevationRef.current,
      teleport: (x: number, y: number, z: number, yaw = 0, pitch = 0, floorY?: number) => {
        transitionPhaseRef.current = "none";
        transitionProgressRef.current = 0;
        currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        const targetFloorY = floorY !== undefined ? floorY : (z > 19.20 ? y - PLAYER_EYE_HEIGHT : 0.0);
        stairFloorElevationRef.current = targetFloorY;
        basePositionRef.current.set(x, targetFloorY + PLAYER_EYE_HEIGHT, z);
        yawRef.current = yaw;
        pitchRef.current = pitch;
        velocityRef.current.set(0, 0);
        if (cameraRef.current) {
          cameraRef.current.position.set(x, targetFloorY + PLAYER_EYE_HEIGHT, z);
          cameraRef.current.rotation.y = yaw;
          cameraRef.current.rotation.x = pitch;
        }
      },
      setKeys: (keys: Record<string, boolean>) => {
        Object.assign(keysRef.current, keys);
      },
      getCurrentInteractable: () => currentInteractableRef.current,
    };
    return () => {
      delete (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls;
    };
  }, []);

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;

      // If in seated transition, suppress interactions
      if (transitionPhaseRef.current !== "none") {
        event.preventDefault();
        return;
      }

      const target = currentInteractableRef.current;
      if (target) {
        event.preventDefault();
        interactRef.current(target);
        if (document.pointerLockElement !== canvas) {
          void canvas.requestPointerLock();
        }
        return;
      }

      if (document.pointerLockElement === canvas) {
        if (isSeatedRef.current) {
          event.preventDefault();
          onStandRef.current?.();
        }
        return;
      }

      void canvas.requestPointerLock();
    };

    const onContextMenu = (event: MouseEvent) => {
      if (document.pointerLockElement === canvas) {
        event.preventDefault();
        document.exitPointerLock();
      }
    };

    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      mouseDeltaRef.current.x += event.movementX;
      mouseDeltaRef.current.y += event.movementY;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isSeatedRef.current) {
        if (
          event.code === "KeyW" ||
          event.code === "KeyS" ||
          event.code === "KeyA" ||
          event.code === "KeyD" ||
          event.code === "Space"
        ) {
          event.preventDefault();
          keys[event.code] = false;
          velocityRef.current.set(0, 0);
          if (transitionPhaseRef.current === "none") {
            onStandRef.current?.();
          }
          return;
        }
      }
      if (transitionPhaseRef.current === "none") {
        keys[event.code] = true;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      keys[event.code] = false;
    };

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const clearKeys = () => {
      Object.keys(keys).forEach((key) => {
        keys[key] = false;
      });
    };

    window.addEventListener("blur", clearKeys);

    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);

      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
    };
  }, [gl]);

  useFrame((state, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    const frameDelta = Math.min(delta, 0.05);
    const keys = keysRef.current;
    const basePos = basePositionRef.current;

    // 1. Dynamic Eye Adaptation (gl.toneMappingExposure) - restrained range for consistent contrast
    let targetExposure = 1.10;
    let exposureSpeed = 1.0;
    const inRepository = basePos.z >= 5.85 && basePos.x < 4.40;
    const inStairwell = basePos.x > 20.0 && basePos.z > 19.20;
    const inCarrel = basePos.z < 5.85 && basePos.x < 4.40;
    const lookingAtDesk = isSeatedRef.current || (basePos.z < 2.5 && Math.abs(yawRef.current) < 1.1);

    if (deskLampOnRef.current && lookingAtDesk) {
      targetExposure = 1.02;
      exposureSpeed = 1.4;
    } else if (inRepository) {
      targetExposure = 1.06;
      exposureSpeed = 1.2;
    } else if (inStairwell || (inCarrel && !deskLampOnRef.current)) {
      targetExposure = 1.16;
      exposureSpeed = 0.8;
    }

    gl.toneMappingExposure = THREE.MathUtils.damp(
      gl.toneMappingExposure,
      targetExposure,
      exposureSpeed,
      frameDelta
    );

    // 2. Velocity-Driven Micro-FOV & Focus Breathing
    let targetFov = 47.0;
    if (isSeatedRef.current || inspectingRef.current) {
      targetFov = 45.4; // -1.6 deg focus breathing
    } else if (isCrouchedRef.current) {
      targetFov = 45.8; // -1.2 deg crouch compression
    }

    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6.0, frameDelta);
      camera.updateProjectionMatrix();
    }

    // 3. Angular Yaw Velocity, Head-Banking Counter-Roll & Cervical Neck Kinematics
    let deltaYaw = yawRef.current - lastYawRef.current;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    lastYawRef.current = yawRef.current;
    const instYawVel = deltaYaw / Math.max(0.0001, frameDelta);
    yawVelocityRef.current = THREE.MathUtils.damp(yawVelocityRef.current, instYawVel, 12.0, frameDelta);
    const targetBankRoll = THREE.MathUtils.clamp(-yawVelocityRef.current * 0.0035, -0.0105, 0.0105);
    headBankRollRef.current = THREE.MathUtils.damp(headBankRollRef.current, targetBankRoll, 10.0, frameDelta);

    const curPitch = pitchRef.current;
    const cosPitch = Math.cos(curPitch);
    const sinPitch = Math.sin(curPitch);
    const neckLocalY = -0.08 * (1.0 - cosPitch) + 0.06 * sinPitch;
    const neckLocalZ = 0.08 * sinPitch - 0.06 * (1.0 - cosPitch);
    const curYaw = yawRef.current;
    const neckWorldX = -Math.sin(curYaw) * neckLocalZ;
    const neckWorldY = neckLocalY;
    const neckWorldZ = -Math.cos(curYaw) * neckLocalZ;

    const activeChairConfig =
      ARCHIVE_CHAIR_CONFIGS[seatedChairIdRef.current || previousChairIdRef.current || "archive-chair-7b"] ||
      ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];

    // Handle smooth transition phase (~0.75s duration)
    if (transitionPhaseRef.current !== "none") {
      const TRANSITION_DURATION = 0.75;
      transitionProgressRef.current = Math.min(
        1.0,
        transitionProgressRef.current + frameDelta / TRANSITION_DURATION,
      );
      // Smooth cubic ease: easeInOutCubic
      const p = transitionProgressRef.current;
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

      basePos.lerpVectors(transitionStartPosRef.current, transitionTargetPosRef.current, ease);

      // Interpolate angles along shortest arc
      const startYaw = transitionStartYawRef.current;
      let targetYaw = transitionTargetYawRef.current;
      while (targetYaw - startYaw > Math.PI) targetYaw -= Math.PI * 2;
      while (targetYaw - startYaw < -Math.PI) targetYaw += Math.PI * 2;
      yawRef.current = THREE.MathUtils.lerp(startYaw, targetYaw, ease);

      pitchRef.current = THREE.MathUtils.lerp(
        transitionStartPitchRef.current,
        transitionTargetPitchRef.current,
        ease,
      );

      velocityRef.current.set(0, 0);
      speedRef.current = 0;
      bobIntensityRef.current = 0;

      // Allow subtle mouse-look during transition without destabilizing
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0006;
        pitchRef.current -= mouseDelta.y * 0.0006;
        mouseDelta.x = 0;
        mouseDelta.y = 0;
      }

      camera.position.set(basePos.x, basePos.y, basePos.z);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current;
      camera.rotation.x = pitchRef.current;
      camera.rotation.z = 0;

      if (transitionProgressRef.current >= 1.0) {
        transitionPhaseRef.current = "none";
        transitionProgressRef.current = 0;
        basePos.copy(transitionTargetPosRef.current);
        if (!isSeatedRef.current) {
          currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        }
      }
    } else if (isSeatedRef.current) {
      // Normal Seated State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0022;
        pitchRef.current -= mouseDelta.y * 0.0022;
        mouseDelta.x = 0;
        mouseDelta.y = 0;

        const maxYawDelta = 1.35;
        yawRef.current = THREE.MathUtils.clamp(
          yawRef.current,
          activeChairConfig.facingYaw - maxYawDelta,
          activeChairConfig.facingYaw + maxYawDelta,
        );
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          -0.85,
          0.85,
        );
      }

      basePos.x = THREE.MathUtils.damp(basePos.x, activeChairConfig.seatPos[0], 10, frameDelta);
      basePos.y = THREE.MathUtils.damp(basePos.y, activeChairConfig.seatPos[1], 10, frameDelta);
      basePos.z = THREE.MathUtils.damp(basePos.z, activeChairConfig.seatPos[2], 10, frameDelta);

      velocityRef.current.set(0, 0);
      speedRef.current = 0;
      bobIntensityRef.current = 0;

      const breathTime = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
      const breathPitch = Math.sin(breathTime * 0.95) * 0.0006;
      const breathRoll = Math.cos(breathTime * 0.82) * 0.0005;

      camera.position.set(
        basePos.x + neckWorldX,
        basePos.y + neckWorldY,
        basePos.z + neckWorldZ,
      );
      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current;
      camera.rotation.x = pitchRef.current + breathPitch;
      camera.rotation.z = breathRoll + headBankRollRef.current;
    } else {
      // Normal Standing / Walking State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0022;
        pitchRef.current -= mouseDelta.y * 0.0022;
        mouseDelta.x = 0;
        mouseDelta.y = 0;

        const pitchLimit = THREE.MathUtils.degToRad(84);
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          -pitchLimit,
          pitchLimit,
        );
      }

      const isHoldingCrouch = Boolean(keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || keys.ControlRight);
      isCrouchedRef.current = isHoldingCrouch;
      const targetEyeHeight = isHoldingCrouch ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
      currentEyeHeightRef.current = THREE.MathUtils.lerp(
        currentEyeHeightRef.current,
        targetEyeHeight,
        1 - Math.exp(-14 * frameDelta),
      );
      basePos.y = currentEyeHeightRef.current;

      const currentMoveSpeed = isHoldingCrouch ? CROUCH_SPEED : WALK_SPEED;
      const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);

      let targetForward = forward;
      let targetStrafe = strafe;
      const inputLength = Math.hypot(targetForward, targetStrafe) || 1;
      targetForward /= inputLength;
      targetStrafe /= inputLength;

      const velocity = velocityRef.current;
      const acceleration = forward || strafe ? 16 : 20;
      const smoothing = 1 - Math.exp(-acceleration * frameDelta);

      velocity.x = THREE.MathUtils.lerp(
        velocity.x,
        targetStrafe * currentMoveSpeed,
        smoothing,
      );
      velocity.y = THREE.MathUtils.lerp(
        velocity.y,
        targetForward * currentMoveSpeed,
        smoothing,
      );

      if (!forward && !strafe && velocity.lengthSq() < 0.0004) {
        velocity.set(0, 0);
      }
      speedRef.current = velocity.length();

      if (velocity.lengthSq() > 0.000001) {
        const yaw = yawRef.current;
        const dx = (-Math.sin(yaw) * velocity.y + Math.cos(yaw) * velocity.x) * frameDelta;
        const dz = (-Math.cos(yaw) * velocity.y - Math.sin(yaw) * velocity.x) * frameDelta;

        const nextX = basePos.x + dx;
        const nextZ = basePos.z + dz;
        const doorOpen = doorOpenRef.current;
        const corridorDoorOpen = corridorDoorOpenRef.current;

        // 1. STAIRWELL SUB-ZONE (X around 21.64, Z >= 19.20 or actively on stairs)
        if (nextZ > 19.20 || Math.abs(stairFloorElevationRef.current) > 0.6) {
          const sX = nextX - 21.64;
          const sZ = nextZ - 19.20;

          const isNearLevel0 = Math.abs(stairFloorElevationRef.current - 0.0) < 0.6;
          const minZ = (isNearLevel0 && Math.abs(sX) <= 0.63) ? 19.0 : 19.38;

          let clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 + 0.92);
          let clampedZ = THREE.MathUtils.clamp(nextZ, minZ, 19.20 + 4.44);

          if (sZ > 1.22 && sZ < 3.42) {
            const currentSx = basePos.x - 21.64;
            if (currentSx < 0) {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 - 0.22);
            } else {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 + 0.22, 21.64 + 0.92);
            }
          }

          if (stairFloorElevationRef.current > 3.0 && sX > 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }
          if (stairFloorElevationRef.current < -9.0 && sX < 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }

          basePos.x = clampedX;
          basePos.z = clampedZ;
        }
        // 2. CORRIDOR NETWORK & RECORDS ROOM (X >= 4.40 or entering from Repository)
        else if (basePos.x >= 4.40 || (nextX >= 4.40 && basePos.z >= 8.85 && basePos.z <= 11.55)) {
          // A. Transition West into Repository
          if (nextX < 4.40) {
            if (corridorDoorOpen && nextZ >= 8.85 && nextZ <= 11.55) {
              basePos.x = nextX;
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.85, 11.55);
            } else {
              basePos.x = Math.max(nextX, 4.40);
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
            }
          }
          // B. Records Room (Z <= 1.20)
          else if (basePos.z < 1.20 || nextZ < 1.20) {
            // Doorway between T-Junction and Records Room is at Z = 1.20, centered at X = 21.64 (width 1.26m)
            const isNearDoorwayX = Math.abs(nextX - 21.64) <= 0.58;

            if (nextZ >= 1.20) {
              // Exiting Records Room into T-Junction (+Z)
              if (isNearDoorwayX) {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
                basePos.z = Math.min(nextZ, 1.15); // Hit room south wall
              }
            } else if (basePos.z >= 1.20 && nextZ < 1.20) {
              // Entering Records Room from T-Junction (-Z)
              if (isNearDoorwayX) {
                basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = Math.max(nextZ, 1.22); // Hit T-junction north wall
              }
            } else {
              // Inside Records Room
              basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
              basePos.z = THREE.MathUtils.clamp(nextZ, -7.40, 1.20);
            }
          }
          // C. T-Junction & Main Corridor Network
          else {
            // Is player in the Main Corridor hallway Z-band?
            // The Main Corridor runs along Z in [8.95, 11.45] from X = 4.40 to X = 20.44 (where it meets the T-Junction).
            // Inside the intersection (X in [20.44, 22.60] and Z in [8.95, 11.45]), player can move freely both ways.
            const inHallwayZ = nextZ >= 8.95 && nextZ <= 11.45;

            if (nextX <= 20.44) {
              // Inside Main Corridor hallway
              basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 20.44);
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
            } else {
              // In T-Junction (X > 20.44)
              // If in the hallway Z-band, allow moving West into Main Corridor (down to 4.40) or East to T-Junction back wall (22.60)
              if (inHallwayZ) {
                basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 22.60);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
              } else {
                // In North or South branch of T-Junction
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = THREE.MathUtils.clamp(nextZ, 1.20, 19.20);
              }
            }
          }
        }
        // 3. REPOSITORY & CARREL 7-B (X < 4.40)
        else {
          // Inside Repository (Z >= 5.85)
          if (basePos.z >= 5.85 || nextZ >= 5.85) {
            // Check East doorway into Corridor
            if (nextX >= 4.20) {
              if (corridorDoorOpen && nextZ >= 8.85 && nextZ <= 11.55) {
                basePos.x = nextX;
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.85, 11.55);
              } else {
                basePos.x = Math.min(nextX, 4.15);
                basePos.z = THREE.MathUtils.clamp(nextZ, 6.0, 13.5);
              }
            } else {
              const clampedX = THREE.MathUtils.clamp(nextX, -4.15, 4.15);
              let clampedZ = nextZ;

              // Check divider wall at Z = 6.0 into Carrel 7-B
              if (nextZ < 6.0) {
                if (doorOpen && Math.abs(nextX) <= 0.65) {
                  clampedZ = nextZ;
                } else {
                  clampedZ = Math.max(nextZ, 6.05);
                }
              } else {
                clampedZ = THREE.MathUtils.clamp(nextZ, 6.0, 13.5);
              }

              basePos.x = clampedX;
              basePos.z = clampedZ;
            }
          }
          // Inside Carrel 7-B (Z < 5.85)
          else {
            const clampedX = THREE.MathUtils.clamp(nextX, -3.15, 3.15);
            let clampedZ = nextZ;

            if (nextZ > 5.85) {
              if (doorOpen && Math.abs(nextX) <= 0.65) {
                clampedZ = nextZ;
              } else {
                clampedZ = Math.min(nextZ, 5.85);
              }
            } else {
              clampedZ = THREE.MathUtils.clamp(nextZ, -1.55, 5.85);
            }

            basePos.x = clampedX;
            basePos.z = clampedZ;
          }
        }
      }

      // Dynamic floor elevation resolution across five-level switchback stairwell:
      let floorElevation = 0;
      if (basePos.x > 20.0 && basePos.z > 19.20) {
        const stairLocalX = basePos.x - 21.64;
        const stairLocalZ = basePos.z - 19.20;
        const yCur = stairFloorElevationRef.current;

        let targetElev = yCur;

        if (stairLocalZ <= 1.20) {
          // Floor Landings (+3.20, 0.00, -3.20, -6.40, -9.60)
          const k = THREE.MathUtils.clamp(Math.round(yCur / -3.20), -1, 3);
          targetElev = -k * 3.20;
        } else if (stairLocalZ >= 3.44) {
          // Intermediate Landings (+1.60, -1.60, -4.80, -8.00)
          const m = THREE.MathUtils.clamp(Math.round((yCur - 1.60) / -3.20), 0, 3);
          targetElev = 1.60 - m * 3.20;
        } else {
          // Flight Run Zone (1.20 < stairLocalZ < 3.44)
          const u = THREE.MathUtils.clamp((stairLocalZ - 1.20) / 2.24, 0, 1);

          if (stairLocalX <= 0) {
            // Flight A (Left): connects Upper Floor Landing (u=0, yUpper) to Intermediate Landing (u=1, yUpper - 1.60)
            const k = THREE.MathUtils.clamp(Math.round(-(yCur + 0.80) / 3.20), -1, 2);
            const yUpper = -k * 3.20;
            targetElev = yUpper - u * 1.60;
          } else {
            // Flight B (Right): connects Intermediate Landing (u=1, yUpper - 1.60) to Lower Floor Landing (u=0, yUpper - 3.20)
            const k = THREE.MathUtils.clamp(Math.round(-(yCur + 2.40) / 3.20), -1, 2);
            const yUpper = -k * 3.20;
            targetElev = (yUpper - 3.20) + u * 1.60;
          }
        }

        // Continuous responsive tracking without lag
        stairFloorElevationRef.current = THREE.MathUtils.damp(stairFloorElevationRef.current, targetElev, 30.0, frameDelta);
        if (Math.abs(stairFloorElevationRef.current - targetElev) < 0.001) {
          stairFloorElevationRef.current = targetElev;
        }
        floorElevation = stairFloorElevationRef.current;
      } else {
        // Main hallway, T-junction, Records Room, or Repository (Floor level = 0.00)
        stairFloorElevationRef.current = THREE.MathUtils.damp(stairFloorElevationRef.current, 0.0, 30.0, frameDelta);
        if (Math.abs(stairFloorElevationRef.current) < 0.001) {
          stairFloorElevationRef.current = 0.0;
        }
        floorElevation = stairFloorElevationRef.current;
      }

      basePos.y = floorElevation + currentEyeHeightRef.current;

      const horizontalSpeed = Math.hypot(velocity.x, velocity.y);
      const isMoving = horizontalSpeed > 0.08;
      const targetIntensity = isMoving
        ? Math.min(1.0, horizontalSpeed / (isHoldingCrouch ? CROUCH_SPEED : WALK_SPEED)) * (isHoldingCrouch ? 0.45 : 1.0)
        : 0.0;

      const envelopeRate = isMoving ? 10.0 : 7.0;
      bobIntensityRef.current = THREE.MathUtils.lerp(
        bobIntensityRef.current,
        targetIntensity,
        1 - Math.exp(-envelopeRate * frameDelta),
      );
      if (!isMoving && bobIntensityRef.current < 0.0002) {
        bobIntensityRef.current = 0;
      }

      if (isMoving) {
        walkPhaseRef.current += horizontalSpeed * WALK_CYCLE_SPEED * frameDelta;
        if (walkPhaseRef.current > Math.PI * 2000) {
          walkPhaseRef.current %= (Math.PI * 2);
        }
      }

      const intensity = bobIntensityRef.current;
      let worldOffsetX = 0;
      let worldOffsetY = 0;
      let worldOffsetZ = 0;
      let swayPitch = 0;
      let swayRoll = 0;
      let swayYaw = 0;

      const breathTime = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
      const crouchDamping = isHoldingCrouch ? 0.45 : 1.0;
      // Smooth physiological breathing cadence that attenuates cleanly during active walking
      const breathFade = Math.max(0.0, 1.0 - intensity * 0.85) * crouchDamping;
      const breathPitch = Math.sin(breathTime * 0.95) * 0.0014 * breathFade;
      const breathRoll = Math.cos(breathTime * 0.82) * 0.0012 * breathFade;

      // Staircase pitch bias & vertical bob scale
      const inStairFlight = basePos.x > 20.0 && basePos.z > 20.40 && basePos.z < 22.64;
      const deltaElevation = floorElevation - lastStairFloorElevationRef.current;
      lastStairFloorElevationRef.current = floorElevation;
      const elevVelocity = deltaElevation / Math.max(0.0001, frameDelta);
      let targetStairPitch = 0.0;
      if (inStairFlight && Math.abs(elevVelocity) > 0.05) {
        // -1.4° (-0.0244 rad) when ascending, +1.2° (+0.0209 rad) when descending
        targetStairPitch = elevVelocity > 0 ? -0.0244 : 0.0209;
      }
      stairPitchBiasRef.current = THREE.MathUtils.damp(stairPitchBiasRef.current, targetStairPitch, 6.0, frameDelta);

      const verticalBobScale = inStairFlight ? 1.4 : 1.0;

      if (intensity > 0.0001) {
        const phase = walkPhaseRef.current;
        const localOffsetY = (Math.cos(phase * 2) - 1) * 0.5 * WALK_BOB_VERTICAL * intensity * verticalBobScale;
        const localOffsetX = Math.sin(phase) * WALK_BOB_LATERAL * intensity;
        const localOffsetZ = Math.sin(phase * 2) * WALK_BOB_FORWARD * intensity;

        swayPitch = Math.sin(phase * 2) * WALK_SWAY_PITCH * intensity;
        swayRoll = Math.cos(phase) * WALK_SWAY_ROLL * intensity;
        swayYaw = Math.sin(phase) * WALK_SWAY_YAW * intensity;

        const currentYaw = yawRef.current;
        worldOffsetX = Math.cos(currentYaw) * localOffsetX - Math.sin(currentYaw) * localOffsetZ;
        worldOffsetY = localOffsetY;
        worldOffsetZ = -Math.sin(currentYaw) * localOffsetX - Math.cos(currentYaw) * localOffsetZ;
      }

      camera.position.set(
        basePos.x + worldOffsetX + neckWorldX,
        basePos.y + worldOffsetY + neckWorldY,
        basePos.z + worldOffsetZ + neckWorldZ,
      );

      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current + swayYaw;
      camera.rotation.x = pitchRef.current + swayPitch + breathPitch + stairPitchBiasRef.current;
      camera.rotation.z = swayRoll + breathRoll + headBankRollRef.current;
    }

    interactionClockRef.current += delta;
    if (interactionClockRef.current >= 0.1) {
      interactionClockRef.current = 0;
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(RAYCAST_CENTER, camera);

      if (interactableRootsRef.current.length === 0) {
        refreshInteractables();
      }

      const hits = raycaster.intersectObjects(
        interactableRootsRef.current,
        true,
      );

      let nextTarget: string | null = null;
      for (const hit of hits) {
        if (hit.distance > 3.5) continue;
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const id = node.userData.interactable;
          if (typeof id === "string") {
            nextTarget = id;
            break;
          }
          node = node.parent;
        }
        if (nextTarget) break;
      }

      if (nextTarget !== currentInteractableRef.current) {
        currentInteractableRef.current = nextTarget;
        setGlobalInteractable(nextTarget);
        onInteractableChange?.(nextTarget);
      }
    }
  });

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      fov={47}
      near={0.01}
      far={30}
      position={[0.9, PLAYER_EYE_HEIGHT, 4.2]}
    />
  );
}

function CeilingLightAsset() {
  const { scene } = useGLTF(
    "/objects/archive/late_1800s_ceiling_lamps_type_a.glb",
  );

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    // Select the single centered austere vintage pendant fixture (Object_4)
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.name !== "Object_4") return;
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // Austere pendant fixture drop: 0.78m from ceiling to bottom of shade
    const targetHeight = 0.78;
    if (size.y > 0.0001) {
      flattened.scale.setScalar(targetHeight / size.y);
    }

    flattened.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    // Anchor top of canopy plate cleanly to y = 0 (ceiling level)
    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.max.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);

    const root = new THREE.Group();
    root.name = "Carrel7B_CeilingFixture_Root";

    // Authentic architectural ceiling rosette plate to meet ceiling plaster flush at y = 0
    const rosetteGroup = new THREE.Group();
    rosetteGroup.name = "Carrel7B_CanopyRosette";

    const plateGeo = new THREE.CylinderGeometry(0.082, 0.090, 0.020, 24);
    const plateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2a2622"),
      roughness: 0.55,
      metalness: 0.82,
      side: THREE.DoubleSide,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, -0.010, 0); // Flush with ceiling plaster at y = 0
    plate.castShadow = false;
    plate.receiveShadow = false;
    rosetteGroup.add(plate);

    // Strain-relief hex collar bushing
    const bushingGeo = new THREE.CylinderGeometry(0.016, 0.020, 0.024, 16);
    const bushing = new THREE.Mesh(bushingGeo, plateMat);
    bushing.position.set(0, -0.022, 0);
    bushing.castShadow = false;
    bushing.receiveShadow = false;
    rosetteGroup.add(bushing);

    // Upper cable bridging sleeve ensuring seamless transition from rosette into fixture canopy
    const upperSleeveGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.060, 16);
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#181614"),
      roughness: 0.75,
      metalness: 0.25,
    });
    const upperSleeve = new THREE.Mesh(upperSleeveGeo, sleeveMat);
    upperSleeve.position.set(0, -0.035, 0);
    rosetteGroup.add(upperSleeve);

    // Continuous vintage twisted / braided fabric cord bridging the void between canopy stub and lower socket
    // In scaled coordinates: upper canopy collar ends at y = -0.17m, lower brass socket begins at y = -0.37m
    const cordGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.280, 16);
    const cordMat = new THREE.MeshStandardMaterial({
      name: "Carrel7B_BraidedCord",
      color: new THREE.Color("#181614"),
      roughness: 0.82,
      metalness: 0.18,
    });
    const cordMesh = new THREE.Mesh(cordGeo, cordMat);
    cordMesh.position.set(0, -0.270, 0); // Spans seamlessly from y = -0.130 down to y = -0.410
    cordMesh.castShadow = true;
    cordMesh.receiveShadow = true;
    rosetteGroup.add(cordMesh);

    // Mechanical brass strain-relief clamps coupling cord into canopy and lower socket
    const upperClampGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.018, 16);
    const upperClamp = new THREE.Mesh(upperClampGeo, plateMat);
    upperClamp.position.set(0, -0.165, 0);
    upperClamp.castShadow = true;
    rosetteGroup.add(upperClamp);

    const lowerClampGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.020, 16);
    const lowerClamp = new THREE.Mesh(lowerClampGeo, plateMat);
    lowerClamp.position.set(0, -0.370, 0);
    lowerClamp.castShadow = true;
    rosetteGroup.add(lowerClamp);

    root.add(flattened);
    root.add(rosetteGroup);
    return root;
  }, [scene]);

  const fixtureGroupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!fixtureGroupRef.current) return;
    const t = state.clock.getElapsedTime();
    // Imperceptible low-frequency pendular sway from natural indoor draft currents near doorway/window
    fixtureGroupRef.current.rotation.z = 0.003 * Math.sin(t * 1.4);
    fixtureGroupRef.current.rotation.x = 0.002 * Math.cos(t * 1.1);
  });

  return (
    <group
      ref={fixtureGroupRef}
      position={[0.0, ROOM_HEIGHT, 0.65]}
      name="archive-ceiling-fixture-practical"
    >
      <primitive object={object} />
    </group>
  );
}

function RearDoorAsset({ doorOpen: propDoorOpen }: { doorOpen?: boolean } = {}) {
  const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
  const [internalDoorOpen, setInternalDoorOpen] = useState(false);
  const doorLeafRef = useRef<THREE.Object3D | null>(null);

  const doorOpen = propDoorOpen !== undefined ? propDoorOpen : internalDoorOpen;

  useEffect(() => {
    const toggle = () => setInternalDoorOpen((open) => !open);
    window.addEventListener("archive:toggle-door", toggle);
    return () => window.removeEventListener("archive:toggle-door", toggle);
  }, []);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.getObjectByName("01");
    if (!source) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "01" door assembly.',
      );
    }

    const obj = source.clone(true);
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.visible = true;
    });

    obj.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = DOOR_OPENING_HEIGHT;
    if (size.y > 0.0001) {
      obj.scale.setScalar(targetHeight / size.y);
    }

    obj.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(obj);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    obj.position.x -= fittedCenter.x;
    obj.position.y -= fittedBounds.min.y;
    obj.position.z -= fittedCenter.z;
    obj.updateMatrixWorld(true);

    const doorLeaf = obj.getObjectByName("door");
    if (!doorLeaf) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "door" hinge child.',
      );
    }
    return obj;
  }, [scene]);

  useEffect(() => {
    doorLeafRef.current = object.getObjectByName("door") ?? null;
    return () => {
      doorLeafRef.current = null;
    };
  }, [object]);

  useFrame((_, delta) => {
    const targetLeaf = doorLeafRef.current;
    if (!targetLeaf) return;

    const target = doorOpen ? -Math.PI * 0.48 : 0;
    const blend = 1 - Math.exp(-2.2 * delta);
    targetLeaf.rotation.y = THREE.MathUtils.lerp(
      targetLeaf.rotation.y,
      target,
      blend,
    );
  });

  return (
    <group
      position={[DOOR_OPENING_CENTER_X, ROOM_FLOOR_Y, FRONT_WALL_Z]}
      userData={{ interactable: "archive-door" }}
    >
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload("/objects/archive/door_wooden_old_-9mb.glb");



function DeskAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_style_tabledesk.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const isTableMesh =
        Array.isArray(child.material)
          ? child.material.some((m) => m.name === "Table")
          : (child.material as THREE.Material)?.name === "Table";

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const upgradedMats = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          // Warm rich wood tone to lift the dark diffuse map and reveal wood grain and panel details
          const woodTint = new THREE.Color("#c49268");
          const tablePhys = new THREE.MeshPhysicalMaterial({
            color: woodTint,
            map: m.map,
            roughness: isTableMesh ? 0.34 : 0.38,
            roughnessMap: m.roughnessMap,
            metalness: 0.0,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
            aoMap: m.aoMap,
            aoMapIntensity: 0.25, // Restrain the heavy glTF ambient occlusion so drawers/legs aren't crushed to black
          });

          optimizeArchivalMaterial(tablePhys, {
            anisotropy: 16,
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
            specularAntiAliasing: true,
          });

          return tablePhys;
        }
        return m;
      });
      mesh.material = Array.isArray(child.material) ? upgradedMats : upgradedMats[0];

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const rotatedBounds = new THREE.Box3().setFromObject(flattened);
    const rotatedSize = new THREE.Vector3();
    rotatedBounds.getSize(rotatedSize);

    const targetWidth = 3.6;
    const fitScale =
      rotatedSize.x > 0.0001 ? targetWidth / rotatedSize.x : 0.006;
    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group
      position={[0.05, ROOM_FLOOR_Y, -0.34]}
      scale={[0.78, 0.6, 0.78]}
    >
      <primitive object={object} />
    </group>
  );
}

function CarrelPlaque() {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Brushed antique brass background
    ctx.fillStyle = "#a88540";
    ctx.fillRect(0, 0, 512, 128);

    // Subtle horizontal brushed brass grain
    const rand = seededRandom(42);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(225, 195, 115, 0.15)" : "rgba(80, 55, 20, 0.12)";
      ctx.fillRect(0, rand() * 128, 512, 1 + rand() * 2);
    }

    // Border bevel
    ctx.strokeStyle = "#4a3512";
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.strokeStyle = "rgba(255, 235, 175, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, 492, 108);

    // Dark oxidized engraved lettering
    ctx.fillStyle = "#1e160a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 44px 'Georgia', serif";
    ctx.shadowColor = "rgba(255, 235, 175, 0.45)";
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    ctx.shadowBlur = 1;
    ctx.fillText("CARREL 7-B", 256, 50);

    ctx.font = "500 20px 'Georgia', serif";
    ctx.fillText("HISTORICAL INQUIRY DEPT", 256, 92);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const plaqueMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: texture ?? undefined,
      roughness: 0.22,
      metalness: 0.90,
      color: "#ffffff",
    });
    applyBrassPatina(mat, {
      polishedColor: "#d8b248",
      patinaColor: "#3a3e26",
      creviceStrength: 2.2,
      keySuffix: "carrel-plaque",
    });
    return mat;
  }, [texture]);

  return (
    <group position={[0.24, 1.047, 0.22]} rotation={[-Math.PI / 2, 0, 0]} name="carrel-7b-plaque">
      <mesh castShadow receiveShadow material={plaqueMaterial}>
        <boxGeometry args={[0.16, 0.042, 0.005]} />
      </mesh>
      {/* Brass screw rivets on left and right */}
      <mesh position={[-0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
        <meshStandardMaterial roughness={0.28} metalness={0.92} color="#d4af37" />
      </mesh>
      <mesh position={[0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
        <meshStandardMaterial roughness={0.28} metalness={0.92} color="#d4af37" />
      </mesh>
    </group>
  );
}

function ChairAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_chair.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const isCloth =
        child.name.includes("cloth") ||
        (Array.isArray(child.material)
          ? child.material.some((m) => m.name === "cloth")
          : (child.material as THREE.Material)?.name === "cloth");

      mesh.material = liftMeshMaterials(mesh.material, isCloth ? 0.08 : 0.18);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (isCloth) {
            optimizeArchivalMaterial(m, {
              roughness: 0.90,
              metalness: 0.0,
              anisotropy: 8,
            });
            m.emissive.setRGB(0, 0, 0);
            m.emissiveIntensity = 0;
            m.onBeforeCompile = () => {};
            m.customProgramCacheKey = () => "archive-chair-default";
          } else {
            optimizeArchivalMaterial(m, {
              roughness: 0.44,
              metalness: 0.0,
              normalScale: 0.75,
              anisotropy: 8,
            });
            m.emissive.setRGB(0, 0, 0);
            m.emissiveIntensity = 0;
          }
        }
      });

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, Math.PI, 0);
    flattened.updateMatrixWorld(true);

    flattened.scale.setScalar(0.98);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group position={[0.05, ROOM_FLOOR_Y, 0.82]}>
      <primitive object={object} />
    </group>
  );
}

function BookshelfAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_bookshelf.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      mesh.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          // Preserve the original authored textures, rich leather bindings, gold leaf lettering and wood grain
          if (m.map) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.anisotropy = 16;
          }
          if (m.normalMap) m.normalMap.anisotropy = 16;
          if (m.roughnessMap) m.roughnessMap.anisotropy = 16;
          if (m.metalnessMap) m.metalnessMap.anisotropy = 16;
        }
      });
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetWidth = 3.0;
    const targetHeight = 3.05;
    const targetDepth = 0.38;

    flattened.scale.set(
      size.x > 0.0001 ? targetWidth / size.x : 1,
      size.y > 0.0001 ? targetHeight / size.y : 1,
      size.z > 0.0001 ? targetDepth / size.z : 1,
    );
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group position={[-2.05, ROOM_FLOOR_Y, -1.35]}>
      <primitive object={object} />
    </group>
  );
}

function CorniceAsset() {
  const { scene: crownScene } = useGLTF(CROWN_MOULDING_MODEL_PATH);

  const crownModule = useMemo(() => {
    const woodDiffuse = getSharedTexture(CORNICE_WOOD_DIFFUSE_PATH, {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [3.0, 1.2],
      anisotropy: 8,
    });
    const woodNormal = getSharedTexture(CORNICE_WOOD_NORMAL_PATH, {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [3.0, 1.2],
      anisotropy: 8,
    });
    const woodArm = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [3.0, 1.2],
        anisotropy: 8,
      },
    );

    crownScene.updateMatrixWorld(true);
    const object = new THREE.Group();

    crownScene.traverse((child: THREE.Object3D) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.updateWorldMatrix(true, false);

      const geometry = child.geometry.clone();
      geometry.applyMatrix4(child.matrixWorld);
      geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      const fittedMaterials = materials.map((material) => {
        const clone = material.clone() as THREE.MeshStandardMaterial;
        clone.map = woodDiffuse;
        clone.normalMap = woodNormal;
        clone.roughnessMap = woodArm;
        clone.metalnessMap = null;
        clone.color.setRGB(0.78, 0.55, 0.36);
        clone.roughness = 0.72;
        clone.metalness = 0.0;
        clone.emissive.setRGB(0, 0, 0);
        clone.emissiveIntensity = 0;
        clone.normalScale.set(0.58, 0.58);
        return clone;
      });

      const mesh = new THREE.Mesh(
        geometry,
        fittedMaterials.length === 1 ? fittedMaterials[0] : fittedMaterials,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      object.add(mesh);
    });

    object.updateMatrixWorld(true);
    let bounds = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetLength = 1.05;
    const targetHeight = 0.24;
    const targetDepth = 0.2;

    object.scale.set(
      size.x > 0.0001 ? targetLength / size.x : 1,
      size.y > 0.0001 ? targetHeight / size.y : 1,
      size.z > 0.0001 ? targetDepth / size.z : 1,
    );
    object.updateMatrixWorld(true);

    bounds = new THREE.Box3().setFromObject(object);
    const center = new THREE.Vector3();
    bounds.getCenter(center);
    object.position.set(-center.x, -bounds.min.y, -bounds.min.z);
    object.updateMatrixWorld(true);
    return object;
  }, [crownScene]);

  const crownY = ROOM_HEIGHT - 0.24;
  const wallInset = 0.09;

  const mergedCrown = useMemo(() => {
    const subMeshes: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }[] = [];
    crownModule.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        subMeshes.push({
          geometry: child.geometry.clone().applyMatrix4(child.matrix),
          material: child.material,
        });
      }
    });
    if (subMeshes.length === 0) return null;

    const moduleLength = 1.05;
    const length = ROOM_DEPTH + 0.18;
    const count = Math.max(1, Math.ceil(length / moduleLength));
    const spacing = length / count;

    const runConfigs = [
      { pos: [-SIDE_WALL_X + wallInset, crownY, ROOM_CENTER_Z] as [number, number, number], rotY: Math.PI / 2 },
      { pos: [SIDE_WALL_X - wallInset, crownY, ROOM_CENTER_Z] as [number, number, number], rotY: -Math.PI / 2 },
    ];

    const group = new THREE.Group();

    subMeshes.forEach(({ geometry, material }) => {
      const geos: THREE.BufferGeometry[] = [];
      runConfigs.forEach(({ pos, rotY }) => {
        const runMat = new THREE.Matrix4().makeRotationY(rotY).setPosition(...pos);
        for (let i = 0; i < count; i += 1) {
          const pieceMat = runMat.clone().multiply(
            new THREE.Matrix4().setPosition(-length / 2 + spacing * (i + 0.5), 0, 0)
          );
          geos.push(geometry.clone().applyMatrix4(pieceMat));
        }
      });
      const mergedGeo = mergeGeometries(geos, false);
      if (mergedGeo) {
        const mesh = new THREE.Mesh(mergedGeo, material);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    });

    return group;
  }, [crownModule, crownY, wallInset]);

  if (!mergedCrown) return null;

  return <primitive object={mergedCrown} />;
}

function WindowExteriorBlackSurround() {
  return (
    <mesh
      position={[0, WINDOW_CENTER_Y, BACK_WALL_Z - 3.2]}
      castShadow={false}
      receiveShadow={false}
    >
      <planeGeometry args={[18, 12]} />
      <meshBasicMaterial
        color="#020305"
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Multi-layered depth exterior for the Archive double-hung window:
// - Far layer (sky & distant buildings silhouette, dark muted slate tone)
// - Mid layer (the photographic hero buildings at /images/window-view.png)
// - Near layer (soft foreground atmospheric window-level depth)
// - Exterior precipitation (lightweight vertical rain streak layer)
// Responsive to camera perspective via smooth physical parallax.
function WindowBackdrop({ deskLampOn = false }: { deskLampOn?: boolean }) {
  const midTexture = useMemo(() => {
    return getSharedTexture("/images/window-view.png", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      maxDimension: 1024,
    });
  }, []);

  const farTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Atmospheric night sky gradient with cold slate overcast horizon
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
    skyGrad.addColorStop(0.0, "#0e1622");
    skyGrad.addColorStop(0.45, "#182636");
    skyGrad.addColorStop(0.72, "#203042");
    skyGrad.addColorStop(1.0, "#162230");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle distant roofline silhouettes across the deep background
    ctx.fillStyle = "rgba(14, 20, 28, 0.80)";
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(80, 310);
    ctx.lineTo(120, 290);
    ctx.lineTo(170, 290);
    ctx.lineTo(210, 325);
    ctx.lineTo(290, 315);
    ctx.lineTo(340, 275);
    ctx.lineTo(390, 275);
    ctx.lineTo(430, 320);
    ctx.lineTo(512, 305);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Lightweight animated rain streaks texture
  const rainTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = "rgba(180, 205, 230, 0.22)";

    // Staggered delicate rain drops
    const rand = seededRandom(101);
    for (let i = 0; i < 95; i++) {
      const rx = rand() * 256;
      const ry = rand() * 512;
      const rlen = 16 + rand() * 26;
      ctx.fillRect(rx, ry, 1.2, rlen);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }, []);

  const rainMaterial = useMemo(() => {
    if (!rainTexture) return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: rainTexture },
        uTime: { value: 0 },
        uDeskLampOn: { value: 0 },
        uCameraPos: { value: new THREE.Vector3() },
        uRainOffset: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uDeskLampOn;
        uniform vec3 uCameraPos;
        uniform vec2 uRainOffset;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vec2 scrolledUv = vUv * vec2(2.0, 2.0) + uRainOffset;
          vec4 texColor = texture2D(uMap, scrolledUv);
          float rainMask = texColor.a;
          if (rainMask <= 0.01) discard;

          // Base cool slate ambient precipitation
          vec3 baseRainColor = vec3(0.52, 0.64, 0.78) * 0.38;

          // Analytical specular glint calculation
          vec3 toCam = normalize(uCameraPos - vWorldPos);

          // Exterior overcast street/sky vector
          vec3 lightDirSky = normalize(vec3(-0.35, 0.72, 0.58));
          // Interior warm light spill emerging from the archival carrel
          vec3 lightDirSpill = normalize(vec3(0.12, 0.15, -0.98));

          // Cross-streak cylindrical normal estimate
          float dropCross = fract(scrolledUv.x * 32.0) - 0.5;
          vec3 dropletNormal = normalize(vec3(dropCross * 1.85, 0.12, 1.0));

          // Specular response to cold exterior sky/street lamp
          vec3 halfSky = normalize(lightDirSky + toCam);
          float NdotH_Sky = max(dot(dropletNormal, halfSky), 0.0);
          float specSky = pow(NdotH_Sky, 36.0);

          // Specular response to warm interior window aperture light spill
          vec3 halfSpill = normalize(lightDirSpill + toCam);
          float NdotH_Spill = max(dot(dropletNormal, halfSpill), 0.0);
          float specSpill = pow(NdotH_Spill, 28.0);

          // Spatial hashing for sparse, non-synchronized glint distribution
          vec2 cell = floor(scrolledUv * vec2(48.0, 96.0));
          float hash = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          
          // Sparse distribution: only ~12% of droplets catch noticeable specular reflections
          float isGlinting = smoothstep(0.84, 0.98, hash);

          // Smooth, non-strobing temporal sparkle variation
          float timePhase = uTime * 6.5 + hash * 31.4159;
          float sparkle = (0.55 + 0.45 * sin(timePhase)) * isGlinting;

          // Exterior cool glint tone
          vec3 coolGlintColor = vec3(0.75, 0.90, 1.08) * specSky * 1.6;

          // Interior warm light spill glint (heightened when banker's desk lamp is turned on)
          float warmIntensity = 0.60 + (uDeskLampOn * 1.05);
          vec3 warmGlintColor = vec3(1.08, 0.94, 0.68) * specSpill * warmIntensity;

          vec3 totalGlint = (coolGlintColor + warmGlintColor) * sparkle;

          vec3 finalColor = baseRainColor + totalGlint;
          float finalAlpha = rainMask * (0.22 + sparkle * 0.42);

          gl_FragColor = vec4(finalColor, finalAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  }, [rainTexture]);

  const farMeshRef = useRef<THREE.Mesh>(null);
  const midMeshRef = useRef<THREE.Mesh>(null);
  const rainMeshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  const lampOnRef = useRef(deskLampOn);

  useEffect(() => {
    lampOnRef.current = deskLampOn;
  }, [deskLampOn]);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      if (typeof custom.detail?.on === "boolean") {
        lampOnRef.current = custom.detail.on;
      } else {
        lampOnRef.current = !lampOnRef.current;
      }
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  useFrame((state, delta) => {
    const camX = camera.position.x;
    const camY = camera.position.y - WINDOW_CENTER_Y;

    // Subtle 3D multiplane parallax
    if (farMeshRef.current) {
      farMeshRef.current.position.x = camX * 0.012;
      farMeshRef.current.position.y = WINDOW_CENTER_Y + 0.18 + camY * 0.008;
    }

    if (midMeshRef.current) {
      // Natural mid-distance parallax (buildings across the street)
      midMeshRef.current.position.x = camX * 0.024;
      midMeshRef.current.position.y = WINDOW_CENTER_Y - 0.14 + camY * 0.016;
    }

    const rainMesh = rainMeshRef.current;
    if (rainMesh) {
      rainMesh.position.x = camX * 0.045;
      rainMesh.position.y = WINDOW_CENTER_Y + camY * 0.03;
      const material = rainMesh.material;
      if (material instanceof THREE.ShaderMaterial) {
        material.uniforms.uTime.value = state.clock.getElapsedTime();
        material.uniforms.uDeskLampOn.value = lampOnRef.current ? 1.0 : 0.0;
        (material.uniforms.uCameraPos.value as THREE.Vector3).copy(camera.position);
        (material.uniforms.uRainOffset.value as THREE.Vector2).y += delta * 1.85;
      }
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* 1. FAR LAYER: Deep slate overcast sky and distant silhouettes */}
      {farTexture && (
        <mesh
          ref={farMeshRef}
          position={[0, WINDOW_CENTER_Y + 0.18, BACK_WALL_Z - 2.8]}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[11.0, 7.0]} />
          <meshBasicMaterial
            map={farTexture}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* 2. MID LAYER (HERO): Photographic brick & masonry buildings across the street */}
      {/* Aspect ratio 1.573, sized to fill the aperture naturally without distortion */}
      <mesh
        ref={midMeshRef}
        position={[0, WINDOW_CENTER_Y - 0.14, BACK_WALL_Z - 1.55]}
        castShadow={false}
        receiveShadow={false}
      >
        <planeGeometry args={[7.2, 4.577]} />
        <meshBasicMaterial
          map={midTexture}
          color="#ffffff"
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 3. LIGHTWEIGHT EXTERIOR RAIN: Delicate vertical falling droplets with analytical glints */}
      {rainMaterial && (
        <mesh
          ref={rainMeshRef}
          name="archive-rain-mesh"
          position={[0, WINDOW_CENTER_Y, BACK_WALL_Z - 0.42]}
          material={rainMaterial}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[WINDOW_WIDTH * 1.25, WINDOW_HEIGHT * 1.15]} />
        </mesh>
      )}
    </group>
  );
}

function WindowExteriorBottomFog() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0.0, "rgba(14, 20, 28, 0)");
    gradient.addColorStop(0.50, "rgba(16, 22, 32, 0.08)");
    gradient.addColorStop(0.82, "rgba(18, 25, 36, 0.22)");
    gradient.addColorStop(1.0, "rgba(14, 20, 30, 0.35)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, []);

  if (!texture) return null;

  return (
    <mesh
      position={[0, WINDOW_CENTER_Y - 0.95, BACK_WALL_Z - 1.48]}
      castShadow={false}
      receiveShadow={false}
    >
      <planeGeometry args={[6.5, 2.2]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function WindowExteriorMovement() {
  // Retained as clean null stub for architecture hierarchy
  return null;
}

let cachedWindowTextures: { normalTex: THREE.CanvasTexture | null; roughnessTex: THREE.CanvasTexture | null } | null = null;

function getWindowTextures() {
  if (typeof document === "undefined") {
    return { normalTex: null, roughnessTex: null };
  }
  if (cachedWindowTextures) {
    return cachedWindowTextures;
  }
  const size = 512;

  const normCanvas = document.createElement("canvas");
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext("2d");

  if (!normCtx || !roughCtx) {
    cachedWindowTextures = { normalTex: null, roughnessTex: null };
    return cachedWindowTextures;
  }

  const normImgData = normCtx.createImageData(size, size);
  const roughImgData = roughCtx.createImageData(size, size);
  const nData = normImgData.data;
  const rData = roughImgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      // Vintage cylinder/drawn glass large-period optical undulations
      const waveX = Math.sin(x * 0.045) * 5.0 + Math.cos(y * 0.032) * 3.5;
      const waveY = Math.cos(y * 0.040) * 4.5 + Math.sin(x * 0.028) * 3.0;

      const nx = THREE.MathUtils.clamp(128 + Math.round(waveX), 0, 255);
      const ny = THREE.MathUtils.clamp(128 + Math.round(waveY), 0, 255);

      nData[idx] = nx;
      nData[idx + 1] = ny;
      nData[idx + 2] = 255;
      nData[idx + 3] = 255;

      // Edge condensation gradient: thermal bridging along mullions & frame
      const edgeDistX = Math.min(x, size - 1 - x);
      const edgeDistY = Math.min(y, size - 1 - y);
      const edgeDist = Math.min(edgeDistX, edgeDistY);

      // Pronounced condensation along lower 3-5cm where glass meets bottom wooden muntin
      const bottomDist = size - 1 - y;
      const bottomCondensation = Math.pow(1.0 - THREE.MathUtils.clamp(bottomDist / 85.0, 0, 1), 1.5);
      const perimeterFog = Math.pow(1.0 - THREE.MathUtils.clamp(edgeDist / 38.0, 0, 1), 2.0);
      const totalFog = Math.max(perimeterFog, bottomCondensation * 0.92);

      // Clear glass central roughness ~ 0.08 (20); dense bottom condensation roughness ~ 0.68 (175)
      const roughVal = Math.round(20 + totalFog * 155);
      rData[idx] = roughVal;
      rData[idx + 1] = roughVal;
      rData[idx + 2] = roughVal;
      rData[idx + 3] = 255;
    }
  }

  // Scattered beaded micro-droplets on exterior glass surface, heavily biased toward lower muntin
  const seedRandom = (seed: number) => {
    const s = Math.sin(seed++) * 10000;
    return s - Math.floor(s);
  };

  let rnd = 101;
  // 1. General sparse window droplets
  for (let i = 0; i < 220; i++) {
    const dropX = Math.floor(seedRandom(rnd++) * size);
    const dropY = Math.floor(seedRandom(rnd++) * size);
    const radius = 1.4 + seedRandom(rnd++) * 2.0;
    const iRadius = Math.ceil(radius);

    for (let dy = -iRadius; dy <= iRadius; dy++) {
      for (let dx = -iRadius; dx <= iRadius; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 <= radius * radius) {
          const px = dropX + dx;
          const py = dropY + dy;
          if (px >= 0 && px < size && py >= 0 && py < size) {
            const idx = (py * size + px) * 4;
            const dist = Math.sqrt(d2);
            const falloff = 1.0 - dist / radius;

            const dnx = 128 + Math.round((dx / radius) * 65 * falloff);
            const dny = 128 + Math.round((dy / radius) * 65 * falloff);

            nData[idx] = THREE.MathUtils.clamp(dnx, 0, 255);
            nData[idx + 1] = THREE.MathUtils.clamp(dny, 0, 255);
            nData[idx + 2] = 240;
            rData[idx] = 28;
            rData[idx + 1] = 28;
            rData[idx + 2] = 28;
          }
        }
      }
    }
  }

  // 2. Concentrated fine condensation beads & vertical runoff accumulation along lower 3-5cm
  for (let i = 0; i < 480; i++) {
    const dropX = Math.floor(seedRandom(rnd++) * size);
    // Bias heavily toward bottom 80 pixels (lower muntin junction)
    const dropY = size - 1 - Math.floor(Math.pow(seedRandom(rnd++), 2.2) * 80);
    // Vertical elongation for gravity runoff
    const rx = 1.1 + seedRandom(rnd++) * 1.5;
    const ry = rx * (1.2 + seedRandom(rnd++) * 1.8);
    const iRx = Math.ceil(rx);
    const iRy = Math.ceil(ry);

    for (let dy = -iRy; dy <= iRy; dy++) {
      for (let dx = -iRx; dx <= iRx; dx++) {
        const d2 = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d2 <= 1.0) {
          const px = dropX + dx;
          const py = dropY + dy;
          if (px >= 0 && px < size && py >= 0 && py < size) {
            const idx = (py * size + px) * 4;
            const dist = Math.sqrt(d2);
            const falloff = 1.0 - dist;

            const dnx = 128 + Math.round((dx / rx) * 70 * falloff);
            const dny = 128 + Math.round((dy / ry) * 70 * falloff);

            nData[idx] = THREE.MathUtils.clamp(dnx, 0, 255);
            nData[idx + 1] = THREE.MathUtils.clamp(dny, 0, 255);
            nData[idx + 2] = 230;
            rData[idx] = 24;
            rData[idx + 1] = 24;
            rData[idx + 2] = 24;
          }
        }
      }
    }
  }

  normCtx.putImageData(normImgData, 0, 0);
  roughCtx.putImageData(roughImgData, 0, 0);

  const normalTex = new THREE.CanvasTexture(normCanvas);
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(1 / 0.372, 1 / 0.237);

  const roughnessTex = new THREE.CanvasTexture(roughCanvas);
  roughnessTex.wrapS = THREE.RepeatWrapping;
  roughnessTex.wrapT = THREE.RepeatWrapping;
  roughnessTex.repeat.set(1 / 0.372, 1 / 0.237);

  cachedWindowTextures = { normalTex, roughnessTex };
  return cachedWindowTextures;
}

function WindowAsset() {
  const { scene } = useGLTF("/objects/archive/wooden_double_hung_window.glb");

  const object = useMemo(() => {
    const { normalTex, roughnessTex } = getWindowTextures();
    const root = scene.clone(true);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.visible = true;
      child.castShadow = true;
      child.receiveShadow = true;

      if (child.name === "Object_3") {
        child.castShadow = false;
        child.receiveShadow = false;
        const geom = child.geometry.clone();
        const posAttr = geom.attributes.position;
        const indexAttr = geom.index;

        if (posAttr && indexAttr) {
          const newIndices: number[] = [];
          for (let i = 0; i < indexAttr.count; i += 3) {
            const i0 = indexAttr.getX(i);
            const z0 = posAttr.getZ(i0);
            const quadIndex = Math.floor(i / 6);
            const isOpenLeafLowerPane =
              quadIndex === 10 ||
              quadIndex === 11 ||
              quadIndex === 14 ||
              quadIndex === 15;

            if (isOpenLeafLowerPane || z0 >= 3.7) {
              newIndices.push(
                indexAttr.getX(i),
                indexAttr.getX(i + 1),
                indexAttr.getX(i + 2),
              );
            }
          }
          geom.setIndex(newIndices);
        }

        child.geometry = geom;

        // Vintage architectural glass with optical waviness, micro-droplets, and edge condensation
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#eaf2f5"),
          transparent: true,
          opacity: 0.16,
          roughness: 0.06,
          metalness: 0.0,
          normalMap: normalTex || null,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: roughnessTex || null,
          clearcoat: 0.85,
          clearcoatRoughness: 0.04,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      } else {
        // Wooden window frame and bottom sill: localized rot, water staining, and peeling finish
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const upgraded = mats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const frameMat = m.clone();
            frameMat.roughness = 0.78;
            frameMat.metalness = 0.02;
            const prevCompile = frameMat.onBeforeCompile;
            frameMat.onBeforeCompile = (shader, renderer) => {
              prevCompile?.(shader, renderer);
              shader.vertexShader = shader.vertexShader.replace(
                "#include <common>",
                `#include <common>
                varying vec3 vFrameWorldPos;`
              );
              shader.vertexShader = shader.vertexShader.replace(
                "#include <worldpos_vertex>",
                `#include <worldpos_vertex>
                vFrameWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <common>",
                `#include <common>
                varying vec3 vFrameWorldPos;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                {
                  // Bottom sill moisture accumulation & rot staining:
                  // Window sill is around Y = 1.05 - 1.25m in room coordinates
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  // Waterlogged dark staining and peeling paint
                  vec3 waterStain = diffuseColor.rgb * vec3(0.58, 0.50, 0.42);
                  diffuseColor.rgb = mix(diffuseColor.rgb, waterStain, sillZone * 0.65);
                }
                `
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                {
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  roughnessFactor = mix(roughnessFactor, 0.94, sillZone * 0.85);
                }
                `
              );
            };
            frameMat.customProgramCacheKey = () => "window-sill-rot-v1";
            return frameMat;
          }
          return m;
        });
        child.material = Array.isArray(child.material) ? upgraded : upgraded[0];
      }
    });

    root.scale.setScalar(WINDOW_HEIGHT / 6.93259106);
    root.position.y = -((0.013801 * WINDOW_HEIGHT) / 6.93259106);
    root.updateMatrixWorld(true);
    return root;
  }, [scene]);

  return (
    <group
      position={[0, ROOM_HEIGHT / 2 - WINDOW_HEIGHT / 2, BACK_WALL_Z + 0.105]}
      rotation={[0, Math.PI, 0]}
    >
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload("/objects/archive/wooden_double_hung_window.glb");

function PersianRugAsset() {
  const { scene } = useGLTF(
    "/objects/archive/persian_tabriz_pictorial_carpet.glb",
  );

  const rug = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = true;
      }
    });
    return root;
  }, [scene]);

  return (
    <primitive
      object={rug}
      position={[0, 0.014, 0.15]}
      scale={[1, 1, 1]}
    />
  );
}

useGLTF.preload("/objects/archive/persian_tabriz_pictorial_carpet.glb");
useGLTF.preload("/objects/archive/desk_lamp.glb");

function DeskLampAsset({ deskLampOn = false }: { deskLampOn?: boolean }) {
  const { scene } = useGLTF("/objects/archive/desk_lamp.glb");

  const { object, lampMaterials } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();
    const matsList: THREE.MeshPhysicalMaterial[] = [];

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const originalMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const upgradedMats = originalMats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          // Upgrade to MeshPhysicalMaterial for authentic emerald cased glass clearcoat
          const phys = new THREE.MeshPhysicalMaterial({
            color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
            map: m.map,
            roughness: Math.min(m.roughness, 0.24),
            roughnessMap: m.roughnessMap,
            metalness: m.metalness,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: m.normalScale ? m.normalScale.clone().multiplyScalar(0.67) : new THREE.Vector2(0.50, 0.50),
            aoMap: m.aoMap,
            aoMapIntensity: m.aoMapIntensity,
            emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
            emissiveMap: m.emissiveMap,
            emissiveIntensity: m.emissiveIntensity,
            transparent: m.transparent,
            opacity: m.opacity,
            clearcoat: 0.88,
            clearcoatRoughness: 0.12,
          });
          optimizeArchivalMaterial(phys, {
            normalScale: 0.50,
            anisotropy: 16,
            clearcoat: 0.88,
            clearcoatRoughness: 0.12,
          });

          // Restrained emerald cased glass shader modification:
          // In the banker's lamp texture atlas, emerald glass has higher green than red.
          // Mask totalEmissiveRadiance so only the glass shade glows while the cast brass stand remains non-emissive.
          phys.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
              #ifdef USE_MAP
                vec4 diffSample = texture2D( map, vMapUv );
                float isEmeraldGlass = step(0.05, diffSample.g - diffSample.r);
                totalEmissiveRadiance *= isEmeraldGlass;
              #endif`
            );
            shader.fragmentShader = shader.fragmentShader.replace(
              "material.roughness += geometryRoughness;",
              `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
              vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
              float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
              geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
              #endif
              material.roughness += geometryRoughness;`
            );
          };
          phys.customProgramCacheKey = () => "archive-bankers-lamp-emerald-pbr-v2";

          matsList.push(phys);
          return phys;
        }
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? upgradedMats : upgradedMats[0];

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.5;
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return { object: flattened, lampMaterials: matsList };
  }, [scene]);

  useEffect(() => {
    const updateEmissive = (isOn: boolean) => {
      lampMaterials.forEach((m) => {
        if (isOn) {
          m.emissive.set("#154828");
          m.emissiveIntensity = 0.65;
        } else {
          m.emissive.set("#000000");
          m.emissiveIntensity = 0;
        }
      });
    };

    updateEmissive(deskLampOn);

    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      if (typeof custom.detail?.on === "boolean") {
        updateEmissive(custom.detail.on);
      } else {
        const currentlyOn = lampMaterials.some((m) => m.emissiveIntensity > 0);
        updateEmissive(!currentlyOn);
      }
    };

    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, [lampMaterials, deskLampOn]);

  return (
    <group
      position={[-1.05, 0.98, -0.62]}
      rotation={[0, 0.32, 0]}
      userData={{ interactable: "desk-lamp" }}
      name="archive-desk-lamp"
    >
      <primitive object={object} />
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.52, 10]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

function ComputerTerminalAsset({
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/computer_terminal.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (
        child.name === "Plane_BackgroundMaterial_0" ||
        child.name === "Plane_ShadowMaterial_0"
      ) {
        return;
      }

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const rawMaterials = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : [mesh.material.clone()];
      rawMaterials.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(m, { anisotropy: 8 });
        }
      });
      mesh.material = Array.isArray(mesh.material) ? rawMaterials : rawMaterials[0];
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    if (size.y > 0.0001) {
      flattened.scale.setScalar(targetHeight / size.y);
    }

    flattened.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene, targetHeight]);

  return (
    <group
      position={position}
      rotation={rotation}
      userData={{ interactable: "archive-terminal" }}
      name="archive-terminal"
    >
      <primitive object={object} />
      <mesh visible={false} position={[0, targetHeight / 2, 0]} userData={{ interactable: "archive-terminal" }}>
        <boxGeometry args={[0.5, targetHeight, 0.5]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

function CurioCabinetAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const [open, setOpen] = useState(false);
  const leftDoorRef = useRef<THREE.Object3D | null>(null);
  const rightDoorRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];

      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(material, {
            roughness: 0.52,
            metalness: 0.0,
            normalScale: 0.85,
            anisotropy: 8,
          });
        }
        if (material.name === "lambert8" && "color" in material) {
          material.color.setHSL(0.075, 0.22, 0.24);
          if ("roughness" in material) {
            material.roughness = 0.82;
          }
        }
        if (material.name === "CPB0003_Textures" && "color" in material) {
          material.color.setRGB(0.3, 0.2, 0.17);
          if ("roughness" in material) {
            material.roughness = 0.8;
          }
        }
      });

      const isLeftDoor =
        mesh.name.startsWith("Cube.019") ||
        mesh.name.startsWith("Cube.019_cabinet_0");
      const isRightDoor =
        mesh.name.startsWith("Cube.005") ||
        mesh.name.startsWith("Cube.005_cabinet_0");

      if (isLeftDoor || isRightDoor) {
        const originalMatrix = mesh.matrix.clone();
        const geometryBounds = new THREE.Box3().setFromBufferAttribute(
          mesh.geometry.attributes.position as THREE.BufferAttribute,
        );
        geometryBounds.applyMatrix4(originalMatrix);

        const hingeX = isLeftDoor
          ? geometryBounds.max.x
          : geometryBounds.min.x;
        const hinge = new THREE.Vector3(
          hingeX,
          (geometryBounds.min.y + geometryBounds.max.y) * 0.5,
          (geometryBounds.min.z + geometryBounds.max.z) * 0.5,
        );

        const pivot = new THREE.Group();
        pivot.name = isLeftDoor
          ? "curio-left-door-pivot"
          : "curio-right-door-pivot";
        pivot.position.copy(hinge);

        const inversePivot = new THREE.Matrix4().makeTranslation(
          -hinge.x,
          -hinge.y,
          -hinge.z,
        );
        mesh.matrix.copy(inversePivot.multiply(originalMatrix));

        pivot.add(mesh);
        flattened.add(pivot);
        return;
      }

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    return flattened;
  }, [scene, targetHeight]);

  useEffect(() => {
    leftDoorRef.current = object.getObjectByName("curio-left-door-pivot") ?? null;
    rightDoorRef.current = object.getObjectByName("curio-right-door-pivot") ?? null;
  }, [object]);

  useFrame((_, delta) => {
    const targetLeft = open ? -Math.PI * 0.58 : 0;
    const targetRight = open ? Math.PI * 0.58 : 0;

    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;

    if (leftDoor) {
      leftDoor.rotation.y = THREE.MathUtils.damp(
        leftDoor.rotation.y,
        targetLeft,
        6,
        delta,
      );
    }
    if (rightDoor) {
      rightDoor.rotation.y = THREE.MathUtils.damp(
        rightDoor.rotation.y,
        targetRight,
        6,
        delta,
      );
    }
  });

  const toggleDoors = () => setOpen((value) => !value);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      <mesh
        position={[0, 1.075, 0.31]}
        onClick={toggleDoors}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[1.76, 2.22, 0.04]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
    </group>
  );
}

function CornerCupboardAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const [open, setOpen] = useState(false);
  const doorRef = useRef<THREE.Object3D | null>(null);
  const windowMeshRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((mat) => mat.clone())
        : child.material.clone();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        if (material.name === "CPB0003_Textures" && "color" in material) {
          // Dark walnut: preserve grain while removing the bright orange cast.
          material.color.setRGB(0.20, 0.12, 0.075);
          if ("roughness" in material) {
            material.roughness = 0.88;
          }
          if ("emissive" in material && material.emissive instanceof THREE.Color) {
            material.emissive.setRGB(0, 0, 0);
            if ("emissiveIntensity" in material) material.emissiveIntensity = 0;
          }
        }
      });
    });

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    root.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    return root;
  }, [scene, targetHeight]);

  useEffect(() => {
    doorRef.current = object.getObjectByName("#CPB0003_Door") ?? null;
    windowMeshRef.current = object.getObjectByName("#CPB0003_Door_Window") ?? null;
  }, [object]);

  useFrame((_, delta) => {
    const door = doorRef.current;
    const windowMesh = windowMeshRef.current;
    const target = open ? Math.PI * 0.62 : 0;

    if (door) {
      door.rotation.z = THREE.MathUtils.damp(door.rotation.z, target, 7, delta);
    }
    if (windowMesh) {
      windowMesh.rotation.z = THREE.MathUtils.damp(
        windowMesh.rotation.z,
        target,
        7,
        delta,
      );
    }
  });

  const toggleDoor = () => setOpen((value) => !value);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      <mesh
        position={[-0.22, 1.12, 0.34]}
        onClick={toggleDoor}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[0.42, 1.6, 0.06]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
      <mesh
        position={[0.22, 1.12, 0.34]}
        onClick={toggleDoor}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[0.42, 1.6, 0.06]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
    </group>
  );
}

function ArchiveWallLampAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = false;
      child.material = Array.isArray(child.material)
        ? child.material.map((mat) => mat.clone())
        : child.material.clone();
    });

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    root.position.set(
      -fittedCenter.x,
      -fittedCenter.y,
      -fittedCenter.z,
    );
    root.updateMatrixWorld(true);
    return root;
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

function DeskPropAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      mesh.raycast = () => {};

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          if (material.name === "Brass__-_Brushed") {
            optimizeArchivalMaterial(material, {
              roughness: 0.36,
              metalness: 0.88,
              normalScale: 0.70,
              anisotropy: 8,
              aoMapIntensity: 1.25,
            });
          } else if (material.name === "gold_pattern") {
            optimizeArchivalMaterial(material, {
              roughness: 0.42,
              metalness: 0.82,
              normalScale: 0.65,
              anisotropy: 8,
            });
          } else if (material.name === "black_metal") {
            optimizeArchivalMaterial(material, {
              roughness: 0.55,
              metalness: 0.70,
              normalScale: 0.60,
              anisotropy: 8,
            });
          } else if (material.name === "wood") {
            optimizeArchivalMaterial(material, {
              roughness: 0.48,
              metalness: 0.02,
              normalScale: 0.75,
              anisotropy: 8,
            });
          }
        }
        if (material.name === "lambert8" && "color" in material) {
          material.color.setHSL(0.075, 0.22, 0.24);
          if ("roughness" in material) {
            material.roughness = 0.82;
          }
        }
      });

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

function WorkingMantelClock({
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/vintage_mantel_clock.glb");
  const secHandRef = useRef<THREE.Object3D | null>(null);
  const minHandRef = useRef<THREE.Object3D | null>(null);
  const hourHandRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const root = scene.clone(true);
    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root, true);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root, true);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);
    root.position.set(-fittedCenter.x, -fittedBounds.min.y, -fittedCenter.z);
    root.updateMatrixWorld(true);

    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => {};
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((mat) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(mat, {
              roughness: 0.38,
              metalness: 0.85,
              normalScale: 0.65,
              anisotropy: 8,
              aoMapIntensity: 1.25,
            });
          }
        });
      }
    });

    secHandRef.current = root.getObjectByName("sec_hand_11") ?? null;
    minHandRef.current = root.getObjectByName("min_hand_9") ?? null;
    hourHandRef.current = root.getObjectByName("hour_hand_8") ?? null;

    return root;
  }, [scene, targetHeight]);

  useFrame(() => {
    const now = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
    const secNow = now % 60;
    const tickStep = Math.floor(secNow * 2);
    const tickFrac = (secNow * 2) - tickStep;
    const bounce = Math.sin(tickFrac * Math.PI * 3.3) * Math.exp(-tickFrac * 14.0) * 0.006;
    const baseSecAngle = (tickStep / 120) * Math.PI * 2;
    const secAngle = baseSecAngle + bounce;

    if (secHandRef.current) {
      secHandRef.current.rotation.z = -secAngle;
    }
    if (minHandRef.current) {
      const minAngle = ((now / 60) % 60) * (Math.PI * 2 / 60);
      minHandRef.current.rotation.z = -minAngle;
    }
    if (hourHandRef.current) {
      const hourAngle = ((now / 3600) % 12) * (Math.PI * 2 / 12);
      hourHandRef.current.rotation.z = -hourAngle;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

function getDeskDressingTemplate(
  scene: THREE.Group,
  path: string,
  targetHeight: number,
): THREE.Group {
  const cacheKey = `${path}:${targetHeight}`;
  const existing = DESK_DRESSING_TEMPLATE_CACHE.get(cacheKey);
  if (existing) {
    return existing;
  }

  scene.updateMatrixWorld(true);
  const flattened = new THREE.Group();

  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.updateMatrixWorld(true);
    const mesh = new THREE.Mesh(child.geometry, child.material);
    mesh.matrix.copy(child.matrixWorld);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = true;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      if (path.includes("old_books_props")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.88,
          metalness: 0.0,
          normalScale: 0.65,
          anisotropy: 4,
        });
      } else if (path.includes("stack_of_papers") || path.includes("newspaper")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.94,
          metalness: 0.0,
          normalScale: 0.45,
          anisotropy: 4,
        });
        if (mat instanceof THREE.MeshStandardMaterial) {
          applyArchivalPaperShader(mat);
        }
      } else if (path.includes("box_for_documents")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.94,
          metalness: 0.0,
          normalScale: 0.30,
          anisotropy: 4,
        });
        const cabinetMaterial = mat as THREE.MeshStandardMaterial;
        if (cabinetMaterial.isMeshStandardMaterial && !cabinetMaterial.userData?.tinted) {
          cabinetMaterial.color.multiply(new THREE.Color("#d0b894"));
          cabinetMaterial.metalness = 0;
          cabinetMaterial.roughness = 0.94;
          cabinetMaterial.emissive.set("#000000");
          cabinetMaterial.emissiveIntensity = 0;
          cabinetMaterial.userData = { ...cabinetMaterial.userData, tinted: true };
        }
      } else if (path.includes("victorian_framed_painting")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.68,
          metalness: 0.22,
          anisotropy: 8,
        });
      } else if (path.includes("vintage_mantel_clock")) {
        const matName = mat.name.toLowerCase();
        if (matName.includes("brass") || matName.includes("gold")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.22,
            metalness: 0.92,
            anisotropy: 8,
          });
        } else if (matName.includes("steel") || matName.includes("black_metal")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.32,
            metalness: 0.88,
            anisotropy: 8,
          });
        } else if (matName.includes("glass")) {
          mat.transparent = true;
          mat.opacity = 0.72;
          optimizeArchivalMaterial(mat, {
            roughness: 0.08,
            metalness: 0.0,
            anisotropy: 8,
          });
        } else if (matName.includes("nmber") || matName.includes("dial")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.55,
            metalness: 0.0,
            anisotropy: 8,
          });
        } else {
          optimizeArchivalMaterial(mat, {
            roughness: 0.44,
            metalness: 0.0,
            anisotropy: 8,
          });
        }
      }
    });

    flattened.add(mesh);
  });

  flattened.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(flattened);
  const size = new THREE.Vector3();
  bounds.getSize(size);

  const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
  flattened.scale.setScalar(fitScale);
  flattened.updateMatrixWorld(true);

  const fittedBounds = new THREE.Box3().setFromObject(flattened);
  const fittedCenter = new THREE.Vector3();
  fittedBounds.getCenter(fittedCenter);

  flattened.position.set(
    -fittedCenter.x,
    -fittedBounds.min.y,
    -fittedCenter.z,
  );
  flattened.updateMatrixWorld(true);

  DESK_DRESSING_TEMPLATE_CACHE.set(cacheKey, flattened);
  return flattened;
}

function ArchiveDeskDressingAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const template = getDeskDressingTemplate(scene, path, targetHeight);
    return template.clone(true);
  }, [scene, targetHeight, path]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

function InstancedDocumentStorageBoxes() {
  const { scene } = useGLTF("/objects/archive/box_for_documents_or_other_papers..glb");
  const template = useMemo(() => {
    return getDeskDressingTemplate(scene, "/objects/archive/box_for_documents_or_other_papers..glb", 1.45);
  }, [scene]);

  const instancedGroup = useMemo(() => {
    const boxPositions: [number, number, number][] = [
      [1.55, ROOM_FLOOR_Y, 5.58],
      [2.1, ROOM_FLOOR_Y, 5.58],
      [2.65, ROOM_FLOOR_Y, 5.58],
    ];
    const rot = new THREE.Euler(0, Math.PI / 2, 0);

    const group = new THREE.Group();
    template.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const instMesh = new THREE.InstancedMesh(child.geometry, child.material, boxPositions.length);
        instMesh.castShadow = false;
        instMesh.receiveShadow = true;
        boxPositions.forEach((pos, i) => {
          const mat = new THREE.Matrix4().compose(
            new THREE.Vector3(...pos),
            new THREE.Quaternion().setFromEuler(rot),
            new THREE.Vector3(1, 1, 1)
          );
          instMesh.setMatrixAt(i, mat);
        });
        instMesh.instanceMatrix.needsUpdate = true;
        instMesh.computeBoundingBox();
        instMesh.computeBoundingSphere();
        group.add(instMesh);
      }
    });
    return group;
  }, [template]);

  return <primitive object={instancedGroup} />;
}

function ArchiveWallLampLight({
  position,
}: {
  position: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/wall_lamp_light.glb");

  const lamp = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((material) => material.clone())
        : child.material.clone();
    });
    return root;
  }, [scene]);

  return (
    <group
      name="archive-painting-wall-lamp"
      position={position}
      // Rotate the complete fixture and its local light 180 degrees around Y
      // from the previous orientation so it faces the intended side of the wall.
      rotation={[0, Math.PI / 2, 0]}
    >
      {/* Keep the map fixture's scale and wall stand-off. */}
      <primitive object={lamp} scale={0.55} position={[0, 0, 0.055]} />
      <pointLight
        position={[0.09, -0.22, 0.075]}
        intensity={0.76}
        distance={2.8}
        decay={2}
        color="#fae7b8"
        castShadow={false}
      />
    </group>
  );
}

function WorldMapWallAsset() {
  const mapTexture = useMemo(() => {
    return getSharedTexture("/images/archive/maps/larousse-world-map-1900.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 1024,
    });
  }, []);

  const astroTexture = useMemo(() => {
    return getSharedTexture("/objects/archive/astro.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 1024,
    });
  }, []);

  const astroMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: astroTexture,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
      side: THREE.FrontSide,
    });
    applyArchivalPaperShader(mat);
    return mat;
  }, [astroTexture]);

  const botanyTexture = useMemo(() => {
    return getSharedTexture("/objects/archive/botany.png", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 1024,
    });
  }, []);

  const botanyMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: botanyTexture,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
      side: THREE.FrontSide,
    });
    applyArchivalPaperShader(mat);
    return mat;
  }, [botanyTexture]);

  const mapMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: mapTexture,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0,
      side: THREE.FrontSide,
    });
    applyArchivalPaperShader(mat);
    return mat;
  }, [mapTexture]);

  const backingMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x17130f,
        roughness: 0.96,
        metalness: 0,
      }),
    [],
  );

  const frameWoodTexture = useMemo(() => {
    return getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [2.8, 1.0],
        anisotropy: 4,
      },
    );
  }, []);

  const frameWoodNormal = useMemo(() => {
    return getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
      {
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [2.8, 1.0],
        anisotropy: 4,
      },
    );
  }, []);

  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frameWoodTexture,
        normalMap: frameWoodNormal,
        color: new THREE.Color(1.58, 1.18, 0.88),
        roughness: 0.5,
        emissive: new THREE.Color(0.03, 0.014, 0.006),
        emissiveIntensity: 0.08,
        metalness: 0.0,
        normalScale: new THREE.Vector2(0.55, 0.55),
      }),
    [frameWoodTexture, frameWoodNormal],
  );

  const frameLipMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frameWoodTexture,
        normalMap: frameWoodNormal,
        color: new THREE.Color(1.18, 0.82, 0.56),
        roughness: 0.52,
        emissive: new THREE.Color(0.018, 0.008, 0.003),
        emissiveIntensity: 0.05,
        metalness: 0.0,
        normalScale: new THREE.Vector2(0.4, 0.4),
      }),
    [frameWoodTexture, frameWoodNormal],
  );

  const brassMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x8a6a38,
        roughness: 0.48,
        metalness: 0.62,
      }),
    [],
  );

  const paperMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xb9ab8e,
        roughness: 0.97,
        metalness: 0,
      }),
    [],
  );

  const inkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x393128,
        roughness: 0.98,
        metalness: 0,
      }),
    [],
  );

  const { scene: mapLightScene } = useGLTF(
    "/objects/archive/wall_lamp_light.glb",
  );

  const mapLight = useMemo(() => {
    const root = mapLightScene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((mat) => mat.clone());
      } else {
        child.material = child.material.clone();
      }
    });
    return root;
  }, [mapLightScene]);

  useEffect(() => {
    return () => {
      mapMaterial.dispose();
      astroMaterial.dispose();
      botanyMaterial.dispose();
      backingMaterial.dispose();
      frameMaterial.dispose();
      frameLipMaterial.dispose();
      brassMaterial.dispose();
      paperMaterial.dispose();
      inkMaterial.dispose();
    };
  }, [
    mapMaterial,
    astroMaterial,
    botanyMaterial,
    backingMaterial,
    frameMaterial,
    frameLipMaterial,
    brassMaterial,
    paperMaterial,
    inkMaterial,
  ]);

  const mapWidth = 2.9;
  const mapHeight = mapWidth * (1348 / 2048);
  const frameWidth = 0.075;
  const outerWidth = mapWidth + frameWidth * 2;
  const outerHeight = mapHeight + frameWidth * 2;

  return (
    <group
      position={[3.3, 1.85, 2.05]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      <mesh position={[0, 0, -0.014]} material={backingMaterial}>
        <boxGeometry args={[outerWidth + 0.035, outerHeight + 0.035, 0.028]} />
      </mesh>

      {(() => {
        const outerFrameWidth = outerWidth;
        const outerFrameHeight = outerHeight;
        const innerFrameWidth = mapWidth - 0.018;
        const innerFrameHeight = mapHeight - 0.018;

        const shape = new THREE.Shape();
        shape.moveTo(-outerFrameWidth / 2, -outerFrameHeight / 2);
        shape.lineTo(outerFrameWidth / 2, -outerFrameHeight / 2);
        shape.lineTo(outerFrameWidth / 2, outerFrameHeight / 2);
        shape.lineTo(-outerFrameWidth / 2, outerFrameHeight / 2);
        shape.closePath();

        const hole = new THREE.Path();
        hole.moveTo(-innerFrameWidth / 2, -innerFrameHeight / 2);
        hole.lineTo(innerFrameWidth / 2, -innerFrameHeight / 2);
        hole.lineTo(innerFrameWidth / 2, innerFrameHeight / 2);
        hole.lineTo(-innerFrameWidth / 2, innerFrameHeight / 2);
        hole.closePath();
        shape.holes = [hole];

        const geometry = new THREE.ExtrudeGeometry(shape, {
          depth: 0.064,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelOffset: 0,
          bevelSegments: 3,
          curveSegments: 2,
        });
        geometry.translate(0, 0, -0.002);
        geometry.computeVertexNormals();

        return (
          <mesh
            geometry={geometry}
            material={frameMaterial}
            position={[0, 0, 0.004]}
            castShadow
            receiveShadow
          />
        );
      })()}

      {(() => {
        const beadOuterWidth = mapWidth + 0.018;
        const beadOuterHeight = mapHeight + 0.018;
        const beadInnerWidth = mapWidth - 0.006;
        const beadInnerHeight = mapHeight - 0.006;
        const beadShape = new THREE.Shape();
        beadShape.moveTo(-beadOuterWidth / 2, -beadOuterHeight / 2);
        beadShape.lineTo(beadOuterWidth / 2, -beadOuterHeight / 2);
        beadShape.lineTo(beadOuterWidth / 2, beadOuterHeight / 2);
        beadShape.lineTo(-beadOuterWidth / 2, beadOuterHeight / 2);
        beadShape.closePath();
        const beadHole = new THREE.Path();
        beadHole.moveTo(-beadInnerWidth / 2, -beadInnerHeight / 2);
        beadHole.lineTo(beadInnerWidth / 2, -beadInnerHeight / 2);
        beadHole.lineTo(beadInnerWidth / 2, beadInnerHeight / 2);
        beadHole.lineTo(-beadInnerWidth / 2, beadInnerHeight / 2);
        beadHole.closePath();
        beadShape.holes = [beadHole];
        const geometry = new THREE.ExtrudeGeometry(beadShape, {
          depth: 0.01,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.0025,
          bevelSegments: 2,
          curveSegments: 2,
        });
        geometry.translate(0, 0, 0.038);
        return (
          <mesh
            geometry={geometry}
            material={frameLipMaterial}
            castShadow
            receiveShadow
          />
        );
      })()}

      <mesh
        position={[0, 0, 0.004]}
        material={mapMaterial}
        userData={{ interactable: "archive-map" }}
      >
        <planeGeometry args={[mapWidth, mapHeight]} />
      </mesh>

      {[
        [-mapWidth / 2 + 0.055, mapHeight / 2 - 0.055],
        [mapWidth / 2 - 0.055, mapHeight / 2 - 0.055],
        [-mapWidth / 2 + 0.055, -mapHeight / 2 + 0.055],
        [mapWidth / 2 - 0.055, -mapHeight / 2 + 0.055],
      ].map(([x, y], index) => (
        <mesh
          key={`map-retainer-${index}`}
          position={[x, y, 0.022]}
          rotation={[Math.PI / 2, 0, 0]}
          material={brassMaterial}
        >
          <cylinderGeometry args={[0.014, 0.014, 0.012, 16]} />
        </mesh>
      ))}

      <mesh
        position={[0, -(outerHeight / 2 + 0.115), 0.026]}
        material={brassMaterial}
      >
        <boxGeometry args={[0.72, 0.075, 0.018]} />
      </mesh>
      <mesh
        position={[0, -(outerHeight / 2 + 0.115), 0.037]}
        material={inkMaterial}
      >
        <boxGeometry args={[0.56, 0.012, 0.004]} />
      </mesh>

      <group position={[-outerWidth / 2 - 0.24, 0.16, 0.012]} rotation={[0, 0, -0.035]}>
        <mesh material={paperMaterial} position={[0, 0, 0]}>
          <boxGeometry args={[0.34, 0.48, 0.012]} />
        </mesh>
        <mesh material={astroMaterial} position={[0, 0, 0.009]}>
          <planeGeometry args={[0.326, 0.466]} />
        </mesh>
        {[
          [-0.135, 0.205],
          [0.135, 0.205],
          [-0.135, -0.205],
          [0.135, -0.205],
        ].map(([x, y], index) => (
          <group key={`astro-tack-${index}`} position={[x, y, 0.019]}>
            <mesh material={brassMaterial}>
              <sphereGeometry args={[0.017, 16, 8]} />
            </mesh>
            <mesh position={[0, 0, 0.014]} material={inkMaterial}>
              <sphereGeometry args={[0.006, 12, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      <group position={[outerWidth / 2 + 0.2, -0.08, 0.012]} rotation={[0, 0, 0.025]}>
        <mesh material={paperMaterial}>
          <boxGeometry args={[0.3, 0.4, 0.012]} />
        </mesh>
        <mesh material={botanyMaterial} position={[0, 0, 0.009]}>
          <planeGeometry args={[0.286, 0.386]} />
        </mesh>
        {[
          [-0.115, 0.165],
          [0.115, 0.165],
          [-0.115, -0.165],
          [0.115, -0.165],
        ].map(([x, y], index) => (
          <group key={`botany-tack-${index}`} position={[x, y, 0.019]}>
            <mesh material={brassMaterial}>
              <sphereGeometry args={[0.015, 16, 8]} />
            </mesh>
            <mesh position={[0, 0, 0.013]} material={inkMaterial}>
              <sphereGeometry args={[0.0055, 12, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      <group
        position={[0, outerHeight / 2 + 0.28, 0.055]}
        rotation={[0, Math.PI / 2 + Math.PI, 0]}
      >
        <primitive object={mapLight} scale={0.55} />
        {/* Local warm practical lift for the world map, matching the door-side
            lift without adding any global or ambient illumination. */}
        <pointLight
          position={[0.09, -0.22, 0.02]}
          intensity={1.2}
          distance={3.2}
          decay={2}
          color="#fae8ba"
          castShadow={false}
        />
      </group>
    </group>
  );
}

function WallSconceAsset({
  position,
  rotation,
  hasPracticalLight = false,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  hasPracticalLight?: boolean;
}) {
  const { scene } = useGLTF("/objects/archive/antique_wall_light.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];

      materials.forEach((material) => {
        const standard = material as THREE.MeshStandardMaterial;
        if ("emissiveIntensity" in standard) {
          standard.emissiveIntensity *= 0.45;
        }
      });

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.58;
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedCenter.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      {hasPracticalLight && (
        <pointLight
          position={[0, 0.12, -0.1]}
          intensity={0.82}
          distance={2.45}
          decay={2}
          color="#fae6b2"
          castShadow={false}
        />
      )}
    </group>
  );
}

function ArchiveSpeakerAsset() {
  return (
    <group
      position={[-3.18, 2.25, -0.42]}
      rotation={[0, -Math.PI / 2, 0]}
      userData={{ interactable: "archive-speaker" }}
      name="archive-speaker"
    >
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[0.32, 0.4, 0.16]} />
        <meshStandardMaterial color="#302418" roughness={0.78} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.02, 0.082]}>
        <planeGeometry args={[0.25, 0.28]} />
        <meshStandardMaterial color="#161412" roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh position={[0, -0.15, 0.083]}>
        <planeGeometry args={[0.16, 0.03]} />
        <meshStandardMaterial color="#8e7344" roughness={0.45} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.4, 0.48, 0.26]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

function RightStorageAsset({
  drawerOpen = false,
  caseRetrieved = false,
}: {
  drawerOpen?: boolean;
  caseRetrieved?: boolean;
}) {
  const { scene } = useGLTF(
    "/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf",
  );
  const drawerRef = useRef<THREE.Group>(null);
  const drawerZRef = useRef(0);

  const { bodyObject, drawerObject, fitScale, offset } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const bodyGroup = new THREE.Group();
    const drawerGroup = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      mesh.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(m, {
            roughness: 0.50,
            metalness: 0.0,
            normalScale: 0.85,
            anisotropy: 8,
          });
        }
      });
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      const isDrawer02 =
        child.name.includes("drawer02") ||
        child.name === "Cube.129" ||
        (child.parent && child.parent.name.includes("drawer02"));

      if (isDrawer02) {
        drawerGroup.add(mesh);
      } else {
        bodyGroup.add(mesh);
      }
    });

    const fullGroup = new THREE.Group();
    fullGroup.add(bodyGroup.clone(true), drawerGroup.clone(true));
    fullGroup.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(fullGroup);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 1.08;
    const s = size.y > 0.0001 ? targetHeight / size.y : 1;

    fullGroup.scale.setScalar(s);
    fullGroup.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(fullGroup);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    const ox = -fittedCenter.x;
    const oy = -fittedBounds.min.y;
    const oz = -fittedCenter.z;

    return {
      bodyObject: bodyGroup,
      drawerObject: drawerGroup,
      fitScale: s,
      offset: [ox, oy, oz] as [number, number, number],
    };
  }, [scene]);

  useFrame((_, delta) => {
    if (!drawerRef.current) return;
    const targetZ = drawerOpen ? 0.32 : 0;
    drawerZRef.current = THREE.MathUtils.damp(
      drawerZRef.current,
      targetZ,
      8,
      delta,
    );
    drawerRef.current.position.z = drawerZRef.current;
  });

  return (
    <group
      position={[2.45, ROOM_FLOOR_Y, -1.45]}
      userData={{ interactable: "field-case-storage" }}
      name="field-case-storage"
    >
      <group position={offset} scale={fitScale}>
        <primitive object={bodyObject} />
        <group ref={drawerRef}>
          <primitive object={drawerObject} />
          {!caseRetrieved && (
            <Case01FolderObject
              position={[0.0, 0.4, 0.05]}
              rotation={[-0.15, 0.04, 0]}
              scale={0.28}
              interactable={drawerOpen}
            />
          )}
        </group>
      </group>
      <mesh position={[0, 0.54, 0]}>
        <boxGeometry args={[1.75, 1.15, 0.95]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

const REPOSITORY_WIDTH = 9.0;
const REPOSITORY_DEPTH = 8.0;
const REPOSITORY_SIDE_WALL_INSET = 0.04;
const REPOSITORY_FRONT_Z = FRONT_WALL_Z;
const REPOSITORY_BACK_Z = REPOSITORY_FRONT_Z + REPOSITORY_DEPTH;
const REPOSITORY_CENTER_Z = (REPOSITORY_FRONT_Z + REPOSITORY_BACK_Z) / 2;
const REPOSITORY_WALL_HEIGHT = ROOM_HEIGHT;
// Hidden structural overlap seals the four joints around the archive/repository transition.
const REPOSITORY_SEAM_OVERLAP = 0.08;
const REPOSITORY_WALL_TOP = ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP / 2;
const REPOSITORY_RETURN_WIDTH =
  (REPOSITORY_WIDTH - ROOM_WIDTH) / 2 + REPOSITORY_SEAM_OVERLAP;
const REPOSITORY_RETURN_CENTER_X =
  ROOM_WIDTH / 2 +
  (REPOSITORY_WIDTH - ROOM_WIDTH) / 4 -
  REPOSITORY_SEAM_OVERLAP / 2;
const REPOSITORY_CEILING_LAMP_POSITION = [
  0,
  ROOM_HEIGHT,
  REPOSITORY_CENTER_Z,
] as const;
// The practical source sits inside the bulb fixture (bulb is at y = -1.05 from canopy)
const REPOSITORY_CEILING_LIGHT_POSITION = [
  0,
  ROOM_HEIGHT - 1.05,
  REPOSITORY_CENTER_Z,
] as const;

// Double door source model dimensions:
// Total crown width at top is 3.106m, but door body/frame width is 2.5778m.
// Opening and corridor walls must be flush with the door body width (2.8502m), not the top crown.
const REPOSITORY_DOOR_SOURCE_BODY_WIDTH = 2.5778;
const REPOSITORY_DOOR_SOURCE_HEIGHT = 2.46;
const REPOSITORY_DOOR_TARGET_HEIGHT = DOOR_OPENING_HEIGHT;
const REPOSITORY_DOOR_BODY_WIDTH =
  REPOSITORY_DOOR_SOURCE_BODY_WIDTH *
  (REPOSITORY_DOOR_TARGET_HEIGHT / REPOSITORY_DOOR_SOURCE_HEIGHT); // 2.8502m
const REPOSITORY_DOOR_OPENING_WIDTH = REPOSITORY_DOOR_BODY_WIDTH;
const REPOSITORY_DOOR_OPENING_HEIGHT = REPOSITORY_DOOR_TARGET_HEIGHT;
const REPOSITORY_LEFT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z - 0.2;
const REPOSITORY_RIGHT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z + 0.2;

function RepositoryNewBookshelfAsset({
  path,
  position,
  targetHeight,
  rotationY = 0,
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotationY?: number;
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const cacheKey = `${path}:deflected:${targetHeight}`;
    let template = STATIC_ASSET_BAKE_CACHE.get(cacheKey);
    if (!template) {
      scene.updateMatrixWorld(true);
      template = new THREE.Group();

      scene.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.updateMatrixWorld(true);
        let geo = child.geometry;
        if (geo && geo.attributes.position) {
          geo = geo.clone();
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            if (y > 0.35 && y < 2.2) {
              const spanDist = Math.abs(x);
              if (spanDist < 0.65) {
                const deflection = 0.0075 * Math.cos((spanDist / 0.65) * (Math.PI / 2));
                pos.setY(i, y - deflection);
              }
            }
          }
          geo.computeVertexNormals();
        }

        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const upgraded = mats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const clonedMat = m.clone();
            if (clonedMat.map) clonedMat.map.anisotropy = 16;
            if (clonedMat.normalMap) clonedMat.normalMap.anisotropy = 16;
            return clonedMat;
          }
          return m;
        });

        const mesh = new THREE.Mesh(geo, Array.isArray(child.material) ? upgraded : upgraded[0]);
        mesh.matrix.copy(child.matrixWorld);
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        template!.add(mesh);
      });

      template.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(template, true);
      const size = bounds.getSize(new THREE.Vector3());
      const uniformScale = size.y > 0.0001 ? targetHeight / size.y : 1;

      template.scale.setScalar(uniformScale);
      template.updateMatrixWorld(true);

      const fitted = new THREE.Box3().setFromObject(template, true);
      const center = fitted.getCenter(new THREE.Vector3());
      template.position.set(-center.x, -fitted.min.y, -center.z);
      template.updateMatrixWorld(true);

      STATIC_ASSET_BAKE_CACHE.set(cacheKey, template);
    }

    return template.clone(true);
  }, [path, scene, targetHeight]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name={`repository-bookshelf-${path}`}
    >
      <primitive object={object} />
    </group>
  );
}

function RepositoryNewBookshelves() {
  const shelfZ = REPOSITORY_BACK_Z - 0.42;

  return (
    <group name="repository-new-bookshelves">
      <RepositoryNewBookshelfAsset
        path="/objects/repository/circular_wooden_bookshelf.glb"
        position={[-3.05, ROOM_FLOOR_Y, shelfZ - 0.35]}
        targetHeight={2.2}
        rotationY={0.1}
      />
      <RepositoryNewBookshelfAsset
        path="/objects/repository/artifactbookshelf.glb"
        position={[0, ROOM_FLOOR_Y, shelfZ - 0.06]}
        targetHeight={2.645}
        rotationY={Math.PI}
      />
      <RepositoryNewBookshelfAsset
        path="/objects/repository/circular_wooden_bookshelf.glb"
        position={[3.05, ROOM_FLOOR_Y, shelfZ - 0.35]}
        targetHeight={2.2}
        rotationY={-0.1}
      />
    </group>
  );
}

function getRepositoryShelfPropTemplate(
  scene: THREE.Group,
  path: string,
  targetSize: number,
  keepPositiveXOnly: boolean,
): THREE.Group {
  const cacheKey = `${path}:${targetSize}:${keepPositiveXOnly}`;
  const existing = REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.get(cacheKey);
  if (existing) {
    return existing;
  }

  scene.updateMatrixWorld(true);
  const baked = new THREE.Group();

  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (keepPositiveXOnly) {
      const worldBox = new THREE.Box3().setFromObject(node, true);
      if (worldBox.getCenter(new THREE.Vector3()).x <= 0) return;
    }

    const mesh = new THREE.Mesh(node.geometry, node.material);
    node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    baked.add(mesh);
  });

  baked.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(baked, true);
  const size = bounds.getSize(new THREE.Vector3());
  const largestAxis = Math.max(size.x, size.y, size.z);
  const uniformScale = largestAxis > 0.0001 ? targetSize / largestAxis : 1;
  baked.scale.setScalar(uniformScale);
  baked.updateMatrixWorld(true);

  const fitted = new THREE.Box3().setFromObject(baked, true);
  const center = fitted.getCenter(new THREE.Vector3());
  baked.position.set(-center.x, -fitted.min.y, -center.z);
  baked.updateMatrixWorld(true);

  REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.set(cacheKey, baked);
  return baked;
}

function RepositoryShelfPropAsset({
  path,
  position,
  targetSize,
  rotationY = 0,
  keepPositiveXOnly = false,
}: {
  path: string;
  position: [number, number, number];
  targetSize: number;
  rotationY?: number;
  keepPositiveXOnly?: boolean;
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const template = getRepositoryShelfPropTemplate(
      scene,
      path,
      targetSize,
      keepPositiveXOnly,
    );
    return template.clone(true);
  }, [scene, path, targetSize, keepPositiveXOnly]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name={`repository-shelf-prop-${path}`}
    >
      <primitive object={object} />
    </group>
  );
}

function RepositoryCircularShelfContents() {
  const shelfZ = REPOSITORY_BACK_Z - 0.42 - 0.35;
  const leftShelfTopY = ROOM_FLOOR_Y + 2.2;

  return (
    <group name="repository-circular-shelf-contents">
      <RepositoryShelfPropAsset
        path="/objects/repository/game_ready_pbr_microscope.glb"
        position={[-3.22, leftShelfTopY, shelfZ - 0.48]}
        targetSize={0.68}
        rotationY={-0.18}
      />
      <RepositoryShelfPropAsset
        path="/objects/repository/pestle_and_mortar.glb"
        position={[-2.72, leftShelfTopY, shelfZ - 0.42]}
        targetSize={0.4}
        rotationY={0.16}
      />
    </group>
  );
}

function useRepositoryArchiveDesk(targetWidth: number) {
  const { scene } = useGLTF("/objects/archive/victorian_style_tabledesk.glb");

  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const isTableMesh =
        Array.isArray(child.material)
          ? child.material.some((m) => m.name === "Table")
          : (child.material as THREE.Material)?.name === "Table";

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const upgradedMats = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const woodTint = new THREE.Color("#c49268");
          const tablePhys = new THREE.MeshPhysicalMaterial({
            color: woodTint,
            map: m.map,
            roughness: isTableMesh ? 0.34 : 0.38,
            roughnessMap: m.roughnessMap,
            metalness: 0.0,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
            aoMap: m.aoMap,
            aoMapIntensity: 0.25,
          });
          optimizeArchivalMaterial(tablePhys, {
            anisotropy: 16,
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
            specularAntiAliasing: true,
          });
          return tablePhys;
        }
        return m;
      });
      mesh.material = Array.isArray(child.material) ? upgradedMats : upgradedMats[0];

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened, true);
    const size = bounds.getSize(new THREE.Vector3());
    const fitScale = size.x > 0.0001 ? targetWidth / size.x : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(flattened, true);
    const center = fitted.getCenter(new THREE.Vector3());
    const deskHeight = fitted.max.y - fitted.min.y;

    flattened.position.set(-center.x, -fitted.min.y, -center.z);
    flattened.updateMatrixWorld(true);

    return { object: flattened, deskHeight };
  }, [scene, targetWidth]);
}

function RepositoryArchiveDeskModel({
  name,
  position,
  targetWidth = 2.3,
  rotationY = 0,
}: {
  name: string;
  position: [number, number, number];
  targetWidth?: number;
  rotationY?: number;
}) {
  const deskData = useRepositoryArchiveDesk(targetWidth);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name={name}>
      <primitive object={deskData.object} />
    </group>
  );
}

function RepositoryReelStation({
  isSeated = false,
  seatedChairId = null,
}: {
  isSeated?: boolean;
  seatedChairId?: string | null;
}) {
  const { scene: recorderScene } = useGLTF(
    "/objects/repository/reel-to-reel_tape_recorder.glb",
  );
  const wheelsRef = useRef<{ a: THREE.Object3D | null; b: THREE.Object3D | null }>({ a: null, b: null });

  const recorder = useMemo(() => {
    recorderScene.updateMatrixWorld(true);
    const source = recorderScene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetWidth = 0.84;
    const uniformScale = size.x > 0.0001 ? targetWidth / size.x : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.add(
      new THREE.Vector3(-center.x, -fitted.min.y, -center.z),
    );
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(m, {
              anisotropy: 8,
              normalScale: 0.75,
            });
          }
        });
      }
    });

    wheelsRef.current.a = source.getObjectByName("PI_REC_WHEEL_A") ?? null;
    wheelsRef.current.b = source.getObjectByName("PI_REC_WHEEL_B") ?? null;

    return source;
  }, [recorderScene]);

  useFrame((_, delta) => {
    if (isSeated && seatedChairId === "archive-chair-reel") {
      const step = delta * 2.4;
      if (wheelsRef.current.a) wheelsRef.current.a.rotateZ(-step);
      if (wheelsRef.current.b) wheelsRef.current.b.rotateZ(-step);
    }
  });

  const deskX = -2.0;
  const deskZ = REPOSITORY_FRONT_Z + 0.92;
  const deskWidth = 2.3;
  const deskHeight = useRepositoryArchiveDesk(deskWidth).deskHeight;
  const recorderX = deskX - 0.30;
  const recorderZ = deskZ - 0.18;
  const radioX = deskX + 0.48;
  const radioZ = deskZ + 0.06;

  return (
    <group name="repository-reel-station">
      <RepositoryArchiveDeskModel
        name="repository-reel-desk"
        position={[deskX, ROOM_FLOOR_Y, deskZ]}
        targetWidth={deskWidth}
      />
      <group
        position={[deskX - 0.05, ROOM_FLOOR_Y, deskZ + 0.16]}
        userData={{ interactable: "archive-chair-reel" }}
        name="reel-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-reel" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-reel" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <group
        position={[recorderX, ROOM_FLOOR_Y + deskHeight, recorderZ]}
        name="repository-reel-recorder"
      >
        <primitive object={recorder} />
      </group>
      <RepositoryShelfPropAsset
        path="/objects/repository/vintage_radio.glb"
        position={[radioX, ROOM_FLOOR_Y + deskHeight, radioZ]}
        targetSize={0.63}
        rotationY={Math.PI}
        keepPositiveXOnly
      />
      {/* Vintage Radio Dial Amber Backlight */}
      <pointLight
        position={[radioX + 0.02, ROOM_FLOOR_Y + deskHeight + 0.18, radioZ + 0.14]}
        color="#ff9d3b"
        intensity={0.35}
        distance={0.6}
        decay={2}
        castShadow={false}
      />
    </group>
  );
}

function RepositoryExaminationDeskStation() {
  const { scene: cameraScene } = useGLTF("/objects/repository/camera.glb");
  const { scene: glovesScene } = useGLTF("/objects/repository/latex_gloves_fallen.glb");
  const { scene: scaleScene } = useGLTF("/objects/repository/electronic_scale.glb");
  const { scene: caliperScene } = useGLTF(
    "/objects/repository/digital_measuring_caliper_preciva.glb",
  );
  const { scene: lampScene } = useGLTF(
    "/objects/repository/1920s_gooseneck_desk_lamp.glb",
  );

  const makeProp = useCallback((scene: THREE.Object3D, targetLargestAxis: number) => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);
    const uniformScale =
      largestAxis > 0.0001 ? targetLargestAxis / largestAxis : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.set(-center.x, -fitted.min.y, -center.z);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(m, {
              anisotropy: 8,
              normalScale: 0.75,
            });
          }
        });
      }
    });

    return source;
  }, []);

  const camera = useMemo(() => makeProp(cameraScene, 0.22), [cameraScene, makeProp]);
  const gloves = useMemo(() => makeProp(glovesScene, 0.34), [glovesScene, makeProp]);
  const scale = useMemo(() => makeProp(scaleScene, 0.38), [scaleScene, makeProp]);
  const caliper = useMemo(() => makeProp(caliperScene, 0.34), [caliperScene, makeProp]);
  const lamp = useMemo(() => {
    const variant = lampScene.getObjectByName(
      "1920s_Gooseneck_Desk_Lamp_Type_A_TallPose02_0",
    );
    if (!variant) {
      throw new Error(
        "1920s_gooseneck_desk_lamp.glb is missing the selected lamp variant.",
      );
    }
    return makeProp(variant, 0.62);
  }, [lampScene, makeProp]);

  const deskX = 0.0;
  const deskZ = REPOSITORY_BACK_Z - 3.0;
  const deskWidth = 2.3;
  const deskHeight = useRepositoryArchiveDesk(deskWidth).deskHeight;
  const topY = ROOM_FLOOR_Y + deskHeight;

  return (
    <group name="repository-examination-desk-station">
      <RepositoryArchiveDeskModel
        name="repository-examination-desk"
        position={[deskX, ROOM_FLOOR_Y, deskZ]}
        targetWidth={deskWidth}
        rotationY={Math.PI}
      />
      <group
        position={[deskX - 0.05, ROOM_FLOOR_Y, deskZ - 0.16]}
        rotation={[0, Math.PI, 0]}
        userData={{ interactable: "archive-chair-exam" }}
        name="exam-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-exam" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-exam" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      <group position={[0.82, topY, deskZ + 0.2]} name="repository-camera">
        <primitive object={camera} />
      </group>

      <group
        position={[0.78, topY, deskZ - 0.22]}
        rotation={[0, Math.PI / 2, 0]}
        name="repository-gloves"
      >
        <primitive object={gloves} />
      </group>

      <group
        position={[-0.62, topY, deskZ - 0.18]}
        rotation={[0, 0.14, 0]}
        name="repository-electronic-scale"
      >
        <primitive object={scale} />
      </group>

      <group
        position={[0.48, topY, deskZ + 0.12]}
        rotation={[0, 0.22, 0]}
        name="repository-caliper"
      >
        <primitive object={caliper} />
      </group>

      <group
        position={[-1.52, topY, deskZ + 0.52]}
        rotation={[0, 0.28, 0]}
        name="repository-examination-lamp"
      >
        <primitive object={lamp} />
      </group>
    </group>
  );
}

function RepositoryUVStation() {
  const { scene } = useGLTF(
    "/objects/repository/vintage_wooden_table_with_lower_shelf.glb",
  );

  const table = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetHeight = 1.288;
    const uniformScale = size.y > 0.0001 ? targetHeight / size.y : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.add(
      new THREE.Vector3(-center.x, -fitted.min.y, -center.z),
    );
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;

        const brightenMaterial = (material: THREE.Material) => {
          const cloned = material.clone();
          const candidate = cloned as THREE.Material & {
            color?: THREE.Color;
          };
          if (candidate.color instanceof THREE.Color) {
            candidate.color.multiplyScalar(1.55);
          }
          return cloned;
        };

        child.material = Array.isArray(child.material)
          ? child.material.map(brightenMaterial)
          : brightenMaterial(child.material);
      }
    });

    return source;
  }, [scene]);

  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const stationZ = REPOSITORY_FRONT_Z + 0.59;

  return (
    <group
      position={[stationX, ROOM_FLOOR_Y, stationZ]}
      rotation={[0, -Math.PI / 2, 0]}
      name="repository-uv-station"
    >
      <primitive object={table} />
    </group>
  );
}

function RepositoryCeilingLamp() {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);

  return (
    <group
      position={REPOSITORY_CEILING_LAMP_POSITION}
      name="repository-ceiling-lamp"
    >
      <primitive object={lamp} />
      <HalationCorona
        position={[0, -1.05, 0]}
        scale={[1.15, 1.15]}
        color="#ffcc77"
        intensity={0.22}
        visible={true}
      />
    </group>
  );
}

function RepositoryUVWallLamp() {
  const { scene } = useGLTF("/objects/repository/sci-fi_wall_light.glb");
  const [uvOn, setUvOn] = useState(false);
  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const toggle = () => setUvOn((on) => !on);
    window.addEventListener("repository:toggle-uv", toggle);
    return () => window.removeEventListener("repository:toggle-uv", toggle);
  }, []);

  const lamp = useMemo(() => {
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Light) {
        child.visible = false;
        child.intensity = 0;
        return;
      }

      if (!(child instanceof THREE.Mesh)) return;

      child.castShadow = true;
      child.receiveShadow = true;

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      const nextMaterials = materials.map((material) => {
        const next = material.clone();
        if ("emissiveIntensity" in next) {
          next.emissiveIntensity = 0;
        }
        if ("emissiveMap" in next) {
          next.emissiveMap = null;
        }
        return next;
      });

      child.material = Array.isArray(child.material)
        ? nextMaterials
        : nextMaterials[0];
    });

    return source;
  }, [scene]);

  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const wallY = ROOM_FLOOR_Y + 1.6548;
  const wallZ = REPOSITORY_FRONT_Z + 0.159;

  return (
    <group
      position={[stationX, wallY, wallZ]}
      rotation={[0, Math.PI, 0]}
      scale={0.5}
      name="repository-uv-wall-lamp"
      userData={{ interactable: "repository-uv-lamp" }}
    >
      <primitive object={lamp} />
      <primitive object={target} position={[0, -0.95, -0.95]} />
      <spotLight
        position={[0, 0, -0.12]}
        target={target}
        color="#756cff"
        intensity={uvOn ? 24 : 0}
        distance={4.0}
        angle={0.72}
        penumbra={0.62}
        decay={2}
        castShadow={false}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.01}
        shadow-camera-far={3.5}
        shadow-bias={-0.00015}
        shadow-normalBias={0.015}
      />
      <HalationCorona
        position={[0, 0, -0.22]}
        scale={[0.85, 0.85]}
        color="#8855ff"
        intensity={uvOn ? 0.42 : 0}
        visible={uvOn}
      />
    </group>
  );
}

function ArchiveRepositoryEnvelope() {
  const materials = useMemo(() => {
    const floorDiffuse = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );
    const floorNormal = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );
    const floorArm = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );

    const floor = new THREE.MeshPhysicalMaterial({
      map: floorDiffuse,
      normalMap: floorNormal,
      roughnessMap: floorArm,
      metalnessMap: floorArm,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.50,
      clearcoatRoughness: 0.16,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });

    floor.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryFloorWorldPosition;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRepositoryFloorWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryFloorWorldPosition;

float repositoryFloorHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryFloorNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = repositoryFloorHash(i);
  float b = repositoryFloorHash(i + vec2(1.0, 0.0));
  float c = repositoryFloorHash(i + vec2(0.0, 1.0));
  float d = repositoryFloorHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 repositoryFloorXZ = vRepositoryFloorWorldPosition.xz;
float floorBroad = repositoryFloorNoise(repositoryFloorXZ * 0.28);
float floorMedium = repositoryFloorNoise(repositoryFloorXZ * 0.92 + 13.0);
float floorFine = repositoryFloorNoise(repositoryFloorXZ * 4.8 + 37.0);

float floorAgePatch = smoothstep(0.56, 0.82, repositoryFloorNoise(repositoryFloorXZ * 0.50 + 61.0));
float floorPerimeter = 1.0 - smoothstep(
  0.22,
  1.20,
  min(
    min(
      abs(repositoryFloorXZ.x - ${(-REPOSITORY_WIDTH / 2).toFixed(2)}),
      abs(repositoryFloorXZ.x - ${(REPOSITORY_WIDTH / 2).toFixed(2)})
    ),
    min(
      abs(repositoryFloorXZ.y - ${REPOSITORY_FRONT_Z.toFixed(2)}),
      abs(repositoryFloorXZ.y - ${REPOSITORY_BACK_Z.toFixed(2)})
    )
  )
);

vec3 agedRepositoryFloor = diffuseColor.rgb;
agedRepositoryFloor *= 0.88 + floorBroad * 0.18;
agedRepositoryFloor *= 1.0 - floorAgePatch * 0.10;
agedRepositoryFloor *= 1.0 - floorPerimeter * 0.27;
agedRepositoryFloor = mix(
  agedRepositoryFloor,
  agedRepositoryFloor * vec3(0.68, 0.64, 0.57),
  floorAgePatch * 0.16
);
agedRepositoryFloor *= 1.0 - smoothstep(0.72, 0.94, floorFine) * 0.085;

diffuseColor.rgb = agedRepositoryFloor;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.035 * floorAgePatch +
  0.07 * floorPerimeter +
  0.03 * floorMedium,
  0.0,
  1.0
);`,
      );
    };
    floor.customProgramCacheKey = () => "archive-repository-floor-aged-v3";

    const repositoryWoodBaseColor = getSharedTexture(
      "/objects/repository/wood_basecolor_lifted.png",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );
    const repositoryWoodMetallicRoughness = getSharedTexture(
      "/objects/repository/wood_metallic_roughness.png",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );
    const repositoryWoodNormal = getSharedTexture(
      "/objects/repository/wood_normal.png",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );

    const makeRepositoryWoodMaterial = (
      worldWidth: number,
      worldHeight: number,
      worldOffsetU = 0,
      worldOffsetV = 0,
    ) => {
      const material = new THREE.MeshStandardMaterial({
        map: repositoryWoodBaseColor,
        normalMap: repositoryWoodNormal,
        roughnessMap: repositoryWoodMetallicRoughness,
        color: "#6b3f25",
        roughness: 0.82,
        metalness: 0,
        normalScale: new THREE.Vector2(0.55, 0.55),
      });

      applyArchiveUvTransform(
        material,
        worldWidth / 1.1,
        worldHeight / 1.1,
        worldOffsetU / 1.1,
        worldOffsetV / 1.1,
        "archive-repository-wood-uv-v1",
      );

      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          "#include <common>",
          `#include <common>
varying vec3 vRepositoryAgingWorldPosition;`,
        );

        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
vRepositoryAgingWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <common>",
          `#include <common>
varying vec3 vRepositoryAgingWorldPosition;

float repositoryHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = repositoryHash(i);
  float b = repositoryHash(i + vec2(1.0, 0.0));
  float c = repositoryHash(i + vec2(0.0, 1.0));
  float d = repositoryHash(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>

vec2 repositoryXZ = vRepositoryAgingWorldPosition.xz;
float broadAge = repositoryNoise(repositoryXZ * 0.42);
float mediumAge = repositoryNoise(repositoryXZ * 1.35);
float fineAge = repositoryNoise(repositoryXZ * 5.5);

float lowerWear = 1.0 - smoothstep(0.25, 1.20, vRepositoryAgingWorldPosition.y);
float verticalFlow = repositoryNoise(vec2(
  repositoryXZ.x * 2.8,
  vRepositoryAgingWorldPosition.y * 0.72
));
float stainMask = smoothstep(0.56, 0.78, broadAge);
stainMask *= 0.58 + 0.42 * mediumAge;

float darkAge = stainMask * 0.62;
darkAge += lowerWear * (0.14 + 0.10 * verticalFlow);

vec3 agedWood = diffuseColor.rgb;
agedWood *= 1.0 - darkAge;
agedWood = mix(
  agedWood,
  agedWood * vec3(0.70, 0.64, 0.55),
  smoothstep(0.42, 0.82, broadAge) * 0.58
);

float desaturation = smoothstep(0.36, 0.86, broadAge) * 0.24;
float woodLuminance = dot(agedWood, vec3(0.299, 0.587, 0.114));
agedWood = mix(agedWood, vec3(woodLuminance), desaturation);

float ageSpeckle = smoothstep(0.68, 0.90, fineAge) * 0.07;
agedWood *= 1.0 - ageSpeckle;

diffuseColor.rgb = agedWood;`,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
float repositoryRoughnessAge =
  0.08 * smoothstep(0.48, 0.86, broadAge) +
  0.035 * lowerWear +
  0.025 * fineAge;
roughnessFactor = clamp(roughnessFactor + repositoryRoughnessAge, 0.0, 1.0);`,
        );
      };

      material.customProgramCacheKey = () =>
        "archive-repository-aged-wood-v2";

      return material;
    };

    const ceiling = new THREE.MeshStandardMaterial({
      color: "#5a4a3c",
      roughness: 0.88,
      metalness: 0,
    });

    ceiling.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryCeilingWorldPosition;`,
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRepositoryCeilingWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryCeilingWorldPosition;

float repositoryCeilingHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryCeilingNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = repositoryCeilingHash(i);
  float b = repositoryCeilingHash(i + vec2(1.0, 0.0));
  float c = repositoryCeilingHash(i + vec2(0.0, 1.0));
  float d = repositoryCeilingHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 repositoryCeilingXZ = vRepositoryCeilingWorldPosition.xz;
float broad = repositoryCeilingNoise(repositoryCeilingXZ * 0.34);
float medium = repositoryCeilingNoise(repositoryCeilingXZ * 1.15);
float fine = repositoryCeilingNoise(repositoryCeilingXZ * 4.8);

float wallEdgeX = min(
  abs(repositoryCeilingXZ.x - ${(-REPOSITORY_WIDTH / 2).toFixed(2)}),
  abs(repositoryCeilingXZ.x - ${(REPOSITORY_WIDTH / 2).toFixed(2)})
);
float wallEdgeZ = min(
  abs(repositoryCeilingXZ.y - ${REPOSITORY_FRONT_Z.toFixed(2)}),
  abs(repositoryCeilingXZ.y - ${REPOSITORY_BACK_Z.toFixed(2)})
);

float perimeter = 1.0 - smoothstep(0.45, 1.35, min(wallEdgeX, wallEdgeZ));
float stain = smoothstep(0.48, 0.78, broad);
stain *= 0.55 + 0.45 * medium;

vec3 agedCeiling = diffuseColor.rgb;
agedCeiling *= 1.0 - stain * 0.28;
agedCeiling *= 1.0 - perimeter * (0.16 + 0.10 * medium);

vec3 agedTone = vec3(0.72, 0.67, 0.58);
agedCeiling = mix(
  agedCeiling,
  agedCeiling * agedTone,
  stain * 0.18
);

float fineBreakup = smoothstep(0.64, 0.94, fine) * 0.075;
agedCeiling *= 1.0 - fineBreakup;

diffuseColor.rgb = agedCeiling;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.10 * smoothstep(0.48, 0.86, broad) +
  0.08 * perimeter,
  0.0,
  1.0
);`,
      );
    };

    ceiling.customProgramCacheKey = () =>
      "archive-repository-aged-ceiling-v2";

    return { floor, makeRepositoryWoodMaterial, ceiling };
  }, []);

  return (
    <group>
      <mesh
        position={[0, -0.08, REPOSITORY_CENTER_Z]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[REPOSITORY_WIDTH, 0.16, REPOSITORY_DEPTH]} />
      </mesh>

      <ArchiveFloorAgingOverlay
        width={REPOSITORY_WIDTH}
        backZ={REPOSITORY_FRONT_Z}
        frontZ={REPOSITORY_BACK_Z}
        centerZ={REPOSITORY_CENTER_Z}
        opacityMultiplier={0.15}
      />

      <mesh
        position={[
          -REPOSITORY_RETURN_CENTER_X,
          -0.08,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_RETURN_WIDTH, 0.16, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          REPOSITORY_RETURN_CENTER_X,
          -0.08,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_RETURN_WIDTH, 0.16, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          -REPOSITORY_RETURN_CENTER_X,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z + 0.03,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_RETURN_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_RETURN_WIDTH,
            REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
            0.22,
          ]}
        />
      </mesh>

      <mesh
        position={[
          REPOSITORY_RETURN_CENTER_X,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z + 0.03,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_RETURN_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          ROOM_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_RETURN_WIDTH,
            REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
            0.22,
          ]}
        />
      </mesh>

      {[
        {
          wallX: -REPOSITORY_WIDTH / 2 + REPOSITORY_SIDE_WALL_INSET,
          openingCenterZ: REPOSITORY_LEFT_DOOR_CENTER_Z,
        },
        {
          wallX: REPOSITORY_WIDTH / 2 - REPOSITORY_SIDE_WALL_INSET,
          openingCenterZ: REPOSITORY_RIGHT_DOOR_CENTER_Z,
        },
      ].map(({ wallX, openingCenterZ }) => {
        const openingMinZ =
          openingCenterZ - REPOSITORY_DOOR_OPENING_WIDTH / 2;
        const openingMaxZ =
          openingCenterZ + REPOSITORY_DOOR_OPENING_WIDTH / 2;
        const frontSectionDepth = openingMinZ - REPOSITORY_FRONT_Z;
        const rearSectionDepth = REPOSITORY_BACK_Z - openingMaxZ;

        return (
          <group key={wallX}>
            {frontSectionDepth > 0 && (
              <mesh
                position={[
                  wallX,
                  REPOSITORY_WALL_HEIGHT / 2,
                  REPOSITORY_FRONT_Z + frontSectionDepth / 2,
                ]}
                material={materials.makeRepositoryWoodMaterial(
                  frontSectionDepth,
                  REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
                  REPOSITORY_FRONT_Z,
                  0,
                )}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, frontSectionDepth]}
                />
              </mesh>
            )}

            {rearSectionDepth > 0 && (
              <mesh
                position={[
                  wallX,
                  REPOSITORY_WALL_HEIGHT / 2,
                  openingMaxZ + rearSectionDepth / 2,
                ]}
                material={materials.makeRepositoryWoodMaterial(
                  rearSectionDepth,
                  REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
                  openingMaxZ,
                  0,
                )}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, rearSectionDepth]}
                />
              </mesh>
            )}

            <mesh
              position={[
                wallX,
                REPOSITORY_DOOR_OPENING_HEIGHT +
                  (REPOSITORY_WALL_TOP -
                    REPOSITORY_DOOR_OPENING_HEIGHT) /
                    2,
                openingCenterZ,
              ]}
              material={materials.makeRepositoryWoodMaterial(
                REPOSITORY_DOOR_OPENING_WIDTH,
                REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT,
                openingMinZ,
                REPOSITORY_DOOR_OPENING_HEIGHT,
              )}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[
                  0.18,
                  REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT,
                  REPOSITORY_DOOR_OPENING_WIDTH,
                ]}
              />
            </mesh>
          </group>
        );
      })}

      <mesh
        position={[0, REPOSITORY_WALL_HEIGHT / 2, REPOSITORY_BACK_Z + 0.09]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_WIDTH, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

      <mesh
        position={[0, ROOM_HEIGHT + 0.04, REPOSITORY_CENTER_Z]}
        material={materials.ceiling}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_WIDTH, 0.08, REPOSITORY_DEPTH]}
        />
      </mesh>

      <mesh
        position={[0, 0.01, REPOSITORY_BACK_Z - 0.12]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[REPOSITORY_WIDTH - 0.3, 0.03, 0.24]} />
      </mesh>
    </group>
  );
}

const SIMPLIFIED_REPOSITORY_MATERIAL_CACHE = new WeakMap<
  THREE.Material,
  THREE.Material
>();

function simplifyRepositoryMaterial(material: THREE.Material): THREE.Material {
  const cached = SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.get(material);
  if (cached) return cached;

  const simplified = material.clone();
  const physical = simplified as THREE.MeshPhysicalMaterial;

  if (physical.isMeshPhysicalMaterial) {
    physical.clearcoat = 0;
    physical.clearcoatMap = null;
    physical.clearcoatNormalMap = null;
    physical.clearcoatRoughnessMap = null;

    physical.sheen = 0;
    physical.sheenColorMap = null;
    physical.sheenRoughnessMap = null;

    physical.iridescence = 0;
    physical.iridescenceMap = null;
    physical.iridescenceThicknessMap = null;

    physical.transmission = 0;
    physical.transmissionMap = null;
    physical.thickness = 0;
    physical.thicknessMap = null;

    physical.anisotropy = 0;
    physical.anisotropyMap = null;

    physical.specularIntensityMap = null;
    physical.specularColorMap = null;

    physical.metalness = 0;
    physical.metalnessMap = null;

    physical.emissiveMap = null;
    physical.emissiveIntensity = 0;
  }

  SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.set(material, simplified);
  return simplified;
}

function simplifyRepositoryMeshMaterials(
  material: THREE.Material | THREE.Material[],
): THREE.Material | THREE.Material[] {
  return Array.isArray(material)
    ? material.map(simplifyRepositoryMaterial)
    : simplifyRepositoryMaterial(material);
}

const REPOSITORY_DOOR_TEMPLATE_CACHE = new Map<string, THREE.Group>();

function getRepositoryDoorTemplate(
  scene: THREE.Group,
  path: string,
  targetHeight: number,
): THREE.Group {
  const cacheKey = `${path}:${targetHeight}`;
  const existing = REPOSITORY_DOOR_TEMPLATE_CACHE.get(cacheKey);
  if (existing) return existing;

  const template = scene.clone(true);
  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.material = simplifyRepositoryMeshMaterials(child.material);
  });

  const bounds = new THREE.Box3().setFromObject(template);
  const size = new THREE.Vector3();
  bounds.getSize(size);

  if (size.y > 0.0001) {
    template.scale.setScalar(targetHeight / size.y);
  }

  REPOSITORY_DOOR_TEMPLATE_CACHE.set(cacheKey, template);
  return template;
}

function RepositoryDoorAsset({
  path,
  position,
  targetHeight,
  rotation,
  userData,
  children,
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation: [number, number, number];
  userData?: Record<string, unknown>;
  children?: React.ReactNode;
}) {
  const { scene } = useGLTF(path);
  const object = useMemo(() => {
    const template = getRepositoryDoorTemplate(scene, path, targetHeight);
    return template.clone(true);
  }, [scene, path, targetHeight]);

  return (
    <group position={position} rotation={rotation} userData={userData}>
      <primitive object={object} />
      {children}
    </group>
  );
}

function RepositoryEastDoubleDoorAsset({
  corridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
}) {
  const { scene } = useGLTF("/objects/repository/classic_wooden_double_door_-_4096px2.glb");
  const leftDoorRef = useRef<THREE.Object3D | null>(null);
  const rightDoorRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = simplifyRepositoryMeshMaterials(child.material);
      }
    });

    const bounds = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const targetHeight = REPOSITORY_DOOR_TARGET_HEIGHT;
    const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
    cloned.scale.setScalar(scale);

    return cloned;
  }, [scene]);

  useEffect(() => {
    leftDoorRef.current = object.getObjectByName("EntranceDoorLeft") ?? null;
    rightDoorRef.current = object.getObjectByName("EntranceDoorRight") ?? null;
    return () => {
      leftDoorRef.current = null;
      rightDoorRef.current = null;
    };
  }, [object]);

  useFrame((_, delta) => {
    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;
    if (!leftDoor || !rightDoor) return;

    const blend = 1 - Math.exp(-3.5 * delta);
    const targetLeft = corridorDoorOpen ? -Math.PI * 0.48 : 0;
    const targetRight = corridorDoorOpen ? Math.PI * 0.48 : 0;

    leftDoor.rotation.z = THREE.MathUtils.lerp(leftDoor.rotation.z, targetLeft, blend);
    rightDoor.rotation.z = THREE.MathUtils.lerp(rightDoor.rotation.z, targetRight, blend);
  });

  return (
    <group
      position={[
        REPOSITORY_WIDTH / 2 - 0.06,
        ROOM_FLOOR_Y,
        REPOSITORY_CENTER_Z + 0.2,
      ]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      <primitive object={object} />
      <mesh
        position={[0, REPOSITORY_DOOR_TARGET_HEIGHT / 2, 0]}
        userData={{ interactable: "repository-corridor-door" }}
      >
        <boxGeometry args={[0.3, REPOSITORY_DOOR_TARGET_HEIGHT, REPOSITORY_DOOR_OPENING_WIDTH]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function RepositorySideDoors({
  corridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
} = {}) {
  return (
    <group>
      {/* West Door (Remains unchanged and static as mandated) */}
      <RepositoryDoorAsset
        path="/objects/repository/classic_wooden_double_door_-_4096px2.glb"
        position={[
          -REPOSITORY_WIDTH / 2 + 0.06,
          ROOM_FLOOR_Y,
          REPOSITORY_CENTER_Z - 0.2,
        ]}
        targetHeight={REPOSITORY_DOOR_TARGET_HEIGHT}
        rotation={[0, Math.PI / 2, 0]}
      />
      {/* East Door (Connecting threshold into Corridor Network with functional swing) */}
      <RepositoryEastDoubleDoorAsset corridorDoorOpen={corridorDoorOpen} />
    </group>
  );
}

function applyArchiveUvTransform(
  material: THREE.MeshStandardMaterial,
  scaleX: number,
  scaleY: number,
  offsetX = 0,
  offsetY = 0,
  programKey = "archive-uv-transform-v1",
) {
  const previousOnBeforeCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    shader.uniforms.archiveUvTransform = {
      value: new THREE.Vector4(scaleX, scaleY, offsetX, offsetY),
    };

    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `uniform vec4 archiveUvTransform;\n\nvoid main() {`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>

      #ifdef USE_MAP
        vMapUv = vMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_ALPHAMAP
        vAlphaMapUv = vAlphaMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_AOMAP
        vAoMapUv = vAoMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_BUMPMAP
        vBumpMapUv = vBumpMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_NORMALMAP
        vNormalMapUv = vNormalMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = vRoughnessMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_METALNESSMAP
        vMetalnessMapUv = vMetalnessMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif

      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv = vEmissiveMapUv * archiveUvTransform.xy + archiveUvTransform.zw;
      #endif
      `,
    );

    previousOnBeforeCompile(shader, renderer);
  };

  material.customProgramCacheKey = () => programKey;
  return material;
}



/* ============================================================
   ARCHIVE / REPOSITORY FLOOR WEAR
   Subtle accumulated grime and traffic history. This is deliberately
   much softer than the old broad gray stain treatment.
   ============================================================ */
function ArchiveFloorAgingOverlay({
  width,
  backZ,
  frontZ,
  centerZ,
  opacityMultiplier = 0.15,
}: {
  width: number;
  backZ: number;
  frontZ: number;
  centerZ: number;
  opacityMultiplier?: number;
}) {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      uniforms: {
        uRoomWidth: { value: width },
        uBackZ: { value: backZ },
        uFrontZ: { value: frontZ },
        uOpacityMultiplier: { value: opacityMultiplier },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorldPosition = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform float uRoomWidth;
        uniform float uBackZ;
        uniform float uFrontZ;
        uniform float uOpacityMultiplier;
        varying vec3 vWorldPosition;

        float hash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.19);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec2 p = vWorldPosition.xz;
          float halfWidth = uRoomWidth * 0.5;

          float edgeDistance = min(
            min(abs(p.x + halfWidth), abs(p.x - halfWidth)),
            min(abs(p.y - uBackZ), abs(p.y - uFrontZ))
          );

          float edgeGrime = 1.0 - smoothstep(0.10, 0.82, edgeDistance);
          edgeGrime *= mix(
            0.45,
            0.85,
            smoothstep(0.25, 0.78, noise(p * 2.0 + 13.7))
          );

          float broad = noise(p * 0.46 + 8.2);
          float medium = noise(p * 1.35 + 27.4);

          // Broad, low-contrast accumulated age, not isolated blobs.
          float broadWear = smoothstep(0.42, 0.72, broad) * 0.34;
          float mediumWear = smoothstep(0.54, 0.78, medium) * 0.18;

          // A broken central walking route is slightly cleaner.
          float trafficAcross = 1.0 - smoothstep(0.30, 1.10, abs(p.x - 0.15));
          float trafficAlong =
            smoothstep(uBackZ + 0.45, uBackZ + 1.20, p.y) *
            (1.0 - smoothstep(uFrontZ - 1.90, uFrontZ - 0.55, p.y));
          float trafficBreakup = mix(0.45, 0.90, noise(p * 1.15 + 61.0));
          float traffic = trafficAcross * trafficAlong * trafficBreakup;

          float grime = edgeGrime * 0.26 + broadWear + mediumWear;
          grime *= 1.0 - traffic * 0.26;

          // Warm brown/umber keeps the overlay in the wood's palette.
          vec3 grimeColor = vec3(0.075, 0.052, 0.035);
          float alpha = clamp(grime * uOpacityMultiplier, 0.0, 0.22);

          if (alpha < 0.006) discard;
          gl_FragColor = vec4(grimeColor, alpha);
        }
      `,
    });
  }, [width, backZ, frontZ, opacityMultiplier]);

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  return (
    <mesh
      position={[0, 0.012, centerZ]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={20}
      material={material}
    >
      <planeGeometry args={[width - 0.025, frontZ - backZ - 0.025]} />
    </mesh>
  );
}

function ArchivalCeilingSpotLight({
  position,
  targetPosition,
  intensity,
  distance,
  angle,
  penumbra,
  color,
  corridorDoorOpen,
  deskLampOn,
  cookieTexture,
  castShadow = false,
}: {
  position: [number, number, number] | readonly [number, number, number];
  targetPosition: [number, number, number] | readonly [number, number, number];
  intensity: number;
  distance: number;
  angle: number;
  penumbra: number;
  color: string;
  corridorDoorOpen?: boolean;
  deskLampOn?: boolean;
  cookieTexture?: THREE.CanvasTexture | null;
  castShadow?: boolean;
}) {
  const spotRef = useRef<THREE.SpotLight>(null);

  useEffect(() => {
    if (!castShadow) return;
    // Static shadow optimization: Render initial shadows then disable per-frame re-rendering
    const timer = setTimeout(() => {
      if (spotRef.current) {
        spotRef.current.shadow.autoUpdate = false;
        spotRef.current.shadow.needsUpdate = true;
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [castShadow]);

  useEffect(() => {
    if (!castShadow) return;
    // Invalidate static shadow map on dynamic events (doors)
    if (spotRef.current) {
      spotRef.current.shadow.needsUpdate = true;
    }
  }, [corridorDoorOpen, castShadow]);

  return (
    <spotLight
      ref={spotRef}
      map={cookieTexture ?? undefined}
      position={position}
      target-position={targetPosition}
      intensity={intensity}
      distance={distance}
      angle={angle}
      penumbra={penumbra}
      decay={2}
      color={color}
      castShadow={castShadow}
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-bias={-0.00005}
      shadow-normalBias={0.022}
      shadow-camera-near={0.1}
      shadow-camera-far={distance}
    />
  );
}

/* ============================================================
   DRYING WET FOOTPRINT DECALS (DOORWAY THRESHOLD REALISM)
   - Staggered entry footsteps passing from corridor into Carrel 7-B
   - Dynamic roughness evaporation: lerps 0.18 (wet) to 0.75 (dry) over 12s
   - Zero runtime heap allocation: single shared material & static geometry
   ============================================================ */
function DryingWetFootprintDecals() {
  const footprintTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, 128, 256);

    // Front ball/sole of shoe
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.beginPath();
    ctx.ellipse(64, 75, 42, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    // Heel
    ctx.beginPath();
    ctx.ellipse(64, 195, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, []);

  const footprintMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: 0x060504,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.20,
      alphaMap: footprintTexture ?? undefined,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }, [footprintTexture]);

  useFrame(({ clock }) => {
    const cycle = clock.elapsedTime % 14.0;
    const drying = Math.min(1.0, cycle / 12.0);
    footprintMaterial.roughness = THREE.MathUtils.lerp(0.18, 0.75, drying);
    footprintMaterial.opacity = THREE.MathUtils.lerp(0.48, 0.06, drying);
    footprintMaterial.clearcoat = THREE.MathUtils.lerp(0.65, 0.05, drying);
  });

  useEffect(() => {
    return () => {
      footprintMaterial.dispose();
      footprintTexture?.dispose();
    };
  }, [footprintMaterial, footprintTexture]);

  const footprints = useMemo(
    () => [
      { x: -0.11, z: FRONT_WALL_Z + 0.40, rot: 0.05 },
      { x: 0.10, z: FRONT_WALL_Z + 0.15, rot: -0.04 },
      { x: -0.09, z: FRONT_WALL_Z - 0.12, rot: 0.03 },
      { x: 0.08, z: FRONT_WALL_Z - 0.38, rot: -0.05 },
      { x: -0.07, z: FRONT_WALL_Z - 0.65, rot: 0.02 },
    ],
    [],
  );

  return (
    <group position={[DOOR_OPENING_CENTER_X, 0.014, 0]}>
      {footprints.map((fp, i) => (
        <mesh
          key={i}
          position={[fp.x, 0, fp.z]}
          rotation={[-Math.PI / 2, 0, fp.rot]}
          material={footprintMaterial}
          renderOrder={22}
        >
          <planeGeometry args={[0.13, 0.29]} />
        </mesh>
      ))}
    </group>
  );
}

function RoomArchitecture({
  deskLampOn: _deskLampOn = true,
  storageDrawerOpen,
  caseRetrieved,
  doorOpen,
  corridorDoorOpen = true,
}: {
  deskLampOn?: boolean;
  storageDrawerOpen: boolean;
  caseRetrieved: boolean;
  doorOpen: boolean;
  corridorDoorOpen?: boolean;
}) {
  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);
  const doorOpeningWidth = DOOR_OPENING_WIDTH;

  useFrame(({ clock }, delta) => {
    archivePaperDraftUniforms.uTime.value = clock.elapsedTime;
    const targetDraft = (doorOpen ? 0.75 : 0.0) + (corridorDoorOpen ? 0.35 : 0.0);
    archivePaperDraftUniforms.uDraftIntensity.value = THREE.MathUtils.damp(
      archivePaperDraftUniforms.uDraftIntensity.value,
      targetDraft,
      3.5,
      delta,
    );
  });

  const floorMaterial = useMemo(() => {
    const repeatX = ROOM_DEPTH / 1.75;
    const repeatY = ROOM_WIDTH / 1.75;

    const diffuse = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const normal = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const arm = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );

    const material = new THREE.MeshPhysicalMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.50,
      clearcoatRoughness: 0.16,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vArchiveFloorWorldPosition;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vArchiveFloorWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vArchiveFloorWorldPosition;

float archiveFloorHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float archiveFloorNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = archiveFloorHash(i);
  float b = archiveFloorHash(i + vec2(1.0, 0.0));
  float c = archiveFloorHash(i + vec2(0.0, 1.0));
  float d = archiveFloorHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 floorXZ = vArchiveFloorWorldPosition.xz;
float broadFloorAge = archiveFloorNoise(floorXZ * 0.24);
float mediumFloorAge = archiveFloorNoise(floorXZ * 0.82 + 17.0);
float fineFloorAge = archiveFloorNoise(floorXZ * 4.5 + 39.0);

float trafficWear = 1.0 - smoothstep(0.55, 0.92, broadFloorAge);
float agePatch = smoothstep(0.58, 0.84, archiveFloorNoise(floorXZ * 0.48 + 71.0));
float edgeGrime = max(
  1.0 - smoothstep(0.18, 1.05, abs(floorXZ.x - ${(-ROOM_WIDTH / 2).toFixed(2)})),
  1.0 - smoothstep(0.18, 1.05, abs(floorXZ.x - ${(ROOM_WIDTH / 2).toFixed(2)}))
);
edgeGrime = max(edgeGrime,
  max(
    1.0 - smoothstep(0.18, 1.05, abs(floorXZ.y - ${BACK_WALL_Z.toFixed(2)})),
    1.0 - smoothstep(0.18, 1.05, abs(floorXZ.y - ${FRONT_WALL_Z.toFixed(2)}))
  )
);

vec3 agedFloor = diffuseColor.rgb;
agedFloor *= 1.0 - trafficWear * 0.20;
agedFloor *= 1.0 - agePatch * 0.10;
agedFloor *= 1.0 - edgeGrime * 0.24;
agedFloor = mix(
  agedFloor,
  agedFloor * vec3(0.72, 0.68, 0.60),
  agePatch * 0.18
);
agedFloor *= 0.94 + mediumFloorAge * 0.10;
agedFloor *= 1.0 - smoothstep(0.76, 0.94, fineFloorAge) * 0.045;

diffuseColor.rgb = agedFloor;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.035 * agePatch +
  0.07 * edgeGrime +
  0.035 * fineFloorAge,
  0.0,
  1.0
);`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "material.roughness += geometryRoughness;",
        `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
        vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
        float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
        geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
        #endif
        material.roughness += geometryRoughness;`
      );
    };
    material.customProgramCacheKey = () => "archive-main-floor-aged-v4-spec-aa";

    return material;
  }, []);

  const wallMaterials = useMemo(() => {
    const diffuseSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Color.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );
    const normalSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_NormalGL.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );
    const roughnessSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Roughness.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );

    const tileSize = 1.1;

    const makeMaterial = (width: number, height: number) => {
      const repeatX = Math.max(1, width / tileSize);
      const repeatY = Math.max(1, height / tileSize);

      const material = new THREE.MeshStandardMaterial({
        map: diffuseSource,
        normalMap: normalSource,
        roughnessMap: roughnessSource,
        color: "#e6dac5",
        roughness: 0.9,
        metalness: 0,
        normalScale: new THREE.Vector2(0.32, 0.32),
      });

      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          "void main() {",
          `
          varying vec3 vAgedPlasterWorldPosition;
          void main() {
          `,
        );

        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          vAgedPlasterWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          varying vec3 vAgedPlasterWorldPosition;

          float agedHash(vec3 p) {
            p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }

          float agedNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);

            float n000 = agedHash(i);
            float n100 = agedHash(i + vec3(1.0, 0.0, 0.0));
            float n010 = agedHash(i + vec3(0.0, 1.0, 0.0));
            float n110 = agedHash(i + vec3(1.0, 1.0, 0.0));
            float n001 = agedHash(i + vec3(0.0, 0.0, 1.0));
            float n101 = agedHash(i + vec3(1.0, 0.0, 1.0));
            float n011 = agedHash(i + vec3(0.0, 1.0, 1.0));
            float n111 = agedHash(i + vec3(1.0, 1.0, 1.0));

            float nx00 = mix(n000, n100, f.x);
            float nx10 = mix(n010, n110, f.x);
            float nx01 = mix(n001, n101, f.x);
            float nx11 = mix(n011, n111, f.x);
            float nxy0 = mix(nx00, nx10, f.y);
            float nxy1 = mix(nx01, nx11, f.y);

            return mix(nxy0, nxy1, f.z);
          }

          void main() {
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          #include <map_fragment>

          vec3 agePosition = vAgedPlasterWorldPosition;

          float broadMottle = agedNoise(agePosition * 0.42);
          float mediumMottle = agedNoise(
            agePosition * vec3(1.25, 0.58, 1.25) + 19.3
          );

          float verticalFlow = agedNoise(
            agePosition * vec3(0.55, 2.8, 0.55) + 41.7
          );

          float darkBloom = smoothstep(
            0.54,
            0.82,
            agedNoise(agePosition * 0.78 + 63.1)
          );

          float lowerWear =
            1.0 - smoothstep(0.10, 0.85, agePosition.y);

          float ceilingAge =
            smoothstep(2.65, 3.48, agePosition.y);

          float wallSideVariation =
            agedNoise(vec3(agePosition.x * 0.22, agePosition.y * 1.7, agePosition.z * 0.22) + 91.0);

          float ageFactor =
            0.88
            + (broadMottle - 0.5) * 0.42
            + (mediumMottle - 0.5) * 0.24
            - darkBloom * 0.16
            - lowerWear * 0.07
            - ceilingAge * 0.04
            + (verticalFlow - 0.5) * 0.22
            + (wallSideVariation - 0.5) * 0.12;

          vec3 agedTint = vec3(0.92, 0.88, 0.79);

          diffuseColor.rgb *= agedTint;
          diffuseColor.rgb *= clamp(ageFactor, 0.40, 1.12);

          float runoff =
            smoothstep(0.58, 0.80, verticalFlow) *
            smoothstep(0.12, 0.82, agePosition.y);

          diffuseColor.rgb *= 1.0 - runoff * 0.22;

          float visibleAge =
            smoothstep(0.52, 0.78, broadMottle) *
            (0.35 + 0.65 * mediumMottle);

          diffuseColor.rgb = mix(
            diffuseColor.rgb,
            diffuseColor.rgb * vec3(0.76, 0.72, 0.65),
            visibleAge * 0.12
          );
          `,
        );
      };

      return applyArchiveUvTransform(material, repeatX, repeatY);
    };

    const sideWallHeight = ROOM_HEIGHT;
    const sideWallDepth = ROOM_DEPTH;
    const rearSideWidth =
      WINDOW_CENTER_X - WINDOW_WIDTH / 2 + ROOM_WIDTH / 2;
    const rearRightWidth =
      ROOM_WIDTH / 2 - WINDOW_CENTER_X - WINDOW_WIDTH / 2;
    const rearTopHeight =
      ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_HEIGHT / 2);
    const rearBottomHeight = WINDOW_CENTER_Y - WINDOW_HEIGHT / 2;
    const frontSideWidth = (ROOM_WIDTH - doorOpeningWidth) / 2;
    const frontHeaderHeight = ROOM_HEIGHT - DOOR_OPENING_HEIGHT;

    return {
      backLeft: makeMaterial(rearSideWidth, ROOM_HEIGHT),
      backRight: makeMaterial(rearRightWidth, ROOM_HEIGHT),
      backTop: makeMaterial(WINDOW_WIDTH, rearTopHeight),
      backBottom: makeMaterial(WINDOW_WIDTH, rearBottomHeight),
      side: makeMaterial(sideWallDepth, sideWallHeight),
      frontLeft: makeMaterial(frontSideWidth, ROOM_HEIGHT),
      frontRight: makeMaterial(frontSideWidth, ROOM_HEIGHT),
      frontHeader: makeMaterial(doorOpeningWidth, frontHeaderHeight),
    };
  }, [doorOpeningWidth]);

  const ceilingWoodMaterial = useMemo(() => {
    const tileSize = 1.35;
    const repeatX = ROOM_WIDTH / tileSize;
    const repeatY = ROOM_DEPTH / tileSize;

    const diffuse = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );
    const normal = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );
    const arm = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );

    const material = new THREE.MeshStandardMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.84,
      metalness: 0,
      normalScale: new THREE.Vector2(0.30, 0.30),
    });

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        `
        varying vec3 vArchiveCeilingWorldPosition;
        void main() {
        `,
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vArchiveCeilingWorldPosition =
          (modelMatrix * vec4(transformed, 1.0)).xyz;
        `,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "void main() {",
        `
        varying vec3 vArchiveCeilingWorldPosition;

        float ceilingHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.17, 0.31, 0.47));
          p *= 19.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float ceilingNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);

          float a = ceilingHash(i);
          float b = ceilingHash(i + vec3(1.0, 0.0, 0.0));
          float c = ceilingHash(i + vec3(0.0, 0.0, 1.0));
          float d = ceilingHash(i + vec3(1.0, 0.0, 1.0));

          float x0 = mix(a, b, f.x);
          float x1 = mix(c, d, f.x);

          return mix(x0, x1, f.z);
        }

        void main() {
        `,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>

        vec3 ceilingXZ = vArchiveCeilingWorldPosition;

        float broadAge = ceilingNoise(ceilingXZ * 0.52);
        float mediumAge = ceilingNoise(
          ceilingXZ * vec3(1.35, 1.0, 1.35) + 17.4
        );

        float fineAge = ceilingNoise(
          ceilingXZ * 4.2 + 51.8
        );

        float ceilingStain = smoothstep(
          0.52,
          0.82,
          ceilingNoise(ceilingXZ * 0.88 + 33.6)
        );

        float beamStain =
          smoothstep(0.58, 0.90, ceilingNoise(
            vec3(ceilingXZ.x * 0.30, 0.0, ceilingXZ.z * 1.15) + 74.0
          ));

        float rearPerimeter =
          1.0 - smoothstep(0.10, 0.95, abs(ceilingXZ.z - ${BACK_WALL_Z.toFixed(2)}));

        float frontPerimeter =
          1.0 - smoothstep(0.10, 0.95, abs(ceilingXZ.z - ${FRONT_WALL_Z.toFixed(2)}));

        float leftPerimeter =
          1.0 - smoothstep(0.10, 0.72, abs(ceilingXZ.x + ${(
            ROOM_WIDTH / 2
          ).toFixed(2)}));

        float rightPerimeter =
          1.0 - smoothstep(0.10, 0.72, abs(ceilingXZ.x - ${(
            ROOM_WIDTH / 2
          ).toFixed(2)}));

        float perimeterGrime = max(
          max(rearPerimeter, frontPerimeter),
          max(leftPerimeter, rightPerimeter)
        );

        float ageFactor =
          0.84
          + (broadAge - 0.5) * 0.42
          + (mediumAge - 0.5) * 0.24
          - ceilingStain * 0.30
          - beamStain * 0.16
          - perimeterGrime * 0.28
          + (fineAge - 0.5) * 0.08;

        vec3 oldWoodTint = vec3(0.80, 0.74, 0.61);

        diffuseColor.rgb *= oldWoodTint;
        diffuseColor.rgb *= clamp(ageFactor, 0.42, 1.0);

        float grimeMask =
          smoothstep(0.48, 0.82, ceilingStain) *
          smoothstep(0.35, 0.85, broadAge);

        diffuseColor.rgb = mix(
          diffuseColor.rgb,
          diffuseColor.rgb * vec3(0.50, 0.45, 0.36),
          grimeMask * 0.52
        );
        `,
      );
    };

    return material;
  }, []);


  const paper = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c1b69b",
        roughness: 0.96,
        metalness: 0,
      }),
    [],
  );

  return (
    <>
      <mesh
        position={[0, -0.08, ROOM_CENTER_Z]}
        material={floorMaterial}
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.16, ROOM_DEPTH]} />
      </mesh>

      <ArchiveFloorAgingOverlay
        width={ROOM_WIDTH}
        backZ={BACK_WALL_Z}
        frontZ={FRONT_WALL_Z}
        centerZ={ROOM_CENTER_Z}
        opacityMultiplier={0.12}
      />

      {/* Modern facility maintenance realism: drying wet footprint decals at doorway threshold */}
      <DryingWetFootprintDecals />


      <mesh
        position={[
          -(ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - WINDOW_INNER_WIDTH) / 2,
            ROOM_HEIGHT,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          (ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - WINDOW_INNER_WIDTH) / 2,
            ROOM_HEIGHT,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0,
          WINDOW_CENTER_Y +
            WINDOW_INNER_HEIGHT / 2 +
            (ROOM_HEIGHT -
              WINDOW_CENTER_Y -
              WINDOW_INNER_HEIGHT / 2) /
              2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_INNER_HEIGHT / 2),
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0,
          (WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2) / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[-SIDE_WALL_X + 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH]} />
      </mesh>

      <mesh
        position={[SIDE_WALL_X - 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH]} />
      </mesh>

      <mesh
        position={[0, ROOM_HEIGHT + 0.04, ROOM_CENTER_Z]}
        material={ceilingWoodMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.08, ROOM_DEPTH]} />
      </mesh>

      <WindowExteriorBlackSurround />
      <WindowBackdrop />
      <WindowExteriorBottomFog />
      <WindowExteriorMovement />
      <WindowAsset />

      <mesh
        position={[
          -(ROOM_WIDTH + doorOpeningWidth) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[(ROOM_WIDTH - doorOpeningWidth) / 2, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          (ROOM_WIDTH + doorOpeningWidth) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontRight}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[(ROOM_WIDTH - doorOpeningWidth) / 2, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          DOOR_OPENING_CENTER_X,
          DOOR_OPENING_HEIGHT + (REPOSITORY_WALL_TOP - DOOR_OPENING_HEIGHT) / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontHeader}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            doorOpeningWidth,
            REPOSITORY_WALL_TOP - DOOR_OPENING_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      {/*
        Hidden repository-side baffle behind the divider wall. The visible room-side
        wall face stays exactly where it is. This secondary opaque wall layer overlaps
        the floor, ceiling, and both side walls, so the high-intensity repository
        practical cannot shine through hairline raster/geometry joins. The doorway
        remains open; only the side panels and header are backed.
      */}
      <group name="repository-divider-light-baffle">
        <mesh
          position={[
            -(ROOM_WIDTH + doorOpeningWidth) / 4 - 0.06,
            ROOM_HEIGHT / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontLeft}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              (ROOM_WIDTH - doorOpeningWidth) / 2 + 0.12,
              ROOM_HEIGHT + 0.20,
              0.14,
            ]}
          />
        </mesh>
        <mesh
          position={[
            (ROOM_WIDTH + doorOpeningWidth) / 4 + 0.06,
            ROOM_HEIGHT / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontRight}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              (ROOM_WIDTH - doorOpeningWidth) / 2 + 0.12,
              ROOM_HEIGHT + 0.20,
              0.14,
            ]}
          />
        </mesh>
        <mesh
          position={[
            DOOR_OPENING_CENTER_X,
            DOOR_OPENING_HEIGHT +
              (ROOM_HEIGHT + 0.20 - DOOR_OPENING_HEIGHT) / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontHeader}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              doorOpeningWidth + 0.12,
              ROOM_HEIGHT + 0.20 - DOOR_OPENING_HEIGHT,
              0.14,
            ]}
          />
        </mesh>
      </group>

      <BookshelfAsset />
      <CorniceAsset />
      <CeilingLightAsset />
      <RearDoorAsset doorOpen={doorOpen} />

      <RightStorageAsset
        drawerOpen={storageDrawerOpen}
        caseRetrieved={caseRetrieved}
      />

      <WallSconceAsset
        position={[2.45, 1.55, -1.48]}
        rotation={[0, Math.PI, 0]}
        hasPracticalLight
      />

      <WallSconceAsset
        position={[-3.14, 1.55, -0.25]}
        rotation={[0, -Math.PI / 2, 0]}
        hasPracticalLight
      />

      <ArchiveSpeakerAsset />
      <DeskAsset />
      <CarrelPlaque />
      <group
        userData={{ interactable: "archive-chair-7b" }}
        name="carrel-7b-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-7b" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-7b" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* =====================================================
          DESK LAMP & VOLUMETRIC OPTICAL SHAFT
          ===================================================== */}
      <PersianRugAsset />
      <DeskLampAsset />
      <ContactShadowDecal
        position={[-1.05, 1.041, -0.62]}
        scale={[0.32, 0.32]}
        opacity={0.82}
      />

      {/* =====================================================
          DESK PROPS & GROUND CONTACT SHADOWS
          ===================================================== */}
      <DeskPropAsset
        path="/objects/archive/antique_leather_book_aged_low-poly.glb"
        position={[-0.95, 1.04, -0.25]}
        targetHeight={0.085}
        rotation={[0, 0.18, 0]}
      />
      <ContactShadowDecal
        position={[-0.95, 1.042, -0.25]}
        scale={[0.42, 0.32]}
        opacity={0.78}
      />

      <CornerCupboardAsset
        path="/objects/archive/corner_cupboard.glb"
        position={[-3.06, 0.02, 5.68]}
        targetHeight={2.25}
        rotation={[0, (3 * Math.PI) / 4, 0]}
      />

      <CurioCabinetAsset
        path="/objects/archive/victorian_cabinet.glb"
        position={[-3.0, 0.03, 3.6]}
        targetHeight={2.15}
        rotation={[0, Math.PI / 2, 0]}
      />
      {[1.78].map((y) => (
        <pointLight
          key={`curio-light-${y}`}
          position={[-3.0, y, 3.6]}
          intensity={0.35}
          distance={0.92}
          decay={2}
          color="#fae8b4"
          castShadow={false}
        />
      ))}

      <DeskPropAsset
        path="/objects/archive/ps1_investigation_board.glb"
        position={[-3.27, 1.37, 1.5]}
        targetHeight={1.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      <ComputerTerminalAsset
        position={[0.78, 1.01, -0.3]}
        targetHeight={0.48}
        rotation={[0, -0.2, 0]}
      />
      <ContactShadowDecal
        position={[0.78, 1.036, -0.3]}
        scale={[0.54, 0.44]}
        opacity={0.82}
      />

      <DeskPropAsset
        path="/objects/archive/inkwell_and_nibpen.glb"
        position={[-0.72, 1.02, -0.5]}
        targetHeight={0.2}
        rotation={[0, 0.18, 0]}
      />
      <ContactShadowDecal
        position={[-0.72, 1.038, -0.5]}
        scale={[0.26, 0.26]}
        opacity={0.72}
      />

      <WorkingMantelClock
        position={[0.0, 1.02, -0.62]}
        targetHeight={0.3}
        rotation={[0, -0.06, 0]}
      />
      <ContactShadowDecal
        position={[0.0, 1.036, -0.62]}
        scale={[0.46, 0.28]}
        opacity={0.75}
      />

      {/* Warm practical restored above the filing-cabinet run. */}
      <group position={[2.1, 2.22, 5.84]} rotation={[0, 0, 0]}>
        <ArchiveWallLampAsset
          path="/objects/archive/wall_lamp.glb"
          position={[0, 0, 0]}
          targetHeight={0.58}
          rotation={[0, 0, 0]}
        />
        <pointLight
          position={[0, -0.08, -0.10]}
          intensity={0.33}
          distance={2.45}
          decay={2}
          color="#f8e5b0"
          castShadow={false}
        />
      </group>

      {/* Instanced Document Storage Boxes on Cabinet Run (1 Draw Call instead of 3x) */}
      <InstancedDocumentStorageBoxes />

      <ArchiveDeskDressingAsset
        path="/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb"
        position={[-1.5, ROOM_FLOOR_Y, -0.62]}
        targetHeight={0.17}
        rotation={[0, 0.28, -0.045]}
      />
      <ContactShadowDecal
        position={[-1.5, ROOM_FLOOR_Y, -0.62]}
        scale={[0.55, 0.45]}
        opacity={0.5}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/old_books_props.glb"
        position={[2.78, 1.08, -1.45]}
        targetHeight={0.18}
        rotation={[0, -0.06, 0]}
      />

      <WorldMapWallAsset />

      <ArchiveDeskDressingAsset
        path="/objects/archive/stack_of_papers.glb"
        position={[2.2, 1.08, -1.32]}
        targetHeight={0.012}
        rotation={[0, -0.18, 0]}
      />

      {/* Matching wall-lamp fixture and local warm practical above the painting. */}
      <ArchiveWallLampLight
        position={[
          -1.85,
          1.67 + 1.05 + 0.28,
          FRONT_WALL_Z - 0.115,
        ]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/victorian_framed_painting_-_pbr_game_ready.glb"
        position={[-1.85, 1.67, FRONT_WALL_Z - 0.115]}
        targetHeight={1.05}
        rotation={[0, Math.PI, 0]}
      />

      {caseRetrieved && (
        <group name="case-01-dossier-assembly">
          <Case01FolderObject scale={0.5} />
          <mesh
            position={[-0.295, 0.92, -0.10]}
            rotation={[-0.025, 0.03, 0.015]}
            material={paper}
            receiveShadow
          >
            <boxGeometry args={[0.675, 0.009, 0.41]} />
          </mesh>
          <mesh
            position={[0.09, 0.925, -0.17]}
            rotation={[-0.02, -0.05, -0.025]}
            material={paper}
            receiveShadow
          >
            <boxGeometry args={[0.525, 0.0095, 0.24]} />
          </mesh>
        </group>
      )}

      {/* =====================================================
          FINAL ROOM LIGHTING
          Fixture-based lighting only.
          No global ambient or directional fill.
          ===================================================== */}

      <AnimatedDeskLampPractical />

      {/* Main archive ceiling practical with cached static shadow map */}
      <ArchivalCeilingSpotLight
        position={[0.0, ROOM_HEIGHT - 0.72, 0.65]}
        targetPosition={[0.0, 0.0, 0.65]}
        intensity={4.2}
        distance={7.0}
        angle={Math.PI / 3.4}
        penumbra={0.88}
        color="#fae8b4"
        corridorDoorOpen={corridorDoorOpen}
        cookieTexture={undefined}
        castShadow={false}
      />

      {/* Restrained warm bounce directly beneath the ceiling practical */}
      <pointLight
        position={[0.0, ROOM_HEIGHT - 0.76, 0.65]}
        intensity={1.2}
        distance={3.8}
        decay={2}
        color="#f6e1a6"
        castShadow={false}
      />

      {/* Dedicated Carrel 7-B desk illumination: fills the front apron, drawer pedestals,
          and turned legs so the desk structure is clearly visible and grounded under room light */}
      <pointLight
        position={[0.05, 1.25, 0.55]}
        intensity={1.8}
        distance={2.8}
        decay={2}
        color="#fae8b8"
        castShadow={false}
      />

      {/* Soft low floor bounce beneath the desk knee-well and pedestal sides */}
      <pointLight
        position={[0.05, 0.38, -0.28]}
        intensity={0.7}
        distance={1.8}
        decay={2}
        color="#e4c492"
        castShadow={false}
      />

      {/* Gentle warm fill light on Carrel 7-B bookshelf to reveal leather textures and gilt spines */}
      <pointLight
        position={[-1.75, 1.80, -0.65]}
        intensity={1.2}
        distance={2.8}
        decay={2}
        color="#fae7b8"
        castShadow={false}
      />

      {/* Local warm practical lift for the door-side half of the archive */}
      <pointLight
        position={[DOOR_OPENING_CENTER_X, 2.25, FRONT_WALL_Z - 1.55]}
        intensity={1.4}
        distance={3.4}
        decay={2}
        color="#fae7b6"
        castShadow={false}
      />


    </>
  );
}

function sanitizeScenePropMaterials(root: THREE.Object3D) {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        if (!m || m.userData?.stElmoSanitized) return;
        if (!m.userData) m.userData = {};
        m.userData.stElmoSanitized = true;
        optimizeArchivalMaterial(m);
      });
    }
  });
}

function ArchiveCanvasDisposer() {
  const { scene, gl, camera } = useThree();
  const frameCountRef = useRef(0);

  useFrame(() => {
    if (frameCountRef.current === 0) {
      frameCountRef.current = 1;
      sanitizeScenePropMaterials(scene);
    }
  });

  useEffect(() => {
    (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer = gl;
    (window as unknown as { __archiveScene?: THREE.Scene }).__archiveScene = scene;
    (window as unknown as { __archiveCamera?: THREE.Camera }).__archiveCamera = camera;

    sanitizeScenePropMaterials(scene);
    const timer = setTimeout(() => sanitizeScenePropMaterials(scene), 200);

    return () => {
      clearTimeout(timer);
      delete (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer;
      delete (window as unknown as { __archiveScene?: THREE.Scene }).__archiveScene;
      delete (window as unknown as { __archiveCamera?: THREE.Camera }).__archiveCamera;
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    return () => {
      if (useGameStore.getState().session.phase !== "archive") {
        clearArchiveBakeCache();
        deepDisposeScene(scene, gl, ARCHIVE_GLB_PATHS);
      }
    };
  }, [scene, gl]);

  return null;
}

const dustCameraPosScratch = new THREE.Vector3();
const audioListenerDirScratch = new THREE.Vector3();

/* ============================================================
   ARCHIVE ATMOSPHERE DUST PARTICLES (SINGLE DRAW-CALL GPU POINTS)
   ============================================================ */
// Retained for the optional dust pass; not currently mounted in the archive scene.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function ArchiveAtmosphereDust({
  deskLampOn,
  speedRef,
}: {
  deskLampOn: boolean;
  speedRef: { current: number };
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const count = 380;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      const a = (i + 0.5) / count;
      const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const r2 = (Math.sin(i * 78.233) * 19341.113) % 1;
      const r3 = (Math.sin(i * 39.425) * 9182.171) % 1;
      const r4 = (Math.sin(i * 17.719) * 5412.773) % 1;

      const u1 = r1 < 0 ? r1 + 1 : r1;
      const u2 = r2 < 0 ? r2 + 1 : r2;
      const u3 = r3 < 0 ? r3 + 1 : r3;
      const u4 = r4 < 0 ? r4 + 1 : r4;

      positions[i * 3 + 0] = -3.8 + u1 * 7.6;
      positions[i * 3 + 1] = 0.4 + u2 * 2.8;
      positions[i * 3 + 2] = -3.2 + u3 * 9.0;

      sizes[i] = THREE.MathUtils.lerp(0.06, 0.11, u3);
      phases[i] = a * Math.PI * 2.0;
      seeds[i] = u4;
      drifts[i] = THREE.MathUtils.lerp(0.04, 0.12, u2);
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    buffer.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    buffer.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    buffer.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
    return buffer;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uLampPos: { value: new THREE.Vector3(-1.05, 1.15, -0.62) },
          uLampOn: { value: 0.0 },
          uPlayerPos: { value: new THREE.Vector3(0, 1.7, 0) },
          uPlayerSpeed: { value: 0.0 },
        },
        vertexShader: `
          uniform float uTime;
          uniform vec3 uPlayerPos;
          uniform float uPlayerSpeed;
          attribute float aSize;
          attribute float aPhase;
          attribute float aSeed;
          attribute float aDrift;
          varying float vDustAlpha;
          varying vec3 vDustWorldPos;

          void main() {
            vec3 p = position;
            float t = uTime * aDrift;

            // Subtle air drift currents
            p.x += sin(t + aPhase * 1.6) * 0.14;
            p.y += sin(t * 0.65 + aPhase) * 0.08 - mod(uTime * 0.02 * aDrift, 2.8);
            p.z += cos(t * 0.8 + aPhase * 1.2) * 0.14;

            // Wrap bounds cleanly in archive interior
            if (p.x > 3.8) p.x = -3.8;
            if (p.x < -3.8) p.x = 3.8;
            if (p.y < 0.35) p.y = 3.2;
            if (p.y > 3.2) p.y = 0.35;
            if (p.z > 5.8) p.z = -3.2;
            if (p.z < -3.2) p.z = 5.8;

            // Player movement turbulence: lift settled particles near player when moving
            float distToPlayer = length(p.xz - uPlayerPos.xz);
            if (distToPlayer < 1.4 && uPlayerSpeed > 0.1) {
              float lift = (1.4 - distToPlayer) * 0.22 * min(1.0, uPlayerSpeed);
              p.y += lift * sin(t * 2.5 + aPhase);
            }

            vDustWorldPos = p;
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            float sizeScale = 110.0 / max(1.0, -mvPosition.z);
            gl_PointSize = clamp(aSize * sizeScale, 2.5, 7.5);
            vDustAlpha = 0.35 + 0.35 * aSeed;
          }
        `,
        fragmentShader: `
          uniform vec3 uLampPos;
          uniform float uLampOn;
          varying float vDustAlpha;
          varying vec3 vDustWorldPos;

          void main() {
            vec2 centered = gl_PointCoord - vec2(0.5);
            float dist2 = dot(centered, centered);
            float soft = 1.0 - smoothstep(0.04, 0.25, dist2);
            if (soft <= 0.01) discard;

            // Banker's lamp illumination cone
            vec3 toLamp = vDustWorldPos - uLampPos;
            float distToLamp = length(toLamp);
            float lampCone = dot(normalize(toLamp), vec3(0.0, -1.0, 0.0));
            float lampBoost = 0.0;
            if (uLampOn > 0.5 && distToLamp < 2.5 && lampCone > 0.15) {
              lampBoost = smoothstep(2.5, 0.2, distToLamp) * smoothstep(0.15, 0.65, lampCone) * 2.8;
            }

            // Warm archival rag & paper fiber fleck tone
            vec3 dustColor = mix(vec3(0.85, 0.80, 0.72), vec3(1.0, 0.94, 0.76), min(1.0, lampBoost * 0.6));
            float alpha = soft * vDustAlpha * (0.35 + lampBoost * 0.85);

            gl_FragColor = vec4(dustColor, alpha);
          }
        `,
        toneMapped: false,
      }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const points = pointsRef.current;
    if (!points) return;
    const mat = points.material;
    if (!(mat instanceof THREE.ShaderMaterial)) return;

    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uLampOn.value = deskLampOn ? 1.0 : 0.0;
    camera.getWorldPosition(dustCameraPosScratch);
    mat.uniforms.uPlayerPos.value.copy(dustCameraPosScratch);
    mat.uniforms.uPlayerSpeed.value = speedRef.current;
    points.frustumCulled = false;
  });

  return (
    <points ref={pointsRef} geometry={geometry} material={material} renderOrder={3} />
  );
}

/* ============================================================
   ARCHIVE UNIFIED SPATIAL AUDIO SYSTEM
   - Single AudioContext shared across room ambience, clock, lamp & footsteps
   - Listener 3D orientation tracking Three.js Camera
   - HRTF Spatial Panner for Antique Mantel Clock ([0.0, 1.04, -0.62])
   - HRTF Spatial Panner for Banker's Lamp electrical hum ([-1.05, 1.15, -0.62])
   ============================================================ */
function ArchiveAudioSystem({
  deskLampOn = true,
  speedRef,
}: {
  deskLampOn?: boolean;
  speedRef: { current: number };
}) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextClockTickRef = useRef<number>(0);
  const clockTickToggleRef = useRef<boolean>(false);
  const lampGainRef = useRef<GainNode | null>(null);

  // Footstep engine refs
  const lastStepTime = useRef(0);
  const nextStepInterval = useRef(720);
  const stepBuffersRef = useRef<AudioBuffer[]>([]);
  const stepFilterRef = useRef<BiquadFilterNode | null>(null);
  const stepGainRef = useRef<GainNode | null>(null);
  const stepIndexRef = useRef(0);
  const stairDelayRef = useRef<DelayNode | null>(null);

  const settlingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const AudioCtor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();
    audioCtxRef.current = ctx;

    // Room ambience audio elements
    const roomTone = new Audio("/audio/ambience/room-tone.mp3");
    roomTone.loop = true;
    roomTone.volume = 0.28;

    let unlocked = false;

    // 1. Spatial Panner for Antique Mantel Clock
    const clockPanner = ctx.createPanner();
    clockPanner.panningModel = "HRTF";
    clockPanner.distanceModel = "inverse";
    clockPanner.refDistance = 0.75;
    clockPanner.maxDistance = 6.0;
    clockPanner.rolloffFactor = 1.7;
    if (clockPanner.positionX) {
      clockPanner.positionX.setValueAtTime(0.0, ctx.currentTime);
      clockPanner.positionY.setValueAtTime(1.04, ctx.currentTime);
      clockPanner.positionZ.setValueAtTime(-0.62, ctx.currentTime);
    } else {
      (clockPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(0.0, 1.04, -0.62);
    }
    clockPanner.connect(ctx.destination);

    // 2. Spatial Panner for Banker's Lamp 60Hz/120Hz Hum
    const lampPanner = ctx.createPanner();
    lampPanner.panningModel = "HRTF";
    lampPanner.distanceModel = "inverse";
    lampPanner.refDistance = 0.65;
    lampPanner.maxDistance = 4.5;
    lampPanner.rolloffFactor = 2.0;
    if (lampPanner.positionX) {
      lampPanner.positionX.setValueAtTime(-1.05, ctx.currentTime);
      lampPanner.positionY.setValueAtTime(1.15, ctx.currentTime);
      lampPanner.positionZ.setValueAtTime(-0.62, ctx.currentTime);
    } else {
      (lampPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(-1.05, 1.15, -0.62);
    }

    const lampGain = ctx.createGain();
    lampGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    lampGainRef.current = lampGain;

    const osc60 = ctx.createOscillator();
    osc60.type = "sine";
    osc60.frequency.setValueAtTime(60, ctx.currentTime);

    const osc120 = ctx.createOscillator();
    osc120.type = "sine";
    osc120.frequency.setValueAtTime(120, ctx.currentTime);

    const lampOscGain = ctx.createGain();
    lampOscGain.gain.setValueAtTime(0.65, ctx.currentTime);

    const lampFilter = ctx.createBiquadFilter();
    lampFilter.type = "lowpass";
    lampFilter.frequency.setValueAtTime(240, ctx.currentTime);

    osc60.connect(lampFilter);
    osc120.connect(lampOscGain);
    lampOscGain.connect(lampFilter);
    lampFilter.connect(lampGain);
    lampGain.connect(lampPanner);
    lampPanner.connect(ctx.destination);

    osc60.start();
    osc120.start();

    // 3. Spatial Panner for Rain Window Wind Pressure ([0.0, 1.85, -1.55])
    const windowPanner = ctx.createPanner();
    windowPanner.panningModel = "HRTF";
    windowPanner.distanceModel = "inverse";
    windowPanner.refDistance = 0.9;
    windowPanner.maxDistance = 5.2;
    windowPanner.rolloffFactor = 1.8;
    if (windowPanner.positionX) {
      windowPanner.positionX.setValueAtTime(0.0, ctx.currentTime);
      windowPanner.positionY.setValueAtTime(1.85, ctx.currentTime);
      windowPanner.positionZ.setValueAtTime(-1.55, ctx.currentTime);
    } else {
      (windowPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(0.0, 1.85, -1.55);
    }

    const windowFilter = ctx.createBiquadFilter();
    windowFilter.type = "lowpass";
    windowFilter.frequency.setValueAtTime(260, ctx.currentTime);

    const windowGain = ctx.createGain();
    windowGain.gain.setValueAtTime(0.038, ctx.currentTime);

    // Doorway Acoustic Occlusion (Low-Pass Filter Transition):
    // Door Closed: Set filter cutoff to 380 Hz (heavy wood/masonry muffling)
    // Door Open: Sweep filter cutoff smoothly to 16,000 Hz over 180ms
    const acousticDoorFilter = ctx.createBiquadFilter();
    acousticDoorFilter.type = "lowpass";
    acousticDoorFilter.frequency.setValueAtTime(380, ctx.currentTime);
    acousticDoorFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const winBufLen = Math.floor(ctx.sampleRate * 2.0);
    const winBuf = ctx.createBuffer(1, winBufLen, ctx.sampleRate);
    const winData = winBuf.getChannelData(0);
    for (let i = 0; i < winBufLen; i++) {
      winData[i] = (Math.random() * 2 - 1) * 0.05;
    }
    const winNoise = ctx.createBufferSource();
    winNoise.buffer = winBuf;
    winNoise.loop = true;
    winNoise.connect(windowFilter);
    windowFilter.connect(windowGain);
    windowGain.connect(windowPanner);
    windowPanner.connect(acousticDoorFilter);
    acousticDoorFilter.connect(ctx.destination);
    winNoise.start();

    // 4. Footstep Graph
    const stepFilter = ctx.createBiquadFilter();
    stepFilter.type = "lowpass";
    stepFilter.frequency.value = 760;
    stepFilter.Q.value = 0.3;

    const stepGain = ctx.createGain();
    stepGain.gain.value = 0.0001;

    stepFilter.connect(stepGain);
    stepGain.connect(ctx.destination);

    stepFilterRef.current = stepFilter;
    stepGainRef.current = stepGain;

    // 5. Stairwell Slapback Delay Node (0.045s delay, 0.20 feedback, 900Hz lowpass)
    const stairDelay = ctx.createDelay();
    stairDelay.delayTime.setValueAtTime(0.045, ctx.currentTime);
    const stairFeedback = ctx.createGain();
    stairFeedback.gain.setValueAtTime(0.20, ctx.currentTime);
    const stairFilter = ctx.createBiquadFilter();
    stairFilter.type = "lowpass";
    stairFilter.frequency.setValueAtTime(900, ctx.currentTime);

    stairDelay.connect(stairFilter);
    stairFilter.connect(stairFeedback);
    stairFeedback.connect(stairDelay);
    stairFilter.connect(ctx.destination);
    stairDelayRef.current = stairDelay;

    // Synthesize footstep impulse buffers
    const bufferCount = 6;
    const duration = 0.17;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffers: AudioBuffer[] = [];
    for (let bufferIndex = 0; bufferIndex < bufferCount; bufferIndex += 1) {
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      const variation = 0.88 + Math.random() * 0.24;
      const bodyFreq = 95 + Math.random() * 30;
      const phase = Math.random() * Math.PI * 2;
      for (let i = 0; i < length; i += 1) {
        const time = i / ctx.sampleRate;
        const attack = Math.min(1, time / 0.012);
        const bodyDecay = Math.exp(-time * 25);
        const textureDecay = Math.exp(-time * 90);
        const softBody = Math.sin(2 * Math.PI * bodyFreq * time + phase) * bodyDecay * 0.34;
        const soleTexture = (Math.random() * 2 - 1) * textureDecay * 0.045;
        channel[i] = (softBody + soleTexture) * attack * variation;
      }
      buffers.push(buffer);
    }
    stepBuffersRef.current = buffers;

    // Periodic room settling creaks
    const scheduleSettling = () => {
      settlingTimerRef.current = window.setTimeout(() => {
        if (unlocked) {
          const source = new Audio("/audio/ambience/wood-creak.mp3");
          source.preload = "auto";
          source.volume = 0.035 + Math.random() * 0.02;
          source.playbackRate = 0.94 + Math.random() * 0.12;
          source.addEventListener("ended", () => source.remove(), { once: true });
          void source.play().catch(() => {});
        }
        scheduleSettling();
      }, 25000 + Math.random() * 40000);
    };

    const unlock = () => {
      if (unlocked) return;
      unlocked = true;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      void roomTone.play().catch(() => {});
      scheduleSettling();
    };

    void roomTone
      .play()
      .then(() => {
        unlocked = true;
        scheduleSettling();
      })
      .catch(() => {});

    // Interaction sound synthesis
    const playSwitchClick = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1420, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.024);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.025);
    };

    const playUVToggle = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.setValueAtTime(720, t + 0.035);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.085);
    };

    const playDrawerSlide = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const bufLen = Math.floor(ctx.sampleRate * 0.28);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const dat = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) dat[i] = (Math.random() * 2 - 1) * 0.05;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.setValueAtTime(320, t);
      filt.frequency.exponentialRampToValueAtTime(180, t + 0.26);
      filt.Q.value = 1.8;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.001, t);
      gn.gain.linearRampToValueAtTime(0.12, t + 0.04);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      noise.connect(filt);
      filt.connect(gn);
      gn.connect(ctx.destination);
      noise.start(t);
    };

    const playSpeakerRelay = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gn = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(820, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.018);
      gn.gain.setValueAtTime(0.12, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      osc.connect(gn);
      gn.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.02);
    };

    let isDoorOpen = false;
    const updateDoorAcoustics = (open: boolean) => {
      isDoorOpen = open;
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const targetFreq = open ? 16000 : 380;
      acousticDoorFilter.frequency.cancelScheduledValues(t);
      acousticDoorFilter.frequency.setValueAtTime(acousticDoorFilter.frequency.value, t);
      acousticDoorFilter.frequency.exponentialRampToValueAtTime(targetFreq, t + 0.180);
    };

    const handleDoor = () => {
      if (!unlocked) return;
      const source = new Audio("/audio/doors/door-creak.wav");
      source.preload = "auto";
      source.volume = 0.18 + Math.random() * 0.06;
      source.playbackRate = 0.96 + Math.random() * 0.08;
      source.addEventListener("ended", () => source.remove(), { once: true });
      void source.play().catch(() => {});
      updateDoorAcoustics(!isDoorOpen);
    };

    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleDoor);
    window.addEventListener("archive:enter-corridor", () => updateDoorAcoustics(true));
    window.addEventListener("archive:exit-corridor", () => updateDoorAcoustics(false));
    window.addEventListener("archive:toggle-lamp", playSwitchClick);
    window.addEventListener("archive:toggle-storage", playDrawerSlide);
    window.addEventListener("archive:activate-speaker", playSpeakerRelay);
    window.addEventListener("repository:toggle-uv", playUVToggle);

    // Save clock panner for scheduled ticks
    (ctx as unknown as { __clockPanner?: PannerNode }).__clockPanner = clockPanner;

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:enter-corridor", handleDoor);
      window.removeEventListener("archive:exit-corridor", handleDoor);
      window.removeEventListener("archive:toggle-lamp", playSwitchClick);
      window.removeEventListener("archive:toggle-storage", playDrawerSlide);
      window.removeEventListener("archive:activate-speaker", playSpeakerRelay);
      window.removeEventListener("repository:toggle-uv", playUVToggle);
      if (settlingTimerRef.current !== null) {
        window.clearTimeout(settlingTimerRef.current);
      }
      try {
        winNoise.stop();
      } catch {}
      try {
        roomTone.pause();
        roomTone.currentTime = 0;
        roomTone.removeAttribute("src");
        roomTone.src = "";
        roomTone.load();
      } catch {}
      try {
        osc60.stop();
        osc120.stop();
      } catch {}
      void ctx.close().catch(() => {});
      audioCtxRef.current = null;
      lampGainRef.current = null;
      stepFilterRef.current = null;
      stepGainRef.current = null;
      stairDelayRef.current = null;
    };
  }, []);

  // Update Banker's Lamp hum volume
  useEffect(() => {
    let lampIsOn = deskLampOn;
    const updateHum = (on: boolean) => {
      lampIsOn = on;
      const ctx = audioCtxRef.current;
      const lampGain = lampGainRef.current;
      if (!ctx || !lampGain) return;
      const target = lampIsOn ? 0.024 : 0.00001;
      lampGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    };

    updateHum(deskLampOn);

    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !lampIsOn;
      updateHum(nextOn);
    };

    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, [deskLampOn]);

  // Frame update for listener orientation, clock tick scheduling & footsteps
  useFrame(({ camera }) => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state !== "running") return;

    // 1. Update 3D Audio Listener
    const listener = ctx.listener;
    if (listener.positionX) {
      listener.positionX.setValueAtTime(camera.position.x, ctx.currentTime);
      listener.positionY.setValueAtTime(camera.position.y, ctx.currentTime);
      listener.positionZ.setValueAtTime(camera.position.z, ctx.currentTime);
      camera.getWorldDirection(audioListenerDirScratch);
      listener.forwardX.setValueAtTime(audioListenerDirScratch.x, ctx.currentTime);
      listener.forwardY.setValueAtTime(audioListenerDirScratch.y, ctx.currentTime);
      listener.forwardZ.setValueAtTime(audioListenerDirScratch.z, ctx.currentTime);
      listener.upX.setValueAtTime(camera.up.x, ctx.currentTime);
      listener.upY.setValueAtTime(camera.up.y, ctx.currentTime);
      listener.upZ.setValueAtTime(camera.up.z, ctx.currentTime);
    } else if ("setPosition" in listener) {
      (listener as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(
        camera.position.x, camera.position.y, camera.position.z
      );
      camera.getWorldDirection(audioListenerDirScratch);
      (listener as unknown as { setOrientation: (x: number, y: number, z: number, xUp: number, yUp: number, zUp: number) => void }).setOrientation(
        audioListenerDirScratch.x, audioListenerDirScratch.y, audioListenerDirScratch.z,
        camera.up.x, camera.up.y, camera.up.z
      );
    }

    // 2. Scheduled Antique Mantel Clock Escapement Ticks (Cadence: 1.0s)
    const clockPanner = (ctx as unknown as { __clockPanner?: PannerNode }).__clockPanner;
    if (clockPanner && ctx.currentTime >= nextClockTickRef.current) {
      if (nextClockTickRef.current === 0) {
        nextClockTickRef.current = ctx.currentTime + 0.2;
      } else {
        const t = nextClockTickRef.current;
        const isTick = clockTickToggleRef.current;
        clockTickToggleRef.current = !isTick;
        nextClockTickRef.current = t + 0.5; // Tick-tock every 0.5s (1 Hz cycle)

        // Escapement strike transient (bandpass around 1800 Hz / 1550 Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = "sine";
        osc.frequency.setValueAtTime(isTick ? 1820 : 1540, t);
        osc.frequency.exponentialRampToValueAtTime(isTick ? 420 : 340, t + 0.014);

        filter.type = "bandpass";
        filter.frequency.setValueAtTime(isTick ? 1750 : 1480, t);
        filter.Q.value = 3.8;

        const tickLevel = isTick ? 0.048 : 0.038;
        gain.gain.setValueAtTime(tickLevel, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(clockPanner);

        osc.start(t);
        osc.stop(t + 0.018);
      }
    }

    // 3. Movement Footstep Impulses
    const speed = speedRef.current;
    if (speed < 0.08) return;

    const now = performance.now();
    if (now - lastStepTime.current < nextStepInterval.current) return;

    lastStepTime.current = now;
    const cadenceBase = THREE.MathUtils.clamp(700 - speed * 55, 590, 700);
    nextStepInterval.current = cadenceBase + (Math.random() * 190 - 95);

    const buffers = stepBuffersRef.current;
    const stepFilter = stepFilterRef.current;
    const stepGain = stepGainRef.current;
    if (buffers.length === 0 || !stepFilter || !stepGain) return;

    const buffer = buffers[stepIndexRef.current % buffers.length];
    stepIndexRef.current = (stepIndexRef.current + 1) % buffers.length;

    // Surface-differentiated acoustic response
    const camX = camera.position.x;
    const camZ = camera.position.z;
    const inCarrelRug = camX >= -1.6 && camX <= 1.6 && camZ >= -1.1 && camZ <= 1.4;
    const inCorridorRunner = camX >= 4.4 && camX <= 20.4 && camZ >= 9.5 && camZ <= 10.9;
    const onCarpet = inCarrelRug || inCorridorRunner;
    const inStairwell = camX > 20.0 && camZ > 19.20;

    let attackTime = 0.012;
    let stepLevel = 0.18 + Math.random() * 0.07;

    if (onCarpet) {
      stepFilter.frequency.setValueAtTime(260 + Math.random() * 60, ctx.currentTime);
      stepLevel *= 0.55;
      attackTime = 0.024;
    } else if (inStairwell) {
      stepFilter.frequency.setValueAtTime(1100 + Math.random() * 250, ctx.currentTime);
      stepLevel = 0.20 + Math.random() * 0.06;
      attackTime = 0.006;
    } else {
      // Hardwood
      stepFilter.frequency.setValueAtTime(650 + Math.random() * 200, ctx.currentTime);
      attackTime = 0.012;

      // ~12% chance of subtle high-passed (2200Hz) wood-creak chirp
      if (Math.random() < 0.12) {
        try {
          const creakOsc = ctx.createOscillator();
          const creakGain = ctx.createGain();
          const creakFilter = ctx.createBiquadFilter();
          creakOsc.type = "sawtooth";
          creakOsc.frequency.setValueAtTime(2150 + Math.random() * 200, ctx.currentTime);
          creakFilter.type = "highpass";
          creakFilter.frequency.setValueAtTime(2200, ctx.currentTime);
          creakGain.gain.setValueAtTime(0.0001, ctx.currentTime);
          creakGain.gain.exponentialRampToValueAtTime(0.018, ctx.currentTime + 0.008);
          creakGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
          creakOsc.connect(creakFilter);
          creakFilter.connect(creakGain);
          creakGain.connect(ctx.destination);
          creakOsc.start(ctx.currentTime);
          creakOsc.stop(ctx.currentTime + 0.095);
        } catch {}
      }
    }

    stepGain.gain.cancelScheduledValues(ctx.currentTime);
    stepGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    stepGain.gain.exponentialRampToValueAtTime(stepLevel, ctx.currentTime + attackTime);
    stepGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(stepFilter);
    if (inStairwell && stairDelayRef.current) {
      source.connect(stairDelayRef.current);
    }
    source.start();
  });

  return null;
}

export default function ArchiveRoomBlockout() {
  const [doorOpen, setDoorOpen] = useState(false);
  const deskLampOnRef = useRef(true);
  const [storageDrawerOpen, setStorageDrawerOpen] = useState(false);
  const [speakerPlayed, setSpeakerPlayed] = useState(false);
  const [speakerSubtitle, setSpeakerSubtitle] = useState<string | null>(null);

  // Archive & Corridor Connection
  const [corridorDoorOpen, setCorridorDoorOpen] = useState(true);

  const caseProgress = useGameStore((s) => s.caseProgress);
  const [dossierRetrieved, setDossierRetrieved] = useState(() => {
    return Boolean(caseProgress["case-01"]?.opened && caseProgress["case-01"]?.travelInitiated);
  });

  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);

  const triggerSpeakerMessage = useCallback(() => {
    window.dispatchEvent(new CustomEvent("archive:activate-speaker"));
    setSpeakerSubtitle('THE ARCHIVE [7-B] · "Investigator present."');
    window.setTimeout(() => {
      setSpeakerSubtitle('THE ARCHIVE [7-B] · "Case intake ready."');
    }, 1800);
    window.setTimeout(() => {
      setSpeakerSubtitle(null);
      setSpeakerPlayed(true);
    }, 4200);
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    const handleLampToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !deskLampOnRef.current;
      deskLampOnRef.current = nextOn;
      if (nextOn && !speakerPlayed) {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          triggerSpeakerMessage();
        }, 3400);
      }
    };
    window.addEventListener("archive:toggle-lamp", handleLampToggle);
    return () => {
      window.removeEventListener("archive:toggle-lamp", handleLampToggle);
      if (timer) window.clearTimeout(timer);
    };
  }, [speakerPlayed, triggerSpeakerMessage]);

  useEffect(() => {
    const handleDoor = () => setDoorOpen((prev) => !prev);
    const handleCorridorDoor = () => setCorridorDoorOpen((prev) => !prev);
    const handleStorage = () => setStorageDrawerOpen((prev) => !prev);
    const handleSpeaker = () => triggerSpeakerMessage();
    const handleRetrieve = () => setDossierRetrieved(true);

    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleCorridorDoor);
    window.addEventListener("archive:toggle-storage", handleStorage);
    window.addEventListener("archive:trigger-speaker", handleSpeaker);
    window.addEventListener("archive:retrieve-folder", handleRetrieve);

    return () => {
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-corridor-door", handleCorridorDoor);
      window.removeEventListener("archive:toggle-storage", handleStorage);
      window.removeEventListener("archive:trigger-speaker", handleSpeaker);
      window.removeEventListener("archive:retrieve-folder", handleRetrieve);
    };
  }, [triggerSpeakerMessage]);

  const [seatedChairId, setSeatedChairId] = useState<string | null>(null);
  const isSeated = Boolean(seatedChairId);

  const activateInteractable = useCallback((id: string) => {
    if (ARCHIVE_CHAIR_IDS.has(id)) {
      setSeatedChairId((prev) => (prev === id ? null : id));
      return;
    }
    if (id === "archive-door") {
      window.dispatchEvent(new CustomEvent("archive:toggle-door"));
    }
    if (id === "repository-corridor-door") {
      setCorridorDoorOpen((prev) => !prev);
    }
    if (id === "sublevel-archive-door") {
      setSpeakerSubtitle("GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED · CLEARANCE LEVEL 2 REQUIRED");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED · CLEARANCE LEVEL 2 REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "upper-archive-door") {
      setSpeakerSubtitle("UPPER OBSERVATORY LEVEL 2 · LOCKED · OBSERVATORY KEY REQUIRED");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "UPPER OBSERVATORY LEVEL 2 · LOCKED · OBSERVATORY KEY REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "basement-vault-door") {
      setSpeakerSubtitle("SUB-BASEMENT ARCHIVAL VAULT · SECURED · BIO-METRIC INTERLOCK ACTIVE");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "SUB-BASEMENT ARCHIVAL VAULT · SECURED · BIO-METRIC INTERLOCK ACTIVE" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "repository-uv-lamp") {
      window.dispatchEvent(new CustomEvent("repository:toggle-uv"));
    }
    if (id === "desk-lamp") {
      window.dispatchEvent(new CustomEvent("archive:toggle-lamp"));
    }
    if (id === "field-case-storage") {
      window.dispatchEvent(new CustomEvent("archive:toggle-storage"));
    }
    if (id === "archive-speaker") {
      window.dispatchEvent(new CustomEvent("archive:trigger-speaker"));
    }
    if (id === "case-01-folder") {
      setDossierRetrieved(true);
      recordPhysicalInteraction("case-01-folder", "case-01");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.65 } })
      );
    }
    if (id === "archive-map") {
      recordPhysicalInteraction("archive-map", "case-01");
      useGameStore.getState().setEvidenceState("E-06", "OBSERVED");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.65 } })
      );
    }
    if (id === "archive-terminal") {
      recordPhysicalInteraction("archive-terminal", "case-01");
      useGameStore.getState().setEvidenceState("E-05", "OBSERVED");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.55 } })
      );
    }
    if (id === "carrel-plaque") {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.55 } })
      );
    }
  }, []);

  useEffect(() => {
    if (isSeated) {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.72 } })
      );
    } else {
      window.dispatchEvent(new CustomEvent("archive:inspection-end"));
    }
  }, [isSeated]);

  const movementSpeedFeedbackRef = useRef(0);

  useEffect(() => {
    (window as unknown as { __archiveRoom?: unknown }).__archiveRoom = {
      isSeated,
      seatedChairId,
      setSeatedChairId,
      setIsSeated: (val: boolean) => setSeatedChairId(val ? "archive-chair-7b" : null),
      doorOpen,
      setDoorOpen,
      corridorDoorOpen,
      setCorridorDoorOpen,
      get deskLampOn() {
        return deskLampOnRef.current;
      },
      setDeskLamp: (on: boolean) => {
        window.dispatchEvent(
          new CustomEvent("archive:toggle-lamp", { detail: { on } }),
        );
      },
      transitionToZone: (targetZone: "repository" | "corridor") => {
        const controls = (window as unknown as {
          __archiveCameraControls?: {
            teleport: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
          };
        }).__archiveCameraControls;
        if (targetZone === "corridor") {
          controls?.teleport(5.8, PLAYER_EYE_HEIGHT, 10.2, -Math.PI / 2, 0);
        } else {
          controls?.teleport(3.6, PLAYER_EYE_HEIGHT, 10.2, Math.PI / 2, 0);
        }
      },
      startInspection: (distance = 0.72) =>
        window.dispatchEvent(new CustomEvent("archive:inspection-start", { detail: { distance } })),
      endInspection: () =>
        window.dispatchEvent(new CustomEvent("archive:inspection-end")),
    };
  }, [isSeated, seatedChairId, doorOpen, corridorDoorOpen]);

  return (
    <div className={styles.archiveRoomBlockout} aria-hidden="true">
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 10,
          height: 10,
          transform: "translate(-50%, -50%)",
          zIndex: 25,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 4,
            top: 0,
            width: 2,
            height: 10,
            background: "rgba(245, 238, 220, 0.9)",
            boxShadow: "0 0 3px rgba(0, 0, 0, 0.9)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 4,
            width: 10,
            height: 2,
            background: "rgba(245, 238, 220, 0.9)",
            boxShadow: "0 0 3px rgba(0, 0, 0, 0.9)",
          }}
        />
      </div>

      <ArchiveHUDPrompt
        storageDrawerOpen={storageDrawerOpen}
        dossierRetrieved={dossierRetrieved}
        doorOpen={doorOpen}
        corridorDoorOpen={corridorDoorOpen}
        isSeated={isSeated}
      />

      {speakerSubtitle && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            bottom: 58,
            transform: "translateX(-50%)",
            zIndex: 26,
            padding: "7px 14px",
            border: "1px solid rgba(220, 205, 170, 0.25)",
            background: "rgba(10, 8, 6, 0.72)",
            color: "rgba(240, 232, 215, 0.95)",
            fontSize: 11,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            pointerEvents: "none",
            userSelect: "none",
            fontFamily: "monospace, sans-serif",
          }}
        >
          {speakerSubtitle}
        </div>
      )}

      <div
        style={{
          position: "absolute",
          left: 18,
          bottom: 18,
          zIndex: 20,
          padding: "8px 10px",
          border: "1px solid rgba(220, 205, 170, 0.22)",
          background: "rgba(12, 10, 8, 0.58)",
          color: "rgba(235, 225, 205, 1.05)",
          fontSize: 11,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {isSeated
          ? "WASD or Click to stand up · Click interactables at desk"
          : "WASD to move · Shift to crouch · Click to look · Right-click to release · Esc also releases"}
      </div>

      <Canvas
        shadows={{ enabled: true, type: THREE.PCFShadowMap }}
        className={styles.archiveRoomCanvas}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color("#000000"), 1);
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.shadowMap.autoUpdate = true;
        }}
        dpr={[1, 1.5]}
        frameloop="always"
      >
        <ArchiveCanvasDisposer />
        <ArchiveAudioSystem speedRef={movementSpeedFeedbackRef} />
        <ArchiveCamera
          speedRef={movementSpeedFeedbackRef}
          onInteract={activateInteractable}
          isSeated={isSeated}
          seatedChairId={seatedChairId}
          onStand={() => setSeatedChairId(null)}
          doorOpen={doorOpen}
          corridorDoorOpen={corridorDoorOpen}
        />
        <FirstPersonHands enabled={!isSeated} />
        <fog
          attach="fog"
          args={["#090b0e", 7.0, 22.0]}
        />

        <Suspense fallback={null}>
          {/* Spatial Zone A: Carrel 7-B and Repository */}
          <group name="archive-repository-zone">
            <RoomArchitecture
              storageDrawerOpen={storageDrawerOpen}
              caseRetrieved={dossierRetrieved}
              doorOpen={doorOpen}
              corridorDoorOpen={corridorDoorOpen}
            />

            <group name="repository-room">
              <ArchiveRepositoryEnvelope />
              <RepositoryNewBookshelves />
              <RepositoryCircularShelfContents />
              <RepositoryExaminationDeskStation />
              <RepositoryReelStation isSeated={isSeated} seatedChairId={seatedChairId} />
              <RepositoryCeilingLamp />
              <RepositoryUVStation />
              <RepositoryUVWallLamp />
              <RepositorySideDoors corridorDoorOpen={corridorDoorOpen} />
            </group>

            {/* Broad repository fill: the source sits directly below the raised
                ceiling-lamp model, aligned on the same X/Z so the light comes
                from the fixture rather than making a bright patch off to one side.
                Keep it non-shadow-casting to avoid giant omnidirectional shadow
                artifacts; the aimed spotlight below handles directional shadows. */}
            <pointLight
              position={REPOSITORY_CEILING_LIGHT_POSITION}
              intensity={4.8}
              distance={6.8}
              decay={2}
              color="#ffe5ab"
              castShadow={false}
            />

            {/* Separate directional practical creates readable shelf and station shadows with gobo cookie & cached shadow map */}
            <ArchivalCeilingSpotLight
              position={REPOSITORY_CEILING_LIGHT_POSITION}
              targetPosition={[0, 0.15, REPOSITORY_CENTER_Z]}
              intensity={5.8}
              distance={9.0}
              angle={Math.PI / 3.5}
              penumbra={0.90}
              color="#edc892"
              corridorDoorOpen={corridorDoorOpen}
              cookieTexture={undefined}
              castShadow={true}
            />
          </group>

          {/* Spatial Zone B: Connected Institutional Corridor Network (Asynchronously streamed so Carrel 7-B loads instantly) */}
          <Suspense fallback={null}>
            <group
              name="archive-corridor-network-root"
              position={[REPOSITORY_WIDTH / 2 - 0.06, 0, REPOSITORY_CENTER_Z + 0.2]}
            >
              <ArchiveCorridorNetwork />
            </group>
          </Suspense>

          {/* Local environment reflection probe for Carrel 7-B and Repository (static single bake) */}
          <ArchiveEnvironmentProbe triggerKey={undefined} />

          {/* Unified Archive Post-Processing: N8AO contact grounding, restrained bloom, ACESFilmic tonemapping */}
          <ArchivePostProcessing />

        </Suspense>
      </Canvas>
    </div>
  );
}
