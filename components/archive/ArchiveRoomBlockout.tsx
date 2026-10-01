

"use client";

// v2.?? performance: static repository asset bake cache introduced so repeated
// GLB instances share geometry/material resources instead of cloning buffers.
// v1.76: removed the experimental first-person arm and added restrained walk bob, sway, idle breathing, and quiet synthesized footsteps.
// v1.77: made camera motion offset-safe so bob never accumulates/drifts, and made footsteps soft transient wood contacts with no external audio asset.
// v1.78: moved camera bob into ArchiveCamera, where the navigation camera is owned, and left the feedback component audio-only to satisfy React Hooks immutability rules.
// v1.79: raised the standing eye height to 1.76m, widened the footstep interval to ~610-720ms, and softened/rounded the synthesized step transient.
// v1.80: increased footstep audibility and added per-step timing, level, filter, and transient-shape variation so walking no longer sounds like a rigid loop.
// v1.81: shifted the complete window opening and production window 0.05 m toward the desk to remove the visible frame flashing; all window-wall geometry remains driven by WINDOW_CENTER_X.
// v1.82: production window depth returned to the wall plane after testing.
// v1.83: set the window just 0.025 m proud of the wall centerline so its frame meets the wall face cleanly without the large 0.06 m reveal.
// v1.84: moved the desk lamp farther back on the desk and tilted the lamp assembly slightly so the shade angles toward the working surface; bookshelf and newspaper placements unchanged.
// v1.85: corrected the lamp adjustment: moved it farther back and rotated it around Y so the entire lamp sits askew on the desk; no X-axis pitch and no bookshelf/newspaper placement changes.
// v1.86: corrected repository bookcase orientation and vertical placement: rotate the supplied asset 180° on Y so it faces into the repository, and lift its centered GLB origin to place its feet on the floor.
// v1.86: enlarged the Larousse wall map modestly and added isolated archival mounting details, label plate, adjacent notices, and a local map light; no global room treatment changed.
// v1.97: refined the map frame into a restrained archival hardwood frame with a narrow inset retaining lip; map image, dimensions, placement, and room assets unchanged.
// v2.0: Repository GLB preloads removed and Repository JSX gated behind door entry so Archive startup does not instantiate Repository assets. Visual composition is unchanged after entry.
// v2.00: lifted the map frame and architectural cornice wood values for legibility while preserving their existing texture, normal detail, geometry, lighting, and material separation.
// v2.01: substantially increased local wood material readability without changing scene exposure or lighting; preserved the existing PBR wood textures and geometry.
// v2.02: refined wood hierarchy after render review: lifted frame readability further while keeping cornices darker and less red; no geometry, lighting, exposure, map, or lamp changes.
// v2.08: temporary lighting visibility pass
// v2.19: removed the abandoned Roman baseboard system and removed only the leftover lower trim on the rear/window wall; upper architectural trim and all unrelated room geometry preserved.
// v2.22: removed all source-less ambient/mood/fill lights; retained only the actual lamp-associated light sources.
// v2.23: replaced the repository wall-shelf grid with three user-supplied Bookshelf.glb instances, preserving the darker repository paneling and existing side-door architecture.
// v2.24: removed the previous three repository bookshelves and their storage boxes in preparation for the new bookshelf asset set; artifact shipment box also removed with the old shelving pass.
// v2.25: increased repository practical illumination and shifted it warmer toward a yellow archival-workroom tone.
// v2.24: integrated the user-supplied Library Table as the central archival examination surface; normalized its source transform, preserved its low-poly geometry, and aged its embedded wood material.
// v2.10: restored per-wall crown facing from v2.08; 180-degree reversal in v2.09 was incorrect and drove the crown into the wall.: lifted room illumination so architectural crown can be evaluated; no geometry/material/camera changes.
// v2.04: replaced only the upper-wall cornice with the supplied Fancy Crown Moulding asset; preserved existing lower moulding pending a separate bottom-trim pass.
// v2.06: fixed crown rendering by baking the GLB hierarchy into fresh geometry; verified asset axes are already X-length/Y-height/Z-depth and removed the incorrect axis remap.
// v2.03: froze the map frame; rebuilt cornice wood as a shared full-PBR timber material on all four upper runs and removed the new front-wall lower run that crossed the door threshold.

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
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";

import styles from "./ArchiveShell.module.css";
import Case01FolderObject from "./Case01FolderObject";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { useGameStore } from "@/stores/gameStore";

/*
 * V1.25 NO HDRI / MEMORY FLOOR:
 * Room furniture/window assets use 1024px embedded maps, and the room uses authored lights instead of an HDRI. These are
 * architectural background assets viewed at distance; keeping the
 * inspection objects at their authored resolution preserves close-up
 * evidence quality without carrying ~2K textures for the whole room.
 */

const ROOM_FLOOR_Y = 0.0;

/*
 * Static asset bake cache.
 * Identical static GLBs can reuse their baked geometry/material resources
 * across instances. Instance transforms remain independent at the group level.
 */
const STATIC_ASSET_BAKE_CACHE = new Map<string, THREE.Group>();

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


const CORNICE_MODEL_PATH =
  "/objects/archive/cornices.glb";
const CROWN_MOULDING_MODEL_PATH =
  "/objects/archive/fancy_crown_moulding.glb";
const CORNICE_WOOD_DIFFUSE_PATH =
  "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg";
const CORNICE_WOOD_NORMAL_PATH =
  "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg";


/*
 * Material-only wood value lift.
 * Clones the material so the source GLB remains untouched, preserves all
 * texture maps, and changes only the material's base color multiplier.
 */
function liftMaterialValue(
  material: THREE.Material,
  amount: number,
): THREE.Material {
  const cloned = material.clone();
  const candidate =
    cloned as THREE.Material & {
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
    return material.map((entry) =>
      liftMaterialValue(entry, amount),
    );
  }

  return liftMaterialValue(material, amount);
}

// Wall material attribution:
// Wallpaper 9 by M. Tolga Arslan, ShareTextures, CC0.
// Source: https://www.sharetextures.com/textures/wall/wallpaper_9
//
// Repository examination table asset: user-supplied Library Table.glb.
// Source metadata embedded in the GLB: chaschinkaa, Sketchfab, CC BY 4.0.
// Source: https://sketchfab.com/3d-models/library-table-c057701695884bc88c226b10463694b0
// Repository bookcase asset: user-supplied Bookshelf.glb.
// Source metadata embedded in the GLB: Fenes.Octavian.Romulus, Sketchfab, CC BY 4.0.
// Source: https://sketchfab.com/3d-models/bookshelf-964ae9ee60394ca3bad68d5d4a4c6b04

// Bookshelf asset attribution:
// Victorian Bookshelf by Okapiguy, Sketchfab, CC BY.
// Source: https://sketchfab.com/3d-models/victorian-bookshelf-9f548046646f404782b8838ec14932f8
//
// Floor material attribution:
// Old Wooden Floor 02, Poly Haven, CC0.
// Source: https://polyhaven.com/a/old_wooden_floor_02
//
// Right cabinet asset attribution:
// Vintage Wooden Drawer 01 by James Ray Cock, Poly Haven, CC0.
// Source: https://polyhaven.com/a/vintage_wooden_drawer_01
// Runtime asset: public/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf
// Desk lamp asset attribution:
// Old Desk Lamp by 3D-Dojo, CGTrader, free game-ready asset.
// Source: https://www.cgtrader.com/3d-models/interior/office-interior/bankers-antique-desk-lamp-pbr-game-ready
// Runtime asset: public/objects/archive/old_desk_lamp.glb
// Replacement window attribution:
// Wooden double hung window by Marsy (@Olexandr.Dotsenko), Sketchfab, CC BY.
// Source: https://sketchfab.com/3d-models/wooden-double-hung-window-572f866f92664f6cb9ba8ebffa4ca803
// Runtime asset: public/objects/archive/wooden_double_hung_window.glb
//
// Wall sconce asset attribution:
// Antique Wall Light by R-LAB (@rakshaan), Sketchfab, CC BY.
// Source: https://sketchfab.com/3d-models/antique-wall-light-ba2bc42641f34e07aeb36a5c99f4e654
// Runtime asset: public/objects/archive/antique_wall_light.glb

// Cornices asset attribution:
// Cornices by EugenPlesca, Sketchfab, CC BY.
// Source: https://sketchfab.com/3d-models/cornices-1275296dd7bd4347b3b115184d926f5e
// Runtime asset: public/objects/archive/cornices.glb
//
//// Ceiling wood material attribution:
 // Wooden Panels, Poly Haven, CC0.
 // Source: https://polyhaven.com/a/wooden_panels
 // Runtime maps: public/textures/archive/wooden-panels/
 //
// v3.07: synchronized rear-wall window opening width/height/center with the replacement window.
// v1.38: widened/shortened front doorway and unified wallpaper scale; window wall untouched.
// v1.42: repeated the supplied cornice profile into full wall-length runs.
// v1.43: corrected the GLB node lookup so the actual Object_0 profile is rendered.
// v1.44: baked the GLB parent transform into the cornice geometry so the profile renders correctly.
// v1.45: corrected cornice run axes so front/back follow X and side walls follow Z.
// v1.46: added matching moulding runs at the wall-floor junction.
// v1.47: seated lower moulding directly on the floor to eliminate the visible gap.
// v1.48: refined cornice material only: richer dark wood with a controlled polished gloss.
// v1.49: extended every cornice/baseboard run 0.12 m past each corner to close the corner gaps.
// v1.50: increased profile overlap at joins and preserved the source texture while applying a warmer wood tint.
// v1.51: applied the room's Wooden Panels diffuse + normal maps to the moulding for visible wood grain/detail.
// v1.54: locked the architectural doorway cutout to the intended 2.55 m x 2.86 m opening; window wall and established furniture/sconce placements unchanged.
// v1.55: restored cornice asset/material constants and removed stale unused declarations; no scene placement changes.
// v1.56: replaced the previous door with the uploaded RenderStuff wooden door; fitted the architectural opening to 1.45 m x 2.72 m and preserved the asset's authored door hierarchy.
// v1.57: added click-to-open/close interaction using the asset's authored hinge origin; fixed frame remains stationary and the leaf swings into the room.
// v1.58: removed render-time ref mutation from the door animation path; hinge leaf is resolved from the memoized asset during useFrame.
// v1.59: added persistent center crosshair and right-click pointer-lock release; Escape remains supported as the browser-native fallback.
// v1.60: added a disposable first-person investigator arm prototype using the supplied CC0 base-mesh asset; camera-space placement only, no room geometry or controls changed.
// v1.61: repaired ArchiveCamera JSX parent structure after the arm prototype insertion; no scene behavior changed.
// v1.62: moved the arm prototype from room space onto the active camera, recolored the source mesh to a warm skin tone, and kept its placement isolated from all architectural assets.
// v1.63: normalized the uploaded arm's baked mesh translation before applying camera-space placement; this prevents the source GLB's negative Y coordinates from putting the arm beneath the desk.
// v1.64: isolated the right arm from the source's two-arm skinned mesh and bent its bone chain into a first-person resting pose; placement is now based on post-rig rendered bounds.
// v1.66: extracted the right-arm geometry directly from the source vertex weights into right_arm_only.glb; runtime no longer loads the two-arm skinned mesh.
// v1.67: raised and enlarged the isolated arm in camera space so the prototype is clearly visible for visual evaluation.
// v1.68: verified the extracted GLB contains one valid 364-vertex/527-triangle mesh; disabled frustum culling, forced double-sided rendering, normalized its authored axis, and made camera-space placement deterministic.
// v1.69: diagnostic visibility pass: replaced the arm material with an unlit red MeshBasicMaterial, disabled depth testing, centered the mesh directly in front of the active camera, and removed all room-lighting dependencies.
// v1.70: after confirming the mesh renders, reduced its diagnostic size and rotated the extracted arm into a lower-right first-person diagonal for visual inspection.
// v1.71: flipped the camera-space arm 180 degrees because the diagnostic confirmed the shoulder end was facing upward; repositioned it toward the lower-right edge so the hand can enter the sightline.
// v1.72: corrected the transform order: rotation is now applied before camera-space bounds fitting, preventing the rotation from moving the arm outside the camera view.
// v1.73: restored a normal lit skin material, reduced the arm to a restrained first-person scale, and rolled the hand to show the back/side rather than the diagnostic palm-facing orientation.
// v1.74: replaced the full upper-arm extraction with a forearm+hand extraction from the source weights; this removes the oversized upper-arm section and gives the first-person limb a natural elbow-offscreen silhouette.
// v1.75: corrected the forearm/hand facing by rotating the already-bounds-fitted camera-space limb 180 degrees; transform order remains rotation-first so the arm stays visible.
// v1.52: replaced the previous desk lamp asset with the user-selected desk_lamp.glb.
// v1.53: added the supplied Persian rug asset as a floor-level room object; existing placements unchanged.
// v1.54: replaced the missing placeholder rug path with the uploaded persian_tabriz_pictorial_carpet.glb; source mesh inspected at ~3.61 m × 2.62 m.
// v1.39: moved bookshelf 1.10 m toward the centered window to clear the left wall.
// v1.40: moved left wall sconce toward the wall to remove the floating appearance.
// v1.41: reduced the sconce wallward offset after visual inspection.
//
// Ceiling fixture attribution:
// Late 1800s Ceiling Lamps Type A by Mad_Lobster_Workshop,
// Sketchfab, CC BY.
// Runtime asset: public/objects/archive/late_1800s_ceiling_lamps_type_a.glb
//
// Door attribution:
// Wooden Old Door by RenderStuff,
// RenderStuff free 3D model, used under the source asset's stated terms.
// Runtime asset: public/objects/archive/door_wooden_old_-9mb.glb
//
// Archive desk dressing assets selected for production integration:
// Document box, newspaper stack, old books, old map, and stack of papers.
// Sources/attribution should be recorded from the supplied asset licenses before
// public release if these assets retain third-party licensing requirements.
// Runtime paths are local project copies under public/objects/archive/desk-dressing/.
// Victorian framed painting is likewise supplied as a local GLB for the archive wall.


// Authoritative Carrel 7-B architectural envelope. All furniture and
// future room assets should be placed against this shell, not against
// ad-hoc visual planes. The camera is intentionally inside the envelope;
// the camera-side boundary extends beyond the camera so no room edge or
// exterior frame can enter the shot.
const ROOM_WIDTH = 7.0;
const ROOM_HEIGHT = 3.6;
const BACK_WALL_Z = -1.9;
const FRONT_WALL_Z = 6.0;
const ROOM_DEPTH = FRONT_WALL_Z - BACK_WALL_Z;

// Exact architectural doorway opening requested for the front/door wall.
// Keep these independent of the GLB bounds so the wall cutout itself cannot
// change when the production door asset changes.
const DOOR_OPENING_WIDTH = 1.39;
const DOOR_OPENING_HEIGHT = 2.72;

/*
 * Doorway opening envelope. The architectural cutout is fixed at the
 * intended dimensions above. The production door remains independently
 * fitted to its own authored proportions inside that opening.
 */
const DOOR_OPENING_CENTER_X = 0.0;
const ROOM_CENTER_Z = (BACK_WALL_Z + FRONT_WALL_Z) / 2;
const SIDE_WALL_X = ROOM_WIDTH / 2;
// Match the wall opening to the replacement GLB's actual fitted footprint.
// Source GLB: 6.13042617 wide × 6.93259106 high.
// Fitted to 2.25 m high => 1.98965419 m wide.
const WINDOW_CENTER_X = 0.0;
const WINDOW_WIDTH = 1.98965419;
const WINDOW_HEIGHT = 2.25;
const WINDOW_CENTER_Y = ROOM_HEIGHT / 2;

// Physical depth of the fitted replacement window.
// The supplied GLB is authored Z-up, so it is rotated into the room's Y-up
// coordinate system before fitting. At WINDOW_HEIGHT=2.25 m this gives
// approximately 0.41 m of physical frame/glass depth.
const WINDOW_DEPTH = 0.41;

// The replacement window is fitted to the existing architectural opening.
const WINDOW_INNER_WIDTH = WINDOW_WIDTH - 0.12;
const WINDOW_INNER_HEIGHT = WINDOW_HEIGHT;

