"use client";
import { springObjectAxis } from "@/lib/cinematics/physicalMotion";
import { triggerShadowUpdate, registerShadowLight, invalidateMovingShadowCaster } from "@/hooks/useShadowOptimization";
import { CARREL_SCONCE_EMITTER, CARREL_CEILING_EMITTER, CABINET_LAMP_EMITTER } from "./ArchivePracticalAnchors";
import { splitEnclosingFixtureShell } from "./ArchiveFixtureShell";
import { ARCHIVE_PENDANT_COLOR, ARCHIVE_PENDANT_OUTPUT_GAIN, archiveLampIntensity, useArchivePendantResponse } from "./ArchivePendantResponse";
import { inputManager } from "@/lib/input/InputManager";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import { createPlasteredWallMaterial, getCorridorWainscotMaterial, neutralWoodSample } from "../corridor/ArchiveCorridorMaterials";
import { createMaterialBatches, batchStaticArchiveMeshes, type MaterialBatchEntry } from "./ArchiveMaterialBatch";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { applyArchiveWoodFinish, detectArchiveWoodRole } from "./ArchiveWoodFinish";
import {
  applyArchivalPaperShader,
  archivePaperDraftUniforms,
} from "../shaders/archiveMaterialEnhancer";
import {
  ROOM_FLOOR_Y,
  ROOM_WIDTH,
  ROOM_HEIGHT,
  BACK_WALL_Z,
  FRONT_WALL_Z,
  ROOM_DEPTH,
  SIDE_WALL_X,
  DOOR_OPENING_WIDTH,
  DOOR_OPENING_HEIGHT,
  DOOR_OPENING_CENTER_X,
  WINDOW_CENTER_X,
  WINDOW_WIDTH,
  WINDOW_HEIGHT,
  WINDOW_CENTER_Y,
  WINDOW_DEPTH,
  WINDOW_INNER_WIDTH,
  WINDOW_INNER_HEIGHT,
  REPOSITORY_SEAM_OVERLAP,
  REPOSITORY_WALL_TOP,
  optimizeArchivalMaterial,
  applyArchiveUvTransform,
  ArchiveFloorAgingOverlay,
  cloneArchiveMaterial,
} from "./ArchiveRoomShared";
import { ArchiveDoorPlaque, createCorniceGeometry } from "../corridor/ArchiveCorridorNetwork";
import { applyCorridorWalnut } from "../corridor/ArchiveCorridorMaterials";
import {
  DeskPropAsset,
  ArchiveDeskDressingAsset,
  getDeskDressingTemplate,
} from "./ArchiveCarrelZone";
import {
  WindowAsset,
  WindowBackdrop,
  WindowExteriorBlackSurround,
  WindowExteriorBottomFog,
  WindowExteriorMovement,
} from "./ArchiveWindowAssembly";

const ROOM_CENTER_Z = (FRONT_WALL_Z + BACK_WALL_Z) / 2;
const CORNICE_WOOD_DIFFUSE_PATH =
  "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg";
const CORNICE_WOOD_NORMAL_PATH =
  "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg";
if (typeof window !== "undefined") {
  const archPreloads = [
    "/objects/archive/late_1800s_ceiling_lamps_type_a.glb",
    "/objects/archive/door_wooden_old_-9mb.glb",
    "/objects/archive/victorian_bookshelf.glb",
    "/objects/archive/victorian_cabinet.glb",
    "/objects/archive/corner_cupboard.glb",
    "/objects/archive/antique_wall_light.glb",
    "/objects/archive/wall_lamp_light.glb",
    "/objects/archive/wall_lamp.glb",
    "/objects/archive/box_for_documents_or_other_papers..glb",
  ];
  const defer = (fn: () => void) => {
    if (typeof (window as any).requestIdleCallback === "function") {
      (window as any).requestIdleCallback(fn, { timeout: 2500 });
    } else {
      setTimeout(fn, 100);
    }
  };
  archPreloads.forEach((p, i) => defer(() => { try { useGLTF.preload(p); } catch {} }));
}

/* ============================================================
   BOOKSHELF ASSET
   Canonical Victorian Wood PBR & Pre-computed Bounding Volumes
   ============================================================ */
export function BookshelfAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_bookshelf.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const geom = child.geometry.clone();
      geom.computeBoundingBox();
      geom.computeBoundingSphere();
      const mesh = new THREE.Mesh(geom, Array.isArray(child.material) ? child.material.map(m => cloneArchiveMaterial(m, "bookshelf")) : cloneArchiveMaterial(child.material, "bookshelf"));
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(material => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        if (material.map) material.map.colorSpace = THREE.SRGBColorSpace;
        material.roughness = Math.min(material.roughness, 0.58);
        material.envMapIntensity = Math.max(material.envMapIntensity, 1.45);
        if (!material.userData?.bookshelfLifted) {
          material.color.multiplyScalar(1.28);
          material.userData = { ...material.userData, bookshelfLifted: true };
        }
        for (const texture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap]) {
          if (texture) texture.anisotropy = 16;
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
    return batchStaticArchiveMeshes(flattened, "Carrel7B_BatchedBookshelf");
  }, [scene]);

  return (
    <group position={[-2.05, ROOM_FLOOR_Y, -1.35]}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   CORNICE ASSET
   Consolidated geometry & shared Victorian Wood material (1 draw call)
   ============================================================ */
export function CorniceAsset() {
  const wallInset = 0.09;
  const length = ROOM_DEPTH + 0.18;
  const corniceGeo = useMemo(() => createCorniceGeometry(length, 0.20, 0.24), [length]);

  const corniceMaterial = useMemo(() => {
    const woodDiffuse = getSharedTexture(CORNICE_WOOD_DIFFUSE_PATH, {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [length / 1.5, 1.2],
      anisotropy: 8,
    });
    const woodNormal = getSharedTexture(CORNICE_WOOD_NORMAL_PATH, {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [length / 1.5, 1.2],
      anisotropy: 8,
    });
    const woodArm = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [length / 1.5, 1.2],
        anisotropy: 8,
      },
    );

    const mat = new THREE.MeshStandardMaterial({
      map: woodDiffuse,
      normalMap: woodNormal,
      roughnessMap: woodArm,
      color: new THREE.Color().setRGB(0.78, 0.55, 0.36),
      roughness: 0.55,
      metalness: 0.0,
      normalScale: new THREE.Vector2(0.58, 0.58),
      envMapIntensity: 0.72,
    });
    return mat;
  }, [length]);

  const mergedCorniceGeo = useMemo(() => {
    const westMatrix = new THREE.Matrix4().makeTranslation(-SIDE_WALL_X + wallInset, ROOM_HEIGHT, ROOM_CENTER_Z);
    const eastMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(SIDE_WALL_X - wallInset, ROOM_HEIGHT, ROOM_CENTER_Z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
      new THREE.Vector3(1, 1, 1),
    );
    const g1 = corniceGeo.clone().applyMatrix4(westMatrix);
    const g2 = corniceGeo.clone().applyMatrix4(eastMatrix);
    const merged = mergeGeometries([g1, g2]);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, [corniceGeo]);

  return (
    <group name="carrel7b-cornice-runs">
      <mesh
        geometry={mergedCorniceGeo}
        material={corniceMaterial}
        castShadow={false}
        receiveShadow={true}
      />
    </group>
  );
}

