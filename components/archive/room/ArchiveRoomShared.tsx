"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { clearFlowerLampTemplate } from "../corridor/ArchiveCorridorNetwork";
import { clearSharedTextureCache } from "@/lib/sharedTextureCache";

/* ============================================================
   ARCHIVE ROOM & REPOSITORY SPATIAL DIMENSIONS & METRICS
   ============================================================ */

export const ROOM_FLOOR_Y = 0.0;
export const ROOM_WIDTH = 7.0;
export const ROOM_HEIGHT = 3.6;
export const BACK_WALL_Z = -1.9;
export const FRONT_WALL_Z = 6.0;
export const ROOM_DEPTH = FRONT_WALL_Z - BACK_WALL_Z;

export const SIDE_WALL_X = ROOM_WIDTH / 2;

export const DOOR_OPENING_WIDTH = 1.39;
export const DOOR_OPENING_HEIGHT = 2.72;
export const DOOR_OPENING_CENTER_X = 0.0;
export const PLAYER_EYE_HEIGHT = 1.9484; // Matches St. Elmo standing eye height
export const PLAYER_CROUCH_EYE_HEIGHT = 1.2784; // Matches St. Elmo crouched eye height
export const WALK_SPEED = 2.4;
export const CROUCH_SPEED = 1.4;

export const WALK_CYCLE_SPEED = 1.65;
export const WALK_BOB_VERTICAL = 0.014;
export const WALK_BOB_LATERAL = 0.0045;
export const WALK_BOB_FORWARD = 0.003;
export const WALK_SWAY_PITCH = THREE.MathUtils.degToRad(0.08);
export const WALK_SWAY_ROLL = THREE.MathUtils.degToRad(0.15);
export const WALK_SWAY_YAW = THREE.MathUtils.degToRad(0.07);

export const CHAIR_SEAT_CUSHION_Y = 0.52;
export const ADULT_SEATED_TORSO_EYE_OFFSET = 0.94;
export const REALISTIC_SEATED_EYE_HEIGHT = CHAIR_SEAT_CUSHION_Y + ADULT_SEATED_TORSO_EYE_OFFSET; // 1.46m

export interface ArchiveChairConfig {
  id: string;
  label: string;
  seatPos: [number, number, number];
  facingYaw: number;
  pitch: number;
  deskPos: [number, number, number];
}