// The window is centered on the room axis and sits flush with the
// rear wall plane. The desk remains at its existing authored placement.
function ArchiveCamera({
  speedRef,
  onInteractableChange,
  onInteract,
}: {
  speedRef: { current: number };
  onInteractableChange: (id: string | null) => void;
  onInteract: (id: string) => void;
}) {
  const cameraRef =
    useRef<THREE.PerspectiveCamera>(null);

  const raycasterRef = useRef(new THREE.Raycaster());
  const currentInteractableRef =
    useRef<string | null>(null);
  const interactRef = useRef(onInteract);
  const interactionClockRef = useRef(0);

  useEffect(() => {
    interactRef.current = onInteract;
  }, [onInteract]);

  const keysRef = useRef<
    Record<string, boolean>
  >({});

  const yawRef = useRef(0.211);
  const pitchRef = useRef(-0.055);

  const mouseDeltaRef = useRef({
    x: 0,
    y: 0,
  });

  const velocityRef = useRef(
    new THREE.Vector2(0, 0),
  );

  const { gl, scene } = useThree();

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;

    /*
     * The Archive UI contains fixed screen-space elements. Do not depend on
     * the canvas receiving the mouse event. The window listener sees the
     * gesture even when a fixed UI element is visually over the canvas.
     */
    const onMouseDown = (
      event: MouseEvent,
    ) => {
      if (event.button !== 0) {
        return;
      }

      if (
        document.pointerLockElement ===
        canvas
      ) {
        const target =
          currentInteractableRef.current;

        if (target) {
          event.preventDefault();
          interactRef.current(target);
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

    const onMouseMove = (
      event: MouseEvent,
    ) => {
      if (
        document.pointerLockElement !==
        canvas
      ) {
        return;
      }

      /*
       * Pointer lock gives us movement deltas independent of cursor
       * position. Yaw is intentionally unbounded, so turning can continue
       * through 360° and beyond.
       */
      /*
       * Accumulate input and consume it once per render frame. This prevents
       * high-frequency mouse events from fighting the render cadence and
       * makes turning stable on displays with variable frame rates.
       */
      mouseDeltaRef.current.x +=
        event.movementX;

      mouseDeltaRef.current.y +=
        event.movementY;
    };

    const onKeyDown = (
      event: KeyboardEvent,
    ) => {
      keys[event.code] = true;
    };

    const onKeyUp = (
      event: KeyboardEvent,
    ) => {
      keys[event.code] = false;
    };

    window.addEventListener(
      "mousedown",
      onMouseDown,
    );
    window.addEventListener(
      "mousemove",
      onMouseMove,
    );
    window.addEventListener(
      "contextmenu",
      onContextMenu,
    );
    window.addEventListener(
      "keydown",
      onKeyDown,
    );
    window.addEventListener(
      "keyup",
      onKeyUp,
    );

    /*
     * Prevent a held movement key from remaining active if the browser
     * changes focus while navigating.
     */
    const clearKeys = () => {
      Object.keys(keys).forEach(
        (key) => {
          keys[key] = false;
        },
      );
    };

    window.addEventListener(
      "blur",
      clearKeys,
    );

    return () => {
      window.removeEventListener(
        "mousedown",
        onMouseDown,
      );
      window.removeEventListener(
        "mousemove",
        onMouseMove,
      );
      window.removeEventListener(
        "contextmenu",
        onContextMenu,
      );
      window.removeEventListener(
        "keydown",
        onKeyDown,
      );
      window.removeEventListener(
        "keyup",
        onKeyUp,
      );
      window.removeEventListener(
        "blur",
        clearKeys,
      );

      if (
        document.pointerLockElement ===
        canvas
      ) {
        document.exitPointerLock();
      }
    };
  }, [gl]);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) {
      return;
    }

    const keys = keysRef.current;

    /*
     * Camera position is authoritative. The previous implementation applied
     * a visual bob, stored that offset, and subtracted it on the next frame.
     * That is unnecessary and can expose frame-time variation as jitter.
     *
     * For this stability pass, the camera is updated exactly once from the
     * current input state. Bob remains disabled until base navigation is
     * confirmed smooth.
     */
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

    const moveSpeed = 3.00;
    const forward =
      (keys.KeyW ? 1 : 0) -
      (keys.KeyS ? 1 : 0);
    const strafe =
      (keys.KeyD ? 1 : 0) -
      (keys.KeyA ? 1 : 0);

    let targetForward = forward;
    let targetStrafe = strafe;

    if (
      targetForward !== 0 ||
      targetStrafe !== 0
    ) {
      const length =
        Math.hypot(
          targetForward,
          targetStrafe,
        ) || 1;

      targetForward /= length;
      targetStrafe /= length;
    }

    const velocity =
      velocityRef.current;

    const acceleration =
      targetForward !== 0 ||
      targetStrafe !== 0
        ? 14
        : 18;

    const frameDelta = Math.min(
      delta,
      0.05,
    );

    const smoothing =
      1 -
      Math.exp(
        -acceleration *
          frameDelta,
      );

    velocity.x =
      THREE.MathUtils.lerp(
        velocity.x,
        targetStrafe * moveSpeed,
        smoothing,
      );

    velocity.y =
      THREE.MathUtils.lerp(
        velocity.y,
        targetForward * moveSpeed,
        smoothing,
      );

    speedRef.current =
      velocity.length();

    if (
      targetForward === 0 &&
      targetStrafe === 0 &&
      Math.abs(velocity.x) < 0.015 &&
      Math.abs(velocity.y) < 0.015
    ) {
      velocity.set(0, 0);
    }

    if (
      Math.abs(velocity.x) > 0.0001 ||
      Math.abs(velocity.y) > 0.0001
    ) {
      const yaw = yawRef.current;

      const dx =
        (-Math.sin(yaw) * velocity.y +
          Math.cos(yaw) * velocity.x) *
        frameDelta;

      const dz =
        (-Math.cos(yaw) * velocity.y -
          Math.sin(yaw) * velocity.x) *
        frameDelta;

      camera.position.x =
        THREE.MathUtils.clamp(
          camera.position.x + dx,
          -3.25,
          3.25,
        );

      camera.position.z =
        THREE.MathUtils.clamp(
          camera.position.z + dz,
          -1.55,
          REPOSITORY_BACK_Z - 0.55,
        );
    }

    const crouching =
      keys.ShiftLeft ||
      keys.ShiftRight;

    const targetEyeHeight =
      crouching ? 1.08 : 1.76;

    const crouchBlend =
      1 -
      Math.exp(
        -10 *
          frameDelta,
      );

    camera.position.y =
      THREE.MathUtils.lerp(
        camera.position.y,
        targetEyeHeight,
        crouchBlend,
      );

    camera.rotation.order = "YXZ";
    camera.rotation.y =
      yawRef.current;
    camera.rotation.x =
      pitchRef.current;
    camera.rotation.z = 0;

    /*
     * Camera bob is deliberately disabled for this diagnostic baseline.
     * Do not touch camera.position with an additional visual offset until
     * base movement has been verified as stable.
     */

    // Interaction remains throttled to 10 Hz so the full archive hierarchy
    // is not raycast every render frame.
    interactionClockRef.current += delta;

    if (
      interactionClockRef.current >= 0.1
    ) {
      interactionClockRef.current = 0;

      const raycaster =
        raycasterRef.current;

      raycaster.setFromCamera(
        new THREE.Vector2(0, 0),
        camera,
      );

      const interactionRoots: THREE.Object3D[] = [];
      scene.traverse((node) => {
        if (typeof node.userData.interactable === "string") {
          interactionRoots.push(node);
        }
      });

      const hits =
        raycaster.intersectObjects(
          interactionRoots,
          true,
        );

      let nextTarget: string | null =
        null;

      for (const hit of hits) {
        let node:
          THREE.Object3D | null =
          hit.object;

        while (node) {
          const id =
            node.userData.interactable;

          if (typeof id === "string") {
            nextTarget = id;
            break;
          }

          node = node.parent;
        }

        if (nextTarget) {
          break;
        }
      }

      if (
        nextTarget !==
        currentInteractableRef.current
      ) {
        currentInteractableRef.current =
          nextTarget;

        onInteractableChange(
          nextTarget,
        );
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
      position={[
        0.90,
        1.65,
        4.20,
      ]}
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

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);

      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(
      flattened,
    );

    const size = new THREE.Vector3();
    bounds.getSize(size);

    /*
     * Keep the fixture compact enough to read as a period room practical,
     * rather than a chandelier. Fit to a 0.62 m overall height.
     */
    const targetHeight = 0.62;

    if (size.y > 0.0001) {
      flattened.scale.setScalar(
        targetHeight / size.y,
      );
    }

    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(
      flattened,
    );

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

  /*
   * The ceiling fixture hangs slightly forward of the room center so it
   * occupies the architectural center of the carrel without sitting directly
   * above the desk lamp's working pool.
   */
  return (
    <group
      position={[
        0.00,
        ROOM_HEIGHT - 0.66,
        0.65,
      ]}
    >
      <primitive object={object} />
    </group>
  );
}



function RearDoorAsset() {
  const { scene } = useGLTF(
    "/objects/archive/door_wooden_old_-9mb.glb",
  );

  const [doorOpen, setDoorOpen] = useState(false);

  useEffect(() => {
    const toggle = () => {
      setDoorOpen((open) => !open);
    };

    window.addEventListener(
      "archive:toggle-door",
      toggle,
    );

    return () => {
      window.removeEventListener(
        "archive:toggle-door",
        toggle,
      );
    };
  }, []);

  const object = useMemo(() => {
    /*
     * The uploaded asset's closed assembly is "01".
     * Its "door" child has its origin at the hinge edge, while "F"
     * is the fixed frame. That lets us rotate the leaf itself without
     * rotating the architectural frame.
     */
    scene.updateMatrixWorld(true);

    const source = scene.getObjectByName("01");
    if (!source) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "01" door assembly.',
      );
    }

    const object = source.clone(true);

    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      child.castShadow = false;
      child.receiveShadow = true;
      child.visible = true;
    });

    object.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // Fit the complete framed door to the architectural opening height.
    const targetHeight = DOOR_OPENING_HEIGHT;

    if (size.y > 0.0001) {
      object.scale.setScalar(targetHeight / size.y);
    }

    object.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(object);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    object.position.x -= fittedCenter.x;
    object.position.y -= fittedBounds.min.y;
    object.position.z -= fittedCenter.z;

    object.updateMatrixWorld(true);

    const doorLeaf = object.getObjectByName("door");
    if (!doorLeaf) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "door" hinge child.',
      );
    }

    return object;
  }, [scene]);

  useFrame((_, delta) => {
    const leaf = object.getObjectByName("door");
    if (!leaf) {
      return;
    }

    const target = doorOpen ? -Math.PI * 0.48 : 0;
    const blend = 1 - Math.exp(-1.4 * delta);

    leaf.rotation.y = THREE.MathUtils.lerp(
      leaf.rotation.y,
      target,
      blend,
    );
  });

  return (
    <group
      position={[
        DOOR_OPENING_CENTER_X,
        ROOM_FLOOR_Y,
        FRONT_WALL_Z,
      ]}
      userData={{
        interactable: "archive-door",
      }}
    >
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload("/objects/archive/door_wooden_old_-9mb.glb");


function DeskAsset() {
  const { scene } = useGLTF(
    "/objects/archive/victorian_style_tabledesk.glb",
  );

  const object = useMemo(() => {
    /*
     * Do not trust the Sketchfab asset's authored root transform.
     * Flatten every mesh into a fresh group using its current
     * world transform, then fit that flattened geometry to the
     * locked Carrel 7-B desk envelope.
     */
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);

      // Subtle value lift only. Geometry, textures, transforms, and maps stay intact.
      mesh.material = liftMeshMaterials(mesh.material, 0.48);

      child.updateMatrixWorld(true);

      /*
       * Bake the complete authored hierarchy into the mesh.
       * This removes parent translation/rotation/scale surprises.
       */
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    /*
     * Measure the flattened geometry in its actual rendered
     * coordinate system.
     */
    const bounds =
      new THREE.Box3().setFromObject(
        flattened,
      );

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    bounds.getSize(size);
    bounds.getCenter(center);

    /*
     * The source desk's long axis is Z. Rotate the entire flattened object so the long dimension becomes X,
     * matching the room's desk orientation, with the desk front facing
     * the window so a chair belongs on the viewer-facing side.
     */
    flattened.rotation.set(
      0,
      -Math.PI / 2,
      0,
    );

    flattened.updateMatrixWorld(true);

    const rotatedBounds =
      new THREE.Box3().setFromObject(
        flattened,
      );

    const rotatedSize =
      new THREE.Vector3();

    rotatedBounds.getSize(
      rotatedSize,
    );

    /*
     * Fit to the established blockout envelope.
     * Uniform scale preserves the model's proportions.
     */
    const targetWidth = 3.60;
    const fitScale =
      rotatedSize.x > 0.0001
        ? targetWidth / rotatedSize.x
        : 0.006;

    flattened.scale.setScalar(
      fitScale,
    );

    flattened.updateMatrixWorld(true);

    /*
     * Normalize the final rendered bounds.
     * The visual bottom becomes Y=0 and the visual center
     * becomes X/Z=0, independent of the source origin.
     */
    const fittedBounds =
      new THREE.Box3().setFromObject(
        flattened,
      );

    const fittedCenter =
      new THREE.Vector3();

    fittedBounds.getCenter(
      fittedCenter,
    );

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );

    flattened.updateMatrixWorld(true);

    return flattened;
  }, [scene]);

  /*
   * Composition fit:
   * The normalized desk is intentionally smaller than the raw
   * mathematical blockout envelope. This preserves the existing
   * foreground investigation objects and restores the visual
   * proportions of the original working-desk composition.
   *
   * The group origin is the desk's actual floor contact point.
   * Horizontal scale remains frozen at 0.78; the vertical scale
   * is increased independently so the desktop meets the existing
   * working plane while the feet remain grounded.
   */
  return (
    <group
      position={[
        0.05,
        ROOM_FLOOR_Y,
        -0.34,
      ]}
      /*
       * Keep the established floor contact and horizontal footprint.
       * Increase only vertical scale so the desktop rises into the
       * existing working plane without moving the feet off the floor.
       */
      /*
       * The desk is already bottom-normalized to ROOM_FLOOR_Y.
       * The remaining problem is vertical proportion: the source
       * asset's normalized height is too tall for a seated writing desk.
       * Reduce Y independently while preserving its footprint and
       * keeping the bottom contact point fixed.
       */
      scale={[
        0.78,
        0.60,
        0.78,
      ]}
    >
      <primitive object={object} />
    </group>
  );
}

function ChairAsset() {
  const { scene } = useGLTF(
    "/objects/archive/victorian_chair.glb",
  );

  const object = useMemo(() => {
    /*
     * Normalize the chair independently from the desk. The source
     * asset is treated as untrusted authored geometry so its original
     * hierarchy/origin cannot distort placement in the room.
     */
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);

      // Subtle value lift only. Keep upholstery/wood texture detail intact.
      mesh.material = liftMeshMaterials(mesh.material, 0.36);

      child.updateMatrixWorld(true);

      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    /*
     * The chair should face the window, which is along negative Z.
     * Rotate the source asset into that room-facing direction.
     *
     * The selected Victorian Chairs asset is authored as a seated
     * furniture prop, so preserve its proportions with a uniform fit.
     */
    flattened.rotation.set(
      0,
      Math.PI,
      0,
    );

    flattened.updateMatrixWorld(true);

    const bounds =
      new THREE.Box3().setFromObject(
        flattened,
      );

    const size = new THREE.Vector3();

    bounds.getSize(size);

    /*
     * Preserve the source chair's authored proportions.
     * The supplied Abdullah Mohammed model is already a properly
     * proportioned Victorian chair, so do not force it into an
     * arbitrary target height.
     */
    /*
     * The previous navigation pass reduced this chair too aggressively.
     * Use a near-authored scale so it reads as full-size adult seating
     * beside the executive desk. Keep the floor normalization below so
     * the feet remain grounded.
     */
    flattened.scale.setScalar(0.98);

    flattened.updateMatrixWorld(true);

    /*
     * Normalize the visible geometry so the chair's feet sit at
     * Y=0 and its visual center is aligned in X/Z.
     */
    const fittedBounds =
      new THREE.Box3().setFromObject(
        flattened,
      );

    const fittedCenter =
      new THREE.Vector3();

    fittedBounds.getCenter(
      fittedCenter,
    );

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );

    flattened.updateMatrixWorld(true);

    return flattened;
  }, [scene]);

  /*
   * The chair belongs on the investigator-facing side of the desk.
   * It faces negative Z toward the window.
   *
   * Keep it clearly on the investigator side of the desk, with a
   * modest pullback from the desk so the chair reads as usable seating
   * rather than intersecting the furniture.
   */
  return (
    <group
      position={[
        0.05,
        ROOM_FLOOR_Y,
        0.82,
      ]}
    >
      <primitive object={object} />
    </group>
  );
}

function BookshelfAsset() {
  const { scene } = useGLTF(
    "/objects/archive/victorian_bookshelf.glb",
  );

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);

      // Slightly stronger lift because the bookshelf is the most visually
      // suppressed of the three production furniture assets.
      mesh.material = liftMeshMaterials(mesh.material, 0.15);

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    // The source model's long axis is Z. Turn it to the room's X axis and
    // orient the finished face into the room, away from the wall.
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // Preserve the existing placeholder envelope.
    const targetWidth = 3.00;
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
    <group
      position={[
        -2.05,
        ROOM_FLOOR_Y,
        -1.35,
      ]}
    >
      <primitive object={object} />
    </group>
  );
}