/* ============================================================
   WAINSCOT ASSET
   Repeats the archive's corridor dado exactly: 1.20 m field, 120 mm
   plinth, 35 mm chair rail and the same world-space smoked-oak scan,
   merged into a single draw call. Every run stops on a real feature
   edge — window trim, map frame, door architrave, corner cupboard —
   so no panel passes through a wall-mounted element.
   ============================================================ */
const WAINSCOT_FIELD_HEIGHT = 1.2;
const WAINSCOT_PANEL_THICKNESS = 0.04;
const WAINSCOT_BASE_HEIGHT = 0.12;
const WAINSCOT_BASE_THICKNESS = 0.046;
const WAINSCOT_RAIL_HEIGHT = 0.035;
const WAINSCOT_RAIL_THICKNESS = 0.05;
const WAINSCOT_STILE_SIZE = 0.06;
const WAINSCOT_EMBED = 0.0015; // millimetres of bite into the plaster to kill z-fighting

// Interior plaster faces of the carrel shell.
const WAINSCOT_WEST_FACE = -SIDE_WALL_X + 0.18; // -3.32
const WAINSCOT_EAST_FACE = SIDE_WALL_X - 0.18; //  3.32
const WAINSCOT_BACK_FACE = BACK_WALL_Z + WINDOW_DEPTH / 2; // -1.695
const WAINSCOT_FRONT_FACE = FRONT_WALL_Z - 0.09; //  5.91

// Feature edges the paneling terminates against (window casing and door architrave).
// Wainscot flanks tuck 4cm behind the outer window trim (±0.995) so no vertical
// plaster sliver shows between the casing and paneling, while the apron meets the sill.
const WAINSCOT_WINDOW_WEST_EDGE = -0.955;
const WAINSCOT_WINDOW_EAST_EDGE = 0.955;
const WAINSCOT_WINDOW_CASING_EDGE = WINDOW_WIDTH / 2; // 0.995
const WAINSCOT_WINDOW_APRON_HALF_WIDTH = 1.0;
const WAINSCOT_WINDOW_APRON_TOP = WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2; // 0.675
const WAINSCOT_DOOR_EDGE = 0.715; // door architrave reaches 0.71

interface WainscotRun {
  face: number;
  axis: "x" | "z";
  into: 1 | -1;
  from: number;
  to: number;
  fieldHeight?: number;
  rail?: boolean;
  stileAt?: number;
}

const WAINSCOT_RUNS: WainscotRun[] = [
  // Back (window) wall — full dado flanking the window casing with end stiles,
  // plus a continuous apron under the windowsill.
  {
    face: WAINSCOT_BACK_FACE, axis: "x", into: 1,
    from: WAINSCOT_WEST_FACE, to: WAINSCOT_WINDOW_WEST_EDGE, stileAt: -WAINSCOT_WINDOW_CASING_EDGE,
  },
  {
    face: WAINSCOT_BACK_FACE, axis: "x", into: 1,
    from: WAINSCOT_WINDOW_EAST_EDGE, to: WAINSCOT_EAST_FACE, stileAt: WAINSCOT_WINDOW_CASING_EDGE,
  },
  {
    face: WAINSCOT_BACK_FACE, axis: "x", into: 1,
    from: -WAINSCOT_WINDOW_APRON_HALF_WIDTH, to: WAINSCOT_WINDOW_APRON_HALF_WIDTH,
    fieldHeight: WAINSCOT_WINDOW_APRON_TOP, rail: false,
  },
  // West wall — continuous corner-to-corner behind curio, corkboard, and corner cupboard.
  { face: WAINSCOT_WEST_FACE, axis: "z", into: 1, from: WAINSCOT_BACK_FACE, to: WAINSCOT_FRONT_FACE },
  // East wall — continuous corner-to-corner behind the map and side charts.
  { face: WAINSCOT_EAST_FACE, axis: "z", into: -1, from: WAINSCOT_BACK_FACE, to: WAINSCOT_FRONT_FACE },
  // Front wall — continuous from each corner to the door architrave.
  { face: WAINSCOT_FRONT_FACE, axis: "x", into: -1, from: WAINSCOT_WEST_FACE, to: -WAINSCOT_DOOR_EDGE },
  { face: WAINSCOT_FRONT_FACE, axis: "x", into: -1, from: WAINSCOT_DOOR_EDGE, to: WAINSCOT_EAST_FACE },
];

