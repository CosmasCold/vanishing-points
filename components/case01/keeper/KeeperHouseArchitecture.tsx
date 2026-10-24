"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo, useCallback, useRef } from "react";
import * as THREE from "three";
import { useGLTF, useFBX, RoundedBox } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  PALETTE,
  makePhysicalWoodMaterial,
  getArchitecturalMaterial,
  applyKeeperPOMToMaterial,
  useCappedTexture,
  DOUBLE_DOOR_FRAME_GLB_PATH,
  WINDOW_DOOR_WOOD_ALBEDO,
  DARK_WOOD_NORMAL,
  DARK_WOOD_ROUGHNESS,
  DARK_WOOD_AO,
  WALLPAPER_ALBEDO,
  WALLPAPER_NORMAL,
  WALLPAPER_ROUGHNESS,
  WALLPAPER_AO,
  PARLOR_GLASS_TEXTURE,
  PARLOR_GLASS_SOURCE_ASPECT,
  KITCHEN_AGED_WALL_ALBEDO,
  STAIRS_FBX_PATH,
  ArchitecturalBoxProps,
  SHARED_UNIT_BOX_GEO,
  architecturalFloorMaterialCache,
  architecturalCeilingMaterialCache,
} from "./KeeperHouseShared";
import {
  applyFloorWaterloggingShader,
  applyWallOrganicDecayShader,
  applyWindowRainShader,
  applyWindowFrameWeatheringShader,
  applyPacificMoisturePass,
} from "../KeeperWaterlogging";

export function ArchitecturalBox({
  position,
  size,
  color = "#d6cfc2",
  roughness = 0.85,
  metalness = 0.05,
  transparent = false,
  opacity = 1.0,
  isFloor = false,
  isCollider = true,
  stairStep = false,
  visible = true,
  castShadow = false,
  receiveShadow = true,
  side = THREE.FrontSide,
  material,
  floorTextures,
  ceilingTextures,
  userDataExtra,
}: ArchitecturalBoxProps) {
  const [sizeX, sizeY, sizeZ] = size;
  const halfX = sizeX / 2;
  const halfY = sizeY / 2;
  const halfZ = sizeZ / 2;

  const userData = useMemo(() => {
    const data: Record<string, unknown> = { ...userDataExtra };
    if (isFloor) {
      data.stElmoFloor = true;
      data.stElmoColliderFloor = true;
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
      if (stairStep) {
        data.stElmoStairStep = true;
      }
    }
    if (isCollider && !isFloor) {
      data.stElmoCollider = true;
      data.stElmoCollision = true;
      data.stElmoColliderShape = "box";
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
    }
    return data;
  }, [isFloor, isCollider, stairStep, halfX, halfY, halfZ, userDataExtra]);

  const floorMaterial = useMemo(() => {
    if (!floorTextures) return null;

    const tileX = Math.max(Math.round(sizeX / 2), 1);
    const tileZ = Math.max(Math.round(sizeZ / 2), 1);
    const isStone = Boolean(userDataExtra?.isKitchenStoneFloor);
    const usePOM = Boolean(userDataExtra?.useKeeperPOM);
    const key = `${floorTextures.albedo.uuid}_${tileX}_${tileZ}_${isStone}_${usePOM}_${roughness}_${transparent}_${opacity}_${side}`;
    const cached = architecturalFloorMaterialCache.get(key);
    if (cached) return cached;

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(tileX, tileZ);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(floorTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(floorTextures.normal, THREE.NoColorSpace);
    const roughnessMap = makeMap(floorTextures.roughness, THREE.NoColorSpace);
    const ao = makeMap(floorTextures.ao, THREE.NoColorSpace);

    const mat = new THREE.MeshPhysicalMaterial({
      map: albedo,
      normalMap: normal,
      roughnessMap: roughnessMap,
      aoMap: ao,
      aoMapIntensity: 0.96,
      color: 0xffffff,
      roughness: isStone ? Math.max(roughness, 0.82) : 0.45,
      metalness: 0,
      clearcoat: isStone ? 1.0 : 0.35,
      clearcoatRoughness: 0.1,
      ior: 1.333,
      transparent,
      opacity,
      side,
    });

    if (usePOM) {
      mat.userData.useKeeperPOM = true;
    }

    applyFloorWaterloggingShader(mat, {
      floorElevation: 0.60,
      isConcrete: isStone,
    });

    architecturalFloorMaterialCache.set(key, mat);
    return mat;
  }, [floorTextures, sizeX, sizeZ, roughness, transparent, opacity, side, userDataExtra]);

  const ceilingMaterial = useMemo(() => {
    if (!ceilingTextures) return null;

    const tileX = Math.round((sizeX / 2.75) * 2) / 2;
    const tileZ = Math.round((sizeZ / 2.75) * 2) / 2;
    const key = `${ceilingTextures.albedo.uuid}_${tileX}_${tileZ}_${transparent}_${opacity}_${side}`;
    const cached = architecturalCeilingMaterialCache.get(key);
    if (cached) return cached;

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(tileX, tileZ);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(ceilingTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(ceilingTextures.normal, THREE.NoColorSpace);
    const ao = makeMap(ceilingTextures.ao, THREE.NoColorSpace);

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.20, 0.20),
      aoMap: ao,
      aoMapIntensity: 0.45,
      color: 0xffffff,
      roughness: 0.99,
      metalness: 0,
      transparent,
      opacity,
      side,
    });

    architecturalCeilingMaterialCache.set(key, mat);
    return mat;
  }, [ceilingTextures, sizeX, sizeZ, transparent, opacity, side]);

  const defaultMaterial = useMemo(() => {
    if (floorMaterial || ceilingMaterial || material) return null;
    return getArchitecturalMaterial(
      Boolean(isFloor),
      color,
      roughness,
      metalness,
      transparent,
      opacity,
      side,
      Boolean(userDataExtra?.isKitchenStoneFloor),
    );
  }, [floorMaterial, ceilingMaterial, material, color, roughness, metalness, transparent, opacity, side, isFloor, userDataExtra?.isKitchenStoneFloor]);

  const finalMat = material || floorMaterial || ceilingMaterial || defaultMaterial;

  return (
    <mesh
      position={position}
      scale={size}
      geometry={SHARED_UNIT_BOX_GEO}
      userData={userData}
      visible={visible}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      material={finalMat ?? undefined}
    />
  );
}

export interface OpeningDef {
  start: number; // coordinate along wall axis where opening begins
  end: number; // coordinate along wall axis where opening ends
  sillHeight?: number; // elevation from wall base to opening sill (0 for door)
  openingHeight?: number; // height of opening (default 2.4m for doors)
}

interface WallWithOpeningsProps {
  axis: "x" | "z";
  fixedCoord: number; // Z coordinate if axis === "x", X coordinate if axis === "z"
  start: number; // start along wall axis
  end: number; // end along wall axis
  yBottom: number; // floor elevation of wall base
  yTop: number; // top elevation of wall
  thickness?: number;
  color?: string;
  openings?: OpeningDef[];
}

/**
 * Generates an airtight, seamless wall segment along the X or Z axis with zero or more
 * door or window openings. Sills are collidable; headers have isCollider={false}.
 */
export function WallWithOpenings({
  axis,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  thickness = 0.20,
  color = "#dfd7c8",
  openings = [],
}: WallWithOpeningsProps) {
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);

  // Sort openings along the axis
  const sortedOpenings = useMemo(() => {
    return [...openings].sort((a, b) => Math.min(a.start, a.end) - Math.min(b.start, b.end));
  }, [openings]);

  // Construct non-overlapping solid segments and openings
  const segments = useMemo(() => {
    const list: Array<{
      type: "solid" | "header" | "sill";
      sStart: number;
      sEnd: number;
      bY: number;
      tY: number;
      collider: boolean;
    }> = [];

    let current = minCoord;

    for (const op of sortedOpenings) {
      const oStart = Math.max(minCoord, Math.min(op.start, op.end));
      const oEnd = Math.min(maxCoord, Math.max(op.start, op.end));
      const oSill = Math.max(0, op.sillHeight ?? 0);
      const oHeight = Math.max(0.1, op.openingHeight ?? 2.4);

      // Solid wall before opening
      if (oStart > current + 0.005) {
        list.push({
          type: "solid",
          sStart: current,
          sEnd: oStart,
          bY: yBottom,
          tY: yTop,
          collider: true,
        });
      }

      // Opening Sill (for windows)
      if (oSill > 0.05) {
        list.push({
          type: "sill",
          sStart: oStart,
          sEnd: oEnd,
          bY: yBottom,
          tY: yBottom + oSill,
          collider: true,
        });
      }

      // Opening Header (above door/window, non-colliding to prevent blocking passages)
      const headerBottom = yBottom + oSill + oHeight;
      if (headerBottom < yTop - 0.05) {
        list.push({
          type: "header",
          sStart: oStart,
          sEnd: oEnd,
          bY: headerBottom,
          tY: yTop,
          collider: false,
        });
      }

      current = Math.max(current, oEnd);
    }

    // Solid wall after last opening
    if (current < maxCoord - 0.005) {
      list.push({
        type: "solid",
        sStart: current,
        sEnd: maxCoord,
        bY: yBottom,
        tY: yTop,
        collider: true,
      });
    }

    return list;
  }, [minCoord, maxCoord, sortedOpenings, yBottom, yTop]);

  return (
    <group>
      {segments.map((seg, idx) => {
        const segLen = seg.sEnd - seg.sStart;
        const segHeight = seg.tY - seg.bY;
        const segCenterAlong = (seg.sStart + seg.sEnd) / 2;
        const segCenterY = (seg.bY + seg.tY) / 2;

        const posX = axis === "x" ? segCenterAlong : fixedCoord;
        const posZ = axis === "z" ? segCenterAlong : fixedCoord;
        const sizeX = axis === "x" ? segLen : thickness;
        const sizeZ = axis === "z" ? segLen : thickness;

        return (
          <ArchitecturalBox
            key={`wall-seg-${axis}-${idx}`}
            position={[posX, segCenterY, posZ]}
            size={[sizeX, segHeight, sizeZ]}
            color={color}
            isCollider={seg.collider}
            userDataExtra={{ isWall: true, isPlaster: true }}
          />
        );
      })}
    </group>
  );
}

// ========================================================
// 3. ARCHITECTURAL DOOR ASSEMBLIES
// ========================================================

interface DoubleDoorFrameProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  height: number;
}

/**
 * Decorative doorway frame from the supplied double-door-frame GLB.
 * It is fitted to the actual doorway opening while preserving the
 * supplied frame geometry.
 */
export function DoubleDoorFrame({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  height,
}: DoubleDoorFrameProps) {
  const gltf = useGLTF(DOUBLE_DOOR_FRAME_GLB_PATH) as { scene: THREE.Group };
  const [doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO] = useCappedTexture([
    WINDOW_DOOR_WOOD_ALBEDO,
    DARK_WOOD_NORMAL,
    DARK_WOOD_ROUGHNESS,
    DARK_WOOD_AO,
  ]);
  const length = Math.abs(end - start);
  const centerAlong = (start + end) / 2;

  const object = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const sourceBox = new THREE.Box3().setFromObject(clone);
    const sourceSize = sourceBox.getSize(new THREE.Vector3());

    // The supplied GLB is authored in millimeter-scale units.
    const scaleX = length / sourceSize.x;
    const scaleY = height / sourceSize.y;
    const scaleZ = 0.41 / sourceSize.z;

    clone.scale.set(scaleX, scaleY, scaleZ);
    clone.rotation.set(0, axis === "z" ? Math.PI / 2 : 0, 0);

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = makePhysicalWoodMaterial(doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO);
      }
    });

    // Normalize the transformed asset so its bottom sits at local Y=0,
    // its doorway width is centered, and its depth is centered on the wall.
    const fittedBox = new THREE.Box3().setFromObject(clone);
    const fittedCenter = fittedBox.getCenter(new THREE.Vector3());

    clone.position.set(
      -fittedCenter.x,
      -fittedBox.min.y,
      -fittedCenter.z,
    );

    return clone;
  }, [gltf.scene, length, height, axis, doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO]);

  return (
    <primitive
      object={object}
      position={
        axis === "x"
          ? [centerAlong, yBase, wallCoord]
          : [wallCoord + 0.085, yBase, centerAlong]
      }
    />
  );
}


interface DoorAssemblyProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  height?: number;
  wallThickness?: number;
  style: "paneled" | "cased-opening" | "exterior-front" | "exterior-rear";
  openAngleRad?: number;
  interactableId?: string;
}

/**
 * Detailed Victorian door assembly:
 * - Left, right, and head jamb linings
 * - Molded architrave / casing on interior and exterior room faces
 * - Beveled hardwood threshold
 * - 4-panel Victorian wooden door slab with brass knob and backplate
 * - Transom window and heavy entrance details for front exit door (WITH COLLISION to prevent falling into oblivion)
 * - Batten beadboard slab with iron latch for rear service door (WITH COLLISION)
 */