function CorniceAsset() {
  const { scene: legacyScene } = useGLTF(CORNICE_MODEL_PATH);
  const { scene: crownScene } = useGLTF(CROWN_MOULDING_MODEL_PATH);

  const crownModule = useMemo(() => {
    /*
     * The supplied GLB is already authored with X as the long run, Y as
     * vertical height, and Z as wall projection. Do not remap its axes.
     *
     * More importantly, bake the GLB hierarchy into fresh mesh geometry before
     * fitting it. This avoids relying on the source scene's nested FBX/GLTF
     * transforms when the module is cloned repeatedly around the room.
     */
    const textureLoader = new THREE.TextureLoader();
    const woodDiffuse = textureLoader.load(CORNICE_WOOD_DIFFUSE_PATH);
    const woodNormal = textureLoader.load(CORNICE_WOOD_NORMAL_PATH);
    const woodArm = textureLoader.load(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
    );

    woodDiffuse.colorSpace = THREE.SRGBColorSpace;
    woodDiffuse.wrapS = THREE.RepeatWrapping;
    woodDiffuse.wrapT = THREE.RepeatWrapping;
    woodDiffuse.repeat.set(3.0, 1.2);
    woodDiffuse.anisotropy = 8;

    woodNormal.colorSpace = THREE.NoColorSpace;
    woodNormal.wrapS = THREE.RepeatWrapping;
    woodNormal.wrapT = THREE.RepeatWrapping;
    woodNormal.repeat.copy(woodDiffuse.repeat);
    woodNormal.anisotropy = 8;

    woodArm.colorSpace = THREE.NoColorSpace;
    woodArm.wrapS = THREE.RepeatWrapping;
    woodArm.wrapT = THREE.RepeatWrapping;
    woodArm.repeat.copy(woodDiffuse.repeat);
    woodArm.anisotropy = 8;

    crownScene.updateMatrixWorld(true);

    const object = new THREE.Group();

    crownScene.traverse((child: THREE.Object3D) => {
      if (!(child instanceof THREE.Mesh)) return;

      child.updateWorldMatrix(true, false);

      const geometry = child.geometry.clone();
      geometry.applyMatrix4(child.matrixWorld);

      /*
       * The supplied asset's finished/profiled face is authored toward the
       * opposite side of its depth axis. Turn the baked geometry around its
       * vertical axis once, so the finished face is the inward-facing side
       * when the four wall runs use their existing per-wall rotations.
       *
       * This is a geometry correction, not a wall-placement change.
       */
      geometry.applyMatrix4(
        new THREE.Matrix4().makeRotationY(Math.PI),
      );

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
        fittedMaterials.length === 1
          ? fittedMaterials[0]
          : fittedMaterials,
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
    const targetDepth = 0.20;

    object.scale.set(
      size.x > 0.0001 ? targetLength / size.x : 1,
      size.y > 0.0001 ? targetHeight / size.y : 1,
      size.z > 0.0001 ? targetDepth / size.z : 1,
    );

    object.updateMatrixWorld(true);

    // Normalize the rendered bounds: centered on X, sitting on Y=0, and
    // starting at Z=0 so the wall-facing edge can be placed deterministically.
    bounds = new THREE.Box3().setFromObject(object);
    const center = new THREE.Vector3();
    bounds.getCenter(center);
    object.position.set(
      -center.x,
      -bounds.min.y,
      -bounds.min.z,
    );

    object.updateMatrixWorld(true);

    return object;
  }, [crownScene]);

  const legacyCorniceModule = useMemo(() => {
    const source = legacyScene.getObjectByName("Object_5");
    if (!(source instanceof THREE.Mesh)) return new THREE.Group();

    source.updateWorldMatrix(true, false);

    const geometry = source.geometry.clone();
    geometry.applyMatrix4(source.matrixWorld);

    const bounds = new THREE.Box3().setFromBufferAttribute(
      geometry.getAttribute("position") as THREE.BufferAttribute,
    );
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.22;
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    geometry.scale(fitScale, fitScale, fitScale);

    const fitted = new THREE.Box3().setFromBufferAttribute(
      geometry.getAttribute("position") as THREE.BufferAttribute,
    );
    const center = new THREE.Vector3();
    fitted.getCenter(center);
    geometry.translate(-center.x, -fitted.min.y, -center.z);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const textureLoader = new THREE.TextureLoader();
    const woodDiffuse = textureLoader.load(CORNICE_WOOD_DIFFUSE_PATH);
    const woodNormal = textureLoader.load(CORNICE_WOOD_NORMAL_PATH);
    const woodArm = textureLoader.load(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
    );

    woodDiffuse.colorSpace = THREE.SRGBColorSpace;
    woodDiffuse.wrapS = THREE.RepeatWrapping;
    woodDiffuse.wrapT = THREE.RepeatWrapping;
    woodDiffuse.repeat.set(2.5, 1.5);
    woodDiffuse.anisotropy = 8;

    woodNormal.colorSpace = THREE.NoColorSpace;
    woodNormal.wrapS = THREE.RepeatWrapping;
    woodNormal.wrapT = THREE.RepeatWrapping;
    woodNormal.repeat.copy(woodDiffuse.repeat);
    woodNormal.anisotropy = 8;

    woodArm.colorSpace = THREE.NoColorSpace;
    woodArm.wrapS = THREE.RepeatWrapping;
    woodArm.wrapT = THREE.RepeatWrapping;
    woodArm.repeat.copy(woodDiffuse.repeat);
    woodArm.anisotropy = 8;

    const materials = Array.isArray(source.material)
      ? source.material
      : [source.material];

    const material = materials.map((m) => {
      const clone = m.clone() as THREE.MeshStandardMaterial;
      clone.map = woodDiffuse;
      clone.normalMap = woodNormal;
      clone.roughnessMap = woodArm;
      clone.metalnessMap = null;
      clone.color.setRGB(0.78, 0.55, 0.36);
      clone.roughness = 0.72;
      clone.metalness = 0.0;
      clone.emissive.setRGB(0, 0, 0);
      clone.emissiveIntensity = 0;
      clone.normalScale.set(0.65, 0.65);
      return clone;
    });

    const mesh = new THREE.Mesh(
      geometry,
      material.length === 1 ? material[0] : material,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }, [legacyScene]);

  const makeCrownRun = (
    length: number,
    position: [number, number, number],
    rotationY: number,
  ) => {
    const run = new THREE.Group();
    const moduleLength = 1.05;
    const count = Math.max(1, Math.ceil(length / moduleLength));
    const spacing = length / count;

    for (let i = 0; i < count; i += 1) {
      const piece = crownModule.clone(true);
      piece.position.x += -length / 2 + spacing * (i + 0.5);
      run.add(piece);
    }

    run.position.set(...position);
    run.rotation.y = rotationY;
    return run;
  };

  const makeLegacyRun = (
    length: number,
    position: [number, number, number],
    rotationY: number,
  ) => {
    const moduleBounds = new THREE.Box3().setFromObject(legacyCorniceModule);
    const moduleSize = new THREE.Vector3();
    moduleBounds.getSize(moduleSize);

    const moduleLength = Math.max(moduleSize.z, 0.01);
    const count = Math.max(1, Math.ceil(length / moduleLength));
    const spacing = length / count;
    const run = new THREE.Group();

    for (let i = 0; i < count; i += 1) {
      const piece = legacyCorniceModule.clone(true);
      piece.position.z = -length / 2 + spacing * (i + 0.5);
      piece.scale.z *= 1.08;
      run.add(piece);
    }

    run.position.set(...position);
    run.rotation.y = rotationY;
    return run;
  };

  const crownY = ROOM_HEIGHT - 0.24;
  const wallInset = 0.09;

  return (
    <group>
      {/* Upper crown moulding remains only on the two side walls. */}
      <primitive
        object={makeCrownRun(
          ROOM_DEPTH + 0.18,
          [-SIDE_WALL_X + wallInset, crownY, ROOM_CENTER_Z],
          Math.PI / 2,
        )}
      />
      <primitive
        object={makeCrownRun(
          ROOM_DEPTH + 0.18,
          [SIDE_WALL_X - wallInset, crownY, ROOM_CENTER_Z],
          -Math.PI / 2,
        )}
      />

    </group>
  );
}

function WindowExteriorBlackSurround() {
  return (
    <mesh
      position={[
        0,
        WINDOW_CENTER_Y,
        BACK_WALL_Z - 2.55,
      ]}
    >
      <planeGeometry args={[18, 12]} />
      <meshBasicMaterial
        color="#000000"
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function WindowBackdrop() {
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const loaded = loader.load("/images/window-view.png");
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = THREE.ClampToEdgeWrapping;
    loaded.wrapT = THREE.ClampToEdgeWrapping;
    loaded.minFilter = THREE.LinearFilter;
    loaded.magFilter = THREE.LinearFilter;
    return loaded;
  }, []);

  return (
    <mesh
      position={[
        0,
        WINDOW_CENTER_Y - 0.35,
        BACK_WALL_Z - 1.50,
      ]}
    >
      <planeGeometry args={[8.0, 5.3333333333]} />
      <meshBasicMaterial
        map={texture}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function WindowExteriorBottomFog() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return null;
    }

    // A soft elliptical fog field: strongest at the lower center,
    // fading toward both the top and the side edges. This avoids
    // exposing the rectangular boundary of the fog plane.
    const gradient = ctx.createRadialGradient(
      256,
      256,
      20,
      256,
      256,
      330,
    );

    gradient.addColorStop(0, "rgba(12, 16, 20, 0.92)");
    gradient.addColorStop(0.28, "rgba(18, 25, 30, 0.72)");
    gradient.addColorStop(0.55, "rgba(24, 32, 38, 0.36)");
    gradient.addColorStop(0.78, "rgba(24, 32, 38, 0.10)");
    gradient.addColorStop(1, "rgba(24, 32, 38, 0)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  }, []);

  if (!texture) {
    return null;
  }

  return (
    <mesh
      position={[
        0,
        WINDOW_CENTER_Y - 1.35,
        BACK_WALL_Z - 1.75,
      ]}
    >
      <planeGeometry args={[8.0, 3.0]} />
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
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();

  useFrame(() => {
    // Extremely restrained camera-responsive parallax. The movement is
    // intentionally tiny so the photograph never reads as a floating screen.
    if (!groupRef.current) {
      return;
    }

    groupRef.current.position.x = THREE.MathUtils.clamp(
      camera.position.x * 0.025,
      -0.06,
      0.06,
    );

    groupRef.current.position.y = THREE.MathUtils.clamp(
      (camera.position.y - WINDOW_CENTER_Y) * 0.018,
      -0.035,
      0.035,
    );
  });

  return (
    <group
      ref={groupRef}
      position={[0, 0, BACK_WALL_Z - 1.08]}
    />
  );
}

function WindowAsset() {
  const { scene } = useGLTF(
    "/objects/archive/wooden_double_hung_window.glb",
  );

  const object = useMemo(() => {
    // Diagnostic baseline: preserve the uploaded GLB's authored hierarchy and
    // materials completely. No rotation, flattening, recentering, or custom
    // transparency is applied here. This establishes that the replacement
    // geometry itself renders before we add the glass pass back.
    const root = scene.clone(true);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      child.visible = true;
      child.castShadow = false;
      child.receiveShadow = false;
    });

    root.scale.setScalar(WINDOW_HEIGHT / 6.93259106);

    // The source mesh starts just above Y=0. Seat that tiny offset at the
    // opening floor without changing the authored X/Z placement.
    root.position.y =
      -(0.013801 * WINDOW_HEIGHT / 6.93259106);

    root.updateMatrixWorld(true);

    return root;
  }, [scene]);

  return (
    <group
      position={[
        0,
        ROOM_HEIGHT / 2 - WINDOW_HEIGHT / 2,
        BACK_WALL_Z + 0.105,
      ]}
      rotation={[0, Math.PI, 0]}
    >
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload("/objects/archive/wooden_double_hung_window.glb");

function PersianRugAsset() {
  const { scene } = useGLTF("/objects/archive/persian_tabriz_pictorial_carpet.glb");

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
      // Source mesh is ~3.61 m × 2.62 m and is already floor-oriented.
      // Keep it at 1:1 scale for the first placement pass.
      position={[0, 0.012, 0.15]}
      scale={[1, 1, 1]}
    />
  );
}

useGLTF.preload("/objects/archive/persian_tabriz_pictorial_carpet.glb");

function DeskLampAsset() {
  const { scene } = useGLTF(
    "/objects/archive/desk_lamp.glb",
  );

  const object = useMemo(() => {
    /*
     * Normalize the lamp from its actual rendered bounds. The source GLB
     * is centered around its authored origin, with the visible base below
     * Y=0. Do not trust that origin as the desk contact point.
     */
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    /*
     * The supplied lamp is already upright: its long axis is Y and its
     * broad shade sits above the narrow stem. Preserve that orientation.
     */
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // A 0.50 m lamp is proportionate to the established 0.92 m work surface.
    const targetHeight = 0.50;
    const fitScale =
      size.y > 0.0001 ? targetHeight / size.y : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    /*
     * Ground the visible base at local Y=0 and center only the horizontal
     * footprint. This makes the parent group's Y coordinate the exact desk
     * contact plane rather than relying on the GLB origin.
     */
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
      position={[
        -1.05,
        0.98,
        -0.62,
      ]}
      // Keep the approved placement and increase only the horizontal
      // rotation so the lamp sits more naturally askew on the desk.
      rotation={[
        0,
        0.32,
        0,
      ]}
      userData={{ interactable: "desk-lamp" }}
      name="archive-desk-lamp"
    >
      <primitive object={object} />
      {/* Raycast volume covering the lamp shade and switch stem */}
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.52, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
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
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      // The source asset includes presentation/background planes.
      // Only the actual terminal meshes belong in the Archive room.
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
      mesh.visible = true;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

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
    <group position={position} rotation={rotation}>
      <primitive object={object} />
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
  const object = useMemo(() => {
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();
    const doorEntries: Array<{
      mesh: THREE.Mesh;
      pivot: THREE.Group;
      side: "left" | "right";
    }> = [];

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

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
        if (material.name === "lambert8" && "color" in material) {
          material.color.setHSL(0.075, 0.22, 0.24);
          if ("roughness" in material) {
            material.roughness = 0.82;
          }
        }

        // The corner cupboard's source texture is much too orange for the
        // archive. Multiply its wood texture toward a darker, muted walnut
        // while preserving the authored grain.
        if (material.name === "CPB0003_Textures" && "color" in material) {
          // The source wood has a strongly orange baked albedo. Use a
          // deliberately cool, desaturated brown multiplier so the existing
          // grain remains visible but the cabinet reads with the same dark
          // brown character as the archive furniture.
          material.color.setRGB(0.30, 0.20, 0.17);
          if ("roughness" in material) {
            material.roughness = 0.80;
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
        pivot.name = isLeftDoor ? "curio-left-door-pivot" : "curio-right-door-pivot";
        pivot.position.copy(hinge);

        const inversePivot = new THREE.Matrix4().makeTranslation(
          -hinge.x,
          -hinge.y,
          -hinge.z,
        );
        mesh.matrix.copy(inversePivot.multiply(originalMatrix));

        pivot.add(mesh);
        flattened.add(pivot);

        doorEntries.push({
          mesh,
          pivot,
          side: isLeftDoor ? "left" : "right",
        });
        return;
      }

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale =
      size.y > 0.0001
        ? targetHeight / size.y
        : 1;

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

  useFrame((_, delta) => {
    const targetLeft = open ? -Math.PI * 0.58 : 0;
    const targetRight = open ? Math.PI * 0.58 : 0;

    // Look up the already-created hinge groups during the animation frame.
    // This avoids mutating React refs during render while keeping the GLB
    // geometry and authored hinge transforms intact.
    const leftDoor = object.getObjectByName("curio-left-door-pivot");
    const rightDoor = object.getObjectByName("curio-right-door-pivot");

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

  const toggleDoors = () => {
    setOpen((value) => !value);
  };

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />

      {/* Reliable interaction target for the cabinet. It covers the actual
          fitted cabinet volume rather than assuming the GLB's original local
          coordinates. It is visually transparent but remains raycastable. */}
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

  const object = useMemo(() => {
    const root = scene.clone(true);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      child.castShadow = false;
      child.receiveShadow = true;

      child.material = Array.isArray(child.material)
        ? child.material.map((material) => material.clone())
        : child.material.clone();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        if (
          material.name === "CPB0003_Textures" &&
          "color" in material
        ) {
          material.color.setRGB(0.42, 0.27, 0.21);
          if ("roughness" in material) {
            material.roughness = 0.80;
          }
        }
      });
    });

    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale =
      size.y > 0.0001 ? targetHeight / size.y : 1;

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

    root.updateMatrixWorld(true);

    return root;
  }, [scene, targetHeight]);

  useFrame((_, delta) => {
    // The source GLB has a real door node with its origin at the door edge,
    // which is the useful hinge pivot. Its window/glass is a sibling with the
    // same transform, so both pieces rotate together.
    const door = object.getObjectByName("#CPB0003_Door");
    const window = object.getObjectByName("#CPB0003_Door_Window");

    // The GLB's door lies in its local X/Y plane after the asset's
    // Sketchfab root transform, so its actual hinge axis is local Z.
    // Rotating Y was causing the door to pitch vertically instead of
    // swinging outward.
    const target = open ? Math.PI * 0.62 : 0;

    if (door) {
      door.rotation.z = THREE.MathUtils.damp(
        door.rotation.z,
        target,
        7,
        delta,
      );
    }

    if (window) {
      window.rotation.z = THREE.MathUtils.damp(
        window.rotation.z,
        target,
        7,
        delta,
      );
    }
  });

  const toggleDoor = () => {
    setOpen((value) => !value);
  };

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />

      {/* Two generous click regions cover the two halves of the glass door.
          The GLB itself contains one physical door assembly, not two
          independently hinged doors, so both regions operate that actual
          hinge rather than inventing a second door. */}
      <mesh
        position={[-0.22, 1.12, 0.34]}
        onClick={toggleDoor}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[0.42, 1.60, 0.06]} />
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
        <boxGeometry args={[0.42, 1.60, 0.06]} />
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
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((material) => material.clone())
        : child.material.clone();
    });

    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale =
      size.y > 0.0001 ? targetHeight / size.y : 1;

    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    // Normalize the fixture so the parent position is its wall mounting
    // center while preserving the authored proportions.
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
  excludeMeshes = [],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
  excludeMeshes?: string[];
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);

      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.visible = true;

      // The cabinet has a dedicated interaction volume below. Prevent its
      // visual meshes from consuming the pointer ray before that volume gets
      // a chance to receive the click.
      mesh.raycast = () => {};

      // Clone materials so this prop cannot mutate the source GLB.
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

      // The investigation-board GLB uses lambert8 for its wooden frame and
      // lambert38 for the board face. Keep the image untouched while making
      // the frame less orange/saturated so it belongs in the room.
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      materials.forEach((material) => {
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

    /*
     * Fit from the actual rendered bounds, not the GLTF origin.
     * Every desk prop gets a predictable physical height.
     */
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale =
      size.y > 0.0001
        ? targetHeight / size.y
        : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    /*
     * Ground the visible bottom at local Y=0 and center the horizontal
     * footprint. The parent position therefore represents the exact
     * desk-contact point.
     */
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
    >
      <primitive object={object} />
    </group>
  );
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
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = true;
      // These are mid/background dressing assets. Reuse the GLB's existing
      // material references instead of cloning a full material set per mesh.
      // The authored textures remain intact, but we avoid needless material
      // object duplication.
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001
      ? targetHeight / size.y
      : 1;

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

function WorldMapWallAsset() {
  const mapTexture = useMemo(() => {
    const texture = new THREE.TextureLoader().load(
      "/images/archive/maps/larousse-world-map-1900.jpg",
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);

  const astroTexture = useMemo(() => {
    const texture = new THREE.TextureLoader().load(
      "/objects/archive/astro.jpg",
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);

  const astroMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: astroTexture,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0,
        side: THREE.FrontSide,
      }),
    [astroTexture],
  );

  const botanyTexture = useMemo(() => {
    const texture = new THREE.TextureLoader().load(
      "/objects/archive/botany.png",
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);

  const botanyMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: botanyTexture,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0,
        side: THREE.FrontSide,
      }),
    [botanyTexture],
  );

  const mapMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: mapTexture,
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0,
        side: THREE.FrontSide,
      }),
    [mapTexture],
  );

  // All materials below are map-specific. Nothing is shared with the room
  // shell, furniture, filing cabinets, desk dressing, or other GLBs.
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
    const texture = new THREE.TextureLoader().load(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2.8, 1.0);
    texture.anisotropy = 4;
    return texture;
  }, []);

  const frameWoodNormal = useMemo(() => {
    const texture = new THREE.TextureLoader().load(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
    );
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2.8, 1.0);
    texture.anisotropy = 4;
    return texture;
  }, []);

  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frameWoodTexture,
        normalMap: frameWoodNormal,
        color: new THREE.Color(1.58, 1.18, 0.88),
        roughness: 0.50,
        emissive: new THREE.Color(0.030, 0.014, 0.006),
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
      if (!(child instanceof THREE.Mesh)) {
        return;
      }
      child.castShadow = false;
      child.receiveShadow = true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((material) => material.clone());
      } else {
        child.material = child.material.clone();
      }
    });
    return root;
  }, [mapLightScene]);

  useEffect(() => {
    return () => {
      mapTexture.dispose();
      astroTexture.dispose();
      botanyTexture.dispose();
      mapMaterial.dispose();
      astroMaterial.dispose();
      backingMaterial.dispose();
      frameMaterial.dispose();
      frameLipMaterial.dispose();
      frameWoodTexture.dispose();
      frameWoodNormal.dispose();
      brassMaterial.dispose();
      paperMaterial.dispose();
      inkMaterial.dispose();
    };
  }, [
    mapTexture,
    astroTexture,
    botanyTexture,
    botanyMaterial,
    mapMaterial,
    astroMaterial,
    backingMaterial,
    frameMaterial,
    frameLipMaterial,
    frameWoodTexture,
    frameWoodNormal,
    brassMaterial,
    paperMaterial,
    inkMaterial,
  ]);

  // The cropped Larousse page is 2048 x 1348 px. Increase the established
  // footprint modestly so the map has proper architectural authority on the
  // open wall, while preserving the source aspect ratio exactly.
  const mapWidth = 2.90;
  const mapHeight = mapWidth * (1348 / 2048);
  const frameWidth = 0.075;
  const outerWidth = mapWidth + frameWidth * 2;
  const outerHeight = mapHeight + frameWidth * 2;

  return (
    <group
      position={[3.30, 1.85, 2.05]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      {/* The map remains landscape: long edges run left-to-right on the wall. */}

      {/* Shallow archival backing board. */}
      <mesh position={[0, 0, -0.014]} material={backingMaterial}>
        <boxGeometry args={[outerWidth + 0.035, outerHeight + 0.035, 0.028]} />
      </mesh>

      {/* Refined one-piece hardwood frame. The frame is an actual beveled ring,
          so the corners are continuous and the front profile catches light like
          finished joinery rather than four intersecting boxes. */}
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
          bevelSize: 0.010,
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

      {/* A very narrow dark inner bead separates the map paper from the main
          timber. It is inset rather than sitting on top as a second crude bar. */}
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
          depth: 0.010,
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

      {/* The original historical map remains the visible archival surface. */}
      <mesh
        position={[0, 0, 0.004]}
        material={mapMaterial}
        userData={{ interactable: "archive-map" }}
      >
        <planeGeometry args={[mapWidth, mapHeight]} />
      </mesh>

      {/* Small brass retaining caps make the installation read as a mounted
          institutional reference sheet rather than a floating texture. */}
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

      {/* Small institutional identification plate below the map. */}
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

      {/* One archival reference plate beside the map. The supplied cropped
          astronomical image is used directly as the paper face; the mounting
          pin is scene geometry, so the source image remains untouched. */}
      <group position={[-outerWidth / 2 - 0.24, 0.16, 0.012]} rotation={[0, 0, -0.035]}>
        {/* Solid paper backing. The image sits just proud of it, eliminating
            coplanar/z-fighting surfaces. */}
        <mesh material={paperMaterial} position={[0, 0, 0]}>
          <boxGeometry args={[0.34, 0.48, 0.012]} />
        </mesh>
        <mesh
          material={astroMaterial}
          position={[0, 0, 0.009]}
        >
          <planeGeometry args={[0.326, 0.466]} />
        </mesh>

        {/* Refined brass mounting tacks: shallow domed heads with a small
            darker center, rather than flat cylinders. */}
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
            <mesh
              position={[0, 0, 0.014]}
              material={inkMaterial}
            >
              <sphereGeometry args={[0.006, 12, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      <group position={[outerWidth / 2 + 0.20, -0.08, 0.012]} rotation={[0, 0, 0.025]}>
        <mesh material={paperMaterial}>
          <boxGeometry args={[0.30, 0.40, 0.012]} />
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

      {/* Dedicated map light. The supplied GLB is used as the physical fixture;
          only its local transform and its local illumination are controlled here. */}
      {/* The supplied lamp is already authored in its intended upright wall-sconce
          orientation: the wooden backplate is the wall-facing rear surface, while
          the black fixture projects into the room. Keep its local orientation intact. */}
      <group
        position={[0, outerHeight / 2 + 0.28, 0.055]}
        rotation={[0, Math.PI / 2 + Math.PI, 0]}
      >
        <primitive object={mapLight} scale={0.55} />
        <pointLight
          position={[0.09, -0.22, 0.02]}
          intensity={0.42}
          distance={3.2}
          decay={2}
          color="#d8b77c"
          castShadow={false}
          shadow-bias={-0.0002}
          shadow-normalBias={0.02}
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
  const { scene } = useGLTF(
    "/objects/archive/antique_wall_light.glb",
  );

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);

    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);

      // The source sconce includes an emissive map. Keep the map, but reduce
      // its contribution so the fixture remains a secondary practical rather
      // than competing visually with the desk lamp.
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
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    // The source asset is centered on its authored origin. Preserve its
    // authored orientation and normalize from the actual rendered bounds.
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // Compact wall fixture sized for the wall above the cabinet.
    const targetHeight = 0.58;
    const fitScale =
      size.y > 0.0001 ? targetHeight / size.y : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    // Normalize visible geometry so the parent controls the mounting point.
    flattened.position.set(
      -fittedCenter.x,
      -fittedCenter.y,
      -fittedCenter.z,
    );

    flattened.updateMatrixWorld(true);

    return flattened;
  }, [scene]);

  return (
    <group
      position={position}
      rotation={rotation}
    >
      <primitive object={object} />
      {hasPracticalLight && (
        <pointLight
          position={[0, 0.12, -0.10]}
          intensity={2.35}
          distance={3.4}
          decay={2}
          color="#dfba7a"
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
      {/* Institutional sloped-front wooden speaker housing */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[0.32, 0.40, 0.16]} />
        <meshStandardMaterial color="#302418" roughness={0.78} metalness={0.06} />
      </mesh>
      {/* Dark textured acoustic cloth grille */}
      <mesh position={[0, 0.02, 0.082]}>
        <planeGeometry args={[0.25, 0.28]} />
        <meshStandardMaterial color="#161412" roughness={0.92} metalness={0.02} />
      </mesh>
      {/* Stamped archival brass inventory label */}
      <mesh position={[0, -0.15, 0.083]}>
        <planeGeometry args={[0.16, 0.03]} />
        <meshStandardMaterial color="#8e7344" roughness={0.45} metalness={0.75} />
      </mesh>
      {/* Raycast target volume */}
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.40, 0.48, 0.26]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

function AtmosphericDust() {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const values: number[] = [];

    // Deliberately sparse and concentrated around the working area.
    // This is a quiet environmental cue, not a particle effect.
    const samples = [
      [-1.35, 1.62, -0.92],
      [-0.92, 1.18, -0.64],
      [-0.48, 1.48, -1.05],
      [-0.12, 1.02, -0.58],
      [0.32, 1.72, -0.84],
      [0.76, 1.34, -0.66],
      [1.12, 1.92, -0.98],
      [1.48, 1.16, -0.78],
      [-1.68, 2.02, -1.08],
      [0.08, 2.28, -1.16],
      [0.96, 2.18, -1.02],
      [-0.34, 1.05, -0.36],
    ];

    for (const [x, y, z] of samples) {
      values.push(x, y, z);
    }

    return new Float32Array(values);
  }, []);

  useFrame(({ clock }) => {
    const points = pointsRef.current;
    if (!points) {
      return;
    }

    const t = clock.getElapsedTime();
    points.rotation.y = Math.sin(t * 0.035) * 0.025;
    points.position.y = Math.sin(t * 0.11) * 0.012;
    points.position.x = Math.sin(t * 0.071) * 0.008;
  });

  return (
    <points
      ref={pointsRef}
      position={[0, 0, 0]}
      renderOrder={2}
    >
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>

      <pointsMaterial
        color="#d7c9ad"
        size={0.018}
        sizeAttenuation
        transparent
        opacity={0.16}
        depthWrite={false}
      />
    </points>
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
      if (!(child instanceof THREE.Mesh)) {
        return;
      }

      const mesh = child.clone(true);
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
      position={[
        2.45,
        ROOM_FLOOR_Y,
        -1.45,
      ]}
      userData={{ interactable: "field-case-storage" }}
      name="field-case-storage"
    >
      <group position={offset} scale={fitScale}>
        <primitive object={bodyObject} />
        <group ref={drawerRef}>
          <primitive object={drawerObject} />
          {!caseRetrieved && (
            <Case01FolderObject
              position={[0.0, 0.40, 0.05]}
              rotation={[-0.15, 0.04, 0]}
              scale={0.28}
              interactable={drawerOpen}
            />
          )}
        </group>
      </group>
      {/* Invisible raycast helper volume for the cabinet */}
      <mesh position={[0, 0.54, 0]}>
        <boxGeometry args={[1.75, 1.15, 0.95]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

const REPOSITORY_PRELOAD_ASSETS = [
  "/objects/repository/circular_wooden_bookshelf.glb",
  "/objects/repository/artifactbookshelf.glb",
  "/objects/repository/game_ready_pbr_microscope.glb",
  "/objects/repository/pestle_and_mortar.glb",
  "/objects/repository/apothecary_wooden_specimen_jar_prop.glb",
  "/objects/repository/eth_tellurium_with_lunarium.glb",
  "/objects/repository/vintage_radio.glb",
  "/objects/repository/antique_wooden_table.glb",
  "/objects/repository/camera.glb",
  "/objects/repository/latex_gloves_fallen.glb",
  "/objects/repository/electronic_scale.glb",
  "/objects/repository/digital_measuring_caliper_preciva.glb",
  "/objects/repository/1920s_gooseneck_desk_lamp.glb",
  "/objects/repository/wooden_retro_desk.glb",
  "/objects/repository/reel-to-reel_tape_recorder.glb",
  "/objects/repository/vintage_wooden_table_with_lower_shelf.glb",
  "/objects/repository/ceiling_lamp_flower_style.glb",
  "/objects/repository/sci-fi_wall_light.glb",
  "/objects/repository/classic_wooden_double_door_-_4096px2.glb",
];

for (const assetPath of REPOSITORY_PRELOAD_ASSETS) {
  useGLTF.preload(assetPath);
}

const REPOSITORY_WIDTH = 9.00;
const REPOSITORY_DEPTH = 8.00;
const REPOSITORY_SIDE_WALL_INSET = 0.04;
// Start exactly at the Carrel doorway plane so the existing architectural
// opening leads directly into the repository. There is intentionally no
// repository front wall or threshold slab to block the passage.
const REPOSITORY_FRONT_Z = FRONT_WALL_Z;
const REPOSITORY_BACK_Z = REPOSITORY_FRONT_Z + REPOSITORY_DEPTH;
const REPOSITORY_CENTER_Z =
  (REPOSITORY_FRONT_Z + REPOSITORY_BACK_Z) / 2;
const REPOSITORY_WALL_HEIGHT = ROOM_HEIGHT;

// Side-door openings are derived from the inspected GLB dimensions.
// The doors are rotated onto the side walls, so source X becomes Z.
const REPOSITORY_DOOR_SOURCE_WIDTH = 3.106;
const REPOSITORY_DOOR_SOURCE_HEIGHT = 2.460;
const REPOSITORY_DOOR_TARGET_HEIGHT = 2.72;
const REPOSITORY_DOOR_FITTED_WIDTH =
  REPOSITORY_DOOR_SOURCE_WIDTH *
  (REPOSITORY_DOOR_TARGET_HEIGHT / REPOSITORY_DOOR_SOURCE_HEIGHT);
const REPOSITORY_DOOR_SIDE_INSET = 0.06;
const REPOSITORY_DOOR_OPENING_WIDTH =
  REPOSITORY_DOOR_FITTED_WIDTH - REPOSITORY_DOOR_SIDE_INSET * 2;
const REPOSITORY_DOOR_OPENING_HEIGHT = REPOSITORY_DOOR_TARGET_HEIGHT;
const REPOSITORY_LEFT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z - 0.20;
const REPOSITORY_RIGHT_DOOR_CENTER_Z = REPOSITORY_CENTER_Z + 0.20;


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
    const template = getCachedStaticAsset(path, scene);
    const object = template.clone(true);

    object.children.forEach((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = false;
    });

    object.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(object, true);
    const size = bounds.getSize(new THREE.Vector3());
    const uniformScale =
      size.y > 0.0001 ? targetHeight / size.y : 1;

    object.scale.setScalar(uniformScale);
    object.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(object, true);
    const center = fitted.getCenter(new THREE.Vector3());
    object.position.set(
      -center.x,
      -fitted.min.y,
      -center.z,
    );
    object.updateMatrixWorld(true);

    return object;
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
        targetHeight={2.20}
        rotationY={0.10}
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
        targetHeight={2.20}
        rotationY={-0.10}
      />
    </group>
  );
}

const REPOSITORY_SHELF_PROP_TEMPLATE_CACHE = new Map<string, THREE.Group>();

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

    // The vintage radio GLB contains two mirrored radio props in one file.
    // Keep only the positive-X half when this prop is requested as a single radio.
    if (keepPositiveXOnly) {
      const worldBox = new THREE.Box3().setFromObject(node, true);
      if (worldBox.getCenter(new THREE.Vector3()).x <= 0) return;
    }

    // Class A fix: Share geometry and materials directly from Drei useGLTF cache.
    // Accomplish relative positioning via mesh transform rather than cloning and baking vertices.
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
  const uniformScale = largestAxis > 0.0001
    ? targetSize / largestAxis
    : 1;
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
    // Class B: clone the Object3D hierarchy for independent instance placement.
    // Geometries and materials are shared references, avoiding buffer duplication.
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
  // Put the display objects on the actual top surfaces of the circular shelves.
  // Keep them slightly aisle-facing so they remain visible from the room.
  const leftShelfTopY = ROOM_FLOOR_Y + 2.20;
  const rightShelfTopY = ROOM_FLOOR_Y + 2.20;

  return (
    <group name="repository-circular-shelf-contents">
      {/* Left circular shelf: microscope + small examination objects on top */}
      <RepositoryShelfPropAsset
        path="/objects/repository/game_ready_pbr_microscope.glb"
        position={[-3.22, leftShelfTopY, shelfZ - 0.48]}
        targetSize={0.68}
        rotationY={-0.18}
      />
      <RepositoryShelfPropAsset
        path="/objects/repository/pestle_and_mortar.glb"
        position={[-2.72, leftShelfTopY, shelfZ - 0.42]}
        targetSize={0.40}
        rotationY={0.16}
      />
      <RepositoryShelfPropAsset
        path="/objects/repository/apothecary_wooden_specimen_jar_prop.glb"
        position={[-3.03, leftShelfTopY, shelfZ - 0.72]}
        targetSize={0.42}
        rotationY={-0.10}
      />

      {/* Right circular shelf: lunarium on top */}
      <RepositoryShelfPropAsset
        path="/objects/repository/eth_tellurium_with_lunarium.glb"
        position={[3.05, rightShelfTopY, shelfZ - 0.48]}
        targetSize={1.20}
        rotationY={0.28}
      />

      {/* Vintage radio: move it beside the reel-to-reel station rather than
          treating it as shelf storage. */}
      <RepositoryShelfPropAsset
        path="/objects/repository/vintage_radio.glb"
        position={[-1.28, ROOM_FLOOR_Y + 1.00, REPOSITORY_FRONT_Z + 0.62]}
        targetSize={0.63}
        rotationY={3.261592653589793}
        keepPositiveXOnly
      />
    </group>
  );
}