export function CarrelWainscotAsset() {
  const wainscotMaterial = useMemo(() => getCorridorWainscotMaterial(), []);

  const mergedWainscotGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];

    const addMember = (
      run: WainscotRun,
      alongCenter: number,
      alongLength: number,
      height: number,
      thickness: number,
      yCenter: number,
    ) => {
      const geo =
        run.axis === "x"
          ? new THREE.BoxGeometry(alongLength, height, thickness)
          : new THREE.BoxGeometry(thickness, height, alongLength);
      const normalCoord = run.face + run.into * (thickness / 2 + WAINSCOT_EMBED);
      if (run.axis === "x") geo.translate(alongCenter, yCenter, normalCoord);
      else geo.translate(normalCoord, yCenter, alongCenter);
      if (geo.attributes.tangent) geo.deleteAttribute("tangent");
      geos.push(geo);
    };

    for (const run of WAINSCOT_RUNS) {
      const field = run.fieldHeight ?? WAINSCOT_FIELD_HEIGHT;
      const from = Math.min(run.from, run.to);
      const to = Math.max(run.from, run.to);
      const length = to - from;
      if (length <= 0.005) continue;
      const center = (from + to) / 2;

      // Fielded panel, plinth block and chair-rail cap.
      addMember(run, center, length, field, WAINSCOT_PANEL_THICKNESS, field / 2);
      addMember(run, center, length, WAINSCOT_BASE_HEIGHT, WAINSCOT_BASE_THICKNESS, WAINSCOT_BASE_HEIGHT / 2);
      if (run.rail !== false) {
        addMember(
          run, center, length,
          WAINSCOT_RAIL_HEIGHT, WAINSCOT_RAIL_THICKNESS,
          field + WAINSCOT_RAIL_HEIGHT / 2 - 0.0125,
        );
      }

      // Vertical end stile closing a run that stops on open wall.
      if (run.stileAt !== undefined) {
        const stileTop = field + WAINSCOT_RAIL_HEIGHT / 2 - 0.0125 + WAINSCOT_RAIL_HEIGHT / 2;
        addMember(
          run, run.stileAt, WAINSCOT_STILE_SIZE,
          stileTop, WAINSCOT_STILE_SIZE,
          stileTop / 2,
        );
      }
    }

    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, []);

  return (
    <group name="carrel7b-wainscot-runs">
      <mesh
        geometry={mergedWainscotGeo}
        material={wainscotMaterial}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* ============================================================
   CEILING LIGHT ASSET
   ============================================================ */
export function CeilingLightAsset(_props: { doorOpen?: boolean }) {
  const { scene } = useGLTF("/objects/archive/late_1800s_ceiling_lamps_type_a.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.name !== "Object_4") return;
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
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.78;
    if (size.y > 0.0001) {
      flattened.scale.setScalar(targetHeight / size.y);
    }

    flattened.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.max.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);

    // The asset exports opal glass and metal as one opaque, non-emissive
    // material. Keep the globe unlit independently of its metal frame.
    // Texture/normal/ORM maps remain the originals.
    flattened.traverse(child => {
      if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
      const original = child.material as THREE.MeshStandardMaterial;
      const frame = cloneArchiveMaterial(original, "carrel-ceiling-frame");
      frame.emissive.set("#000000");
      frame.emissiveIntensity = 0;
      frame.userData.archiveFixtureFrame = true;
      const globe = cloneArchiveMaterial(original, "carrel-ceiling-opal-globe");
      globe.color.set("#f2dcc0");
      globe.emissive.set("#000000");
      globe.emissiveIntensity = 0;
      globe.roughness = 0.28;
      globe.metalness = 0;
      globe.userData.archiveOpalGlobe = true;
      child.geometry = splitEnclosingFixtureShell(child.geometry, child.matrixWorld, new THREE.Vector3(...CARREL_CEILING_EMITTER));
      child.material = [frame, globe];
    });

    const root = new THREE.Group();
    root.name = "Carrel7B_CeilingFixture_Root";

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
    plate.position.set(0, -0.010, 0);
    plate.castShadow = true;
    plate.receiveShadow = true;
    rosetteGroup.add(plate);

    const bushingGeo = new THREE.CylinderGeometry(0.016, 0.020, 0.024, 16);
    const bushing = new THREE.Mesh(bushingGeo, plateMat);
    bushing.position.set(0, -0.022, 0);
    bushing.castShadow = true;
    bushing.receiveShadow = true;
    rosetteGroup.add(bushing);

    const upperSleeveGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.060, 16);
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#181614"),
      roughness: 0.75,
      metalness: 0.25,
    });
    const upperSleeve = new THREE.Mesh(upperSleeveGeo, sleeveMat);
    upperSleeve.position.set(0, -0.035, 0);
    rosetteGroup.add(upperSleeve);

    const cordGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.280, 16);
    const cordMat = new THREE.MeshStandardMaterial({
      name: "Carrel7B_BraidedCord",
      color: new THREE.Color("#181614"),
      roughness: 0.82,
      metalness: 0.18,
    });
    const cordMesh = new THREE.Mesh(cordGeo, cordMat);
    cordMesh.position.set(0, -0.270, 0);
    cordMesh.castShadow = true;
    cordMesh.receiveShadow = true;
    rosetteGroup.add(cordMesh);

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
    return batchStaticArchiveMeshes(root, "Carrel7B_BatchedCeilingLight");
  }, [scene]);

  const fixtureGroupRef = useRef<THREE.Group>(null);
  const ceilingSpotRef = useRef<THREE.SpotLight>(null);
  const ceilingTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(CARREL_CEILING_EMITTER[0], CARREL_CEILING_EMITTER[1] - 3.2, CARREL_CEILING_EMITTER[2]);
    return target;
  }, []);
  // The fixture used to be an unlit prop: its globe glowed while nothing in the
  // room responded to it. Give it the same practical optics as the repository
  // pendant (soft penumbra, physical falloff) plus a shade-transmission spill.
  // Restrained after the realism pass: the fixture is a 40 W-equivalent bulb in
  // a small carrel, not architectural wash lighting.
  const ceilingSpotIntensity = 0;
  useArchivePendantResponse(object, ceilingSpotRef, ceilingSpotIntensity, 0);

  useFrame((state) => {
    if (!fixtureGroupRef.current) return;
    const t = state.clock.getElapsedTime();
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
      <primitive object={ceilingTarget} />
      <spotLight
        ref={ceilingSpotRef}
        name="archive-carrel-ceiling-spot"
        position={CARREL_CEILING_EMITTER}
        target={ceilingTarget}
        color={ARCHIVE_PENDANT_COLOR}
        intensity={ceilingSpotIntensity}
        distance={7.0}
        angle={Math.PI / 2.5}
        penumbra={0.82}
        decay={2}
        castShadow={false}
      />
      <pointLight
        name="archive-carrel-ceiling-shade-spill"
        position={[CARREL_CEILING_EMITTER[0], CARREL_CEILING_EMITTER[1] - 0.02, CARREL_CEILING_EMITTER[2]]}
        color="#f3c58f"
        intensity={ceilingSpotIntensity * 0.12}
        distance={4.2}
        decay={2}
        castShadow={false}
      />
    </group>
  );
}

/* ============================================================
   REAR DOOR ASSET
   ============================================================ */
/** Carrel 7-B only: the leaf keeps its authored grain, colour and a narrow
 * grazing-angle sheen, but drops the broadband reflection that read as wet
 * lacquer. Effective roughness is the scalar below times the authored roughness
 * map (~0.72), so 0.78 lands near a dry hand-polished 0.56. */