export const ARCHIVE_CHAIR_CONFIGS: Record<string, ArchiveChairConfig> = {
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

export const ARCHIVE_CHAIR_IDS = new Set(Object.keys(ARCHIVE_CHAIR_CONFIGS));

export const WINDOW_CENTER_X = 0.0;
export const WINDOW_WIDTH = 1.98965419;
export const WINDOW_HEIGHT = 2.25;
export const WINDOW_CENTER_Y = ROOM_HEIGHT / 2;
export const WINDOW_DEPTH = 0.41;
export const WINDOW_INNER_WIDTH = WINDOW_WIDTH - 0.12;
export const WINDOW_INNER_HEIGHT = WINDOW_HEIGHT;

export const REPOSITORY_WIDTH = 9.0;
export const REPOSITORY_DEPTH = 8.0;
export const REPOSITORY_SIDE_WALL_INSET = 0.04;
export const REPOSITORY_FRONT_Z = FRONT_WALL_Z;
export const REPOSITORY_BACK_Z = REPOSITORY_FRONT_Z + REPOSITORY_DEPTH;
export const REPOSITORY_CENTER_Z = (REPOSITORY_FRONT_Z + REPOSITORY_BACK_Z) / 2;
export const REPOSITORY_WALL_HEIGHT = ROOM_HEIGHT;
export const REPOSITORY_SEAM_OVERLAP = 0.08;
export const REPOSITORY_WALL_TOP = ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP / 2;
export const REPOSITORY_RETURN_WIDTH =
  (REPOSITORY_WIDTH - ROOM_WIDTH) / 2 + REPOSITORY_SEAM_OVERLAP;
export const REPOSITORY_RETURN_CENTER_X =
  ROOM_WIDTH / 2 +
  (REPOSITORY_WIDTH - ROOM_WIDTH) / 4 -
  REPOSITORY_SEAM_OVERLAP / 2;
export const REPOSITORY_CEILING_LAMP_POSITION = [
  0,
  ROOM_HEIGHT,
  REPOSITORY_CENTER_Z,
] as const;
export const REPOSITORY_CEILING_LIGHT_POSITION = [
  0,
  ROOM_HEIGHT - 1.05,
  REPOSITORY_CENTER_Z,
] as const;

export const REPOSITORY_DOOR_SOURCE_BODY_WIDTH = 2.5778;
export const REPOSITORY_DOOR_SOURCE_HEIGHT = 2.46;
export const REPOSITORY_DOOR_TARGET_HEIGHT = DOOR_OPENING_HEIGHT;
export const REPOSITORY_DOOR_BODY_WIDTH =
  REPOSITORY_DOOR_SOURCE_BODY_WIDTH *
  (REPOSITORY_DOOR_TARGET_HEIGHT / REPOSITORY_DOOR_SOURCE_HEIGHT); // 2.8502m
export const REPOSITORY_DOOR_OPENING_WIDTH = REPOSITORY_DOOR_BODY_WIDTH;
export const REPOSITORY_DOOR_OPENING_HEIGHT = REPOSITORY_DOOR_TARGET_HEIGHT;
export const REPOSITORY_LEFT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z - 0.2;
export const REPOSITORY_RIGHT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z + 0.2;

/* ============================================================
   ARCHIVE CACHES & LIFECYCLE MANAGEMENT
   ============================================================ */

export const STATIC_ASSET_BAKE_CACHE = new Map<string, THREE.Group>();
export const DESK_DRESSING_TEMPLATE_CACHE = new Map<string, THREE.Group>();
export const REPOSITORY_SHELF_PROP_TEMPLATE_CACHE = new Map<string, THREE.Group>();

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

export function getCachedStaticAsset(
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

export function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function liftMaterialValue(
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

export function liftMeshMaterials<T extends THREE.Object3D | THREE.Material | THREE.Material[]>(
  target: T,
  amount: number,
): T {
  if (target && target instanceof THREE.Object3D) {
    target.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      if (Array.isArray(child.material)) {
        child.material = child.material.map((mat) =>
          liftMaterialValue(mat, amount),
        );
      } else if (child.material) {
        child.material = liftMaterialValue(child.material, amount);
      }
    });
    return target;
  }

  if (Array.isArray(target)) {
    return target.map((entry) => liftMaterialValue(entry, amount)) as T;
  }

  return liftMaterialValue(target as THREE.Material, amount) as T;
}

export function optimizeArchivalMaterial(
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
    // NOTE: Do NOT call capTextureResolution here — this function is applied to
    // ALL scene materials (including GLB-embedded textures). ImageBitmap objects
    // from GLB loading may be neutered/transferred and cannot be safely drawn to
    // a canvas, which would replace the texture image with a blank canvas.
    // capTextureResolution is called explicitly for getSharedTexture loads that
    // pass a maxDimension option.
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
    const isTransmissiveGlassProp =
      matName.includes("bottle") ||
      matName.includes("flask") ||
      matName.includes("inkwell") ||
      matName.includes("magnify") ||
      matName.includes("lens");

    if (
      !isTransmissiveGlassProp &&
      (physical.transmission > 0 || (physical.thickness ?? 0) > 0)
    ) {
      physical.transmission = 0;
      physical.thickness = 0;
      physical.roughness = Math.max(physical.roughness, 0.35);
      stripped = true;
    }

    if (options?.clearcoat !== undefined) {
      physical.clearcoat = options.clearcoat;
    }
    if (options?.clearcoatRoughness !== undefined) {
      physical.clearcoatRoughness = options.clearcoatRoughness;
    }

    if (stripped) {
      physical.needsUpdate = true;
    }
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

export function applyArchiveUvTransform(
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
   SHARED REUSABLE DECALS & CORONAS
   ============================================================ */

export function ContactShadowDecal({
  position,
  scale = [0.3, 0.3],
  opacity = 0.75,
}: {
  position: [number, number, number];
  scale?: [number, number];
  opacity?: number;
}) {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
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

export function HalationCorona({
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
    if (typeof document === "undefined") return null;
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

export function ArchiveFloorAgingOverlay({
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

  React.useEffect(() => {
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

export interface ArchiveRoomBlockoutProps {
  deskLampOn?: boolean;
  storageDrawerOpen?: boolean;
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
  caseRetrieved?: boolean;
}