export function DoorAssembly({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  height = 2.46,
  wallThickness = 0.14,
  style,
  openAngleRad = 0,
  interactableId,
}: DoorAssemblyProps) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const centerAlong = (oStart + oEnd) / 2;
  const jambThick = 0.025;
  const activeInteractableId =
    interactableId ??
    (style === "exterior-front"
      ? "keeper-house-exit-door"
      : style === "exterior-rear"
        ? "keeper-house-rear-exit-door"
        : undefined);

  const isXAxis = axis === "x";

  // Casing & Jamb Positions
  const jambLeftPos: [number, number, number] = isXAxis
    ? [oStart + jambThick / 2, yBase + height / 2, wallCoord]
    : [wallCoord, yBase + height / 2, oStart + jambThick / 2];
  const jambRightPos: [number, number, number] = isXAxis
    ? [oEnd - jambThick / 2, yBase + height / 2, wallCoord]
    : [wallCoord, yBase + height / 2, oEnd - jambThick / 2];
  const jambHeadPos: [number, number, number] = isXAxis
    ? [centerAlong, yBase + height - jambThick / 2, wallCoord]
    : [wallCoord, yBase + height - jambThick / 2, centerAlong];

  const jambSideSize: [number, number, number] = isXAxis
    ? [jambThick, height, wallThickness + 0.005]
    : [wallThickness + 0.005, height, jambThick];
  const jambHeadSize: [number, number, number] = isXAxis
    ? [width - jambThick * 2, jambThick, wallThickness + 0.005]
    : [wallThickness + 0.005, jambThick, width - jambThick * 2];

  // Threshold
  const threshPos: [number, number, number] = isXAxis
    ? [centerAlong, yBase + 0.012, wallCoord]
    : [wallCoord, yBase + 0.012, centerAlong];
  const threshSize: [number, number, number] = isXAxis
    ? [width, 0.024, wallThickness + 0.04]
    : [wallThickness + 0.04, 0.024, width];

  // Door Slab dimensions
  const slabWidth = width - jambThick * 2 - 0.01;
  const slabHeight = height - jambThick - 0.02;
  const slabThick = 0.05;

  return (
    <group name={`door-assembly-${axis}-${centerAlong.toFixed(2)}`}>
      {/* Wooden Jamb Linings */}
      <ArchitecturalBox
        position={jambLeftPos}
        size={jambSideSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />
      <ArchitecturalBox
        position={jambRightPos}
        size={jambSideSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />
      <ArchitecturalBox
        position={jambHeadPos}
        size={jambHeadSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />

      {/* Beveled Hardwood Threshold */}
      <ArchitecturalBox
        position={threshPos}
        size={threshSize}
        color={style === "exterior-rear" ? PALETTE.slateHearth : PALETTE.woodThreshold}
        roughness={0.55}
        isFloor={true}
        isCollider={false}
      />

      {/* Doorway casing removed: the opening keeps only its structural jamb linings and threshold. */}

      {/* Victorian Interior Door Slabs (Ajar) */}
      {style === "paneled" && (
        <group
          position={
            isXAxis
              ? [oStart + jambThick + 0.01, yBase + jambThick, wallCoord]
              : [wallCoord, yBase + jambThick, oStart + jambThick + 0.01]
          }
          rotation={[0, openAngleRad, 0]}
        >
          {/* Main Door Slab */}
          <ArchitecturalBox
            position={
              isXAxis
                ? [slabWidth / 2, slabHeight / 2, 0]
                : [0, slabHeight / 2, slabWidth / 2]
            }
            size={isXAxis ? [slabWidth, slabHeight, slabThick] : [slabThick, slabHeight, slabWidth]}
            color={PALETTE.woodDoor}
            roughness={0.55}
            isCollider={false}
          />
          {/* 4 Recessed Panels */}
          {[-1, 1].map((panelX) => (
            <group key={`door-panels-${panelX}`}>
              {/* Lower Panel */}
              <ArchitecturalBox
                position={
                  isXAxis
                    ? [slabWidth / 2 + panelX * (slabWidth * 0.22), slabHeight * 0.28, 0]
                    : [0, slabHeight * 0.28, slabWidth / 2 + panelX * (slabWidth * 0.22)]
                }
                size={
                  isXAxis
                    ? [slabWidth * 0.32, slabHeight * 0.38, slabThick + 0.01]
                    : [slabThick + 0.01, slabHeight * 0.38, slabWidth * 0.32]
                }
                color={PALETTE.woodTrimDark}
                roughness={0.6}
                isCollider={false}
              />
              {/* Upper Panel */}
              <ArchitecturalBox
                position={
                  isXAxis
                    ? [slabWidth / 2 + panelX * (slabWidth * 0.22), slabHeight * 0.72, 0]
                    : [0, slabHeight * 0.72, slabWidth / 2 + panelX * (slabWidth * 0.22)]
                }
                size={
                  isXAxis
                    ? [slabWidth * 0.32, slabHeight * 0.42, slabThick + 0.01]
                    : [slabThick + 0.01, slabHeight * 0.42, slabWidth * 0.32]
                }
                color={PALETTE.woodTrimDark}
                roughness={0.6}
                isCollider={false}
              />
            </group>
          ))}
          {/* Brass Knob and Escutcheon */}
          <ArchitecturalBox
            position={
              isXAxis
                ? [slabWidth - 0.08, slabHeight * 0.45, 0]
                : [0, slabHeight * 0.45, slabWidth - 0.08]
            }
            size={isXAxis ? [0.05, 0.16, slabThick + 0.025] : [slabThick + 0.025, 0.16, 0.05]}
            color={PALETTE.brassHardware}
            roughness={0.3}
            metalness={0.85}
            isCollider={false}
          />
        </group>
      )}

      {/* Exterior Front Entrance Door (Closed, WITH COLLIDER & INTERACTION) */}
      {style === "exterior-front" && (
        <group name="keeper-house-front-exit-group" userData={{ interactable: activeInteractableId }}>
          {/* Front Entrance Door Slab (2.36m tall) - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 1.18, wallCoord]}
            size={[slabWidth, 2.36, 0.08]}
            color={PALETTE.woodFrontDoor}
            roughness={0.5}
            isCollider={true}
            userDataExtra={{ interactable: activeInteractableId }}
          />
          {/* Transom Transverse Rail */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 2.37, wallCoord]}
            size={[slabWidth, 0.03, 0.09]}
            color={PALETTE.woodTrimDark}
            roughness={0.6}
            isCollider={false}
          />
          {/* Glazed Transom Window Above Front Door */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 2.52, wallCoord]}
            size={[slabWidth, 0.26, 0.03]}
            color={PALETTE.glassWindow}
            roughness={0.15}
            transparent={true}
            opacity={0.4}
            isCollider={false}
          />
          {/* Transom Mullion Grids */}
          {[-0.26, 0.26].map((tx) => (
            <ArchitecturalBox
              key={`transom-muntin-${tx}`}
              position={[centerAlong + tx, yBase + 2.52, wallCoord]}
              size={[0.02, 0.26, 0.04]}
              color={PALETTE.woodTrimDark}
              isCollider={false}
            />
          ))}
          {/* Polished Brass Knob & Rim Lock Plate */}
          <ArchitecturalBox
            position={[centerAlong + 0.40, yBase + 1.05, wallCoord - 0.055]}
            size={[0.07, 0.22, 0.03]}
            color={PALETTE.brassHardware}
            roughness={0.3}
            metalness={0.85}
            isCollider={false}
          />
          {/* Dedicated Raycast Hitbox for Front Door Exit */}
          <mesh position={[centerAlong, yBase + 1.35, wallCoord - 0.15]} userData={{ interactable: activeInteractableId }}>
            <boxGeometry args={[1.40, 2.70, 0.50]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      )}

      {/* Exterior Rear Service Door (Closed, WITH COLLIDER & INTERACTION) */}
      {style === "exterior-rear" && (
        <group name="keeper-house-rear-exit-group" userData={{ interactable: activeInteractableId }}>
          {/* Vertical-Batten Service Door Slab - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + height / 2, wallCoord]}
            size={[slabWidth, slabHeight, 0.08]}
            color={PALETTE.woodRearDoor}
            roughness={0.75}
            isCollider={true}
            userDataExtra={{ interactable: activeInteractableId }}
          />
          {/* Black Cast Iron Strap Hinges & Thumb Latch */}
          <ArchitecturalBox
            position={[centerAlong - 0.35, yBase + height * 0.75, wallCoord + 0.05]}
            size={[0.32, 0.06, 0.015]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          <ArchitecturalBox
            position={[centerAlong - 0.35, yBase + height * 0.25, wallCoord + 0.05]}
            size={[0.32, 0.06, 0.015]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          <ArchitecturalBox
            position={[centerAlong + 0.35, yBase + height * 0.45, wallCoord + 0.05]}
            size={[0.05, 0.20, 0.03]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          {/* Dedicated Raycast Hitbox for Rear Service Exit */}
          <mesh position={[centerAlong, yBase + 1.20, wallCoord + 0.15]} userData={{ interactable: activeInteractableId }}>
            <boxGeometry args={[1.30, 2.50, 0.50]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ========================================================
// 4. ARCHITECTURAL WINDOW ASSEMBLIES
// ========================================================

interface WindowAssemblyProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  sillHeight: number;
  height: number;
  wallThickness?: number;
  panesX?: number;
  panesY?: number;
  interiorNormal?: number; // +1 or -1 facing into the room
}

/**
 * Authentic Victorian multi-pane sash window:
 * - Recessed wooden jamb liner lining the wall opening
 * - Projecting interior window sill (stool) extending past wall and jambs
 * - Apron molding directly beneath the sill
 * - Molded side and head casing framing the interior opening
 * - Double-hung sash frame with meeting rail
 * - Muntin bars dividing glass panes
 * - Semi-translucent glass pane
 */
export function WindowAssembly({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  sillHeight,
  height,
  wallThickness = 0.20,
  panesX = 2,
  panesY = 3,
  interiorNormal = 1,
}: WindowAssemblyProps) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const centerAlong = (oStart + oEnd) / 2;
  const isXAxis = axis === "x";

  const sillElevY = yBase + sillHeight;
  const sillThick = 0.04;
  const sillProjection = 0.05;
  const sillHorn = 0.04; // extra length extending past casing

  const jambThick = 0.03;
  const casingWidth = 0.09;
  const casingProj = 0.02;

  // Interior face coordinate along thickness axis
  const interiorFaceCoord = wallCoord + (wallThickness / 2) * interiorNormal;

  // Window Sill (Stool)
  const sillPosZ = isXAxis
    ? interiorFaceCoord + (sillProjection / 2) * interiorNormal
    : centerAlong;
  const sillPosX = isXAxis
    ? centerAlong
    : interiorFaceCoord + (sillProjection / 2) * interiorNormal;

  const sillSize: [number, number, number] = isXAxis
    ? [width + (casingWidth + sillHorn) * 2, sillThick, wallThickness + sillProjection]
    : [wallThickness + sillProjection, sillThick, width + (casingWidth + sillHorn) * 2];

  // Apron trim under sill
  const apronPosZ = isXAxis ? interiorFaceCoord + (casingProj / 2) * interiorNormal : centerAlong;
  const apronPosX = isXAxis ? centerAlong : interiorFaceCoord + (casingProj / 2) * interiorNormal;
  const apronSize: [number, number, number] = isXAxis
    ? [width + casingWidth * 2, 0.07, casingProj]
    : [casingProj, 0.07, width + casingWidth * 2];

  // Side casing trim
  const lCasingPos: [number, number, number] = isXAxis
    ? [oStart - casingWidth / 2, sillElevY + height / 2, apronPosZ]
    : [apronPosX, sillElevY + height / 2, oStart - casingWidth / 2];
  const rCasingPos: [number, number, number] = isXAxis
    ? [oEnd + casingWidth / 2, sillElevY + height / 2, apronPosZ]
    : [apronPosX, sillElevY + height / 2, oEnd + casingWidth / 2];
  const headCasingPos: [number, number, number] = isXAxis
    ? [centerAlong, sillElevY + height + 0.05, apronPosZ]
    : [apronPosX, sillElevY + height + 0.05, centerAlong];

  const sideCasingSize: [number, number, number] = isXAxis
    ? [casingWidth, height + 0.04, casingProj]
    : [casingProj, height + 0.04, casingWidth];
  const headCasingSize: [number, number, number] = isXAxis
    ? [width + casingWidth * 2 + 0.06, 0.10, casingProj * 1.3]
    : [casingProj * 1.3, 0.10, width + casingWidth * 2 + 0.06];

  // Window Sash Frame
  const sashWidth = width - jambThick * 2;
  const sashHeight = height - jambThick * 2;
  const glassPosZ = isXAxis ? wallCoord : centerAlong;
  const glassPosX = isXAxis ? centerAlong : wallCoord;

  // Shared weathered window trim and authentic wet glass materials
  const windowTrimMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodTrimDark,
      roughness: 0.65,
      metalness: 0.05,
    });
    applyWindowFrameWeatheringShader(mat);
    return mat;
  }, []);

  const windowGlassMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#3d3b32"),
      transmission: 0.15,
      roughness: 0.72,
      ior: 1.48,
      thickness: 0.015,
      clearcoat: 0.0,
      clearcoatRoughness: 0.6,
      specularIntensity: 0.25,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    applyWindowRainShader(mat);
    return mat;
  }, []);

  const mergedTrimGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const addBox = (pos: [number, number, number], sz: [number, number, number]) => {
      const geo = new THREE.BoxGeometry(...sz);
      geo.translate(...pos);
      geos.push(geo);
    };

    addBox([sillPosX, sillElevY + sillThick / 2, sillPosZ], sillSize);
    addBox([apronPosX, sillElevY - 0.035, apronPosZ], apronSize);
    addBox(lCasingPos, sideCasingSize);
    addBox(rCasingPos, sideCasingSize);
    addBox(headCasingPos, headCasingSize);
    addBox(
      isXAxis
        ? [oStart + jambThick / 2, sillElevY + height / 2, wallCoord]
        : [wallCoord, sillElevY + height / 2, oStart + jambThick / 2],
      isXAxis
        ? [jambThick, height, wallThickness + 0.01]
        : [wallThickness + 0.01, height, jambThick]
    );
    addBox(
      isXAxis
        ? [oEnd - jambThick / 2, sillElevY + height / 2, wallCoord]
        : [wallCoord, sillElevY + height / 2, oEnd - jambThick / 2],
      isXAxis
        ? [jambThick, height, wallThickness + 0.01]
        : [wallThickness + 0.01, height, jambThick]
    );
    addBox(
      isXAxis
        ? [centerAlong, sillElevY + height - jambThick / 2, wallCoord]
        : [wallCoord, sillElevY + height - jambThick / 2, centerAlong],
      isXAxis
        ? [width - jambThick * 2, jambThick, wallThickness + 0.01]
        : [wallThickness + 0.01, jambThick, width - jambThick * 2]
    );
    addBox(
      [glassPosX, sillElevY + height / 2, glassPosZ],
      isXAxis ? [sashWidth, 0.04, 0.035] : [0.035, 0.04, sashWidth]
    );

    if (panesX > 1) {
      for (let i = 0; i < panesX - 1; i++) {
        const mFraction = (i + 1) / panesX;
        const mCoord = oStart + jambThick + sashWidth * mFraction;
        addBox(
          isXAxis
            ? [mCoord, sillElevY + height / 2, glassPosZ]
            : [glassPosX, sillElevY + height / 2, mCoord],
          isXAxis ? [0.02, sashHeight, 0.025] : [0.025, sashHeight, 0.02]
        );
      }
    }

    if (panesY > 1) {
      for (let j = 0; j < panesY - 1; j++) {
        const mFraction = (j + 1) / panesY;
        const mElev = sillElevY + jambThick + sashHeight * mFraction;
        addBox(
          [glassPosX, mElev, glassPosZ],
          isXAxis ? [sashWidth, 0.02, 0.025] : [0.025, 0.02, sashWidth]
        );
      }
    }

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return merged;
  }, [
    sillPosX, sillElevY, sillThick, sillPosZ, sillSize,
    apronPosX, apronPosZ, apronSize,
    lCasingPos, rCasingPos, headCasingPos, sideCasingSize, headCasingSize,
    isXAxis, oStart, oEnd, jambThick, height, wallCoord, wallThickness, centerAlong, width,
    glassPosX, glassPosZ, sashWidth, sashHeight, panesX, panesY
  ]);

  return (
    <group name={`window-assembly-${axis}-${centerAlong.toFixed(2)}`}>
      {mergedTrimGeo && (
        <mesh geometry={mergedTrimGeo} material={windowTrimMat} castShadow receiveShadow />
      )}
      {/* Realistic Wet Window Glass with Raindrops & Rivulets */}
      <mesh
        position={[glassPosX, sillElevY + height / 2, glassPosZ]}
        rotation={isXAxis ? [0, 0, 0] : [0, Math.PI / 2, 0]}
        material={windowGlassMat}
      >
        <planeGeometry args={[sashWidth, sashHeight]} />
      </mesh>
    </group>
  );
}