function RepositoryExaminationTable() {
  const { scene } = useGLTF(
    "/objects/repository/antique_wooden_table.glb",
  );

  const object = useMemo(() => {
    /*
     * First resolve and inspect the complete GLB hierarchy.
     * No mesh is extracted and no transform is discarded until the authored
     * hierarchy has been evaluated in world space.
     */
    scene.updateMatrixWorld(true);

    const hierarchy: string[] = [];
    const meshDiagnostics: string[] = [];

    scene.traverse((node) => {
      const worldPosition = new THREE.Vector3();
      const worldScale = new THREE.Vector3();
      const worldQuaternion = new THREE.Quaternion();

      node.getWorldPosition(worldPosition);
      node.getWorldScale(worldScale);
      node.getWorldQuaternion(worldQuaternion);

      hierarchy.push(
        [
          `node=${node.name || "(unnamed)"}`,
          `type=${node.type}`,
          `localPos=${node.position.toArray().map((v) => v.toFixed(6)).join(",")}`,
          `localRot=${node.rotation.x.toFixed(6)},${node.rotation.y.toFixed(6)},${node.rotation.z.toFixed(6)}`,
          `localScale=${node.scale.toArray().map((v) => v.toFixed(6)).join(",")}`,
          `worldPos=${worldPosition.toArray().map((v) => v.toFixed(6)).join(",")}`,
          `worldScale=${worldScale.toArray().map((v) => v.toFixed(6)).join(",")}`,
          `worldQuat=${[
            worldQuaternion.x,
            worldQuaternion.y,
            worldQuaternion.z,
            worldQuaternion.w,
          ].map((v) => v.toFixed(6)).join(",")}`,
        ].join(" | "),
      );

      if (node instanceof THREE.Mesh) {
        const positionAttribute = node.geometry.getAttribute("position");

        if (positionAttribute) {
          const geometryBounds = new THREE.Box3().setFromBufferAttribute(
            positionAttribute as THREE.BufferAttribute,
          );
          const geometrySize = geometryBounds.getSize(
            new THREE.Vector3(),
          );

          meshDiagnostics.push(
            [
              `mesh=${node.name || "(unnamed)"}`,
              `geometryMin=${geometryBounds.min.toArray().map((v) => v.toFixed(6)).join(",")}`,
              `geometryMax=${geometryBounds.max.toArray().map((v) => v.toFixed(6)).join(",")}`,
              `geometrySize=${geometrySize.toArray().map((v) => v.toFixed(6)).join(",")}`,
            ].join(" | "),
          );
        }
      }
    });

    const authoredBounds = new THREE.Box3().setFromObject(scene, true);
    const authoredSize = authoredBounds.getSize(new THREE.Vector3());
    const authoredCenter = authoredBounds.getCenter(new THREE.Vector3());

    console.info(
      "[Vanishing Points] antique_wooden_table.glb hierarchy",
      hierarchy,
    );
    console.info(
      "[Vanishing Points] antique_wooden_table.glb mesh geometry diagnostics",
      meshDiagnostics,
    );
    console.info(
      "[Vanishing Points] antique_wooden_table.glb world bounds",
      {
        min: authoredBounds.min.toArray(),
        max: authoredBounds.max.toArray(),
        size: authoredSize.toArray(),
        center: authoredCenter.toArray(),
      },
    );

    /*
     * Now, and only now, flatten the fully resolved world transforms.
     * This preserves the visible result of every authored parent transform
     * while giving the finished table a clean local coordinate system.
     */
    const flattened = new THREE.Group();

    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) {
        return;
      }

      const geometry = node.geometry.clone();
      const sourceMaterials = Array.isArray(node.material)
        ? node.material
        : [node.material];

      const materials = sourceMaterials.map(
        (sourceMaterial: THREE.Material) => {
          const material = sourceMaterial.clone();

          if (material instanceof THREE.MeshStandardMaterial) {
            material.color.multiply(new THREE.Color("#765039"));
            // The examination surface should read as worn, low-sheen wood.
            // Preserve the existing color/texture while suppressing distracting
            // varnish-like highlights.
            material.roughness = 1.0;
            material.metalness = 0;

            // The GLB supplies a metallic/roughness texture. Its green
            // roughness channel was overriding the scalar roughness above
            // and is the reason the tabletop could remain visibly glossy.
            // Keep the wood base-color and normal detail, but remove only
            // the roughness map so the examination surface stays matte.
            material.roughnessMap = null;
          }

          return material;
        },
      );

      const mesh = new THREE.Mesh(
        geometry,
        materials.length === 1 ? materials[0] : materials,
      );

      mesh.applyMatrix4(node.matrixWorld);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      mesh.visible = true;

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);

    const resolvedBounds = new THREE.Box3().setFromObject(
      flattened,
      true,
    );
    const resolvedSize = resolvedBounds.getSize(
      new THREE.Vector3(),
    );

    if (
      !Number.isFinite(resolvedSize.x) ||
      !Number.isFinite(resolvedSize.y) ||
      !Number.isFinite(resolvedSize.z) ||
      resolvedSize.x <= 0 ||
      resolvedSize.y <= 0 ||
      resolvedSize.z <= 0
    ) {
      console.error(
        "[Vanishing Points] antique_wooden_table.glb has invalid visible bounds",
        resolvedSize.toArray(),
      );
      return new THREE.Group();
    }

    /*
     * After hierarchy resolution, Y is the physical vertical axis.
     * The larger of X/Z is treated as the long table axis. We fit the two
     * horizontal axes independently so the table cannot become undersized
     * merely because the source asset was authored with unusual proportions.
     */
    const longAxis =
      resolvedSize.x >= resolvedSize.z ? "x" : "z";

    const targetWidth = 4.20;
    const targetDepth = 2.40;
    const targetHeight = 1.00;

    const scaleX =
      longAxis === "x"
        ? targetWidth / resolvedSize.x
        : targetDepth / resolvedSize.x;

    const scaleY = targetHeight / resolvedSize.y;

    const scaleZ =
      longAxis === "z"
        ? targetWidth / resolvedSize.z
        : targetDepth / resolvedSize.z;

    flattened.scale.set(
      scaleX,
      scaleY,
      scaleZ,
    );
    flattened.updateMatrixWorld(true);

    /*
     * Canonical local origin:
     *   X = footprint center
     *   Z = footprint center
     *   Y = lowest visible point
     */
    const fittedBounds = new THREE.Box3().setFromObject(
      flattened,
      true,
    );
    const fittedCenter = fittedBounds.getCenter(
      new THREE.Vector3(),
    );

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);

    const finalBounds = new THREE.Box3().setFromObject(
      flattened,
      true,
    );
    const finalSize = finalBounds.getSize(
      new THREE.Vector3(),
    );

    console.info(
      "[Vanishing Points] antique_wooden_table.glb normalized",
      {
        sourceWorldSize: resolvedSize.toArray(),
        longAxis,
        targetSize: [
          targetWidth,
          targetHeight,
          targetDepth,
        ],
        finalSize: finalSize.toArray(),
        finalMinY: finalBounds.min.y,
      },
    );

    return flattened;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[
        0,
        ROOM_FLOOR_Y,
        tableCenterZ,
      ]}
      rotation={[0, Math.PI / 2, 0]}
      name="repository-examination-table"
    >
      <primitive object={object} />
    </group>
  );
}