const CARREL_DOOR_WOOD_RESPONSE = {
  roughness: 0.78,
  clearcoat: 0.06,
  clearcoatRoughness: 0.55,
  envMapIntensity: 0.5,
  specularIntensity: 0.45,
};

export function RearDoorAsset({ doorOpen: propDoorOpen }: { doorOpen?: boolean } = {}) {
  const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
  const [internalDoorOpen, setInternalDoorOpen] = useState(false);
  const doorLeafRef = useRef<THREE.Object3D | null>(null);
  const isMovingRef = useRef(false);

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
      const finish = (sourceMaterial: THREE.Material) => {
        // Ironwork (casing, hinges): still a brushed polish, but a wide one, so
        // the leaf's read is set by the wood rather than by chrome edges.
        if (!detectArchiveWoodRole(sourceMaterial)) {
          const material = sourceMaterial.clone();
          if (material instanceof THREE.MeshStandardMaterial) {
            material.roughness = 0.42;
            material.envMapIntensity = 0.8;
          }
          return material;
        }
        // The wooden leaf gets its own variant so the other Archive doors keep
        // the shared trim response instead of inheriting this drier one.
        const material = sourceMaterial.clone();
        material.userData = {
          ...material.userData,
          archiveWoodRole: "panel",
          archiveWoodResponse: CARREL_DOOR_WOOD_RESPONSE,
        };
        applyArchiveWoodFinish(material, "panel", "carrel-door-7b");
        return material;
      };
      child.material = Array.isArray(child.material) ? child.material.map(finish) : finish(child.material);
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

  useFrame((state, delta) => {
    const targetLeaf = doorLeafRef.current;
    if (!targetLeaf) return;

    const target = doorOpen ? -Math.PI * 0.48 : 0;
    const prevRot = targetLeaf.rotation.y;
    springObjectAxis(targetLeaf, "rotation", "y", target, delta, 5.5);
    const moved = Math.abs(targetLeaf.rotation.y - prevRot) > 0.0001;

    if (moved) {
      isMovingRef.current = true;
      invalidateMovingShadowCaster(targetLeaf, state.gl);
    } else if (isMovingRef.current) {
      // Final authoritative settle frame: synchronize world transform and settle shadows cleanly
      isMovingRef.current = false;
      invalidateMovingShadowCaster(targetLeaf, state.gl);
    }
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

/* ============================================================
   CURIO CABINET ASSET
   ============================================================ */
export function CurioCabinetAsset({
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
  const isMovingRef = useRef(false);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();
    const cabinetCenterX = new THREE.Box3().setFromObject(scene).getCenter(new THREE.Vector3()).x;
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
        : cloneArchiveMaterial(mesh.material, "curio");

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
        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.transmission = 0;
          material.thickness = 0;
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

      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();

      // GLTFLoader sanitizes dots from FBX-exported node names. Accept both
      // spellings so the door leaves stay out of the static cabinet batch.
      const isLeftDoor = /^Cube[._]?019(?:_|$)/.test(mesh.name);
      const isRightDoor = /^Cube[._]?005(?:_|$)/.test(mesh.name);

      if (isLeftDoor || isRightDoor) {
        const originalMatrix = mesh.matrix.clone();
        const geometryBounds = new THREE.Box3().setFromBufferAttribute(
          mesh.geometry.attributes.position as THREE.BufferAttribute,
        );
        geometryBounds.applyMatrix4(originalMatrix);

        const hingeX = (geometryBounds.min.x + geometryBounds.max.x) / 2 < cabinetCenterX
          ? geometryBounds.min.x
          : geometryBounds.max.x;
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
    flattened.updateMatrixWorld(true);
    const moving: THREE.Object3D[] = [];
    const leftP = flattened.getObjectByName("curio-left-door-pivot");
    const rightP = flattened.getObjectByName("curio-right-door-pivot");
    if (leftP) moving.push(leftP);
    if (rightP) moving.push(rightP);
    return batchStaticArchiveMeshes(flattened, "Carrel7B_BatchedCurioCabinet", moving);
  }, [scene, targetHeight]);

  useEffect(() => {
    leftDoorRef.current = object.getObjectByName("curio-left-door-pivot") ?? null;
    rightDoorRef.current = object.getObjectByName("curio-right-door-pivot") ?? null;
  }, [object]);

  useFrame((state, delta) => {
    const targetLeft = open ? -Math.PI * 0.58 : 0;
    const targetRight = open ? Math.PI * 0.58 : 0;

    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;

    let moving = false;
    if (leftDoor) {
      const prevLeft = leftDoor.rotation.y;
      springObjectAxis(leftDoor, "rotation", "y", targetLeft, delta, 6);
      if (Math.abs(leftDoor.rotation.y - prevLeft) > 0.0001) moving = true;
    }
    if (rightDoor) {
      const prevRight = rightDoor.rotation.y;
      springObjectAxis(rightDoor, "rotation", "y", targetRight, delta, 6);
      if (Math.abs(rightDoor.rotation.y - prevRight) > 0.0001) moving = true;
    }
    if (moving) {
      isMovingRef.current = true;
      if (leftDoor) leftDoor.updateWorldMatrix(true, true);
      if (rightDoor) rightDoor.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    } else if (isMovingRef.current) {
      // Final authoritative settle frame
      isMovingRef.current = false;
      if (leftDoor) leftDoor.updateWorldMatrix(true, true);
      if (rightDoor) rightDoor.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    }
  });

  const toggleDoors = (event: ThreeEvent<MouseEvent>) => {
    // Pointer-lock acquisition gestures never dispatch gameplay interaction.
    if (!inputManager.canDispatchGameplayInteraction()) return;
    let hit: THREE.Object3D | null = event.object;
    while (hit && hit !== object) {
      if (hit.name === "curio-left-door-pivot" || hit.name === "curio-right-door-pivot") {
        event.stopPropagation();
        setOpen((value) => !value);
        return;
      }
      hit = hit.parent;
    }
  };

  return (
    <group name="archive-curio-cabinet" position={position} rotation={rotation}>
      <primitive object={object} onClick={toggleDoors} />
      {/* One concealed warm light per display tier. The model's shelf is at
          1.01 m and its display ceiling at 1.85 m above the fitted base. */}
      {[0.94, 1.78].map((y, index) => (
        <group key={y} name={`archive-curio-shelf-light-${index + 1}`}>
          <pointLight position={[0, y, 0.04]} intensity={0.24} distance={0.92} decay={2} color="#fae8b4" castShadow={false} />
        </group>
      ))}
    </group>
  );
}

/* ============================================================
   CORNER CUPBOARD ASSET
   ============================================================ */
export function CornerCupboardAsset({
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
  const [lowerOpen, setLowerOpen] = useState(false);
  const [upperOpen, setUpperOpen] = useState(false);
  const doorRef = useRef<THREE.Object3D | null>(null);
  const windowMeshRef = useRef<THREE.Object3D | null>(null);
  const isMovingRef = useRef(false);

  const object = useMemo(() => {
    const root = scene.clone(true);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((mat) => mat.clone())
        : cloneArchiveMaterial(child.material, "corner");

      if (
        child.name.includes("Glass") ||
        (Array.isArray(child.material)
          ? child.material.some((m) => m.name === "CPB0003_Glass")
          : child.material.name === "CPB0003_Glass")
      ) {
        child.castShadow = false;
        child.receiveShadow = false;
        child.material = new THREE.MeshStandardMaterial({
          name: "archive-corner-cupboard-clear-glass",
          color: new THREE.Color(0.92, 0.96, 0.98),
          transparent: true,
          opacity: 0.12,
          roughness: 0.09,
          metalness: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        return;
      }

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(material);
        }
        if (material.name === "CPB0003_Textures" && "color" in material) {
          material.color.setRGB(0.10, 0.055, 0.026);
          if ("roughness" in material) {
            material.roughness = 0.40;
          }
          if ("metalness" in material) material.metalness = 0;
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

  useFrame((state, delta) => {
    const door = doorRef.current;
    const windowMesh = windowMeshRef.current;
    const lowerTarget = lowerOpen ? Math.PI * 0.62 : 0;
    const upperTarget = upperOpen ? Math.PI * 0.62 : 0;

    let moved = false;
    if (door) {
      const prevZ = door.rotation.z;
      door.rotation.z = THREE.MathUtils.damp(door.rotation.z, lowerTarget, 7, delta);
      if (Math.abs(door.rotation.z - prevZ) > 0.0001) moved = true;
    }
    if (windowMesh) {
      const prevZ = windowMesh.rotation.z;
      windowMesh.rotation.z = THREE.MathUtils.damp(
        windowMesh.rotation.z,
        upperTarget,
        7,
        delta,
      );
      if (Math.abs(windowMesh.rotation.z - prevZ) > 0.0001) moved = true;
    }

    if (moved) {
      isMovingRef.current = true;
      if (door) door.updateWorldMatrix(true, true);
      if (windowMesh) windowMesh.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    } else if (isMovingRef.current) {
      // Authoritative settle frame
      isMovingRef.current = false;
      if (door) door.updateWorldMatrix(true, true);
      if (windowMesh) windowMesh.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    }
  });

  // Hit-test the actual moving leaf (including its glass), not two overlapping
  // full-height proxies. Upper and lower leaves retain their authored hinges.
  const toggleDoor = (event: ThreeEvent<MouseEvent>) => {
    if (!inputManager.canDispatchGameplayInteraction()) return;
    let hit: THREE.Object3D | null = event.object;
    while (hit && hit !== object) {
      if (hit.name.startsWith("#CPB0003_Door_Window")) {
        event.stopPropagation();
        setUpperOpen((value) => !value);
        return;
      }
      if (hit.name.startsWith("#CPB0003_Door")) {
        event.stopPropagation();
        setLowerOpen((value) => !value);
        return;
      }
      hit = hit.parent;
    }
  };

  return (
    <group name="archive-corner-cupboard" position={position} rotation={rotation}>
      <primitive object={object} onClick={toggleDoor} />
      <pointLight
        name="archive-corner-cupboard-middle-light"
        position={[0, 1.12, 0.06]}
        intensity={0.12}
        distance={0.85}
        decay={2}
        color="#fae8b4"
        castShadow={false}
      />
    </group>
  );
}

/* ============================================================
   ARCHIVE WALL LAMP ASSET
   ============================================================ */
export function ArchiveWallLampAsset({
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
    return batchStaticArchiveMeshes(root, "Carrel7B_BatchedWallLamp");
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   ARCHIVE WALL LAMP LIGHT (ABOVE PAINTING)
   ============================================================ */
export function ArchiveWallLampLight({
  position,
  lightPosition,
}: {
  position: [number, number, number];
  /** Practical emitter in parent space, above and forward of the frame. */
  lightPosition: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/wall_lamp_light.glb");

  const lamp = useMemo(() => {
    const root = scene.clone(true);
    const materialClones = new Map<THREE.Material, THREE.Material>();
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((mat) => {
          if (!mat) return mat as unknown as THREE.Material;
          const currentMat = mat as THREE.Material;
          let cloned = materialClones.get(currentMat);
          if (!cloned) {
            cloned = currentMat.clone();
            materialClones.set(currentMat, cloned);
          }
          return cloned;
        });
      } else if (child.material) {
        const mat = child.material as THREE.Material;
        let cloned = materialClones.get(mat);
        if (!cloned) {
          cloned = mat.clone();
          materialClones.set(mat, cloned);
        }
        child.material = cloned;
      }
    });
    return batchStaticArchiveMeshes(root, "Carrel7B_BatchedPaintingLamp");
  }, [scene]);

  const lightRef = useRef<THREE.PointLight | null>(null);

  useEffect(() => {
    if (lightRef.current) {
      return registerShadowLight(lightRef.current);
    }
  }, []);

  return (
    <>
      <group
        name="archive-painting-wall-lamp"
        position={position}
        rotation={[0, Math.PI / 2, 0]}
      >
        <primitive object={lamp} scale={0.55} position={[0, 0, 0.055]} />
      </group>
      {/* Stand the emitter above and away from the frame so the canvas gets
          a broad downward wash instead of a grazing hotspot on its top edge. */}
      <pointLight
        name="archive-carrel-painting-light"
        ref={lightRef}
        position={lightPosition}
        intensity={0.76}
        distance={2.8}
        decay={2}
        color="#fae7b8"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={0.025}
        shadow-bias={-0.00005}
        shadow-normalBias={0.012}
      />
    </>
  );
}

/* ============================================================
   WORLD MAP WALL ASSET
   ============================================================ */
export function WorldMapWallAsset() {
  const mapLightRef = useRef<THREE.PointLight | null>(null);

  useEffect(() => {
    if (mapLightRef.current) {
      return registerShadowLight(mapLightRef.current);
    }
  }, []);

  const mapTexture = useMemo(() => {
    return getSharedTexture("/images/archive/maps/archive-field-atlas.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 2048,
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
      side: THREE.DoubleSide,
    });
    // Ensure correct encoding and update flag for texture
    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.needsUpdate = true;
    }

    // Disabled archival paper shader for map to preserve texture visibility
    // applyArchivalPaperShader(mat);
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
        roughness: 0.36,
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
        roughness: 0.38,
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
  const mapHeight = mapWidth * (1024 / 1536);
  const frameWidth = 0.075;
  const outerWidth = mapWidth + frameWidth * 2;
  const outerHeight = mapHeight + frameWidth * 2;

  return (
    <group
      position={[3.24, 1.85, 2.05]}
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

        return (
          <mesh material={frameMaterial} position={[0, 0, 0.014]} castShadow receiveShadow>
            <shapeGeometry args={[shape]} />
          </mesh>
        );
      })()}

      {/* Frame backing mat. Keep its front face behind the frame plate at
          z = 0.014; a coplanar face here z-fights along the whole frame band. */}
      <mesh material={frameLipMaterial} position={[0, 0, 0.007]}>
        <boxGeometry args={[outerWidth - 0.02, outerHeight - 0.02, 0.008]} />
      </mesh>

      <mesh material={mapMaterial} position={[0, 0, 0.025]} receiveShadow renderOrder={5}>
        <planeGeometry args={[mapWidth, mapHeight]} />
      </mesh>
      {/* Invisible raycast surface restores the archive map's physical interaction. */}
      <mesh
        name="archive-map-interaction-hitbox"
        userData={{ interactable: "archive-map" }}
        position={[0, 0, 0.036]}
        renderOrder={6}
      >
        <planeGeometry args={[mapWidth, mapHeight]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {[
        [-mapWidth / 2 + 0.055, mapHeight / 2 - 0.055],
        [mapWidth / 2 - 0.055, mapHeight / 2 - 0.055],
        [-mapWidth / 2 + 0.055, -mapHeight / 2 + 0.055],
        [mapWidth / 2 - 0.055, -mapHeight / 2 + 0.055],
      ].map(([x, y], index) => (
        <mesh
          key={`map-retainer-${index}`}
          position={[x, y, 0.028]}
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
      </group>

      {/* Raised 30 cm and stood 35 cm farther forward for a broader downward
          wash across the map, matching the carrel painting light adjustment. */}
      <pointLight
        name="archive-carrel-map-light"
        ref={mapLightRef}
        position={[0, outerHeight / 2 + 0.31, 0.475]}
        intensity={1.2}
        distance={3.2}
        decay={2}
        color="#fae8ba"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={0.025}
        shadow-bias={-0.00005}
        shadow-normalBias={0.012}
      />
    </group>
  );
}

/* ============================================================
   WALL SCONCE ASSET
   ============================================================ */
export function WallSconceAsset({
  position,
  rotation,
  hasPracticalLight = false,
  castShadow = false,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  hasPracticalLight?: boolean;
  castShadow?: boolean;
}) {
  const { scene } = useGLTF("/objects/archive/antique_wall_light.glb");
  const lightRef = useRef<THREE.SpotLight>(null);
  const upwardLightRef = useRef<THREE.SpotLight>(null);
  const upwardTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(CARREL_SCONCE_EMITTER[0], CARREL_SCONCE_EMITTER[1] + 2, CARREL_SCONCE_EMITTER[2]);
    return target;
  }, []);
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.set(CARREL_SCONCE_EMITTER[0], CARREL_SCONCE_EMITTER[1] - 2, CARREL_SCONCE_EMITTER[2]);
    return object;
  }, []);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      const fittedMaterials = materials.map((material) => {
        const standard = cloneArchiveMaterial(material, "carrel-sconce-emission") as THREE.MeshStandardMaterial;
        if ("emissiveIntensity" in standard) {
          standard.emissiveIntensity = (material as THREE.MeshStandardMaterial).emissiveIntensity * 0.45;
          // The authored emissive map isolates the fabric shade in this one-atlas asset.
          standard.userData.archivePracticalShade = true;
        }
        return standard;
      });
      mesh.material = Array.isArray(child.material) ? fittedMaterials : fittedMaterials[0];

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
  const intensity = archiveLampIntensity(.82, '#fae6b2', ARCHIVE_PENDANT_COLOR);
  useArchivePendantResponse(object, lightRef, hasPracticalLight ? intensity : 0,
    position[0] * .73 + position[2] * .41, false, upwardLightRef);

  useEffect(() => {
    if (!hasPracticalLight || !castShadow) return;
    const cleanups: (() => void)[] = [];
    if (lightRef.current) cleanups.push(registerShadowLight(lightRef.current));
    if (upwardLightRef.current) cleanups.push(registerShadowLight(upwardLightRef.current));
    return () => cleanups.forEach((c) => c());
  }, [hasPracticalLight, castShadow]);

  return (
    <group name="archive-carrel-sconce" position={position} rotation={rotation}>
      <primitive object={object} />
      <primitive object={target} />
      <primitive object={upwardTarget} />
      {hasPracticalLight && (
        <>
        {/* A fabric shade has no sharp edge: widen the cone and soften the
            penumbra so the wall shows a graded wash instead of an ellipse.
            The inner point light stands for light transmitted through the
            shade itself, which is why the fixture body is never a black
            silhouette against its own halo. */}
        <spotLight
          ref={lightRef}
          name="archive-sconce-emitter"
          position={CARREL_SCONCE_EMITTER}
          target={target}
          intensity={intensity * 1.45}
          distance={3.8}
          decay={2}
          angle={Math.PI / 1.95}
          penumbra={0.95}
          color={ARCHIVE_PENDANT_COLOR}
          castShadow={castShadow}
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
          shadow-camera-near={0.025}
          shadow-camera-far={3.0}
          shadow-bias={-0.00005}
          shadow-normalBias={0.004}
        />
        <spotLight
          ref={upwardLightRef}
          name="archive-sconce-upward-emitter"
          position={CARREL_SCONCE_EMITTER}
          target={upwardTarget}
          intensity={intensity * 0.72}
          distance={3.0}
          decay={2}
          angle={Math.PI / 2.15}
          penumbra={0.95}
          color={ARCHIVE_PENDANT_COLOR}
          castShadow={castShadow}
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
          shadow-camera-near={0.025}
          shadow-camera-far={3.0}
          shadow-bias={-0.00005}
          shadow-normalBias={0.004}
        />
        <pointLight
          name="archive-sconce-shade-transmission"
          position={[CARREL_SCONCE_EMITTER[0], CARREL_SCONCE_EMITTER[1] + 0.02, CARREL_SCONCE_EMITTER[2]]}
          intensity={intensity * 0.221}
          distance={1.35}
          decay={2}
          color={ARCHIVE_PENDANT_COLOR}
          castShadow={false}
        />
        </>
      )}
    </group>
  );
}

/* ============================================================
   INSTANCED DOCUMENT STORAGE BOXES (1 Draw Call instead of 3x)
   ============================================================ */
export function InstancedDocumentStorageBoxes() {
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

/* ============================================================
   DRYING WET FOOTPRINT DECALS
   ============================================================ */
export function DryingWetFootprintDecals() {
  const footprintTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, 128, 256);

    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.beginPath();
    ctx.ellipse(64, 75, 42, 60, 0, 0, Math.PI * 2);
    ctx.fill();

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

/* ============================================================
   ARCHIVE ARCHITECTURE ORCHESTRATION
   ============================================================ */
/* ============================================================
   FILING CABINETS BATCHED ASSET
   Consolidates 3 cabinet units (9 meshes) into 1 BatchedMesh draw call
   ============================================================ */
export function FilingCabinetsBatchedAsset() {
  const { scene } = useGLTF("/objects/archive/box_for_documents_or_other_papers..glb");

  const batchedMesh = useMemo(() => {
    scene.updateMatrixWorld(true);
    const positions: [number, number, number][] = [
      [1.55, ROOM_FLOOR_Y, 5.58],
      [2.10, ROOM_FLOOR_Y, 5.58],
      [2.65, ROOM_FLOOR_Y, 5.58],
    ];
    const targetHeight = 1.45;

    const template = getDeskDressingTemplate(
      scene,
      "/objects/archive/box_for_documents_or_other_papers..glb",
      targetHeight,
    );

    const meshes: MaterialBatchEntry[] = [];
    template.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.updateMatrixWorld(true);
        meshes.push({
          geometry: child.geometry,
          material: child.material,
          matrix: child.matrixWorld.clone(),
        });
      }
    });

    const rotMatrix = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    const entries: MaterialBatchEntry[] = [];

    positions.forEach((pos) => {
      const transMatrix = new THREE.Matrix4().makeTranslation(pos[0], pos[1], pos[2]);
      const unitMatrix = transMatrix.multiply(rotMatrix);
      meshes.forEach(({ geometry, matrix, material }) => {
        entries.push({
          geometry,
          material,
          matrix: unitMatrix.clone().multiply(matrix),
        });
      });
    });

    return createMaterialBatches(entries, "Carrel7B_BatchedFilingCabinets");
  }, [scene]);

  return <primitive object={batchedMesh} />;
}

export interface ArchiveArchitectureProps {
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
}

export default function ArchiveArchitecture({
  doorOpen = false,
  corridorDoorOpen = true,
}: ArchiveArchitectureProps) {
  const doorOpeningWidth = DOOR_OPENING_WIDTH;
  const cabinetLampRef = useRef<THREE.PointLight | null>(null);

  useEffect(() => {
    archiveLifecycle.reportComponentReady("architecture");
  }, []);

  useEffect(() => {
    if (cabinetLampRef.current) {
      return registerShadowLight(cabinetLampRef.current);
    }
  }, []);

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
    const repeatX = ROOM_WIDTH / 1.75;
    const repeatY = ROOM_DEPTH / 1.75;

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
      roughness: 0.43,
      metalness: 0.0,
      clearcoat: 0.17,
      clearcoatRoughness: 0.3,
      normalScale: new THREE.Vector2(0.42, 0.42),
      envMapIntensity: 0.85,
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
                vec3 dNdx = dFdx( normal );
                vec3 dNdy = dFdy( normal );
                geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );
                #endif
                material.roughness += geometryRoughness;`
      );
    };
    material.customProgramCacheKey = () => "archive-main-floor-aged-v4-spec-aa-strong-strong";

    return material;
  }, []);

  const wallMaterials = useMemo(() => {
    const plaster = createPlasteredWallMaterial({
      name: "archive-carrel-antique-olive-plaster",
      targetHex: "#535840",
      keySuffix: "carrel",
    });
    return {
      backLeft: plaster,
      backRight: plaster,
      backTop: plaster,
      backBottom: plaster,
      side: plaster,
      frontLeft: plaster,
      frontRight: plaster,
      frontHeader: plaster,
    };
  }, []);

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
      roughness: 0.62,
      metalness: 0,
      normalScale: new THREE.Vector2(0.30, 0.30),
      envMapIntensity: 0.6,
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

  const mergedBackWallGeo = useMemo(() => {
    const leftWidth = (ROOM_WIDTH - WINDOW_INNER_WIDTH) / 2;
    const g1 = new THREE.BoxGeometry(leftWidth, ROOM_HEIGHT, WINDOW_DEPTH);
    g1.translate(-(ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4, ROOM_HEIGHT / 2, BACK_WALL_Z);

    const g2 = new THREE.BoxGeometry(leftWidth, ROOM_HEIGHT, WINDOW_DEPTH);
    g2.translate((ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4, ROOM_HEIGHT / 2, BACK_WALL_Z);

    const topH = ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_INNER_HEIGHT / 2);
    const topY = WINDOW_CENTER_Y + WINDOW_INNER_HEIGHT / 2 + topH / 2;
    const g3 = new THREE.BoxGeometry(WINDOW_INNER_WIDTH, topH, WINDOW_DEPTH);
    g3.translate(0, topY, BACK_WALL_Z);

    const botH = WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2;
    const botY = botH / 2;
    const g4 = new THREE.BoxGeometry(WINDOW_INNER_WIDTH, botH, WINDOW_DEPTH);
    g4.translate(0, botY, BACK_WALL_Z);

    const merged = mergeGeometries([g1, g2, g3, g4]);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, []);

  const mergedSideWallsGeo = useMemo(() => {
    const g1 = new THREE.BoxGeometry(0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH);
    g1.translate(-SIDE_WALL_X + 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z);

    const g2 = new THREE.BoxGeometry(0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH);
    g2.translate(SIDE_WALL_X - 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z);

    const merged = mergeGeometries([g1, g2]);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, []);

  const mergedFrontDividerGeo = useMemo(() => {
    const width = (ROOM_WIDTH - doorOpeningWidth) / 2;
    const g1 = new THREE.BoxGeometry(width, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18);
    g1.translate(-(ROOM_WIDTH + doorOpeningWidth) / 4, ROOM_HEIGHT / 2, FRONT_WALL_Z);

    const g2 = new THREE.BoxGeometry(width, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18);
    g2.translate((ROOM_WIDTH + doorOpeningWidth) / 4, ROOM_HEIGHT / 2, FRONT_WALL_Z);

    const merged = mergeGeometries([g1, g2]);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, [doorOpeningWidth]);

  const mergedBaffleGeo = useMemo(() => {
    const width = (ROOM_WIDTH - doorOpeningWidth) / 2 + 0.12;
    const g1 = new THREE.BoxGeometry(width, ROOM_HEIGHT + 0.20, 0.14);
    g1.translate(-(ROOM_WIDTH + doorOpeningWidth) / 4 - 0.06, ROOM_HEIGHT / 2, FRONT_WALL_Z + 0.11);

    const g2 = new THREE.BoxGeometry(width, ROOM_HEIGHT + 0.20, 0.14);
    g2.translate((ROOM_WIDTH + doorOpeningWidth) / 4 + 0.06, ROOM_HEIGHT / 2, FRONT_WALL_Z + 0.11);

    const merged = mergeGeometries([g1, g2]);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }, [doorOpeningWidth]);

  return (
    <group name="archive-architecture">
      {/* Restrained warm bounce preserves near-black detail under the practicals. */}
      <ambientLight intensity={0.035} color="#4a4030" />

      {/* Floor */}
      <mesh
        position={[0, -0.08, ROOM_CENTER_Z]}
        material={floorMaterial}
        castShadow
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

      {/* Removed repeating wet footprint decals on threshold per user directive */}
      {/* <DryingWetFootprintDecals /> */}

      {/* Back Wall (Window Cutout) */}
      <mesh
        geometry={mergedBackWallGeo}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      />

      {/* Side Walls */}
      <mesh
        geometry={mergedSideWallsGeo}
        material={wallMaterials.side}
        castShadow
        receiveShadow
      />

      {/* Ceiling */}
      <mesh
        position={[0, ROOM_HEIGHT + 0.04, ROOM_CENTER_Z]}
        material={ceilingWoodMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.08, ROOM_DEPTH]} />
      </mesh>

      {/* Window Assembly */}
      <WindowExteriorBlackSurround />
      <WindowBackdrop />
      <WindowExteriorBottomFog />
      <WindowExteriorMovement />
      <WindowAsset />

      {/* Carrel doorway assembly.
          The closed leaf is the only surface the Repository sees through this
          opening, so the whole assembly (divider, header, baffle, leaf, plaque)
          is culled by its own rule instead of with the Carrel interior — see
          "archive-carrel-doorway-assembly" in ArchiveZoneCulling. */}
      <group name="archive-carrel-doorway-assembly" userData={{ archiveZoneIndependent: true }}>
        {/* Front Divider Wall */}
        <mesh
          geometry={mergedFrontDividerGeo}
          material={wallMaterials.frontLeft}
          castShadow
          receiveShadow
        />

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

        {/* Hidden repository-side baffle */}
        <group name="repository-divider-light-baffle">
          <mesh
            geometry={mergedBaffleGeo}
            material={wallMaterials.frontLeft}
            castShadow
            receiveShadow
          />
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

        <Suspense fallback={null}>
          <RearDoorAsset doorOpen={doorOpen} />
        </Suspense>
        {/* On the repository side of the carrel entrance, facing outward. */}
        <group position={[DOOR_OPENING_CENTER_X, DOOR_OPENING_HEIGHT + 0.11, FRONT_WALL_Z + 0.19]} rotation={[0, Math.PI, 0]}>
          <ArchiveDoorPlaque label="CARREL 7-B" />
        </group>
      </group>

      {/* Architecture Props */}
      <Suspense fallback={null}>
        <BookshelfAsset />
      </Suspense>
      <CorniceAsset />
      <CarrelWainscotAsset />
      <CeilingLightAsset doorOpen={doorOpen} />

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

      <CornerCupboardAsset
        path="/objects/archive/corner_cupboard.glb"
        position={[-3.01, 0.02, 5.63]}
        targetHeight={2.25}
        rotation={[0, (3 * Math.PI) / 4, 0]}
      />

      <CurioCabinetAsset
        path="/objects/archive/victorian_cabinet.glb"
        position={[-3.0, 0.02, 3.6]}
        targetHeight={2.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      {/* West Wall Investigation Corkboard */}
      <DeskPropAsset
        path="/objects/archive/ps1_investigation_board.glb"
        position={[-3.27, 1.37, 1.5]}
        targetHeight={1.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      {/* Cabinet Run Warm Practical */}
      <group position={[2.1, 2.22, 5.84]} rotation={[0, 0, 0]}>
        <ArchiveWallLampAsset
          path="/objects/archive/wall_lamp.glb"
          position={[0, 0, 0]}
          targetHeight={0.58}
          rotation={[0, 0, 0]}
        />
        <pointLight
          ref={cabinetLampRef}
          name="archive-cabinet-lamp-emitter"
          position={CABINET_LAMP_EMITTER}
          intensity={0.33}
          distance={2.45}
          decay={2}
          color="#f8e5b0"
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
          shadow-camera-near={0.025}
          shadow-bias={-0.00005}
          shadow-normalBias={0.012}
        />
      </group>

      {/* Filing cabinets: matching three-unit run on the right side of the doorway */}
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

      <WorldMapWallAsset />

      <ArchiveWallLampLight
        position={[
          -1.85,
          1.67 + 1.05 + 0.28,
          FRONT_WALL_Z - 0.115,
        ]}
        lightPosition={[
          -1.85,
          1.67 + 1.05 / 2 + 0.46,
          FRONT_WALL_Z - 0.115 - 0.48,
        ]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/victorian_framed_painting_-_pbr_game_ready.glb"
        position={[-1.85, 1.67, FRONT_WALL_Z - 0.115]}
        targetHeight={1.05}
        rotation={[0, Math.PI, 0]}
      />

    </group>
  );
}