// ========================================================
// 4B. PARLOR WALLPAPER GEOMETRY & SHADER DEFINITIONS
// ========================================================

const PARLOR_WALLPAPER_TILE_SIZE = 0.65; // Authentic historical Victorian damask roll repeat (~65cm)

function getParlorWallS(worldX: number, worldZ: number, axis: "x" | "z", fixedCoord: number): number {
  if (axis === "x") {
    if (Math.abs(fixedCoord - 5.50) < 0.1) {
      // South Wall (running from X = -5.40 to X = -1.30)
      return worldX + 13.43;
    } else if (Math.abs(fixedCoord - 3.05) < 0.1) {
      // Corner Jog Wall (running from X = -1.30 to X = -0.89)
      return worldX + 15.88;
    } else {
      // Kitchen Partition Wall (running from X = -0.89 to X = -5.40 at Z = -2.53)
      return 19.68 - worldX;
    }
  } else {
    if (Math.abs(fixedCoord - (-5.40)) < 0.1) {
      // West Wall (running from Z = -2.53 to Z = 5.50)
      return worldZ + 2.53;
    } else if (Math.abs(fixedCoord - (-1.30)) < 0.1) {
      // Facade Return Wall (running from Z = 5.50 to Z = 3.05)
      return 17.63 - worldZ;
    } else {
      // Central Spine Wall (running from Z = 3.05 to Z = -2.53 at X = -0.89)
      return 18.04 - worldZ;
    }
  }
}

function applyParlorWallpaperShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader.replace(
    "void main() {",
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;
    void main() {
    `
  );
  shader.vertexShader = shader.vertexShader.replace(
    "#include <uv_vertex>",
    `
    #include <uv_vertex>
    vWallpaperWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vWallpaperWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    `
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    "void main() {",
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;

    float pwHash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float pwNoise2D(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = pwHash21(i);
      float b = pwHash21(i + vec2(1.0, 0.0));
      float c = pwHash21(i + vec2(0.0, 1.0));
      float d = pwHash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float pwFbm2D(vec2 p) {
      float v = 0.0;
      v += 0.500 * pwNoise2D(p);
      v += 0.250 * pwNoise2D(p * 2.02 + vec2(1.7, 3.2));
      v += 0.125 * pwNoise2D(p * 4.05 + vec2(5.1, 7.8));
      v += 0.0625 * pwNoise2D(p * 8.11 + vec2(9.3, 11.4));
      return v / 0.9375;
    }

    void main() {
    `
  );

  // Roughness: Dry wallpaper has high matte roughness (0.88 - 0.95).
  // Active water trickles drop to 0.14, black mold is light-trapping 0.99.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <roughnessmap_fragment>",
    `#include <roughnessmap_fragment>
    {
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, vWallpaperWorldPos.y - floorY);
      float wallHoriz = abs(vWallpaperWorldNormal.x) > 0.5 ? vWallpaperWorldPos.z : vWallpaperWorldPos.x;

      roughnessFactor = clamp(roughnessFactor, 0.88, 0.95);

      // Water runoff trickles: active glistening moisture (0.14 - 0.22)
      float meander = pwNoise2D(vec2(heightAboveFloor * 2.2, wallHoriz * 1.1)) * 0.16;
      float streamField = pwFbm2D(vec2((wallHoriz + meander) * 3.8, heightAboveFloor * 0.45 + 14.2));
      float isLeakCluster = smoothstep(0.44, 0.72, pwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
      float waterStream = smoothstep(0.66, 0.88, streamField) * isLeakCluster;
      roughnessFactor = mix(roughnessFactor, 0.14, waterStream * 0.88);

      // Saturated damp wallpaper along capillary wicking up to 1.25m
      float tideFbm = pwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                      pwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
      float wickingHeight = 0.65 + tideFbm;
      float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);
      roughnessFactor = mix(roughnessFactor, 0.30, dampGradient * 0.80);

      // Velvety black mold is high matte light-trapping (0.99)
      float moldFbm = pwFbm2D(vec2(wallHoriz * 3.2, heightAboveFloor * 2.0 + 23.5));
      float cornerDarkness = (1.0 - smoothstep(0.0, 0.75, heightAboveFloor)) * 0.85 + waterStream * 0.65;
      float blackMoldMask = smoothstep(0.38, 0.68, moldFbm * (cornerDarkness + 0.38));
      roughnessFactor = mix(roughnessFactor, 0.99, blackMoldMask);
    }`
  );

  // Diffuse: Capillary rising damp, water damage tide lines, non-uniform water streams,
  // velvety black mold, and olive-green/mustard mildew blooms.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #include <map_fragment>
    {
      vec3 wPos = vWallpaperWorldPos;
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, wPos.y - floorY);
      float wallHoriz = abs(vWallpaperWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

      // 1. Capillary rising damp with organic jagged tide lines up to 1.25m
      float tideFbm = pwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                      pwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
      float wickingHeight = 0.65 + tideFbm;
      float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);

      // Deep water stain absorption (diffuse drops by up to 75%)
      vec3 dampSoak = vec3(0.24, 0.20, 0.15);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * dampSoak, dampGradient * 0.90);

      // Rusty tea-colored water damage tide rings (two distinct evaporation tide halos)
      float tideRingDist1 = abs(heightAboveFloor - wickingHeight);
      float tideRingDist2 = abs(heightAboveFloor - (wickingHeight * 0.65));
      float tideHalo1 = smoothstep(0.10, 0.01, tideRingDist1) * smoothstep(0.15, 0.45, wickingHeight);
      float tideHalo2 = smoothstep(0.08, 0.01, tideRingDist2) * 0.55;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.16, 0.08), (tideHalo1 + tideHalo2) * 0.75);

      // 2. Natural, Non-Uniform Water Runoff Channels (sparse, clustered, meandering)
      float isLeakCluster = smoothstep(0.44, 0.72, pwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
      float meander = pwNoise2D(vec2(heightAboveFloor * 2.2, wallHoriz * 1.1)) * 0.16;
      float streamField = pwFbm2D(vec2((wallHoriz + meander) * 3.8, heightAboveFloor * 0.45 + 14.2));
      float waterStream = smoothstep(0.66, 0.88, streamField) * isLeakCluster;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.20, 0.16, 0.12), waterStream * 0.92);

      // 3. Substantial Mold, Mildew & Fungal Colonization
      // A. Velvety black mold (Stachybotrys) crawling up baseboard seams and corners
      float moldFbm = pwFbm2D(vec2(wallHoriz * 3.2, heightAboveFloor * 2.0 + 23.5));
      float cornerDarkness = (1.0 - smoothstep(0.0, 0.75, heightAboveFloor)) * 0.85 + waterStream * 0.65;
      float blackMoldMask = smoothstep(0.38, 0.68, moldFbm * (cornerDarkness + 0.38));
      vec3 blackMoldColor = vec3(0.025, 0.028, 0.020);
      diffuseColor.rgb = mix(diffuseColor.rgb, blackMoldColor, blackMoldMask * 0.96);

      // B. Olive-green / mustard mildew blooms (Cladosporium) spreading mid-wall up to 2.4m
      float mildewNoise = pwFbm2D(vec2(wallHoriz * 2.2 + 7.8, heightAboveFloor * 1.5 + 11.2));
      float mildewZone = smoothstep(0.20, 0.65, heightAboveFloor) * (1.0 - smoothstep(2.0, 3.1, heightAboveFloor));
      float mildewMask = smoothstep(0.46, 0.76, mildewNoise) * mildewZone;
      vec3 mildewColor = mix(vec3(0.10, 0.15, 0.06), vec3(0.18, 0.16, 0.05), mildewNoise);
      diffuseColor.rgb = mix(diffuseColor.rgb, mildewColor, mildewMask * 0.88);

      // C. Crusty pale salt efflorescence deposits along drying margins
      float saltNoise = pwNoise2D(vec2(wallHoriz * 18.0, heightAboveFloor * 12.0));
      float saltMask = smoothstep(0.52, 0.82, saltNoise) * smoothstep(0.02, 0.14, tideRingDist1) * (1.0 - smoothstep(0.14, 0.26, tideRingDist1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.65, 0.60), saltMask * 0.55);
    }
    `
  );

  // Suppress specular reflections on velvety black mold along baseboard seam
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_end>",
    `#include <lights_fragment_end>
    {
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, vWallpaperWorldPos.y - floorY);
      if (heightAboveFloor <= 0.65) {
        float baseSeam = 1.0 - smoothstep(0.0, 0.45, heightAboveFloor);
        #if defined( RE_IndirectSpecular )
          reflectedLight.directSpecular *= (1.0 - baseSeam * 0.85);
        #endif
      }
    }`
  );
}

// ========================================================
// 4C. PARLOR ARCHED SASH WINDOW
// ========================================================

export function ParlorArchedWindowAssembly({
  wallCoord,
  start,
  end,
  yBase,
  sillHeight,
  height,
  wallThickness = 0.20,
  interiorNormal = -1,
}: {
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  sillHeight: number;
  height: number;
  wallThickness?: number;
  interiorNormal?: number;
}) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const center = (oStart + oEnd) / 2;
  const sillY = yBase + sillHeight;
  const innerFace = wallCoord + (wallThickness / 2) * interiorNormal;

  // The exterior reference is a broad, shallow segmental arch.
  // Keep the rectangular lower sash tall and let only the upper portion curve.
  const archRise = Math.min(0.62, width * 0.27);
  const springHeight = height - archRise;
  const halfChord = width / 2;
  const radius = (halfChord * halfChord + archRise * archRise) / (2 * archRise);
  const chordOffset = Math.sqrt(Math.max(0, radius * radius - halfChord * halfChord));
  // Keep the glazing nearly flush with the complete side frame so no wallpaper
  // slivers appear between the glass and the jambs.
  const sashInset = 0.026;
  const sashBottom = 0.055;
  // Pull the complete window assembly into the room so the interior casing
  // sits visibly proud of the wall instead of disappearing into the opening.
  const windowPull = 0.08;
  const glassZ = wallCoord + interiorNormal * (0.003 + windowPull);
  const frameZ = wallCoord + interiorNormal * (0.038 + windowPull);

  // Correct segmental-arch equation: the crown rises above the spring line.
  const archY = useCallback(
    (x: number) =>
      springHeight + Math.sqrt(Math.max(0, radius * radius - x * x)) - chordOffset,
    [springHeight, radius, chordOffset],
  );

  const glassPaneGeometries = useMemo(() => {
    const panes: THREE.ShapeGeometry[] = [];
    const left = -halfChord + sashInset;
    const right = halfChord - sashInset;
    const paneWidth = (right - left) / 6;

    // Six lower rectangular lights.
    for (let i = 0; i < 6; i += 1) {
      const x0 = left + i * paneWidth;
      const x1 = x0 + paneWidth;
      const shape = new THREE.Shape();
      shape.moveTo(x0, sashBottom);
      shape.lineTo(x1, sashBottom);
      shape.lineTo(x1, springHeight);
      shape.lineTo(x0, springHeight);
      shape.closePath();
      panes.push(new THREE.ShapeGeometry(shape));
    }

    // Six upper lights. Their top edges follow the same shallow exterior arch.
    for (let i = 0; i < 6; i += 1) {
      const x0 = left + i * paneWidth;
      const x1 = x0 + paneWidth;
      const shape = new THREE.Shape();
      shape.moveTo(x0, springHeight);
      shape.lineTo(x1, springHeight);
      for (let j = 0; j <= 10; j += 1) {
        const x = x1 - (j / 10) * (x1 - x0);
        shape.lineTo(x, archY(x));
      }
      shape.closePath();
      panes.push(new THREE.ShapeGeometry(shape));
    }

    // Give every pane UVs in the same window-wide coordinate system. The glass
    // texture therefore continues across the muntins instead of restarting at
    // 0..1 for every individual pane.
    const windowHeight = Math.max(0.001, height - sashBottom);
    const positionToUv = (geometry: THREE.BufferGeometry) => {
      const position = geometry.getAttribute("position") as THREE.BufferAttribute;
      const uv = new Float32Array(position.count * 2);
      for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        uv[i * 2] = (x + halfChord) / width;
        uv[i * 2 + 1] = (y - sashBottom) / windowHeight;
      }
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geometry.attributes.uv.needsUpdate = true;
    };
    panes.forEach(positionToUv);

    return panes;
  }, [halfChord, sashInset, sashBottom, springHeight, width, height, archY]);

  const wallInfillGeometry = useMemo(() => {
    // Fill the entire original rectangular wall opening except for the actual
    // arched window aperture. This lets the wallpaper continue seamlessly
    // around the new arch instead of exposing the old wall color.
    const outer = new THREE.Shape();
    outer.moveTo(-halfChord, 0);
    outer.lineTo(halfChord, 0);
    outer.lineTo(halfChord, height);
    outer.lineTo(-halfChord, height);
    outer.closePath();

    const aperture = new THREE.Path();
    const left = -halfChord + sashInset;
    const right = halfChord - sashInset;
    // Reverse winding so Three.js treats this as a hole in the wallpaper.
    aperture.moveTo(left, sashBottom);
    for (let i = 0; i <= 40; i += 1) {
      const x = left + (i / 40) * (right - left);
      aperture.lineTo(x, archY(x));
    }
    aperture.lineTo(right, sashBottom);
    aperture.closePath();
    outer.holes.push(aperture);

    const geo = new THREE.ShapeGeometry(outer);
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");

    for (let i = 0; i < pos.count; i += 1) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const worldX = interiorNormal === -1 ? center - lx : center + lx;
      const worldY = sillY + ly;
      const worldZ = 5.50; // South Wall

      const s = getParlorWallS(worldX, worldZ, "x", 5.50);
      uv.setXY(
        i,
        s / PARLOR_WALLPAPER_TILE_SIZE,
        (worldY - 0.60) / PARLOR_WALLPAPER_TILE_SIZE,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [halfChord, sashInset, sashBottom, height, interiorNormal, center, sillY, archY]);


  const frameGeometry = useMemo(() => {
    // Refined interior casing: narrower and smoother than the previous heavy arc.
    // The glazing aperture itself remains unchanged.
    const outerHalf = halfChord + 0.045;
    const innerHalf = halfChord - 0.022;
    const bottom = 0.018;
    const innerBottom = sashBottom - 0.010;
    const outerRise = archRise + 0.045;
    const outerSpring = springHeight;
    const outerRadius = (outerHalf * outerHalf + outerRise * outerRise) / (2 * outerRise);
    const outerOffset = Math.sqrt(Math.max(0, outerRadius * outerRadius - outerHalf * outerHalf));
    const outerArchY = (x: number) =>
      outerSpring + Math.sqrt(Math.max(0, outerRadius * outerRadius - x * x)) - outerOffset;

    const shape = new THREE.Shape();
    shape.moveTo(-outerHalf, bottom);
    shape.lineTo(outerHalf, bottom);
    shape.lineTo(outerHalf, outerSpring);
    for (let i = 40; i >= 0; i -= 1) {
      const x = (i / 40) * outerHalf * 2 - outerHalf;
      shape.lineTo(x, outerArchY(x));
    }
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-innerHalf, innerBottom);
    hole.lineTo(innerHalf, innerBottom);
    hole.lineTo(innerHalf, springHeight);
    for (let i = 40; i >= 0; i -= 1) {
      const x = (i / 40) * innerHalf * 2 - innerHalf;
      hole.lineTo(x, archY(x));
    }
    hole.closePath();
    shape.holes.push(hole);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0035,
      bevelSegments: 2,
      curveSegments: 32,
      steps: 1,
    });
    geometry.translate(0, 0, -0.0275);
    geometry.computeVertexNormals();
    return geometry;
  }, [halfChord, archRise, springHeight, sashBottom, archY]);

  const [wallpaperAlbedo, wallpaperNormal, wallpaperRoughness, wallpaperAO] = useCappedTexture([
    WALLPAPER_ALBEDO,
    WALLPAPER_NORMAL,
    WALLPAPER_ROUGHNESS,
    WALLPAPER_AO,
  ]);

  const glassSourceTexture = useCappedTexture(PARLOR_GLASS_TEXTURE);
  const glassMaterial = useMemo(() => {
    const map = glassSourceTexture.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = 8;

    // The image is mapped once across the full window. Preserve its native
    // aspect ratio by cropping vertically to the window's wider aspect rather
    // than squeezing it into the window or restarting it in each pane.
    const windowAspect = width / Math.max(0.001, height - sashBottom);
    const repeatY = Math.min(1, PARLOR_GLASS_SOURCE_ASPECT / windowAspect);
    map.repeat.set(1, repeatY);
    map.offset.set(0, (1 - repeatY) * 0.5);
    map.needsUpdate = true;

    const mat = new THREE.MeshPhysicalMaterial({
      map,
      color: new THREE.Color("#3d3b32"),
      roughness: 0.72,
      metalness: 0,
      transmission: 0.15,
      ior: 1.48,
      thickness: 0.015,
      clearcoat: 0.0,
      clearcoatRoughness: 0.6,
      specularIntensity: 0.25,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    applyWindowRainShader(mat);
    return mat;
  }, [glassSourceTexture, width, height, sashBottom]);

  const [windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO] = useCappedTexture([
    WINDOW_DOOR_WOOD_ALBEDO,
    DARK_WOOD_NORMAL,
    DARK_WOOD_ROUGHNESS,
    DARK_WOOD_AO,
  ]);

  // One shared physical-space material keeps the grain direction and scale identical
  // across the arched casing, sill, sash bars, and all matching door frames.
  const windowWoodMaterial = useMemo(
    () => makePhysicalWoodMaterial(windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO),
    [windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO],
  );

  const windowInfillMaterial = useMemo(() => {
    const albedo = wallpaperAlbedo.clone();
    const normal = wallpaperNormal.clone();
    const roughness = wallpaperRoughness.clone();
    const ao = wallpaperAO.clone();
    [albedo, normal, roughness, ao].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
    });
    albedo.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: roughness,
      roughness: 1.0,
      metalness: 0,
      aoMap: ao,
      aoMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    material.customProgramCacheKey = () => "parlor-aged-wallpaper-finish-v4";
    material.userData.isParlorWallpaper = true;
    material.onBeforeCompile = applyParlorWallpaperShader;

    return material;
  }, [wallpaperAlbedo, wallpaperNormal, wallpaperRoughness, wallpaperAO]);

  return (
    <group name="keeper-house-parlor-arched-window">
      {/* Fill the unused rectangular corners above the actual shallow arch. */}
      <mesh
        position={[center, sillY, innerFace + interiorNormal * 0.003]}
        geometry={wallInfillGeometry}
        rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
      >
        <primitive object={windowInfillMaterial} attach="material" />
      </mesh>

      {/* Individual dirty-glass lights. The supplied Texturelabs photographs are
          used directly as subtle surface/color variation so the abandoned window
          reads as old, imperfect glass instead of a flat gray pane. */}
      {glassPaneGeometries.map((geometry, index) => (
        <mesh
          key={`parlor-glass-pane-${index}`}
          position={[center, sillY, glassZ]}
          geometry={geometry}
          rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
        >
          <primitive object={glassMaterial} attach="material" />
        </mesh>
      ))}

      {/* Continuous interior sill, with a slight overlap into the wall so the
          junction reads as one built-in window assembly rather than a floating slab. */}
      <ArchitecturalBox
        position={[center, sillY + 0.042, innerFace + interiorNormal * (0.030 + windowPull)]}
        size={[width + 0.22, 0.055, wallThickness + 0.14]}
        material={windowWoodMaterial}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[center, sillY - 0.025, innerFace + interiorNormal * (0.026 + windowPull)]}
        size={[width + 0.14, 0.085, 0.060]}
        material={windowWoodMaterial}
        isCollider={false}
      />

      {/* One continuous arched casing. The jambs and crescent are generated as a
          single beveled ring so there is no hard tube-to-jamb seam at the spring line. */}
      <mesh
        position={[center, sillY, frameZ]}
        geometry={frameGeometry}
        rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
        material={windowWoodMaterial}
        castShadow
        receiveShadow
      />

      {/* Meeting rail at the spring line, matching the exterior's lower sash. */}
      <ArchitecturalBox
        position={[center, sillY + springHeight, frameZ]}
        size={[width - 0.052, 0.055, 0.05]}
        material={windowWoodMaterial}
        isCollider={false}
      />

      {/* Six vertical lights. Each upper bar terminates naturally at the arch. */}
      {Array.from({ length: 5 }).map((_, i) => {
        const x = -halfChord + (width * (i + 1)) / 6;
        const top = archY(x);
        const barHeight = Math.max(0.12, top - sashBottom);
        return (
          <ArchitecturalBox
            key={`parlor-arch-vert-${i}`}
            position={[center + x, sillY + sashBottom + barHeight / 2, frameZ]}
            size={[0.028, barHeight, 0.045]}
            material={windowWoodMaterial}
            isCollider={false}
          />
        );
      })}

      {/* Lower sash divisions remain horizontal and rectangular. */}
      {[0.34, 0.67].map((fraction) => (
        <ArchitecturalBox
          key={`parlor-arch-horizontal-${fraction}`}
          position={[center, sillY + springHeight * fraction, frameZ]}
          size={[width - 0.052, 0.028, 0.045]}
          material={windowWoodMaterial}
          isCollider={false}
        />
      ))}

      {/* No separate rectangular head trim: the arched surround is the window's only upper casing. */}
    </group>
  );
}

// ========================================================
// 6. UPPER LANDING VICTORIAN BALUSTRADE & SLAB FASCIA
// ========================================================

export function VictorianBalustrade() {
  const balusterSpacing = 0.14;

  // Balusters along South rail: X in [-0.75, 0.70] at Z = 0.00m
  const southBalusters = useMemo(() => {
    const list: number[] = [];
    for (let x = -0.68; x <= 0.63; x += balusterSpacing) {
      list.push(x);
    }
    return list;
  }, []);

  // Balusters along East rail: Z in [-4.06, 0.00] at X = 0.70m
  const eastBalusters = useMemo(() => {
    const list: number[] = [];
    for (let z = -3.95; z <= -0.10; z += balusterSpacing) {
      list.push(z);
    }
    return list;
  }, []);

  const balusterGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const addBaluster = (pos: [number, number, number]) => {
      const g = new THREE.BoxGeometry(0.038, 0.86, 0.038);
      g.translate(...pos);
      geos.push(g);
    };
    southBalusters.forEach((bx) => addBaluster([bx, 4.29, 0.00]));
    eastBalusters.forEach((bz) => addBaluster([0.70, 4.29, bz]));
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return merged;
  }, [southBalusters, eastBalusters]);

  const balusterMat = useMemo(() => {
    return getArchitecturalMaterial(false, PALETTE.woodNewel, 0.55, 0, false, 1.0, THREE.FrontSide);
  }, []);

  return (
    <group name="victorian-upper-balustrade">
      {/* Landing Corner Post at [0.70, 4.325, 0.00] */}
      <ArchitecturalBox
        position={[0.70, 4.325, 0.00]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[0.70, 4.88, 0.00]}
        size={[0.15, 0.06, 0.15]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={false}
      />

      {/* Wall Termination Post at [-0.75, 4.325, 0.00] */}
      <ArchitecturalBox
        position={[-0.75, 4.325, 0.00]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />

      {/* North Landing Post at [0.70, 4.325, -4.06] */}
      <ArchitecturalBox
        position={[0.70, 4.325, -4.06]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[0.70, 4.88, -4.06]}
        size={[0.15, 0.06, 0.15]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={false}
      />

      {/* Molded South Handrail (X in [-0.75, 0.70], center = -0.025) */}
      <ArchitecturalBox
        position={[-0.025, 4.75, 0.00]}
        size={[1.45, 0.06, 0.08]}
        color={PALETTE.woodHandrail}
        roughness={0.45}
        isCollider={false}
      />

      {/* Molded East Handrail (Z in [-4.06, 0.00], center = -2.03) */}
      <ArchitecturalBox
        position={[0.70, 4.75, -2.03]}
        size={[0.08, 0.06, 4.06]}
        color={PALETTE.woodHandrail}
        roughness={0.45}
        isCollider={false}
      />

      {/* Bottom Shoe Rails */}
      <ArchitecturalBox
        position={[-0.025, 3.83, 0.00]}
        size={[1.45, 0.04, 0.06]}
        color={PALETTE.woodNewel}
        roughness={0.55}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[0.70, 3.83, -2.03]}
        size={[0.06, 0.04, 4.06]}
        color={PALETTE.woodNewel}
        roughness={0.55}
        isCollider={false}
      />

      {/* Turned Balusters */}
      {balusterGeo && (
        <mesh geometry={balusterGeo} material={balusterMat} castShadow={false} receiveShadow />
      )}

      {/* Second Floor Slab Edge Fascia Trim */}
      <ArchitecturalBox
        position={[-0.025, 3.725, -0.015]}
        size={[1.45, 0.15, 0.03]}
        color={PALETTE.woodFascia}
        roughness={0.55}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[0.685, 3.725, -2.03]}
        size={[0.03, 0.15, 4.06]}
        color={PALETTE.woodFascia}
        roughness={0.55}
        isCollider={false}
      />

      {/* Invisible Safety Fall Colliders */}
      <mesh
        position={[-0.025, 4.275, 0.00]}
        userData={{
          stElmoCollider: true,
          stElmoCollision: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.725,
          stElmoHalfY: 0.475,
          stElmoHalfZ: 0.05,
        }}
      >
        <boxGeometry args={[1.45, 0.95, 0.10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>

      <mesh
        position={[0.70, 4.275, -2.03]}
        userData={{
          stElmoCollider: true,
          stElmoCollision: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.05,
          stElmoHalfY: 0.475,
          stElmoHalfZ: 2.03,
        }}
      >
        <boxGeometry args={[0.10, 0.95, 4.06]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

// ========================================================
// 7. UNDER-STAIR FULLY-ENCLOSED ARCHITECTURAL CLOSET
// ========================================================

/**
 * Authentic Victorian fully-enclosed under-stairs closet:
 * - On the West: Sealed by the full-height solid spine wall (X = -0.82m)
 * - On the North: Sealed by the transverse wall at Z = -2.60m
 * - On the East (Hallway side): Beadboard wainscoting paneling from floor up to the stair stringer/soffit
 * - On the South: Sloped enclosed front spandrel wall with a paneled under-stair closet door
 * - Ceiling: Continuous finished wooden soffit beneath the treads sealing the underside
 * Zero floating slabs; all surfaces meet their bounding walls, floors, and ceilings!
 */
export function UnderStairEnclosure() {
  return (
    <group name="under-stair-enclosure">
      {/* North Transverse Wall under Stairs at Z = -2.60m (non-colliding under-stair crawlspace wall) */}
      <ArchitecturalBox
        position={[-0.025, 1.64, -2.60]}
        size={[1.45, 2.08, 0.10]}
        color={PALETTE.wallHall}
        roughness={0.7}
        isCollider={false}
      />
    </group>
  );
}

// ========================================================
// 8. VICTORIAN FIREPLACE & CHIMNEY BREAST SURROUNDS
// ========================================================

export function GrandStaircase() {
  const fbx = useFBX(STAIRS_FBX_PATH);
  const { clonedScene } = useMemo(() => {
    const clone = fbx.clone(true);
    const box = new THREE.Box3().setFromObject(fbx);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Authentic Victorian dark walnut & mahogany finishes for stairs.fbx
    const treadMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodStairs, // #3c2a1a
      roughness: 0.60,
      metalness: 0.05,
    });
    applyFloorWaterloggingShader(treadMat, { floorElevation: 0.60 });

    const railMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodHandrail, // #2e1f13
      roughness: 0.35,
      metalness: 0.08,
    });
    applyPacificMoisturePass(railMat, { absorption: 0.88, sheenRoughness: 0.60 });

    const newelMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodNewel, // #3d2b1c
      roughness: 0.38,
      metalness: 0.06,
    });
    applyWallOrganicDecayShader(newelMat, { floorElevation: 0.60, isWoodTimber: true });

    const balusterMat = new THREE.MeshStandardMaterial({
      color: "#463323",
      roughness: 0.55,
      metalness: 0.04,
    });
    applyWallOrganicDecayShader(balusterMat, { floorElevation: 0.60, isWoodTimber: true });

    const stringerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodStairs, // #3c2a1a
      roughness: 0.65,
      metalness: 0.04,
    });
    applyWallOrganicDecayShader(stringerMat, { floorElevation: 0.60, isWoodTimber: true });

    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const name = (node.name || "").toLowerCase();
        if (
          name.includes("outershell_002") ||
          name.includes("difference_002") ||
          name.includes("difference_003") ||
          name.includes("lathed_form_001") ||
          name.includes("newel") ||
          name.includes("-b-a_002") ||
          name.includes("-b-a_003")
        ) {
          node.material = newelMat;
        } else if (
          name.includes("handrail") ||
          name.includes("-b-a") ||
          name.includes("lathed") ||
          name.includes("difference_01") ||
          name.includes("difference_02")
        ) {
          node.material = railMat;
        } else if (name.includes("group70") || name.includes("group61") || name.includes("baluster")) {
          node.material = balusterMat;
          // Thin interior baluster rods are occluded by the massive continuous handrail directly above them.
          // Disabling castShadow here saves ~80 shadow map draw calls every frame without perceptible visual difference.
          node.castShadow = false;
        } else if (
          name.includes("tread") ||
          name.includes("group_0") ||
          name.includes("difference_001") ||
          name.includes("-b_001") ||
          name.includes("-a_001")
        ) {
          node.material = treadMat;
        } else {
          node.material = stringerMat;
        }
      }
    });
    return { clonedScene: clone };
  }, [fbx]);

  const stepsCount = 18;
  const startZ = 0.80;
  const endZ = -4.06;
  const startY = 0.60;
  const endY = 3.80;
  const treadWidth = 1.45;
  const treadCenterX = -0.025;

  const totalRun = startZ - endZ; // 4.86m
  const totalRise = endY - startY; // 3.20m
  const stepRun = totalRun / stepsCount; // 0.27m
  const stepRise = totalRise / stepsCount; // 0.1778m

  const steps = useMemo(() => {
    const list = [];
    for (let i = 0; i < stepsCount; i++) {
      const stepTopY = startY + (i + 1) * stepRise;
      const stepCenterZ = startZ - (i + 0.5) * stepRun;
      const boxCenterY = stepTopY - stepRise / 2;
      list.push({ boxCenterY, stepCenterZ, index: i });
    }
    return list;
  }, [startY, startZ, stepsCount, stepRise, stepRun]);

  // stairs.fbx exact alignment & scaling:
  // - Width: raw span from left edge (-650.67mm) to inner right stringer (+338.35mm) is 989.02mm.
  //   Target span = 1.45m (from spine wall X = -0.75m to separating wall X = +0.70m).
  //   scaleWidth = 1.45 / 989.02 = 0.0014660978
  //   stairModelX = -0.75 - (-650.67283) * scaleWidth = 0.203945m
  //   Result: Left edge is exactly at X = -0.75m; inner right stringer is exactly at X = +0.70m!
  // - Rise: raw lowest vertex is at +82.9575mm; raw top landing tread is at +2708.8174mm.
  //   Raw rise span = 2625.8598mm.
  //   Target rise = 3.20m (from ground floor Y = 0.60m to upper floor Y = 3.80m).
  //   scaleRise = 3.20 / 2625.8598 = 0.0012186485
  //   stairModelY = 0.60 - 82.9575 * scaleRise = 0.498904m
  //   Result: Bottom step touches floor at Y = 0.60m; top landing tread is flush at Y = 3.80m!
  // - Run: raw Z run = 3282.5355mm -> target 4.86m => scaleRun = 4.86 / 3282.5355 = 0.00148056
  const scaleWidth = 1.45 / 989.02;     // 0.00146610
  const scaleRise = 3.20 / 2625.8598;   // 0.00121865
  const scaleRun = 4.86 / 3282.5355;    // 0.00148056
  const stairModelX = 0.203945;
  const stairModelY = 0.498904;
  const stairModelZ = -1.63;

  return (
    <group name="keeper-house-grand-staircase">
      {/* Authored Victorian wooden staircase FBX model */}
      <group
        position={[stairModelX, stairModelY, stairModelZ]}
        rotation={[0, 0, 0]}
        scale={[scaleWidth, scaleRise, scaleRun]}
      >
        <primitive object={clonedScene} />
      </group>

      {/* Discrete physical floor collision steps */}
      {steps.map((s) => {
        const stepTopY = startY + (s.index + 1) * stepRise;
        return (
          <mesh
            key={`stair-step-floor-${s.index}`}
            position={[treadCenterX, s.boxCenterY, s.stepCenterZ]}
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoStairStep: true,
              stElmoStairTopY: stepTopY,
              stElmoHalfX: treadWidth / 2,
              stElmoHalfY: stepRise / 2,
              stElmoHalfZ: (stepRun + 0.04) / 2,
            }}
          >
            <boxGeometry args={[treadWidth, stepRise, stepRun + 0.04]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        );
      })}

      {/* Continuous inclined collision ramp under/aligned with treads for butter-smooth slope walking */}
      <group position={[treadCenterX, (startY + endY) / 2, (startZ + endZ) / 2]} rotation={[0.582, 0, 0]}>
        <mesh
          userData={{
            stElmoFloor: true,
            stElmoColliderFloor: true,
            stElmoStairStep: true,
            stElmoStairTopY: startY + 0.42,
            stElmoHalfX: treadWidth / 2,
            stElmoHalfY: 0.05,
            stElmoHalfZ: 5.82 / 2,
          }}
        >
          <boxGeometry args={[treadWidth, 0.10, 5.82]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

// ========================================================
// 9B. ATTIC STOREY & CENTRAL BELVEDERE (THIRD FLOOR, Y = 7.00m)
// ========================================================

/**
 * Authentic Victorian Attic & Belvedere Storey matching OldHouse.glb exterior:
 * - Direct walkable access via the Attic Staircase (X in [0.75, 1.65], Z from -4.30 to -0.90)
 * - Walkable floor elevation: Y = 7.00m (top of second-floor ceiling slab)
 * - Central Belvedere / Lantern Tower Room (X in [-0.75, 2.20], Z in [-1.20, 3.05]):
 *     360-degree observation windows (Y = 8.70 to 9.90m), pyramidal vaulted ceiling
 *     peaking at Y = 11.20m, brass telescope on mahogany tripod, hanging storm lantern
 * - West Attic Wing (X in [-5.50, -0.75], Z in [-7.10, 5.60]):
 *     South Studio with south gable window & easel; North Trunk Room with north gable window,
 *     steamer trunks, maritime crates, and continuing brick chimney
 *     Gable roof ridge at X = -3.125m (Y = 10.20m) with exposed timber rafters & collar ties
 * - East Attic Wing (X in [2.20, 4.60], Z in [-7.10, -2.60]):
 *     Keeper's Workshop & Chart Loft with east gable window, carpentry bench, navigation charts
 *     Transverse gable roof ridge at Z = -4.85m (Y = 9.80m)
 */
export function AtticAndBelvedereStorey({ floorTextures }: { floorTextures?: { albedo: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture; ao: THREE.Texture } } = {}) {
  // --------------------------------------------------------
  // A. ATTIC HATCH & LOWERED LADDER PARAMETERS
  // --------------------------------------------------------
  // Located in the room behind the grand staircase (X in [0.80, 1.70], Z in [-5.15, -4.25])
  // Ladder top at hatch south rim: [1.25, 6.96, -4.30]
  // Ladder base on 2nd floor: [1.25, 3.80, -5.10]
  // Rise = 3.16m, Run = 0.80m, Angle ~ 75.8 deg
  const ladderRungs = useMemo(() => {
    const numRungs = 14;
    return Array.from({ length: numRungs }, (_, i) => {
      const t = (i + 0.5) / numRungs;
      const y = 3.80 + t * 3.16;
      const z = -5.10 + t * 0.80;
      return { index: i, y, z };
    });
  }, []);

  // West Attic Timber Collar Ties (spaced cleanly away from all doorways and portals)
  const westCollarTieZ = [-5.5, -2.0, 2.3, 4.5];
  const { camera } = useThree();
  const atticRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (atticRef.current) {
      // Third storey & belvedere are above Y=6.90m, completely occluded by the 2nd floor ceiling
      // when the player is exploring the ground floor (Y < 3.15m).
      const isAtticVisible = camera.position.y >= 3.15;
      if (atticRef.current.visible !== isAtticVisible) {
        atticRef.current.visible = isAtticVisible;
      }
    }
  });

  return (
    <group ref={atticRef} name="keeper-house-attic-and-belvedere">
      {/* ====================================================
          1. ATTIC CEILING HATCH & LOWERED LADDER ASSEMBLY
             Hatch cutout: X in [0.75, 1.75], Z in [-5.25, -4.15]
             Ladder: From [1.25, 3.80, -5.10] to [1.25, 6.96, -4.30]
          ==================================================== */}
      <group name="attic-hatch-and-ladder">
        {/* --- 2nd Floor Ceiling Molded Casing around Hatch (Y = 6.90m) --- */}
        <ArchitecturalBox position={[1.25, 6.90, -5.25]} size={[1.08, 0.06, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.25, 6.90, -4.15]} size={[1.08, 0.06, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.75, 6.90, -4.70]} size={[0.08, 0.06, 1.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.75, 6.90, -4.70]} size={[0.08, 0.06, 1.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

        {/* --- Attic Floor Raised Curb / Coaming (Elevation Y = 7.00 to 7.06m) --- */}
        <ArchitecturalBox position={[1.25, 7.03, -5.25]} size={[1.06, 0.06, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.75, 7.03, -4.70]} size={[0.06, 0.06, 1.16]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.75, 7.03, -4.70]} size={[0.06, 0.06, 1.16]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

        {/* --- Hinged Beadboard Trapdoor propped open against North wall --- */}
        <group position={[1.25, 7.02, -5.25]} rotation={[-1.25, 0, 0]}>
          <ArchitecturalBox position={[0, 0.44, 0.02]} size={[0.88, 0.88, 0.035]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
          {/* Iron Strap Hinges */}
          <ArchitecturalBox position={[-0.28, 0.35, 0.04]} size={[0.06, 0.65, 0.01]} color={PALETTE.ironGrate} roughness={0.5} isCollider={false} />
          <ArchitecturalBox position={[0.28, 0.35, 0.04]} size={[0.06, 0.65, 0.01]} color={PALETTE.ironGrate} roughness={0.5} isCollider={false} />
          {/* Brass Latch Ring */}
          <ArchitecturalBox position={[0, 0.80, 0.045]} size={[0.08, 0.08, 0.02]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
        </group>

        {/* --- Lowered Sturdy Wooden Loft Ladder --- */}
        {/* Left Stringer (X = 0.995m) */}
        <group position={[0.995, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.05, 0.10, 3.26]} color={PALETTE.woodStairs} roughness={0.6} isCollider={false} />
        </group>
        {/* Right Stringer (X = 1.505m) */}
        <group position={[1.505, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.05, 0.10, 3.26]} color={PALETTE.woodStairs} roughness={0.6} isCollider={false} />
        </group>

        {/* 14 Turned Oak Rungs & Step Colliders */}
        {ladderRungs.map((r) => (
          <group key={`attic-ladder-rung-${r.index}`}>
            {/* Visual Oak Rung */}
            <ArchitecturalBox
              position={[1.25, r.y, r.z]}
              size={[0.46, 0.036, 0.055]}
              color={PALETTE.woodStairs}
              roughness={0.55}
              isCollider={false}
            />
            {/* Discrete Walkable Floor Collider for climbing */}
            <mesh
              position={[1.25, r.y - 0.02, r.z]}
              userData={{
                stElmoFloor: true,
                stElmoColliderFloor: true,
                stElmoStairStep: true,
                stElmoHalfX: 0.28,
                stElmoHalfY: 0.113,
                stElmoHalfZ: 0.10,
              }}
            >
              <boxGeometry args={[0.56, 0.226, 0.20]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
            </mesh>
          </group>
        ))}

        {/* Continuous inclined ramp collider for seamless slope climbing */}
        <group position={[1.25, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <mesh
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoStairStep: true,
              stElmoHalfX: 0.28,
              stElmoHalfY: 0.04,
              stElmoHalfZ: 3.26 / 2,
            }}
          >
            <boxGeometry args={[0.56, 0.08, 3.26]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>

        {/* Dual Upper Polished Brass Boarding / Grab Rails extending into Attic (to Y = 7.95m) */}
        <ArchitecturalBox position={[0.995, 7.45, -4.30]} size={[0.04, 0.90, 0.04]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        <ArchitecturalBox position={[1.505, 7.45, -4.30]} size={[0.04, 0.90, 0.04]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        {/* Curved brass grab arches */}
        <ArchitecturalBox position={[0.995, 7.92, -4.35]} size={[0.04, 0.04, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        <ArchitecturalBox position={[1.505, 7.92, -4.35]} size={[0.04, 0.04, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />

        {/* --- 2nd Floor Interactable Prompt Box ("[E] Climb to Attic") --- */}
        <mesh
          position={[1.25, 4.80, -4.70]}
          userData={{
            interactable: "attic-ladder-ascend",
            stElmoRaycastInteractive: true,
            stElmoInteractable: "attic-ladder-ascend",
          }}
        >
          <boxGeometry args={[1.00, 2.20, 1.10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>

        {/* --- Attic Floor Interactable Prompt Box ("[E] Descend to 2nd Floor") --- */}
        <mesh
          position={[1.25, 7.30, -4.40]}
          userData={{
            interactable: "attic-ladder-descend",
            stElmoRaycastInteractive: true,
            stElmoInteractable: "attic-ladder-descend",
          }}
        >
          <boxGeometry args={[1.00, 1.00, 0.80]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Ladder area on second floor and attic landing */}

      {/* ====================================================
          2. THIRD FLOOR WALKABLE FLOOR SLABS (Top Y = 7.00m, Thickness = 0.06m: Y in [6.94, 7.00m])
             Cleanly separated from 2nd floor ceiling (Y in [6.90, 6.94m]) -> ZERO Z-FIGHTING!
          ==================================================== */}
      {/* West Attic Floor (Studio & Trunk Room): X in [-5.50, -0.75], Z in [-7.10, 5.60] */}
      <ArchitecturalBox position={[-3.125, 6.97, -0.75]} size={[4.75, 0.06, 12.70]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* West Attic Bow Alcove Floor Extension: X in [-4.80, -2.20], Z in [5.60, 6.30] */}
      <ArchitecturalBox position={[-3.50, 6.97, 5.95]} size={[2.60, 0.06, 0.70]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* East Attic Workshop Floor: X in [2.20, 4.50], Z in [-7.10, -2.60] */}
      <ArchitecturalBox position={[3.35, 6.97, -4.85]} size={[2.30, 0.06, 4.50]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Central Belvedere Floor: X in [-0.75, 2.20], Z in [-0.90, 3.05] */}
      <ArchitecturalBox position={[0.725, 6.97, 1.075]} size={[2.95, 0.06, 3.95]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />

      {/* FULL-HEIGHT WEST ENTRANCE THRESHOLD (Connecting Belvedere into Painting Room): X in [-0.95, -0.55], Z in [0.25, 1.55] */}
      <ArchitecturalBox position={[-0.75, 6.97, 0.90]} size={[0.40, 0.06, 1.30]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* EAST WORKSHOP ENTRANCE THRESHOLD: X in [2.10, 2.30], Z in [-4.00, -2.85] */}
      <ArchitecturalBox position={[2.20, 6.97, -3.425]} size={[0.20, 0.06, 1.15]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* TRUNK ROOM ENTRANCE THRESHOLD: X in [-0.85, -0.65], Z in [-4.00, -2.80] */}
      <ArchitecturalBox position={[-0.75, 6.97, -3.40]} size={[0.20, 0.06, 1.20]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* CENTRAL ATTIC LANDING & HALLWAY FLOOR (Surrounding Hatch Opening at X in [0.75, 1.75], Z in [-5.25, -4.15]) */}
      {/* Slab 1 (West of hatch, full corridor length): X in [-0.75, 0.75], Z in [-7.10, -0.90] */}
      <ArchitecturalBox position={[0.00, 6.97, -4.00]} size={[1.50, 0.06, 6.20]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 2 (South of hatch): X in [0.75, 2.20], Z in [-4.15, -0.90] */}
      <ArchitecturalBox position={[1.475, 6.97, -2.525]} size={[1.45, 0.06, 3.25]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 3 (East of hatch): X in [1.75, 2.20], Z in [-5.25, -4.15] */}
      <ArchitecturalBox position={[1.975, 6.97, -4.70]} size={[0.45, 0.06, 1.10]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 4 (North of hatch to exterior wall): X in [0.75, 2.20], Z in [-7.10, -5.25] */}
      <ArchitecturalBox position={[1.475, 6.97, -6.175]} size={[1.45, 0.06, 1.85]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />

      {/* ====================================================
          3. WEST ATTIC WING (Studio & Maritime Trunk Room)
          ==================================================== */}
      {/* West Knee Wall (Y = 7.00 to 7.80m, full length along west side: Z in [-7.10, 5.50]) */}
      <ArchitecturalBox position={[-5.40, 7.40, -0.80]} size={[0.18, 0.80, 12.65]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* West Knee Wall Eaves Top Plate (Seals knee wall cleanly into roof underside, zero gap!) */}
      <ArchitecturalBox position={[-5.38, 7.80, -0.80]} size={[0.18, 0.12, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* East Wall Top Plate along X = -0.75m (Seals East roof pitch cleanly into East wall, zero gap!) */}
      <ArchitecturalBox position={[-0.75, 9.53, -0.80]} size={[0.18, 0.10, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* East Solid Wall in Painting Studio (South of Belvedere: Z in [3.05, 5.50], Y = 7.00 to 9.55m) */}
      <ArchitecturalBox position={[-0.75, 8.275, 4.275]} size={[0.18, 2.55, 2.45]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-0.73, 7.09, 4.275]} size={[0.04, 0.18, 2.45]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.73, 9.50, 4.275]} size={[0.04, 0.08, 2.45]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Partition Wall separating South Studio and North Trunk Room (Z = -0.80m, X in [-5.40, -0.75]) */}
      {/* West of doorway: X in [-5.40, -3.65] (Y = 7.00 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.20, -0.80]} size={[1.75, 2.40, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-4.525, 9.50, -0.80]} size={[1.75, 0.20, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Angled timber trim sealing partition wall to West roof pitch */}
      <group position={[-4.525, 8.705, -0.80]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[2.45, 0.14, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>

      {/* East of doorway: X in [-2.60, -0.75] (Y = 7.00 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.20, -0.80]} size={[1.85, 2.40, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-1.675, 9.50, -0.80]} size={[1.85, 0.20, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* East angled infill wall completely sealing partition to East roof pitch */}
      <group position={[-1.675, 9.77, -0.80]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.10, 0.14, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>

      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.05m wide x 2.36m high: X in [-3.65, -2.60]) */}
      <ArchitecturalBox position={[-3.125, 9.43, -0.80]} size={[1.15, 0.14, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Upper Gable Partition Wall up to Ridge (Y = 9.50 to 10.35m) sealing the two rooms completely */}
      <ArchitecturalBox position={[-3.125, 9.925, -0.80]} size={[1.20, 0.85, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Door Casing Trim (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-3.65, 8.18, -0.80]} size={[0.08, 2.36, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.18, -0.80]} size={[0.08, 2.36, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.40, -0.80]} size={[1.25, 0.08, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* Door Hardwood Threshold */}
      <ArchitecturalBox position={[-3.125, 6.97, -0.80]} size={[1.05, 0.06, 0.22]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* South Gable End Wall (Z = 5.50m) - 100% Watertight Gable Construction */}
      {/* Full width lower wall below knee line (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[-3.075, 7.40, 5.50]} size={[4.65, 0.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall West of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.70, 5.50]} size={[1.75, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall East of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.70, 5.50]} size={[1.85, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East gable angled infill wall completely sealing to East roof pitch */}
      <group position={[-1.675, 9.77, 5.50]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      </group>
      {/* Above window lintel up to gable apex (Y = 9.15 to 10.35m) */}
      <ArchitecturalBox position={[-3.125, 9.65, 5.50]} size={[1.15, 1.00, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[-3.125, 10.22, 5.50]} size={[1.30, 0.30, 0.22]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Interior Gable Verge Boards sealing walls to roof pitches completely */}
      <group position={[-4.2625, 8.975, 5.50]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      <group position={[-1.9375, 9.825, 5.50]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.60, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      {/* South Gable Window (Centered at X = -3.125m, Y = 8.45m) */}
      <ArchitecturalBox position={[-3.125, 7.80, 5.50]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.65, 8.45, 5.50]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.45, 5.50]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.12, 5.50]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[-3.125, 8.45, 5.50]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* North Gable End Wall (Z = -7.10m) - 100% Watertight Gable Construction */}
      {/* Full width lower wall below knee line (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[-3.075, 7.40, -7.10]} size={[4.65, 0.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall West of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.70, -7.10]} size={[1.75, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall East of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.70, -7.10]} size={[1.85, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East gable angled infill wall completely sealing to East roof pitch */}
      <group position={[-1.675, 9.77, -7.10]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      </group>
      {/* Above window lintel up to gable apex (Y = 9.15 to 10.35m) */}
      <ArchitecturalBox position={[-3.125, 9.65, -7.10]} size={[1.15, 1.00, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[-3.125, 10.22, -7.10]} size={[1.30, 0.30, 0.22]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Interior Gable Verge Boards sealing walls to roof pitches completely */}
      <group position={[-4.2625, 8.975, -7.10]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      <group position={[-1.9375, 9.825, -7.10]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.60, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      {/* North Gable Window (Centered at X = -3.125m, Y = 8.45m) */}
      <ArchitecturalBox position={[-3.125, 7.80, -7.10]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.65, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.12, -7.10]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[-3.125, 8.45, -7.10]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* Sloping Ceiling Pitches (West Wing Gable Roof - Seamless connection to walls & zero doorway obstructions) */}
      {/* West Pitch: spans from knee wall at X = -5.40 (Y = 7.80m) to ridge at X = -3.125 (Y = 10.15m) */}
      <group position={[-4.2625, 8.975, -0.80]} rotation={[0, 0, 0.8016]}>
        <mesh>
          <boxGeometry args={[3.30, 0.10, 12.65]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* East Pitch: spans from ridge at X = -3.125 (Y = 10.15m) to East wall at X = -0.75 (Y = 9.50m) */}
      {/* Meets East wall at Y = 9.50m, completely above all doorway headers (Y = 9.20m) and casings (Y = 9.45m)! */}
      <group position={[-1.9375, 9.825, -0.80]} rotation={[0, 0, -0.2475]}>
        <mesh>
          <boxGeometry args={[2.48, 0.10, 12.65]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Heavy Timber Framing (Longitudinal Ridge Beam, Collar Ties & King Posts) */}
      <ArchitecturalBox position={[-3.125, 10.12, -0.80]} size={[0.22, 0.22, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      {westCollarTieZ.map((cz, i) => (
        <group key={`west-truss-${i}`}>
          {/* Sloping West Rafter running down to West knee wall */}
          <group position={[-4.2625, 8.975, cz]} rotation={[0, 0, 0.8016]}>
            <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          </group>
          {/* Sloping East Rafter running down to East wall plate */}
          <group position={[-1.9375, 9.825, cz]} rotation={[0, 0, -0.2475]}>
            <ArchitecturalBox position={[0, 0, 0]} size={[2.50, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          </group>
          {/* Horizontal Collar Tie spanning from West pitch into East wall (reaches both sides!) */}
          <ArchitecturalBox position={[-2.25, 9.65, cz]} size={[3.10, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          {/* Vertical King Post to Ridge */}
          <ArchitecturalBox position={[-3.125, 9.89, cz]} size={[0.12, 0.38, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
        </group>
      ))}

      {/* Continuing Brick Chimney Breast through Attic */}
      <ArchitecturalBox position={[-5.15, 8.75, -3.65]} size={[0.50, 3.50, 1.80]} color={PALETTE.brickChimney} roughness={0.9} isCollider={true} />

      {/* West Attic Furnishings & Narrative Props */}
      {/* Studio: Artist's Easel & Canvas facing north */}
      <group position={[-3.125, 7.00, 3.80]}>
        <ArchitecturalBox position={[0, 0.90, 0]} size={[0.06, 1.80, 0.06]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[-0.30, 0.80, 0.15]} size={[0.04, 1.60, 0.04]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.30, 0.80, 0.15]} size={[0.04, 1.60, 0.04]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        {/* Canvas on Easel */}
        <ArchitecturalBox position={[0, 1.15, 0.18]} size={[0.90, 0.70, 0.03]} color="#e5dec9" roughness={0.9} isCollider={false} />
      </group>
      {/* Studio: Drafting / Work Table */}
      <ArchitecturalBox position={[-4.40, 7.36, 2.20]} size={[0.80, 0.72, 1.40]} color={PALETTE.woodDoor} roughness={0.6} isCollider={true} />
      {/* Warm Oil Desk Lamp on Studio Table */}
      <ArchitecturalBox position={[-4.40, 7.76, 2.20]} size={[0.12, 0.18, 0.12]} color={PALETTE.metalBrass} roughness={0.4} isCollider={false} />

      {/* Trunk Room: Vintage Sea Chests & Steamer Trunks */}
      <ArchitecturalBox position={[-2.20, 7.25, -5.20]} size={[0.60, 0.50, 1.10]} color="#4a3625" roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-4.20, 7.25, -6.00]} size={[0.65, 0.50, 1.20]} color="#36281e" roughness={0.6} isCollider={true} />
      {/* Maritime Shipping Crates Stacked */}
      <ArchitecturalBox position={[-2.00, 7.30, -3.20]} size={[0.70, 0.60, 0.70]} color="#68553f" roughness={0.8} isCollider={true} />
      <ArchitecturalBox position={[-2.00, 7.80, -3.20]} size={[0.55, 0.40, 0.55]} color="#5a4835" roughness={0.8} isCollider={false} />

      {/* ====================================================
          4. EAST ATTIC WING (Keeper's Workshop & Chart Loft)
             X in [2.20, 4.50], Z in [-7.00, -2.70]
          ==================================================== */}
      {/* Exterior North Wall (Z = -7.00m, Y = 7.00 to 9.50m - Watertight connection to ceiling) */}
      <ArchitecturalBox position={[3.35, 8.25, -7.00]} size={[2.30, 2.50, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[3.35, 9.45, -7.00]} size={[2.30, 0.10, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[3.35, 7.09, -6.98]} size={[2.30, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Exterior South Wall (Z = -2.70m, Y = 7.00 to 9.50m - Watertight connection to ceiling) */}
      <ArchitecturalBox position={[3.35, 8.25, -2.70]} size={[2.30, 2.50, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[3.35, 9.45, -2.70]} size={[2.30, 0.10, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[3.35, 7.09, -2.72]} size={[2.30, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* West Partition Wall with Central Hallway (X = 2.20m, Z in [-7.10, -0.90]) */}
      {/* North section: Z in [-7.10, -4.00] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[2.20, 8.25, -5.55]} size={[0.18, 2.50, 3.10]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.15m wide x 2.36m high: Z in [-4.00, -2.85]) */}
      <ArchitecturalBox position={[2.20, 9.43, -3.425]} size={[0.18, 0.14, 1.15]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* South section: Z in [-2.85, -0.90] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[2.20, 8.25, -1.875]} size={[0.18, 2.50, 1.95]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[2.18, 7.50, -1.875]} size={[0.04, 1.00, 1.95]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      <ArchitecturalBox position={[2.18, 7.09, -1.875]} size={[0.04, 0.18, 1.95]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Molded Casing Trim around Workshop Doorway (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[2.20, 8.18, -4.00]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 8.18, -2.85]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 9.40, -3.425]} size={[0.22, 0.08, 1.25]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* East Gable Wall (X = 4.50m, Z in [-7.00, -2.70]) - 100% Solid & Airtight */}
      {/* Below window sill (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[4.50, 7.40, -4.85]} size={[0.20, 0.80, 4.30]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking walls North and South of window (Y = 7.80 to 9.50m) */}
      <ArchitecturalBox position={[4.50, 8.65, -6.2125]} size={[0.20, 1.70, 1.575]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[4.50, 8.65, -3.4875]} size={[0.20, 1.70, 1.575]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Lintel infill above window casing up to ceiling (Y = 9.18 to 9.50m) */}
      <ArchitecturalBox position={[4.50, 9.34, -4.85]} size={[0.20, 0.32, 1.15]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Above ceiling up into gable apex (Y = 9.50 to 9.80m) */}
      <ArchitecturalBox position={[4.50, 9.65, -4.85]} size={[0.20, 0.30, 2.00]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East Gable Window (Centered at Z = -4.85m, Y = 8.45m) */}
      <ArchitecturalBox position={[4.50, 7.80, -4.85]} size={[0.24, 0.04, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 8.45, -5.38]} size={[0.22, 1.30, 0.06]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 8.45, -4.32]} size={[0.22, 1.30, 0.06]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 9.12, -4.85]} size={[0.22, 0.06, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[4.50, 8.45, -4.85]}>
        <boxGeometry args={[0.02, 1.30, 1.00]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>


      {/* Workshop Continuous Flat Timbered Ceiling at Y = 9.50m (Seamlessly flush with hallway ceiling, 100% airtight!) */}
      <group position={[3.35, 9.50, -4.85]}>
        <mesh>
          <boxGeometry args={[2.30, 0.10, 4.30]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Exposed Heavy Timber Ceiling Cross-Ties (Y = 9.43m - spanning from West wall to East wall) */}
      {[-6.30, -5.40, -4.50, -3.60, -2.85].map((bz, i) => (
        <ArchitecturalBox key={`east-ceiling-beam-${i}`} position={[3.35, 9.43, bz]} size={[2.28, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      ))}
      {/* Central Longitudinal Ridge Tie Beam (reaches North and South walls) */}
      <ArchitecturalBox position={[3.35, 9.42, -4.85]} size={[0.12, 0.12, 4.30]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* Workshop Furnishings */}
      {/* Heavy Carpenter's Workbench with Vise against North Wall */}
      <ArchitecturalBox position={[3.35, 7.42, -6.60]} size={[1.80, 0.74, 0.60]} color="#503d2b" roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[2.65, 7.82, -6.60]} size={[0.14, 0.12, 0.22]} color={PALETTE.ironGrate} roughness={0.6} isCollider={false} />
      {/* Navigation Chart Drafting Table against South Wall (walkway completely unobstructed!) */}
      <ArchitecturalBox position={[3.80, 7.42, -3.05]} size={[1.10, 0.74, 0.50]} color="#584430" roughness={0.7} isCollider={true} />
      {/* Rolled Coastal Navigation Charts */}
      <ArchitecturalBox position={[3.80, 7.81, -3.05]} size={[0.75, 0.04, 0.35]} color="#ded5be" roughness={0.8} isCollider={false} />

      {/* ====================================================
          5. FULLY ENCLOSED CENTRAL ATTIC LANDING & HALLWAY
             Spans X in [-0.75, 2.20], Z in [-7.10, -0.90]
             Authentic Victorian timbered corridor connecting ladder hatch,
             Belvedere, East Workshop, and North Trunk Room.
             Full solid exterior wall at North end (Z = -7.10m) with north sea-view window!
          ==================================================== */}
      {/* North End Exterior Wall at Z = -7.10m (Seals corridor to the exterior of the house all the way to ceiling Y = 9.50m!) */}
      <ArchitecturalBox position={[0.725, 8.25, -7.10]} size={[2.95, 2.50, 0.20]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[0.725, 7.09, -7.08]} size={[2.95, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.45, -7.08]} size={[2.95, 0.10, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* North Hallway Window (Centered at X = 0.725m, Y = 8.45m) */}
      <ArchitecturalBox position={[0.725, 7.80, -7.10]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.15, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[1.30, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.12, -7.10]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[0.725, 8.45, -7.10]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* West Partition Wall & Doorway into Maritime Trunk Room: X = -0.75m, Z in [-0.90, -7.10] */}
      {/* South wall section: Z in [-0.90, -2.80] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[-0.75, 8.25, -1.85]} size={[0.18, 2.50, 1.90]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* North wall section: Z in [-4.00, -7.10] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[-0.75, 8.25, -5.55]} size={[0.18, 2.50, 3.10]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.20m wide x 2.36m high: Z in [-4.00, -2.80]!) */}
      <ArchitecturalBox position={[-0.75, 9.43, -3.40]} size={[0.18, 0.14, 1.20]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Molded Casing Trim around Trunk Room Doorway (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-0.75, 8.18, -4.00]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 8.18, -2.80]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 9.40, -3.40]} size={[0.22, 0.08, 1.36]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Continuous Hallway Ceiling at Y = 9.50m (Seals from Z = -0.90 all the way to -7.10m, perfectly flush with Workshop ceiling!) */}
      <group position={[0.725, 9.50, -4.00]}>
        <mesh>
          <boxGeometry args={[2.95, 0.10, 6.20]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* Exposed Ceiling Timber Cross-Ties (Y = 9.43m - spanning from West wall to East wall) */}
      {[-1.60, -2.50, -3.40, -4.30, -5.20, -6.10, -7.00].map((bz, i) => (
        <ArchitecturalBox key={`landing-beam-${i}`} position={[0.725, 9.43, bz]} size={[2.93, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      ))}
      {/* Central Longitudinal Corridor Tie Beam */}
      <ArchitecturalBox position={[0.725, 9.42, -4.00]} size={[0.12, 0.12, 6.20]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* Hallway Sconces (unlit fixtures preserved) */}
      <ArchitecturalBox position={[2.14, 8.35, -2.10]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <ArchitecturalBox position={[-0.69, 8.35, -4.70]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <ArchitecturalBox position={[0.725, 8.80, -6.90]} size={[0.18, 0.10, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />

      {/* ====================================================
          6. CENTRAL BELVEDERE / LANTERN TOWER ROOM (Cupola)
          ==================================================== */}
      {/* Lower Wainscot Walls (Y = 7.00 to 7.85m, height = 0.85m) */}
      <ArchitecturalBox position={[0.725, 7.425, 3.05]} size={[2.95, 0.85, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[2.20, 7.425, 1.075]} size={[0.18, 0.85, 3.95]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />

      {/* North Wall: West section (X in [-0.75, 0.05]): FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m!) */}
      <ArchitecturalBox position={[-0.35, 8.65, -0.90]} size={[0.80, 3.30, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Wainscot chair rail trim at Y = 7.85m */}
      <ArchitecturalBox position={[-0.35, 7.85, -0.90]} size={[0.80, 0.05, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />

      {/* North Wall: East section (X in [0.05, 2.20]) is the GRAND OPEN PORTAL into Central Hallway */}
      <ArchitecturalBox position={[1.125, 9.50, -0.90]} size={[2.15, 0.14, 0.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* Wall infill above header lintel up to tower ceiling: Y = 9.57 to 10.30m */}
      <ArchitecturalBox position={[1.125, 9.935, -0.90]} size={[2.15, 0.73, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      <ArchitecturalBox position={[0.05, 8.25, -0.90]} size={[0.14, 2.50, 0.14]} color={PALETTE.timberBeams} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 8.25, -0.90]} size={[0.14, 2.50, 0.14]} color={PALETTE.timberBeams} roughness={0.6} isCollider={false} />

      {/* West Wall Flanking the GRAND FULL-HEIGHT ENTRANCE into the Painting Room */}
      {/* South section: Z in [1.55, 3.05]: FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m) */}
      <ArchitecturalBox position={[-0.75, 8.65, 2.30]} size={[0.18, 3.30, 1.50]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-0.75, 7.85, 2.30]} size={[0.22, 0.05, 1.50]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Vintage Brass Maritime Barometer on Paneled Wall */}
      <ArchitecturalBox position={[-0.64, 8.85, 2.30]} size={[0.06, 0.35, 0.35]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
      {/* North section: Z in [-0.90, 0.25]: FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m!) */}
      <ArchitecturalBox position={[-0.75, 8.65, -0.325]} size={[0.18, 3.30, 1.15]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Chair rail trim at Y = 7.85m */}
      <ArchitecturalBox position={[-0.75, 7.85, -0.325]} size={[0.22, 0.05, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />

      {/* GRAND VICTORIAN PORTAL into Painting Room (Width = 1.30m, Height = 2.36m, Y = 7.00 to 9.36m clear opening) */}
      {/* Left & Right Fluted Walnut Pilaster Casings (2.36m height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-0.75, 8.18, 0.25]} size={[0.22, 2.36, 0.12]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 8.18, 1.55]} size={[0.22, 2.36, 0.12]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Projecting Molded Architrave Header above Doorway at Y = 9.42m */}
      <ArchitecturalBox position={[-0.75, 9.42, 0.90]} size={[0.24, 0.12, 1.55]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Wall infill above header lintel up to tower ceiling: Y = 9.48 to 10.30m */}
      <ArchitecturalBox position={[-0.75, 9.89, 0.90]} size={[0.18, 0.82, 1.30]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />

      {/* 4 Heavy Timber Belvedere Tower Cornerposts (Y = 7.85 to 10.30m) */}
      <ArchitecturalBox position={[-0.75, 9.075, -0.90]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-0.75, 9.075, 3.05]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[2.20, 9.075, 3.05]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[2.20, 9.075, -0.90]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />

      {/* Observation Windows (Y = 7.85 to 9.70m) */}
      {/* South Observation Window (facing front lawns & entrance path) */}
      <ArchitecturalBox position={[0.725, 7.85, 3.05]} size={[2.75, 0.05, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.70, 3.05]} size={[2.75, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[0.725, 8.775, 3.05]}>
        <boxGeometry args={[2.75, 1.80, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.35} roughness={0.15} />
      </mesh>
      {[-0.2, 0.725, 1.65].map((mx, i) => (
        <ArchitecturalBox key={`belv-muntin-s-${i}`} position={[mx, 8.775, 3.05]} size={[0.04, 1.80, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      ))}

      {/* East Observation Window (facing Atlantic Ocean & Rocky Shoreline) */}
      <ArchitecturalBox position={[2.20, 7.85, 1.075]} size={[0.22, 0.05, 3.95]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[2.20, 9.70, 1.075]} size={[0.22, 0.06, 3.95]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[2.20, 8.775, 1.075]}>
        <boxGeometry args={[0.02, 1.80, 3.95]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.35} roughness={0.15} />
      </mesh>
      {[-0.1, 1.075, 2.25].map((mz, i) => (
        <ArchitecturalBox key={`belv-muntin-e-${i}`} position={[2.20, 8.775, mz]} size={[0.06, 1.80, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      ))}

      {/* Upper Entablature / Frieze (Y = 9.70 to 10.30m) */}
      <ArchitecturalBox position={[0.725, 10.00, 3.05]} size={[3.15, 0.60, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[0.725, 10.00, -0.90]} size={[3.15, 0.60, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 10.00, 1.075]} size={[0.22, 0.60, 4.15]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 10.00, 1.075]} size={[0.22, 0.60, 4.15]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Pyramidal Vaulted Hipped Ceiling (Y = 10.30 to apex Y = 11.20m at [0.725, 11.20, 0.925]) */}
      {/* South Hipped Pitch */}
      <group position={[0.725, 10.75, 1.9875]} rotation={[0.689, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.95, 0.06, 2.35]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* North Hipped Pitch */}
      <group position={[0.725, 10.75, -0.1375]} rotation={[-0.689, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.95, 0.06, 2.35]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* West Hipped Pitch */}
      <group position={[-0.0125, 10.75, 0.925]} rotation={[0, 0, 0.548]}>
        <mesh>
          <boxGeometry args={[1.75, 0.06, 4.25]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* East Hipped Pitch */}
      <group position={[1.4625, 10.75, 0.925]} rotation={[0, 0, -0.548]}>
        <mesh>
          <boxGeometry args={[1.75, 0.06, 4.25]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Belvedere Centerpiece: Brass Refractor Telescope on Mahogany Tripod */}
      <group position={[1.35, 7.00, 1.80]}>
        {/* Mahogany Splayed Tripod Legs */}
        <ArchitecturalBox position={[-0.25, 0.60, -0.20]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        <ArchitecturalBox position={[0.25, 0.60, -0.20]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        <ArchitecturalBox position={[0.00, 0.60, 0.30]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        {/* Brass Mount & Altitude Pivot */}
        <ArchitecturalBox position={[0, 1.25, 0]} size={[0.14, 0.12, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
        {/* Brass Telescope Optical Barrel (pointed out toward Atlantic) */}
        <group position={[0, 1.32, 0]} rotation={[0.20, 0.95, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.09, 0.09, 1.45]} color={PALETTE.metalBrass} roughness={0.25} metalness={0.8} isCollider={false} />
          {/* Eyepiece */}
          <ArchitecturalBox position={[0, 0, -0.78]} size={[0.05, 0.05, 0.12]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
          {/* Objective Lens Hood */}
          <ArchitecturalBox position={[0, 0, 0.76]} size={[0.12, 0.12, 0.10]} color={PALETTE.metalBrass} roughness={0.25} metalness={0.8} isCollider={false} />
        </group>
      </group>

      {/* Belvedere Centerpiece: Hanging Ship's Brass Storm Lantern */}
      <group position={[0.725, 9.55, 0.925]}>
        {/* Hanging Chain */}
        <ArchitecturalBox position={[0, 0.85, 0]} size={[0.02, 1.60, 0.02]} color={PALETTE.metalBrass} roughness={0.4} metalness={0.6} isCollider={false} />
        {/* Brass Lantern Frame & Chimney */}
        <ArchitecturalBox position={[0, 0, 0]} size={[0.22, 0.35, 0.22]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      </group>

      {/* Belvedere: Captain's Leather Reading Chair & Mahogany Side Table */}
      <ArchitecturalBox position={[0.10, 7.35, 2.30]} size={[0.75, 0.70, 0.75]} color="#4a2e1d" roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-0.45, 7.30, 2.30]} size={[0.45, 0.60, 0.45]} color={PALETTE.woodStairs} roughness={0.55} isCollider={true} />
      {/* Brass Marine Chronometer & Journal on Table */}
      <ArchitecturalBox position={[-0.45, 7.64, 2.30]} size={[0.14, 0.08, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
    </group>
  );
}

// ========================================================
// 9C. PARLOR WALLPAPER FINISH (Authentic Severely Aged Victorian Paper)
// ========================================================

export function WallpaperPlane({
  axis,
  facing,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  material,
  offset = 0.003,
}: {
  axis: "x" | "z";
  facing: 1 | -1;
  fixedCoord: number;
  start: number;
  end: number;
  yBottom: number;
  yTop: number;
  material: THREE.Material;
  offset?: number;
}) {
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);
  const width = maxCoord - minCoord;
  const height = yTop - yBottom;
  const centerAlong = (minCoord + maxCoord) / 2;
  const centerY = (yBottom + yTop) / 2;

  const posX = axis === "x" ? centerAlong : fixedCoord + facing * offset;
  const posZ = axis === "z" ? centerAlong : fixedCoord + facing * offset;
  const rotY =
    axis === "x"
      ? facing === 1
        ? 0
        : Math.PI
      : facing === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, height, 1, 1);
    const uv = geo.getAttribute("uv");

    for (let i = 0; i < uv.count; i += 1) {
      const localX = geo.attributes.position.getX(i);
      const localY = geo.attributes.position.getY(i);
      const worldY = centerY + localY;
      let worldX = fixedCoord;
      let worldZ = fixedCoord;

      if (axis === "x") {
        worldX = facing === 1 ? centerAlong + localX : centerAlong - localX;
        worldZ = fixedCoord;
      } else {
        worldX = fixedCoord;
        worldZ = facing === 1 ? centerAlong - localX : centerAlong + localX;
      }

      const s = getParlorWallS(worldX, worldZ, axis, fixedCoord);
      uv.setXY(
        i,
        s / PARLOR_WALLPAPER_TILE_SIZE,
        (worldY - 0.60) / PARLOR_WALLPAPER_TILE_SIZE,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [axis, facing, fixedCoord, centerAlong, width, height, centerY]);

  return (
    <mesh
      position={[posX, centerY, posZ]}
      rotation={[0, rotY, 0]}
      geometry={geometry}
      material={material}
      castShadow={false}
      receiveShadow={true}
    />
  );
}

export function ParlorWallpaperFinish() {
  const [albedoMap, normalMap, roughnessMap, aoMap] = useCappedTexture([
    WALLPAPER_ALBEDO,
    WALLPAPER_NORMAL,
    WALLPAPER_ROUGHNESS,
    WALLPAPER_AO,
  ]);

  const wallpaperTextures = useMemo(() => {
    const albedo = albedoMap.clone();
    const normal = normalMap.clone();
    const roughness = roughnessMap.clone();
    const ao = aoMap.clone();

    [albedo, normal, roughness, ao].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
    });
    albedo.colorSpace = THREE.SRGBColorSpace;

    return { albedo, normal, roughness, ao };
  }, [albedoMap, normalMap, roughnessMap, aoMap]);

  const wallpaperMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: wallpaperTextures.albedo,
      normalMap: wallpaperTextures.normal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: wallpaperTextures.roughness,
      roughness: 1.0,
      metalness: 0.0,
      aoMap: wallpaperTextures.ao,
      aoMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    mat.customProgramCacheKey = () => "parlor-aged-wallpaper-finish-v4";
    mat.userData.isParlorWallpaper = true;
    mat.onBeforeCompile = applyParlorWallpaperShader;

    return mat;
  }, [wallpaperTextures]);

  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_WIN_SILL = 1.40;
  const Y_WIN_HEAD = 3.15;
  const Y_DOOR_HEAD_HALL = 3.30;
  const Y_DOOR_HEAD_KITCHEN = 3.06;

  return (
    <group name="parlor-wallpaper-finish">
      {/* 1. South Wall (Z = 5.50m, facing -Z into room) */}
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-5.40} end={-4.70} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-2.38} end={-1.30} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-4.70} end={-2.38} yBottom={Y_GND} yTop={Y_WIN_SILL} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-4.70} end={-2.38} yBottom={Y_WIN_HEAD} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 2. West Wall (X = -5.40m, facing +X into room, parlor range: Z in [-2.53, 5.50]) */}
      <WallpaperPlane axis="z" facing={1} fixedCoord={-5.40} start={-2.53} end={5.50} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 3. Central Spine Wall (X = -0.89m, facing -X into room) */}
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={-2.53} end={0.85} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={2.65} end={3.05} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={0.85} end={2.65} yBottom={Y_DOOR_HEAD_HALL} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 4. Parlor / Kitchen Partition Wall (Z = -2.53m, facing +Z into room) */}
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-5.40} end={-3.80} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-2.60} end={-0.89} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-3.80} end={-2.60} yBottom={Y_DOOR_HEAD_KITCHEN} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 5. Facade Return Wall & Corner Jog (Southeast parlor corner) */}
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-1.30} start={3.05} end={5.50} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={3.05} start={-1.30} end={-0.89} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
    </group>
  );
}

// ========================================================
// 9D. KITCHEN AGED PLASTER / PEELING PAINT FINISH
// ========================================================
// Uses the supplied 2000x1335 wall photograph as a world-space albedo so
// adjacent wall segments share one continuous texture scale instead of each
// segment restarting the texture. The 3:2 source is mapped at roughly
// 3.20m x 2.13m per tile and mirrored at boundaries to keep repetition subtle.
export function KitchenAgedWallFinish() {
  const [albedoMap] = useCappedTexture([KITCHEN_AGED_WALL_ALBEDO]);

  const kitchenWallMaterial = useMemo(() => {
    const albedo = albedoMap.clone();
    albedo.wrapS = THREE.MirroredRepeatWrapping;
    albedo.wrapT = THREE.MirroredRepeatWrapping;
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = 8;
    albedo.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      color: 0xffffff,
      roughness: 0.985,
      metalness: 0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    applyWallOrganicDecayShader(mat, { floorElevation: 0.60, isPlaster: true });
    return mat;
  }, [albedoMap]);

  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_DOOR_HEAD = 3.06;

  return (
    <group name="kitchen-aged-wall-finish">
      {/* The supplied wall photo is mapped through each plane's UVs in real-world
          metres. This avoids relying on shader-injected UV varyings, which can be
          stripped by Three's material compilation. */}
      <KitchenAgedWallPlane
        axis="z"
        facing={1}
        fixedCoord={-5.50}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      <KitchenAgedWallPlane
        axis="z"
        facing={-1}
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      {/* South kitchen wall, preserving the kitchen doorway opening. */}
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-5.50}
        end={-3.80}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-3.80}
        end={-2.60}
        yBottom={Y_DOOR_HEAD}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-2.60}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      {/* North kitchen wall, preserving the rear door and window openings. */}
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-5.50}
        end={-4.95}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-4.95}
        end={-3.83}
        yBottom={Y_DOOR_HEAD}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-3.83}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
    </group>
  );
}

export function KitchenAgedWallPlane({
  axis,
  facing,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  material,
}: {
  axis: "x" | "z";
  facing: 1 | -1;
  fixedCoord: number;
  start: number;
  end: number;
  yBottom: number;
  yTop: number;
  material: THREE.Material;
}) {
  const TILE_W = 3.20;
  const TILE_H = 2.1333333;
  const OFFSET = 0.103; // 0.10m to the interior face of the 0.20m wall + 3mm clearance
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);
  const width = maxCoord - minCoord;
  const height = yTop - yBottom;
  const centerAlong = (minCoord + maxCoord) / 2;
  const centerY = (yBottom + yTop) / 2;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, height, 1, 1);
    const uv = geo.getAttribute("uv");

    // Plane vertices are ordered bottom-left, bottom-right, top-left, top-right.
    // Calculate the actual world X/Z position of each vertex so all kitchen
    // wall sections share one continuous coordinate system.
    for (let i = 0; i < uv.count; i += 1) {
      const localX = geo.attributes.position.getX(i);
      const localY = geo.attributes.position.getY(i);
      let worldX = fixedCoord;
      let worldZ = centerAlong;

      if (axis === "x") {
        worldX = centerAlong + localX * (facing === 1 ? 1 : -1);
        worldZ = fixedCoord;
      } else {
        worldX = fixedCoord;
        worldZ = centerAlong + localX * (facing === 1 ? 1 : -1);
      }

      const alongWall = axis === "x" ? worldX : worldZ;
      uv.setXY(
        i,
        alongWall / TILE_W,
        (yBottom + (localY + height / 2)) / TILE_H,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [axis, facing, fixedCoord, centerAlong, width, height, yBottom]);

  const posX = axis === "x" ? centerAlong : fixedCoord + facing * OFFSET;
  const posZ = axis === "z" ? centerAlong : fixedCoord + facing * OFFSET;
  const rotY =
    axis === "x"
      ? facing === 1
        ? 0
        : Math.PI
      : facing === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  return (
    <mesh
      geometry={geometry}
      position={[posX, centerY, posZ]}
      rotation={[0, rotY, 0]}
      material={material}
      castShadow={false}
      receiveShadow={true}
    />
  );
}

// ========================================================
// 10. WOOD PLANK FLOOR + AGED PLASTER CEILING MATERIALS
// ========================================================

// ========================================================
// 10. FLOOR MATERIALS
// ========================================================
// First- and second-storey wood floors use the supplied Woodplank 39 PBR maps
// directly through ArchitecturalBox. Texture UVs remain ordinary box UVs, with
// light scuffing added in the material shader without altering the source appearance.
// The attic intentionally retains the existing Narrow Floorboards 1 maps.

// ========================================================
// 11. MAIN EXPORT: KEEPER HOUSE INTERIOR
// ========================================================