function RepositoryExaminationCamera() {
  const { scene } = useGLTF(
    "/objects/repository/camera.glb",
  );

  const camera = useMemo(() => {
    scene.updateMatrixWorld(true);

    // Preserve the supplied camera's authored geometry and materials. Bake
    // its authored transforms first, then fit the complete camera to a
    // believable tabletop size without changing its proportions.
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    source.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });

    const baked = new THREE.Group();
    for (const sourceMesh of meshes) {
      const geometry = sourceMesh.geometry.clone();
      geometry.applyMatrix4(sourceMesh.matrixWorld);

      const material = Array.isArray(sourceMesh.material)
        ? sourceMesh.material.map((mat) => mat.clone())
        : sourceMesh.material.clone();

      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      baked.add(mesh);
    }

    baked.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(baked, true);
    const size = bounds.getSize(new THREE.Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);
    const targetLargestAxis = 0.28;
    const uniformScale =
      largestAxis > 0.0001
        ? targetLargestAxis / largestAxis
        : 1;

    baked.scale.setScalar(uniformScale);
    baked.updateMatrixWorld(true);

    // Center the footprint and place the lowest visible point at the table
    // surface. No additional rotation is imposed on the supplied camera.
    const fitted = new THREE.Box3().setFromObject(baked, true);
    const center = fitted.getCenter(new THREE.Vector3());
    baked.position.set(
      -center.x,
      -fitted.min.y,
      -center.z,
    );
    baked.updateMatrixWorld(true);

    return baked;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[
        0.82,
        ROOM_FLOOR_Y + 1.00,
        tableCenterZ + 0.20,
      ]}
      name="repository-examination-camera"
    >
      <primitive object={camera} />
    </group>
  );
}


function RepositoryExaminationGloves() {
  const { scene } = useGLTF(
    "/objects/repository/latex_gloves_fallen.glb",
  );

  const gloves = useMemo(() => {
    scene.updateMatrixWorld(true);

    // Resolve the authored transforms first so the supplied fallen pose is
    // preserved. The source asset is modeled in meters but is much larger
    // than a real pair of examination gloves, so fit it to a compact,
    // believable tabletop footprint.
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetFootprint = 0.52;
    const horizontalSize = Math.max(size.x, size.z);
    const uniformScale =
      horizontalSize > 0.0001
        ? targetFootprint / horizontalSize
        : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    // Center the gloves on their own footprint and place their lowest point
    // just above the table surface. Keep the authored fallen orientation.
    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.set(
      -center.x,
      -fitted.min.y + 0.012,
      -center.z,
    );
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return source;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[
        0.15,
        ROOM_FLOOR_Y + 0.98,
        tableCenterZ - 0.15,
      ]}
      rotation={[0, Math.PI / 2, 0]}
      name="repository-examination-gloves"
    >
      <primitive object={gloves} />
    </group>
  );
}


function RepositoryExaminationElectronicScale() {
  const { scene } = useGLTF(
    "/objects/repository/electronic_scale.glb",
  );

  const scale = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    source.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });

    const baked = new THREE.Group();
    for (const sourceMesh of meshes) {
      const geometry = sourceMesh.geometry.clone();
      geometry.applyMatrix4(sourceMesh.matrixWorld);
      const material = Array.isArray(sourceMesh.material)
        ? sourceMesh.material.map((mat) => mat.clone())
        : sourceMesh.material.clone();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      baked.add(mesh);
    }

    baked.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(baked, true);
    const size = bounds.getSize(new THREE.Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);
    const targetLargestAxis = 0.672;
    const uniformScale = largestAxis > 0.0001
      ? targetLargestAxis / largestAxis
      : 1;
    baked.scale.setScalar(uniformScale);
    baked.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(baked, true);
    const center = fitted.getCenter(new THREE.Vector3());
    baked.position.set(-center.x, -fitted.min.y, -center.z);
    baked.updateMatrixWorld(true);
    return baked;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[-0.72, ROOM_FLOOR_Y + 1.00, tableCenterZ + 0.30]}
      rotation={[0, -Math.PI / 4 + 0.18, 0]}
      name="repository-examination-electronic-scale"
    >
      <primitive object={scale} />
    </group>
  );
}

function RepositoryExaminationCaliper() {
  const { scene } = useGLTF(
    "/objects/repository/digital_measuring_caliper_preciva.glb",
  );

  const caliper = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    source.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });

    const baked = new THREE.Group();
    for (const sourceMesh of meshes) {
      const geometry = sourceMesh.geometry.clone();
      geometry.applyMatrix4(sourceMesh.matrixWorld);
      const material = Array.isArray(sourceMesh.material)
        ? sourceMesh.material.map((mat) => mat.clone())
        : sourceMesh.material.clone();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      baked.add(mesh);
    }

    baked.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(baked, true);
    const size = bounds.getSize(new THREE.Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);
    const targetLargestAxis = 0.48;
    const uniformScale = largestAxis > 0.0001
      ? targetLargestAxis / largestAxis
      : 1;
    baked.scale.setScalar(uniformScale);
    baked.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(baked, true);
    const center = fitted.getCenter(new THREE.Vector3());
    baked.position.set(-center.x, -fitted.min.y, -center.z);
    baked.updateMatrixWorld(true);
    return baked;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[0.58, ROOM_FLOOR_Y + 1.00, tableCenterZ + 0.48]}
      rotation={[0, Math.PI / 2 - 0.18, 0]}
      name="repository-examination-caliper"
    >
      <primitive object={caliper} />
    </group>
  );
}


function RepositoryExaminationLamp() {
  const { scene } = useGLTF(
    "/objects/repository/1920s_gooseneck_desk_lamp.glb",
  );

  const object = useMemo(() => {
    /*
     * Attribution: "1920s Gooseneck Desk Lamps Type A" by
     * Mad_Lobster_Workshop, Sketchfab, CC Attribution license.
     *
     * The supplied GLB contains seven posed lamp meshes in one scene. We use
     * the first authored mesh rather than rendering all seven variants
     * side-by-side. Its authored Y axis is already vertical, so no
     * speculative axis remap is applied.
     */
    scene.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        meshes.push(node);
      }
    });

    const source = meshes[0];
    if (!source) {
      console.error(
        "[Vanishing Points] 1920s gooseneck lamp: no mesh found",
      );
      return new THREE.Group();
    }

    const geometry = source.geometry.clone();
    geometry.applyMatrix4(source.matrixWorld);

    const materialSource: THREE.Material[] = Array.isArray(source.material)
      ? source.material
      : [source.material];
    const materials = materialSource.map((material: THREE.Material) => {
      const clone = material.clone();
      if (clone instanceof THREE.MeshStandardMaterial) {
        clone.roughness = Math.max(clone.roughness, 0.72);
        clone.metalness = Math.min(clone.metalness, 0.15);
      }
      return clone;
    });

    const mesh = new THREE.Mesh(
      geometry,
      materials.length === 1 ? materials[0] : materials,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.visible = true;

    const bounds = new THREE.Box3().setFromObject(mesh, true);
    const size = bounds.getSize(new THREE.Vector3());

    if (
      !Number.isFinite(size.x) ||
      !Number.isFinite(size.y) ||
      !Number.isFinite(size.z) ||
      size.x <= 0 ||
      size.y <= 0 ||
      size.z <= 0
    ) {
      console.error(
        "[Vanishing Points] 1920s gooseneck lamp has invalid bounds",
        size.toArray(),
      );
      return new THREE.Group();
    }

    // Keep the lamp compact on the examination table while preserving its
    // authored proportions and geometry.
    const targetHeight = 0.70;
    const uniformScale = targetHeight / size.y;
    mesh.scale.setScalar(uniformScale);
    mesh.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(mesh, true);
    const fittedCenter = fittedBounds.getCenter(new THREE.Vector3());

    const normalized = new THREE.Group();
    mesh.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    normalized.add(mesh);
    normalized.updateMatrixWorld(true);

    console.info(
      "[Vanishing Points] 1920s gooseneck lamp normalized",
      {
        sourceSize: size.toArray(),
        targetHeight,
        finalSize: new THREE.Box3()
          .setFromObject(normalized, true)
          .getSize(new THREE.Vector3())
          .toArray(),
      },
    );

    return normalized;
  }, [scene]);

  const tableCenterZ = REPOSITORY_BACK_Z - 3.00;

  return (
    <group
      position={[
        -0.78,
        ROOM_FLOOR_Y + 1.00,
        tableCenterZ - 0.58,
      ]}
      rotation={[0, -Math.PI / 2, 0]}
      name="repository-examination-lamp"
    >
      <primitive object={object} />

      {/* Local practical illumination for the examination lamp.
       * This is intentionally limited to the lamp's immediate work area.
       * No interaction/switch logic is added yet. */}
      <pointLight
        position={[0.27, 0.60, 0]}
        intensity={3.5}
        distance={2.6}
        decay={1.7}
        color="#fff1d6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.01}
        shadow-camera-far={3}
        shadow-bias={-0.00015}
        shadow-normalBias={0.015}
      />
    </group>
  );
}

function RepositoryReelStation() {
  const { scene: deskScene } = useGLTF(
    "/objects/repository/wooden_retro_desk.glb",
  );
  const { scene: recorderScene } = useGLTF(
    "/objects/repository/reel-to-reel_tape_recorder.glb",
  );

  // The source GLB is authored with Z as its vertical axis. Rotate the
  // baked desk exactly once around X so its original Z height becomes the
  // runtime Y height. Do not rotate the recorder.
  const desk = useMemo(() => {
    deskScene.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    deskScene.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });

    const baked = new THREE.Group();

    for (const sourceMesh of meshes) {
      const geometry = sourceMesh.geometry.clone();
      geometry.applyMatrix4(sourceMesh.matrixWorld);

      const material = Array.isArray(sourceMesh.material)
        ? sourceMesh.material.map((mat) => mat.clone())
        : sourceMesh.material.clone();

      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      baked.add(mesh);
    }

    // Source: X = width, Y = depth, Z = height.
    // +90 degrees about X maps the source Z-down axis into runtime Y-up.
    baked.rotation.x = Math.PI / 2;
    baked.updateMatrixWorld(true);

    const rotatedBounds = new THREE.Box3().setFromObject(baked, true);
    const rotatedSize = rotatedBounds.getSize(new THREE.Vector3());
    const targetHeight = 1.00;
    const uniformScale =
      rotatedSize.y > 0.0001
        ? targetHeight / rotatedSize.y
        : 1;

    baked.scale.setScalar(uniformScale);
    baked.updateMatrixWorld(true);

    // Center the footprint and put the lowest visible point on the room floor.
    const fitted = new THREE.Box3().setFromObject(baked, true);
    const center = fitted.getCenter(new THREE.Vector3());
    baked.position.set(-center.x, -fitted.min.y, -center.z);
    baked.updateMatrixWorld(true);

    return baked;
  }, [deskScene]);

  const recorder = useMemo(() => {
    recorderScene.updateMatrixWorld(true);

    const source = recorderScene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());

    const targetWidth = 0.84;
    const uniformScale = targetWidth / size.x;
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
      }
    });

    return source;
  }, [recorderScene]);

  // Keep the recorder at its confirmed repository position. The desk is now
  // physically inside the repository, immediately behind/under that station,
  // near the Archive-room connection. The recorder position is intentionally
  // not changed here.
  const deskX = -2.00;
  const deskZ = REPOSITORY_FRONT_Z + 0.92;
  // Keep the recorder on the established desk station. Its previous X
  // coordinate placed it beside the desk after the repository was widened.
  const recorderX = deskX;
  const recorderZ = deskZ - 0.30;
  const deskHeight = 1.00;

  return (
    <group name="repository-reel-station">
      <group
        position={[deskX, ROOM_FLOOR_Y, deskZ]}
        name="repository-reel-desk"
      >
        <primitive object={desk} />
      </group>

      <group
        position={[recorderX, ROOM_FLOOR_Y + deskHeight, recorderZ]}
        name="repository-reel-recorder"
      >
        <primitive object={recorder} />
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

    // The supplied table is already Y-up. Do not rotate it.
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
            // Lift the existing tint without touching maps, roughness,
            // metalness, or the material class.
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

  // Place the UV table against the shared wall between the Archive room and Repository.
  // Keep its existing rotation and size unchanged.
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
  const { scene } = useGLTF(
    "/objects/repository/ceiling_lamp_flower_style.glb",
  );

  const lamp = useMemo(() => {
    scene.updateMatrixWorld(true);

    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());

    // The source is authored in centimetre-scale units. Preserve its
    // proportions and normalize it to metres without rotating it.
    const scale = 0.01;
    source.scale.setScalar(scale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.set(-center.x, -center.y, -center.z);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return source;
  }, [scene]);

  return (
    <group
      position={[0, 3.05, REPOSITORY_CENTER_Z]}
      name="repository-ceiling-lamp"
    >
      <primitive object={lamp} />
    </group>
  );
}


function RepositoryUVWallLamp() {
  const { scene } = useGLTF(
    "/objects/repository/sci-fi_wall_light.glb",
  );

  const [uvOn, setUvOn] = useState(false);
  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const toggle = () => {
      setUvOn((on) => !on);
    };

    window.addEventListener("repository:toggle-uv", toggle);

    return () => {
      window.removeEventListener("repository:toggle-uv", toggle);
    };
  }, []);

  const lamp = useMemo(() => {
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Light) {
        // The GLB contains its own light/emission setup. Disable it so the
        // repository UV effect is controlled entirely by our Three.js light.
        child.visible = false;
        child.intensity = 0;
        return;
      }

      if (!(child instanceof THREE.Mesh)) return;

      child.castShadow = true;
      child.receiveShadow = true;

      // Disable the model's built-in glowing/emissive appearance without
      // changing any geometry, lens color, housing, or mounting hardware.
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

  // Mount directly to the shared wall, slightly above the UV table.
  // The supplied model's wall connector sits on its +Z side, so rotate
  // it 180 degrees around Y to project the lamp body into the Repository.
  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const wallY = ROOM_FLOOR_Y + 1.6548;
  const wallZ = REPOSITORY_FRONT_Z + 0.159;

  return (
    <group
      position={[stationX, wallY, wallZ]}
      rotation={[0, Math.PI, 0]}
      scale={0.5}
      name="repository-uv-wall-lamp"
      userData={{
        interactable: "repository-uv-lamp",
      }}
    >
      <primitive object={lamp} />

      {/*
       * Three.js has no native ultraviolet wavelength transport. This is
       * the interaction/illumination rig: the physical fixture toggles an
       * examination beam aimed at the UV table. The restrained violet
       * contribution makes the active state readable in the rendered scene.
       */}
      <primitive
        object={target}
        position={[0, -0.95, -0.95]}
      />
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
    </group>
  );
}

function ArchiveRepositoryEnvelope() {
  const materials = useMemo(() => {
    const loader = new THREE.TextureLoader();

    const floorDiffuse = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
    );
    const floorNormal = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
    );
    const floorArm = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
    );

    floorDiffuse.colorSpace = THREE.SRGBColorSpace;
    floorNormal.colorSpace = THREE.NoColorSpace;
    floorArm.colorSpace = THREE.NoColorSpace;

    for (const texture of [floorDiffuse, floorNormal, floorArm]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 2;
      texture.repeat.set(
        REPOSITORY_DEPTH / 1.75,
        REPOSITORY_WIDTH / 1.75,
      );
    }

    const floor = new THREE.MeshStandardMaterial({
      map: floorDiffuse,
      normalMap: floorNormal,
      roughnessMap: floorArm,
      metalnessMap: floorArm,
      roughness: 0.82,
      metalness: 0,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });

    const wallDiffuse = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Color.jpg",
    );
    const wallNormal = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_NormalGL.jpg",
    );
    const wallRoughness = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Roughness.jpg",
    );

    wallDiffuse.colorSpace = THREE.SRGBColorSpace;
    wallNormal.colorSpace = THREE.NoColorSpace;
    wallRoughness.colorSpace = THREE.NoColorSpace;

    for (const texture of [wallDiffuse, wallNormal, wallRoughness]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.repeat.set(
        REPOSITORY_WIDTH / 1.10,
        REPOSITORY_WALL_HEIGHT / 1.10,
      );
    }

    const makeWallMaterial = (
      worldWidth: number,
      worldHeight: number,
    ) => {
      const material = new THREE.MeshStandardMaterial({
        map: wallDiffuse.clone(),
        normalMap: wallNormal.clone(),
        roughnessMap: wallRoughness.clone(),
        color: "#ffffff",
        roughness: 0.90,
        metalness: 0,
        normalScale: new THREE.Vector2(0.32, 0.32),
      });

      // BoxGeometry's visible side-wall UVs are normalized. Scale the texture
      // repeat from the section's actual dimensions so the plaster has the
      // same physical texel density on both sides of every door.
      for (const texture of [
        material.map,
        material.normalMap,
        material.roughnessMap,
      ]) {
        if (!texture) continue;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 4;
        texture.repeat.set(
          worldWidth / 1.10,
          worldHeight / 1.10,
        );
      }

      return material;
    };

    const repositoryWoodBaseColor = new THREE.TextureLoader().load(
      "/objects/repository/wood_basecolor_lifted.png",
    );
    const repositoryWoodMetallicRoughness = new THREE.TextureLoader().load(
      "/objects/repository/wood_metallic_roughness.png",
    );
    const repositoryWoodNormal = new THREE.TextureLoader().load(
      "/objects/repository/wood_normal.png",
    );

    for (const texture of [
      repositoryWoodBaseColor,
      repositoryWoodMetallicRoughness,
      repositoryWoodNormal,
    ]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = 4;
    }
    repositoryWoodBaseColor.colorSpace = THREE.SRGBColorSpace;

    const makeRepositoryWoodMaterial = (
      worldWidth: number,
      worldHeight: number,
      worldOffsetU = 0,
      worldOffsetV = 0,
    ) => {
      const material = new THREE.MeshStandardMaterial({
        map: repositoryWoodBaseColor.clone(),
        normalMap: repositoryWoodNormal.clone(),
        roughnessMap: repositoryWoodMetallicRoughness.clone(),
        // Darken the repository paneling so it sits behind the furniture
        // visually instead of competing with the room's darker woodwork.
        color: "#6b3f25",
        roughness: 0.82,
        metalness: 0,
        normalScale: new THREE.Vector2(0.55, 0.55),
      });

      const textures = [
        material.map,
        material.normalMap,
        material.roughnessMap,
      ];

      for (const texture of textures) {
        if (!texture) continue;

        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(
          worldWidth / 1.10,
          worldHeight / 1.10,
        );
        texture.offset.set(
          worldOffsetU / 1.10,
          worldOffsetV / 1.10,
        );
      }

      return material;
    };

    const ceiling = new THREE.MeshStandardMaterial({
      color: "#171310",
      roughness: 0.88,
      metalness: 0,
    });

    return { floor, makeWallMaterial, makeRepositoryWoodMaterial, ceiling };
  }, []);

  return (
    <group>
      {/* The repository begins directly at the existing Carrel 7-B doorway.
          The Carrel wall already contains the 1.45 m × 2.72 m opening, so this
          room deliberately has no front wall or threshold blocking it. */}
      <mesh
        position={[0, -0.08, REPOSITORY_CENTER_Z]}
        material={materials.floor}
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_WIDTH,
            0.08,
            REPOSITORY_DEPTH,
          ]}
        />
      </mesh>

      {/* Transition returns close the 1.0 m width difference between the
          original Carrel 7-B shell (7 m wide) and the widened repository
          (9 m wide). These are structural seam walls at the repository
          entrance, keeping the widened side walls physically connected to
          the existing room instead of exposing the exterior. */}

      {/* Low floor returns close the remaining lower seam where the widened
          repository meets the original 7 m Carrel shell. They sit just below
          the finished floor plane so the widened entrance reads as one
          continuous architectural envelope rather than a gap at floor level. */}
      <mesh
        position={[
          -(ROOM_WIDTH / 2 + (REPOSITORY_WIDTH - ROOM_WIDTH) / 4),
          -0.06,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        receiveShadow
      >
        <boxGeometry
          args={[
            (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
            0.12,
            0.20,
          ]}
        />
      </mesh>

      <mesh
        position={[
          ROOM_WIDTH / 2 + (REPOSITORY_WIDTH - ROOM_WIDTH) / 4,
          -0.06,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        receiveShadow
      >
        <boxGeometry
          args={[
            (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
            0.12,
            0.20,
          ]}
        />
      </mesh>
      <mesh
        position={[
          -(ROOM_WIDTH / 2 + (REPOSITORY_WIDTH - ROOM_WIDTH) / 4),
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
          REPOSITORY_WALL_HEIGHT,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        receiveShadow
      >
        <boxGeometry
          args={[
            (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
            REPOSITORY_WALL_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      <mesh
        position={[
          ROOM_WIDTH / 2 + (REPOSITORY_WIDTH - ROOM_WIDTH) / 4,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
          REPOSITORY_WALL_HEIGHT,
          ROOM_WIDTH / 2,
          0,
        )}
        receiveShadow
      >
        <boxGeometry
          args={[
            (REPOSITORY_WIDTH - ROOM_WIDTH) / 2,
            REPOSITORY_WALL_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      {/* Side walls are split around the two matching door openings. */}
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
        const frontSectionDepth =
          openingMinZ - REPOSITORY_FRONT_Z;
        const rearSectionDepth =
          REPOSITORY_BACK_Z - openingMaxZ;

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
                  REPOSITORY_WALL_HEIGHT,
                  REPOSITORY_FRONT_Z,
                  0,
                )}
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT, frontSectionDepth]}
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
                  REPOSITORY_WALL_HEIGHT,
                  openingMaxZ,
                  0,
                )}
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT, rearSectionDepth]}
                />
              </mesh>
            )}

            <mesh
              position={[
                wallX,
                REPOSITORY_DOOR_OPENING_HEIGHT +
                  (REPOSITORY_WALL_HEIGHT -
                    REPOSITORY_DOOR_OPENING_HEIGHT) / 2,
                openingCenterZ,
              ]}
              material={materials.makeRepositoryWoodMaterial(
                REPOSITORY_DOOR_OPENING_WIDTH,
                REPOSITORY_WALL_HEIGHT - REPOSITORY_DOOR_OPENING_HEIGHT,
                openingMinZ,
                REPOSITORY_DOOR_OPENING_HEIGHT,
              )}
              receiveShadow
            >
              <boxGeometry
                args={[
                  0.18,
                  REPOSITORY_WALL_HEIGHT - REPOSITORY_DOOR_OPENING_HEIGHT,
                  REPOSITORY_DOOR_OPENING_WIDTH,
                ]}
              />
            </mesh>
          </group>
        );
      })}

      {/* Back wall closes the repository and establishes its depth. */}
      <mesh
        position={[
          0,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_BACK_Z + 0.09,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_WIDTH,
          REPOSITORY_WALL_HEIGHT,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_WIDTH,
            REPOSITORY_WALL_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      {/* Ceiling shell: align the widened repository ceiling with the
          authoritative Carrel 7-B ceiling so the widened shell has no open
          seam into the exterior. */}
      <mesh
        position={[
          0,
          ROOM_HEIGHT + 0.04,
          REPOSITORY_CENTER_Z,
        ]}
        material={materials.ceiling}
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_WIDTH,
            0.16,
            REPOSITORY_DEPTH,
          ]}
        />
      </mesh>

      {/* Deep rear floor marker: gives the empty repository immediate visible
          depth from the existing doorway without adding furniture yet. */}
      <mesh
        position={[
          0,
          0.01,
          REPOSITORY_BACK_Z - 0.12,
        ]}
        material={materials.floor}
        receiveShadow
      >
        <boxGeometry args={[REPOSITORY_WIDTH - 0.30, 0.03, 0.24]} />
      </mesh>
    </group>
  );
}

function RepositorySideDoors() {
  return (
    <group>
      {/* Secondary circulation portals. These are architectural destinations,
          not case-specific storage. The doorway cutouts are intentionally
          placed on the repository's left and right walls. */}
      <RepositoryDoorAsset
        path="/objects/repository/classic_wooden_double_door_-_4096px2.glb"
        position={[-REPOSITORY_WIDTH / 2 + 0.06, ROOM_FLOOR_Y, REPOSITORY_CENTER_Z - 0.20]}
        targetHeight={REPOSITORY_DOOR_TARGET_HEIGHT}
        rotation={[0, Math.PI / 2, 0]}
      />
      <RepositoryDoorAsset
        path="/objects/repository/classic_wooden_double_door_-_4096px2.glb"
        position={[REPOSITORY_WIDTH / 2 - 0.06, ROOM_FLOOR_Y, REPOSITORY_CENTER_Z + 0.20]}
        targetHeight={REPOSITORY_DOOR_TARGET_HEIGHT}
        rotation={[0, -Math.PI / 2, 0]}
      />
    </group>
  );
}

const SIMPLIFIED_REPOSITORY_MATERIAL_CACHE = new WeakMap<
  THREE.Material,
  THREE.Material
>();

function simplifyRepositoryMaterial(
  material: THREE.Material,
): THREE.Material {
  const cached = SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.get(material);
  if (cached) {
    return cached;
  }

  const simplified = material.clone();

  // Secondary repository doors are midground architectural assets. Preserve
  // the authored albedo/normal/roughness appearance, but remove optional
  // MeshPhysicalMaterial features that add texture samplers with little
  // visible benefit at this viewing distance.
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

    // Wooden architectural doors do not need metalness sampling.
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
  if (existing) {
    return existing;
  }

  const template = scene.clone(true);

  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) {
      return;
    }

    // Keep the GLB hierarchy and geometry intact. This is a material-only
    // optimization for secondary doors so additional repository assets can
    // coexist without exhausting the renderer's texture-unit budget.
    child.castShadow = false;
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
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation: [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const object = useMemo(() => {
    const template = getRepositoryDoorTemplate(scene, path, targetHeight);
    // Class B: clone Object3D hierarchy so each door instance has independent transform.
    // Geometries and simplified materials are shared across all instances.
    return template.clone(true);
  }, [scene, path, targetHeight]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}


function RoomArchitecture({
  deskLampOn,
  storageDrawerOpen,
  caseRetrieved,
}: {
  deskLampOn: boolean;
  storageDrawerOpen: boolean;
  caseRetrieved: boolean;
}) {
  const doorOpeningWidth = DOOR_OPENING_WIDTH;

  const floorMaterial = useMemo(() => {
    const loader = new THREE.TextureLoader();

    const diffuse = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
    );
    const normal = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
    );
    const arm = loader.load(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
    );

    diffuse.colorSpace = THREE.SRGBColorSpace;
    normal.colorSpace = THREE.NoColorSpace;
    arm.colorSpace = THREE.NoColorSpace;

    for (const texture of [diffuse, normal, arm]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 2;
    }

    // Keep the 1K floor texture physically believable across the
    // 7 m x 8 m room instead of stretching one image over the shell.
    const repeatX = ROOM_DEPTH / 1.75;
    const repeatY = ROOM_WIDTH / 1.75;

    diffuse.repeat.set(repeatX, repeatY);
    normal.repeat.set(repeatX, repeatY);
    arm.repeat.set(repeatX, repeatY);

    return new THREE.MeshStandardMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.82,
      metalness: 0,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });
  }, []);

  /*
   * Plaster 005 is now the single wall-covering material for the
   * complete architectural shell: rear/window wall, both side walls, and the
   * front/door wall. Each mesh gets the same source maps and the repeat counts
   * are derived from that mesh's physical dimensions so the plaster stays at
   * a consistent scale instead of appearing as stretched panels.
   */
  const wallMaterials = useMemo(() => {
    const loader = new THREE.TextureLoader();

    const diffuseSource = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Color.jpg",
    );
    const normalSource = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_NormalGL.jpg",
    );
    const roughnessSource = loader.load(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Roughness.jpg",
    );

    diffuseSource.colorSpace = THREE.SRGBColorSpace;
    normalSource.colorSpace = THREE.NoColorSpace;
    roughnessSource.colorSpace = THREE.NoColorSpace;

    const tileSize = 1.10;

    const makeMaterial = (width: number, height: number) => {
      const diffuse = diffuseSource.clone();
      const normal = normalSource.clone();
      const roughness = roughnessSource.clone();

      const repeatX = Math.max(1, width / tileSize);
      const repeatY = Math.max(1, height / tileSize);

      for (const texture of [diffuse, normal, roughness]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 4;
        texture.repeat.set(repeatX, repeatY);
        texture.needsUpdate = true;
      }

      const material = new THREE.MeshStandardMaterial({
        map: diffuse,
        normalMap: normal,
        roughnessMap: roughness,
        color: "#ffffff",
        roughness: 0.90,
        metalness: 0,
        normalScale: new THREE.Vector2(0.32, 0.32),
      });

      /*
       * Painted plaster should not read like a perfectly repeated wallpaper
       * tile. Add restrained, world-space aging variation so broad patches,
       * faded areas, and subtle vertical staining continue across the seams
       * between the individual wall meshes.
       */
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
          vAgedPlasterWorldPosition =
            (modelMatrix * vec4(transformed, 1.0)).xyz;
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

            float n000 = agedHash(i + vec3(0.0, 0.0, 0.0));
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

          // Large, soft variations prevent the wall from reading as a uniform
          // procedural field while remaining subtle at room distance.
          float broadMottle = agedNoise(agePosition * 0.48);
          float mediumMottle = agedNoise(
            agePosition * vec3(1.15, 0.72, 1.15) + 13.7
          );

          // Sparse darker deposits, deliberately soft rather than noisy.
          float stainField = agedNoise(
            agePosition * vec3(0.72, 1.65, 0.72) + 37.2
          );
          float stains = smoothstep(0.66, 0.86, stainField);

          // Very subtle vertical weathering/fading.
          float verticalVariation = agedNoise(
            agePosition * vec3(0.34, 2.4, 0.34) + 71.5
          );

          float ageFactor =
            0.91
            + (broadMottle - 0.5) * 0.16
            + (mediumMottle - 0.5) * 0.07
            - stains * 0.12
            + (verticalVariation - 0.5) * 0.035;

          diffuseColor.rgb *= clamp(ageFactor, 0.72, 1.04);
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          void main() {
          `,
        );
      };

      return material;
    };

    const sideWallHeight = ROOM_HEIGHT;
    const sideWallDepth = ROOM_DEPTH;
    const rearSideWidth =
      WINDOW_CENTER_X - WINDOW_WIDTH / 2 + ROOM_WIDTH / 2;
    const rearRightWidth =
      ROOM_WIDTH / 2 - WINDOW_CENTER_X - WINDOW_WIDTH / 2;
    const rearTopHeight =
      ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_HEIGHT / 2);
    const rearBottomHeight =
      WINDOW_CENTER_Y - WINDOW_HEIGHT / 2;
    const frontSideWidth =
      (ROOM_WIDTH - doorOpeningWidth) / 2;
    const frontHeaderHeight =
      ROOM_HEIGHT - DOOR_OPENING_HEIGHT;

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
    const loader = new THREE.TextureLoader();

    const diffuse = loader.load(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
    );
    const normal = loader.load(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
    );
    const arm = loader.load(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
    );

    diffuse.colorSpace = THREE.SRGBColorSpace;
    normal.colorSpace = THREE.NoColorSpace;
    arm.colorSpace = THREE.NoColorSpace;

    for (const texture of [diffuse, normal, arm]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
    }

    // The ceiling is 7 m wide by 7.9 m deep. Keep the panel pattern
    // architectural and clearly larger than the wall plaster texture.
    const tileSize = 1.35;
    diffuse.repeat.set(ROOM_WIDTH / tileSize, ROOM_DEPTH / tileSize);
    normal.repeat.set(ROOM_WIDTH / tileSize, ROOM_DEPTH / tileSize);
    arm.repeat.set(ROOM_WIDTH / tileSize, ROOM_DEPTH / tileSize);

    return new THREE.MeshStandardMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.78,
      metalness: 0,
      normalScale: new THREE.Vector2(0.28, 0.28),
    });
  }, []);

  const trim = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#14100d",
        roughness: 0.92,
        metalness: 0,
      }),
    [],
  );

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

      {/* =====================================================
          ROOM ARCHITECTURE / AUTHORITATIVE PHYSICAL SHELL
          ===================================================== */}

      {/* Floor: top surface is exactly Y=0. */}
      <mesh
        position={[0, -0.08, ROOM_CENTER_Z]}
        material={floorMaterial}
        receiveShadow
      >
        <boxGeometry
          args={[ROOM_WIDTH, 0.16, ROOM_DEPTH]}
        />
      </mesh>

      {/* Rear wall with a real opening matched to the production
          window's inner frame dimensions. The wood frame overlaps the
          opening naturally; the wall does not cut through the glass. */}
      <mesh
        position={[
          -(
            ROOM_WIDTH +
            WINDOW_INNER_WIDTH
          ) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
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
          (
            ROOM_WIDTH +
            WINDOW_INNER_WIDTH
          ) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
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
              WINDOW_INNER_HEIGHT / 2) / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
              receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            ROOM_HEIGHT -
              (WINDOW_CENTER_Y +
                WINDOW_INNER_HEIGHT / 2),
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0,
          (WINDOW_CENTER_Y -
            WINDOW_INNER_HEIGHT / 2) / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
              receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            WINDOW_CENTER_Y -
              WINDOW_INNER_HEIGHT / 2,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      {/* Side walls. Their bottoms sit on the authoritative floor and
          their tops meet the authoritative ceiling. */}
      <mesh
        position={[-SIDE_WALL_X + 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
              receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT, ROOM_DEPTH]} />
      </mesh>

      <mesh
        position={[SIDE_WALL_X - 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
              receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT, ROOM_DEPTH]} />
      </mesh>

      {/* Ceiling: a real upper boundary, kept dark and quiet. */}
      <mesh
        position={[0, ROOM_HEIGHT + 0.04, ROOM_CENTER_Z]}
        material={ceilingWoodMaterial}
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.08, ROOM_DEPTH]} />
      </mesh>

      {/* BLACK EXTERIOR SURROUND */}
      <WindowExteriorBlackSurround />

      {/* NIGHT CITY WINDOW BACKDROP */}
      <WindowBackdrop />

      {/* LOW EXTERIOR FOG TO SOFTEN THE PHOTO'S BOTTOM EDGE */}
      <WindowExteriorBottomFog />

      {/* EXTERIOR MOVEMENT / PARALLAX */}
      <WindowExteriorMovement />

      {/* PRODUCTION WINDOW ASSET */}
      <WindowAsset />

      {/* Camera-side boundary. This is a real wall, not a thin visual
          edge. It closes the architectural envelope beyond the camera
          while remaining completely outside the composition. */}
      {/* Front wall with a real doorway opening. The old implementation used
          one continuous wall slab, which left the door embedded inside it.
          Build the wall around the opening instead. */}
      <mesh
        position={[
          -(
            ROOM_WIDTH +
            doorOpeningWidth
          ) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontLeft}
              receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - doorOpeningWidth) / 2,
            ROOM_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      <mesh
        position={[
          (
            ROOM_WIDTH +
            doorOpeningWidth
          ) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontRight}
              receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - doorOpeningWidth) / 2,
            ROOM_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      <mesh
        position={[
          DOOR_OPENING_CENTER_X,
          DOOR_OPENING_HEIGHT +
            (ROOM_HEIGHT - DOOR_OPENING_HEIGHT) / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontHeader}
              receiveShadow
      >
        <boxGeometry
          args={[
            doorOpeningWidth,
            ROOM_HEIGHT - DOOR_OPENING_HEIGHT,
            0.18,
          ]}
        />
      </mesh>


      {/* =====================================================
          PRODUCTION BOOKSHELF ASSET
          ===================================================== */}

      <BookshelfAsset />

      {/* =====================================================
          ARCHITECTURAL CORNICE
          ===================================================== */}
      <CorniceAsset />

      {/* =====================================================
          PRODUCTION CEILING FIXTURE
          ===================================================== */}

      <CeilingLightAsset />

      {/* =====================================================
          REAR ARCHIVE DOOR
          ===================================================== */}

      <RearDoorAsset />

      {/* =====================================================
          PRODUCTION RIGHT STORAGE ASSET (FIELD-CASE STORAGE)
          ===================================================== */}

      <RightStorageAsset
        drawerOpen={storageDrawerOpen}
        caseRetrieved={caseRetrieved}
      />

      {/* =====================================================
          PRODUCTION WALL SCONCE (ABOVE STORAGE DRAWER)
          ===================================================== */}

      <WallSconceAsset
        position={[
          2.45,
          1.55,
          -1.48,
        ]}
        rotation={[0, Math.PI, 0]}
        hasPracticalLight
      />

      {/* =====================================================
          LEFT WALL SCONCE
          ===================================================== */}

      <WallSconceAsset
        position={[
          -3.14,
          1.55,
          -0.25,
        ]}
        rotation={[0, -Math.PI / 2, 0]}
      />

      {/* =====================================================
          ARCHIVE INTERCOM / WALL SPEAKER
          ===================================================== */}

      <ArchiveSpeakerAsset />

      {/* =====================================================
          PRODUCTION DESK ASSET
          ===================================================== */}

      <DeskAsset />

      <ChairAsset />

      {/* =====================================================
          DESK LAMP
          ===================================================== */}

      <PersianRugAsset />
      <DeskLampAsset />

      {/* =====================================================
          DESK DRESSING
          ===================================================== */}

      {/* Leather book: placed toward the rear-left of the working area,
          leaving the center clear for investigation materials. */}
      <DeskPropAsset
        path="/objects/archive/antique_leather_book_aged_low-poly.glb"
        position={[
          -0.95,
          1.04,
          -0.25,
        ]}
        targetHeight={0.085}
        rotation={[
          0,
          0.18,
          0,
        ]}
      />

      {/* New corner cupboard occupying the back-left corner. */}
      <CornerCupboardAsset
        path="/objects/archive/corner_cupboard.glb"
        position={[-3.06, 0.02, 5.68]}
        targetHeight={2.25}
        rotation={[0, (3 * Math.PI) / 4, 0]}
      />


      {/* Victorian display cabinet: a restrained vertical anchor for the
          otherwise empty back corner. */}
      <CurioCabinetAsset
        path="/objects/archive/victorian_cabinet.glb"
        position={[-3.00, 0.03, 3.60]}
        targetHeight={2.15}
        rotation={[0, Math.PI / 2, 0]}
      />
      {/* Soft warm practical glows, one inside each cabinet compartment. */}
      {[1.78].map((y) => (
        <pointLight
          key={`curio-light-${y}`}
          position={[-3.00, y, 3.60]}
          intensity={0.30}
          distance={0.82}
          decay={2}
          color="#f0c56a"
          castShadow={false}
        />
      ))}

      {/* Investigation board on the wall opposite the map. The authored board
          face is rotated inward toward the room. */}
      <DeskPropAsset
        path="/objects/archive/ps1_investigation_board.glb"
        position={[-3.27, 1.37, 1.50]}
        targetHeight={1.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      {/* Inkwell and nib: a compact writing station on the rear-right. */}
      <ComputerTerminalAsset
        position={[0.78, 1.01, -0.30]}
        targetHeight={0.48}
        rotation={[0, -0.20, 0]}
      />

      <DeskPropAsset
        path="/objects/archive/inkwell_and_nibpen.glb"
        position={[
          -0.72,
          1.02,
          -0.50,
        ]}
        targetHeight={0.2}
        rotation={[
          0,
          0.18,
          0,
        ]}
      />



      {/* Mantel clock: farther back and to the right so it reads as a
          desk object without competing with the lamp. */}
      <DeskPropAsset
        path="/objects/archive/vintage_mantel_clock.glb"
        position={[0.00, 1.02, -0.62]}
        targetHeight={0.3}
        rotation={[
          0,
          -0.06,
          0,
        ]}
      />

      {/* =====================================================
          SELECTED ARCHIVE DESK DRESSING
          ===================================================== */}

      {/* New wall lamp above the filing-cabinet run. */}
      <group position={[2.10, 2.22, 5.84]} rotation={[0, 0, 0]}>
        <ArchiveWallLampAsset
          path="/objects/archive/wall_lamp.glb"
          position={[0, 0, 0]}
          targetHeight={0.58}
          rotation={[0, 0, 0]}
        />
        <pointLight
          position={[0, -0.08, -0.10]}
          intensity={0.28}
          distance={2.2}
          decay={2}
          color="#e8bd62"
          castShadow={false}
        />
      </group>

      {/* Filing cabinets: a matching three-unit run on the right side
          of the doorway. Each remains independently placed so the row
          can be adjusted later without changing the asset scale. */}
      <ArchiveDeskDressingAsset
        path="/objects/archive/box_for_documents_or_other_papers..glb"
        position={[1.55, ROOM_FLOOR_Y, 5.58]}
        targetHeight={1.45}
        rotation={[0, Math.PI / 2, 0]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/box_for_documents_or_other_papers..glb"
        position={[2.10, ROOM_FLOOR_Y, 5.58]}
        targetHeight={1.45}
        rotation={[0, Math.PI / 2, 0]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/box_for_documents_or_other_papers..glb"
        position={[2.65, ROOM_FLOOR_Y, 5.58]}
        targetHeight={1.45}
        rotation={[0, Math.PI / 2, 0]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb"
        position={[-1.50, ROOM_FLOOR_Y, -0.62]}
        targetHeight={0.17}
        rotation={[0, 0.28, -0.045]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/old_books_props.glb"
        position={[2.78, 1.08, -1.45]}
        targetHeight={0.18}
        rotation={[0, -0.06, 0]}
      />

      {/* World map: large wall-mounted geographic index on the open right wall.
          The model is fitted by width because its raw Y dimension is only
          the physical relief thickness.

          Attribution: World Map by Daniel.Riches, Sketchfab, CC BY. */}
      <WorldMapWallAsset />

      <ArchiveDeskDressingAsset
        path="/objects/archive/stack_of_papers.glb"
        position={[2.20, 1.08, -1.32]}
        targetHeight={0.012}
        rotation={[0, -0.18, 0]}
      />

      {/* Framed painting: reserved for the front wall so it can be seen
          naturally when the investigator turns back toward the door. */}
      <ArchiveDeskDressingAsset
        path="/objects/archive/victorian_framed_painting_-_pbr_game_ready.glb"
        position={[-1.85, 1.67, FRONT_WALL_Z - 0.115]}
        targetHeight={1.05}
        rotation={[0, Math.PI, 0]}
      />

      {/* =====================================================
          WORK SURFACE
          ===================================================== */}

      {/* Case 01 dossier appears on the working surface only after physical retrieval from storage */}
      {caseRetrieved && <Case01FolderObject />}

      <mesh
        position={[
          -0.22,
          0.92,
          -0.12,
        ]}
        rotation={[
          -0.025,
          0.03,
          0.015,
        ]}
        material={paper}
              receiveShadow
      >
        <boxGeometry
          args={[
            1.35,
            0.018,
            0.82,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0.55,
          0.925,
          -0.26,
        ]}
        rotation={[
          -0.02,
          -0.05,
          -0.025,
        ]}
        material={paper}
              receiveShadow
      >
        <boxGeometry
          args={[
            1.05,
            0.019,
            0.48,
          ]}
        />
      </mesh>

      {/* =====================================================
          FINAL ROOM LIGHTING
          ===================================================== */}

      {/* Lamp sources only. No source-less ambient/mood/fill lights. */}

      {/* Warm practical from the desk lamp: begins OFF, toggled by physical interaction */}
      {deskLampOn && (
        <pointLight
          position={[
            -1.05,
            1.40,
            -0.16,
          ]}
          intensity={3.75}
          distance={3.1}
          decay={2}
          color="#e0b34f"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={0.01}
          shadow-camera-far={5}
          shadow-bias={-0.0002}
          shadow-normalBias={0.02}
        />
      )}

      {/* Ceiling practical, corresponding to the period ceiling fixture. */}
      <pointLight
        position={[
          0.00,
          2.98,
          0.95,
        ]}
        intensity={1.45}
        distance={5.6}
        decay={2}
        color="#d8c09a"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
      />

      {/* Right/rear wall sconce practical is integrated into the WallSconceAsset mounted at [2.45, 1.55, -1.48] directly above the field-case storage drawer. */}

      {/* Left wall sconce practical. The fixture is mounted on the left wall
          and faces into the room, so the light source sits just inside the
          shade rather than on the wall plane. */}

      {/* Invisible architectural fill for the door-side half of the room.
          Kept broad and non-shadow-casting so it restores readable midtones
          without becoming a visible competing practical source. */}
      <pointLight
        position={[0.00, 2.45, 2.85]}
        intensity={3.00}
        distance={6.50}
        decay={1.35}
        color="#c7b9a3"
        castShadow={false}
      />

      {/* =====================================================
          ATMOSPHERE
          ===================================================== */}

      <AtmosphericDust />
    </>
  );
}



/**
 * Environmental audio bed.
 */
function ArchiveEnvironmentalAudio({
  deskLampOn,
}: {
  deskLampOn: boolean;
}) {
  const settlingTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const humRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const AudioCtor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    const ctx = AudioCtor ? new AudioCtor() : null;
    audioCtxRef.current = ctx;

    const roomTone = new Audio("/audio/ambience/room-tone.mp3");
    const electricalHum = new Audio("/audio/ambience/electrical-hum.mp3");
    const rainOnGlass = new Audio("/audio/boot/boot-ambience.wav");
    const woodCreak = new Audio("/audio/ambience/wood-creak.mp3");
    const doorCreak = new Audio("/audio/doors/door-creak.wav");

    humRef.current = electricalHum;

    roomTone.loop = true;
    electricalHum.loop = true;
    rainOnGlass.loop = true;

    // Calibrated target audio hierarchy:
    // 1. Room tone: continuous acoustic floor (~0.38)
    // 2. Electrical hum: audible beneath room tone (~0.24, lifts to ~0.28 with lamp)
    // 3. Rain against glass: present environmental bed (~0.15)
    // 4. Settling: subtle and intermittent (~0.045)
    // 5. Interaction/speaker/creaks: distinct above bed (~0.22 - 0.28)
    roomTone.volume = 0.38;
    electricalHum.volume = 0.24;
    rainOnGlass.volume = 0.15;
    woodCreak.volume = 0.045;
    doorCreak.volume = 0.24;

    let unlocked = false;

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
      if (ctx && ctx.state === "suspended") {
        void ctx.resume();
      }
      void roomTone.play().catch(() => {});
      void electricalHum.play().catch(() => {});
      void rainOnGlass.play().catch(() => {});
      scheduleSettling();
    };

    // Attempt immediate playback on mount
    void roomTone
      .play()
      .then(() => {
        unlocked = true;
        void electricalHum.play().catch(() => {});
        void rainOnGlass.play().catch(() => {});
        scheduleSettling();
      })
      .catch(() => {
        // Browser gesture fallback
      });

    const playSwitchClick = () => {
      if (!ctx || ctx.state !== "running") return;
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

    const playDrawerSlide = () => {
      const source = new Audio("/audio/ambience/wood-creak.mp3");
      source.preload = "auto";
      source.volume = 0.18;
      source.playbackRate = 0.72;
      source.addEventListener("ended", () => source.remove(), { once: true });
      void source.play().catch(() => {});
    };

    const playSpeakerRelay = () => {
      if (!ctx || ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(820, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.018);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.02);

      const bufferSize = Math.floor(ctx.sampleRate * 2.4);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.04;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1200;
      filter.Q.value = 2.5;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.08, t);
      noiseGain.gain.setValueAtTime(0.08, t + 2.2);
      noiseGain.gain.linearRampToValueAtTime(0.001, t + 2.4);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(t);
    };

    const handleDoor = () => {
      if (!unlocked) return;
      const source = new Audio("/audio/doors/door-creak.wav");
      source.preload = "auto";
      source.volume = 0.18 + Math.random() * 0.06;
      source.playbackRate = 0.96 + Math.random() * 0.08;
      source.addEventListener("ended", () => source.remove(), { once: true });
      void source.play().catch(() => {});
    };

    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-lamp", playSwitchClick);
    window.addEventListener("archive:toggle-storage", playDrawerSlide);
    window.addEventListener("archive:activate-speaker", playSpeakerRelay);

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-lamp", playSwitchClick);
      window.removeEventListener("archive:toggle-storage", playDrawerSlide);
      window.removeEventListener("archive:activate-speaker", playSpeakerRelay);
      if (settlingTimerRef.current !== null) {
        window.clearTimeout(settlingTimerRef.current);
      }
      [roomTone, electricalHum, rainOnGlass, woodCreak, doorCreak].forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      void ctx?.close();
      humRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (humRef.current) {
      humRef.current.volume = deskLampOn ? 0.28 : 0.24;
    }
  }, [deskLampOn]);

  return null;
}

/**
 * First-person presence pass.
 *
 * The motion is intentionally restrained: the player should feel embodied,
 * not bounced around by an FPS camera. Footsteps are synthesized with Web
 * Audio so this pass does not require another external asset.
 */
function ArchiveMovementFeedback({
  speedRef,
}: {
  speedRef: { current: number };
}) {
  const lastStep = useRef(0);
  const nextStepInterval = useRef(720);
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlock = () => {
      if (!audioContext.current) {
        const AudioCtor =
          window.AudioContext ||
          (
            window as typeof window & {
              webkitAudioContext?: typeof AudioContext;
            }
          ).webkitAudioContext;

        if (AudioCtor) {
          audioContext.current = new AudioCtor();
        }
      }

      if (audioContext.current?.state === "suspended") {
        void audioContext.current.resume();
      }
    };

    window.addEventListener("pointerdown", unlock, {
      passive: true,
    });
    window.addEventListener("keydown", unlock);

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void audioContext.current?.close();
      audioContext.current = null;
    };
  }, []);

  useFrame(() => {
    const speed = speedRef.current;

    if (speed < 0.08) return;

    const now = performance.now();
    if (now - lastStep.current < nextStepInterval.current) {
      return;
    }

    lastStep.current = now;

    const cadenceBase = THREE.MathUtils.clamp(
      700 - speed * 55,
      590,
      700,
    );

    nextStepInterval.current =
      cadenceBase + (Math.random() * 190 - 95);

    const ctx = audioContext.current;
    if (!ctx || ctx.state !== "running") return;

    /*
     * Shoe-on-wood contact. The previous generator was filtered noise and
     * sounded like a hard object striking the floor. This uses a rounded,
     * low-frequency sole/body contact with only a trace of sole texture.
     */
    const duration = 0.17;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(
      1,
      length,
      ctx.sampleRate,
    );
    const channel = buffer.getChannelData(0);

    const variation = 0.88 + Math.random() * 0.24;
    const bodyFreq = 95 + Math.random() * 30;
    const phase = Math.random() * Math.PI * 2;

    for (let i = 0; i < length; i += 1) {
      const time = i / ctx.sampleRate;
      const attack = Math.min(1, time / 0.012);
      const bodyDecay = Math.exp(-time * 25);
      const textureDecay = Math.exp(-time * 90);

      const softBody =
        Math.sin(
          2 * Math.PI * bodyFreq * time + phase,
        ) *
        bodyDecay *
        0.34;

      const soleTexture =
        (Math.random() * 2 - 1) *
        textureDecay *
        0.045;

      channel[i] =
        (softBody + soleTexture) *
        attack *
        variation;
    }

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = "lowpass";
    filter.frequency.value =
      650 + Math.random() * 250;
    filter.Q.value = 0.3;

    const stepLevel =
      0.18 + Math.random() * 0.07;

    gain.gain.setValueAtTime(
      0.0001,
      ctx.currentTime,
    );
    gain.gain.exponentialRampToValueAtTime(
      stepLevel,
      ctx.currentTime + 0.012,
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + 0.16,
    );

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  });

  return null;
}

export default function ArchiveRoomBlockout() {
  const [activeInteractable, setActiveInteractable] =
    useState<string | null>(null);
  // Canonical continuous environment: Repository is permanently mounted in the
  // scene graph. Door interaction toggles physical visibility/lighting without
  // unmounting or triggering asset loading hitch.
  const [doorOpen, setDoorOpen] = useState(false);

  // Canonical Opening: Desk lamp starts OFF. Turning it on is an intentional physical action.
  const [deskLampOn, setDeskLampOn] = useState(false);
  // Canonical Opening: Field-case filing compartment drawer starts closed.
  const [storageDrawerOpen, setStorageDrawerOpen] = useState(false);
  // Archive speaker state and procedural subtitle
  const [speakerPlayed, setSpeakerPlayed] = useState(false);
  const [speakerSubtitle, setSpeakerSubtitle] = useState<string | null>(null);

  // Epistemic case state: dossier retrieved from storage
  const caseProgress = useGameStore((s) => s.caseProgress);
  // Canonical opening: The dossier starts physically inside drawer02, NOT on the desk.
  // It only moves to the desk once the player has physically retrieved it from storage.
  const [dossierRetrieved, setDossierRetrieved] = useState(() => {
    return Boolean(caseProgress["case-01"]?.opened && caseProgress["case-01"]?.travelInitiated);
  });

  const triggerSpeakerMessage = useCallback(() => {
    window.dispatchEvent(new CustomEvent("archive:activate-speaker"));
    setSpeakerSubtitle("THE ARCHIVE [7-B] · \"Investigator present.\"");
    window.setTimeout(() => {
      setSpeakerSubtitle("THE ARCHIVE [7-B] · \"Case intake ready.\"");
    }, 1800);
    window.setTimeout(() => {
      setSpeakerSubtitle(null);
      setSpeakerPlayed(true);
    }, 4200);
  }, []);

  // Canonical opening beat: after investigator turns on desk lamp and the carrel settles,
  // the Archive speaker procedurally announces readiness.
  useEffect(() => {
    if (deskLampOn && !speakerPlayed) {
      const timer = window.setTimeout(() => {
        triggerSpeakerMessage();
      }, 3400);
      return () => window.clearTimeout(timer);
    }
  }, [deskLampOn, speakerPlayed, triggerSpeakerMessage]);

  useEffect(() => {
    const handleDoor = () => {
      setDoorOpen((prev) => !prev);
    };
    const handleLamp = () => {
      setDeskLampOn((prev) => !prev);
    };
    const handleStorage = () => {
      setStorageDrawerOpen((prev) => !prev);
    };
    const handleSpeaker = () => {
      triggerSpeakerMessage();
    };
    const handleRetrieve = () => {
      setDossierRetrieved(true);
    };

    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-lamp", handleLamp);
    window.addEventListener("archive:toggle-storage", handleStorage);
    window.addEventListener("archive:trigger-speaker", handleSpeaker);
    window.addEventListener("archive:retrieve-folder", handleRetrieve);

    return () => {
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-lamp", handleLamp);
      window.removeEventListener("archive:toggle-storage", handleStorage);
      window.removeEventListener("archive:trigger-speaker", handleSpeaker);
      window.removeEventListener("archive:retrieve-folder", handleRetrieve);
    };
  }, [triggerSpeakerMessage]);

  const activateInteractable = useCallback(
    (id: string) => {
      if (id === "archive-door") {
        window.dispatchEvent(
          new CustomEvent("archive:toggle-door"),
        );
      }

      if (id === "repository-uv-lamp") {
        window.dispatchEvent(
          new CustomEvent("repository:toggle-uv"),
        );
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
      }

      if (id === "archive-map") {
        recordPhysicalInteraction("archive-map", "case-01");
      }
    },
    [],
  );


  const movementSpeedFeedbackRef = useRef(0);
  

  return (
    <div
      className={
        styles.archiveRoomBlockout
      }
      aria-hidden="true"
    >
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

      {(activeInteractable === "archive-door" ||
        activeInteractable === "repository-uv-lamp" ||
        activeInteractable === "desk-lamp" ||
        activeInteractable === "field-case-storage" ||
        activeInteractable === "case-01-folder" ||
        activeInteractable === "archive-speaker" ||
        activeInteractable === "archive-map") && (
        <div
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
          {activeInteractable === "desk-lamp"
            ? (deskLampOn ? "SWITCH OFF DESK LAMP [CLICK]" : "TURN ON DESK LAMP [CLICK]")
            : activeInteractable === "field-case-storage"
            ? (storageDrawerOpen ? "CLOSE STORAGE COMPARTMENT [CLICK]" : "FIELD-CASE STORAGE [CLICK]")
            : activeInteractable === "case-01-folder"
            ? (dossierRetrieved ? "EXAMINE CASE 01 DOSSIER [CLICK]" : "RETRIEVE DOSSIER: CASE 01 [CLICK]")
            : activeInteractable === "archive-speaker"
            ? "ARCHIVE SPEAKER [CLICK]"
            : activeInteractable === "archive-map"
            ? "CONSULT ARCHIVE WALL MAP [CLICK]"
            : activeInteractable === "archive-door"
            ? (doorOpen ? "CLOSE REPOSITORY DOOR [CLICK]" : "OPEN REPOSITORY DOOR [CLICK]")
            : activeInteractable === "repository-uv-lamp"
            ? "TOGGLE UV EXAMINATION LAMP [CLICK]"
            : "Click to interact"}
        </div>
      )}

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
        WASD to move · Shift to crouch · Click to look · Right-click to release · Esc also releases
      </div>
<Canvas
        shadows
        className={
          styles.archiveRoomCanvas
        }
        gl={{
          alpha: true,
          antialias: true,
          powerPreference:
            "high-performance",
          toneMapping:
            THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(
            new THREE.Color(
              "#000000",
            ),
            1,
          );
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.shadowMap.autoUpdate = true;
        }}
        dpr={[1, 1.5]}
        frameloop="always"
      >
        <ArchiveEnvironmentalAudio deskLampOn={deskLampOn} />
        <ArchiveMovementFeedback speedRef={movementSpeedFeedbackRef} />
        <ArchiveCamera
          speedRef={movementSpeedFeedbackRef}
          onInteractableChange={setActiveInteractable}
          onInteract={activateInteractable}
        />
        <fog
          attach="fog"
          args={[
            "#080a0d",
            7.5,
            15,
          ]}
        />

        <RoomArchitecture
          deskLampOn={deskLampOn}
          storageDrawerOpen={storageDrawerOpen}
          caseRetrieved={dossierRetrieved}
        />

      {/* PERSISTENT ARCHIVE MATERIALS ROOM BEYOND THE DOOR:
          Permanently mounted in the same scene graph and Canvas.
          While the door is closed, visible={doorOpen} ensures Three.js
          skips draw calls for this group with 0 rendering cost.
          When the physical door opens, geometry is already in VRAM
          and immediately visible without any scene mount or frame hitch. */}
      <group name="repository-room" visible={doorOpen}>
        <ArchiveRepositoryEnvelope />
        <RepositoryNewBookshelves />
        <RepositoryCircularShelfContents />
        <RepositoryExaminationTable />
        <RepositoryExaminationGloves />
        <RepositoryExaminationCamera />
        <RepositoryExaminationElectronicScale />
        <RepositoryExaminationCaliper />
        <RepositoryExaminationLamp />
        <RepositoryReelStation />
        <RepositoryCeilingLamp />
        <RepositoryUVStation />
        <RepositoryUVWallLamp />
        <RepositorySideDoors />

        {/* Repository practical light, lifted to provide brighter ambient readability. */}
        <pointLight
          position={[
            0,
            3.05,
            REPOSITORY_CENTER_Z,
          ]}
          intensity={40}
          distance={9.0}
          decay={2}
          color="#ffe3a3"
        />
      </group>
</Canvas>
    </div>
  );
}