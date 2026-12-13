"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Environment } from "@react-three/drei";
import { ST_ELMO_HDRI_CONFIG, InvestigatorFlashlight } from "./StElmoEnvironment";
import { KeeperAcoustics, KEEPER_CEILING_LEAKS } from "./KeeperWaterlogging";
import {
  PALETTE,
  useCappedTexture,
  MAIN_FLOOR_ALBEDO,
  MAIN_FLOOR_NORMAL,
  MAIN_FLOOR_ROUGHNESS,
  MAIN_FLOOR_AO,
  KITCHEN_FLOOR_ALBEDO,
  KITCHEN_FLOOR_NORMAL,
  KITCHEN_FLOOR_ARM,
  ATTIC_FLOOR_ALBEDO,
  ATTIC_FLOOR_NORMAL,
  ATTIC_FLOOR_ROUGHNESS,
  ATTIC_FLOOR_AO,
  CEILING_ALBEDO,
  CEILING_NORMAL,
  CEILING_ROUGHNESS,
  CEILING_AO,
} from "./keeper/KeeperHouseShared";
import {
  ArchitecturalBox,
  WallWithOpenings,
  DoubleDoorFrame,
  DoorAssembly,
  WindowAssembly,
  ParlorArchedWindowAssembly,
  VictorianBalustrade,
  UnderStairEnclosure,
  GrandStaircase,
  AtticAndBelvedereStorey,
  ParlorWallpaperFinish,
  KitchenAgedWallFinish,
} from "./keeper/KeeperHouseArchitecture";
import KeeperHouseKitchenZone, { KitchenDoorModel } from "./keeper/KeeperHouseKitchenZone";
import KeeperHouseParlorZone from "./keeper/KeeperHouseParlorZone";
import KeeperHouseUpstairsZone from "./keeper/KeeperHouseUpstairsZone";
import KeeperHouseAtmosphere from "./keeper/KeeperHouseAtmosphere";

function KeeperHouseInterior() {
  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_UPP = 3.80;
  const Y_CEIL = 6.90;

  const [mainFloorAlbedo, mainFloorNormal, mainFloorRoughness, mainFloorAO] = useCappedTexture(
    [MAIN_FLOOR_ALBEDO, MAIN_FLOOR_NORMAL, MAIN_FLOOR_ROUGHNESS, MAIN_FLOOR_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const [kitchenFloorAlbedo, kitchenFloorNormal, kitchenFloorArm] = useCappedTexture(
    [KITCHEN_FLOOR_ALBEDO, KITCHEN_FLOOR_NORMAL, KITCHEN_FLOOR_ARM],
    ([albedo, normal, arm]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      arm.channel = 0;
      for (const texture of [albedo, normal, arm]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const [atticFloorAlbedo, atticFloorNormal, atticFloorRoughness, atticFloorAO] = useCappedTexture(
    [ATTIC_FLOOR_ALBEDO, ATTIC_FLOOR_NORMAL, ATTIC_FLOOR_ROUGHNESS, ATTIC_FLOOR_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const mainFloorTextures = useMemo(() => ({
    albedo: mainFloorAlbedo,
    normal: mainFloorNormal,
    roughness: mainFloorRoughness,
    ao: mainFloorAO,
  }), [mainFloorAlbedo, mainFloorNormal, mainFloorRoughness, mainFloorAO]);

  const kitchenFloorTextures = useMemo(() => ({
    albedo: kitchenFloorAlbedo,
    normal: kitchenFloorNormal,
    roughness: kitchenFloorArm,
    ao: kitchenFloorArm,
  }), [kitchenFloorAlbedo, kitchenFloorNormal, kitchenFloorArm]);

  const atticFloorTextures = useMemo(() => ({
    albedo: atticFloorAlbedo,
    normal: atticFloorNormal,
    roughness: atticFloorRoughness,
    ao: atticFloorAO,
  }), [atticFloorAlbedo, atticFloorNormal, atticFloorRoughness, atticFloorAO]);

  const [ceilingAlbedo, ceilingNormal, ceilingRoughness, ceilingAO] = useCappedTexture(
    [CEILING_ALBEDO, CEILING_NORMAL, CEILING_ROUGHNESS, CEILING_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const ceilingTextures = useMemo(() => ({
    albedo: ceilingAlbedo,
    normal: ceilingNormal,
    roughness: ceilingRoughness,
    ao: ceilingAO,
  }), [ceilingAlbedo, ceilingNormal, ceilingRoughness, ceilingAO]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("st-elmo:scene-updated"));
  }, []);

  return (
    <group name="st-elmo-keeper-house-interior">
      {/* Established HDRI environment matching St. Elmo exterior sky and settings */}
      <Environment
        files={ST_ELMO_HDRI_CONFIG.file}
        background
        environmentIntensity={ST_ELMO_HDRI_CONFIG.environmentIntensity}
        backgroundIntensity={ST_ELMO_HDRI_CONFIG.backgroundIntensity}
      />

      {/* Spatial Zone A: Parlor & Living Room Furnishings */}
      <KeeperHouseParlorZone />

      {/* E-04: investigator's field notebook on the keeper's work table
          (ParlorTableAndChair at [-4.00, 0.60, -0.49]). Invisible hitbox
          only, matching the InvestigationTargets convention. Mounted
          here because the E-04 copy places the notebook on this table;
          the overview hitbox in InvestigationTargets.tsx is not mounted
          anywhere (Fresnel panel + trailhead exit are live elsewhere).
          Phase 6.1: E-04 needs a real physical target for the shipped
          examination lifecycle. */}
      <group
        name="target-case-01-field-observation"
        position={[-4.0, 0.6, -0.49]}
        userData={{ interactable: "case-01-field-observation" }}
      >
        <mesh position={[0, 0.75, 0]}>
          <boxGeometry args={[1.8, 1.5, 1.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Spatial Zone B: Atmospheric moisture, dust, debris and micro-geometry */}
      <KeeperHouseAtmosphere />

      {/* Environmental Acoustics, Waterlogged Foley & Visual Ceiling Drip Leaks */}
      <KeeperAcoustics leaks={KEEPER_CEILING_LEAKS} floorElevation={0.60} />

      <InvestigatorFlashlight />

      {/* ========================================================
          A. FLOOR SURFACES & SLABS
          ======================================================== */}
      {/* Ground Floor (Y = 0.60m) - Extended past doors to prevent any void falls */}
      {/* West Wing (Parlor): X in [-5.50, -0.75], Z in [-2.60, 5.60] */}
      <ArchitecturalBox
        position={[-3.125, 0.55, 1.50]}
        size={[4.75, 0.10, 8.20]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.45}
        isFloor={true}
      />
      {/* West Wing (Kitchen): X in [-5.50, -0.75], Z in [-7.20, -2.60] */}
      <ArchitecturalBox
        position={[-3.125, 0.55, -4.90]}
        size={[4.75, 0.10, 4.60]}
        color={PALETTE.floorKitchen}
        floorTextures={kitchenFloorTextures}
        roughness={0.88}
        isFloor={true}
        userDataExtra={{ useKeeperPOM: true, isKitchenStoneFloor: true }}
      />
      {/* East Wing (Hallway East, Dining, Scullery): X in [0.70, 4.60], Z in [-7.30, 3.40] */}
      <ArchitecturalBox
        position={[2.65, 0.55, -1.95]}
        size={[3.90, 0.10, 10.70]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Center Foyer Floor in front of stairs: X in [-0.75, 0.70], Z in [0.80, 3.40] */}
      <ArchitecturalBox
        position={[-0.025, 0.55, 2.10]}
        size={[1.45, 0.10, 2.60]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Center Scullery / Pantry Floor behind stairs: X in [-0.75, 0.70], Z in [-7.30, -4.06] */}
      <ArchitecturalBox
        position={[-0.025, 0.55, -5.68]}
        size={[1.45, 0.10, 3.24]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Visual Subfloor under stairs: X in [-0.75, 0.70], Z in [-4.06, 0.80] (non-floor so stair treads take collision) */}
      <ArchitecturalBox
        position={[-0.025, 0.55, -1.63]}
        size={[1.45, 0.10, 4.86]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={false}
        isCollider={false}
      />

      {/* Second Floor Slabs (Thickness = 0.12m, Y: 3.68 to 3.80m, top Y = 3.80m) */}
      {/* West Slab (Master Bedroom & NW Bedroom): X in [-5.50, -0.75], Z in [-7.10, 5.60] */}
      <ArchitecturalBox
        position={[-3.125, 3.74, -0.75]}
        size={[4.75, 0.12, 12.70]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper Bow Window Alcove Extension: X in [-4.80, -2.20], Z in [5.60, 6.30] */}
      <ArchitecturalBox
        position={[-3.50, 3.74, 5.95]}
        size={[2.60, 0.12, 0.70]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* East Slab (Upper Gallery East & NE Bedroom): X in [0.70, 4.60], Z in [-7.10, 3.15] */}
      <ArchitecturalBox
        position={[2.65, 3.74, -1.975]}
        size={[3.90, 0.12, 10.25]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper South Gallery Slab (overlooking stairs): X in [-0.75, 0.70], Z in [0.00, 3.15] */}
      <ArchitecturalBox
        position={[-0.025, 3.74, 1.575]}
        size={[1.45, 0.12, 3.15]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper North Landing Slab (behind stairwell): X in [-0.75, 0.70], Z in [-7.10, -4.06] */}
      <ArchitecturalBox
        position={[-0.025, 3.74, -5.58]}
        size={[1.45, 0.12, 3.04]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />

      {/* Spatial Zone C: Upstairs Bedrooms */}
      <KeeperHouseUpstairsZone />

      {/* Spatial Zone D: Kitchen Appliances & Fixtures */}
      <KeeperHouseKitchenZone />

      {/* ========================================================
          B. CEILING SLABS (SEPARATED TO ELIMINATE ALL Z-FIGHTING)
          ======================================================== */}
      {/* Ground Floor Ceilings / 2nd Floor Underside (Y: 3.64 to 3.68m) */}
      <ArchitecturalBox
        position={[-3.125, 3.66, -0.75]}
        size={[4.75, 0.04, 12.70]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[2.65, 3.66, -1.975]}
        size={[3.90, 0.04, 10.25]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[-0.025, 3.66, 1.575]}
        size={[1.45, 0.04, 3.15]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[-0.025, 3.66, -5.58]}
        size={[1.45, 0.04, 3.04]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />

      {/* Second Floor Upper Ceilings (Elevation Y: 6.90 to 6.94m) with Attic Hatch Opening at X in [0.75, 1.75], Z in [-5.25, -4.15] */}
      {/* West Wing ceiling (Master Bedroom & NW Bedroom) */}
      <ArchitecturalBox position={[-3.125, 6.92, -0.75]} size={[4.75, 0.04, 12.70]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Bow Alcove ceiling */}
      <ArchitecturalBox position={[-3.50, 6.92, 5.95]} size={[2.60, 0.04, 0.70]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* East Wing ceiling (East of attic hatch: X in [1.75, 4.60]) */}
      <ArchitecturalBox position={[3.175, 6.92, -1.975]} size={[2.85, 0.04, 10.25]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Central Hall & Gallery ceiling (South of attic hatch: Z in [-4.15, 3.15], X in [-0.75, 1.75]) */}
      <ArchitecturalBox position={[0.50, 6.92, -0.50]} size={[2.50, 0.04, 7.30]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Room behind stairs ceiling (North of attic hatch: Z in [-7.10, -5.25], X in [0.75, 1.75]) */}
      <ArchitecturalBox position={[1.25, 6.92, -6.175]} size={[1.00, 0.04, 1.85]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Room behind stairs ceiling (West of attic hatch: Z in [-7.10, -4.15], X in [-0.75, 0.75]) */}
      <ArchitecturalBox position={[0.00, 6.92, -5.625]} size={[1.50, 0.04, 2.95]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />

      {/* ========================================================
          C. GRAND STAIRCASE, BALUSTRADE & UNDER-STAIRS
          ======================================================== */}
      <GrandStaircase />
      <VictorianBalustrade />
      <UnderStairEnclosure />
      {/* Fireplaces are rendered within KeeperHouseParlorZone and KeeperHouseKitchenZone */}

      {/* Architectural Pilaster at the Stair/Dining Wall Junction (X = 0.70m, Z = -2.60m) */}
      <ArchitecturalBox
        position={[0.70, 2.125, -2.60]}
        size={[0.14, 3.05, 0.14]}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />

      {/* ========================================================
          D. GROUND FLOOR EXTERIOR WALLS & OPENINGS (Y: 0.60 to 3.65m)
          ======================================================== */}
      {/* 1. South Facade - West Wing (Parlor Bay Window: Z = 5.60m, X in [-5.50, -1.10]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-5.50}
        end={-1.10}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallParlor}
        openings={[
          {
            start: -4.70,
            end: -2.38,
            sillHeight: 0.80,
            openingHeight: 1.75,
          },
        ]}
      />
      <ParlorArchedWindowAssembly
        wallCoord={5.60}
        start={-4.70}
        end={-2.38}
        yBase={Y_GND}
        sillHeight={0.80}
        height={1.75}
        wallThickness={0.20}
        interiorNormal={-1}
      />

      {/* 2. Facade Return between Wings (X = -1.20m, Z in [3.05, 5.60]) - Meets flush with Front Wall & Parlor Wall */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-1.20}
        start={3.05}
        end={5.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallHall}
      />

      {/* 3. South Facade - East Wing (Entrance & Porch Window: Z = 3.15m, X in [-1.10, 3.15]) */}
      {/* Meets flush at inside corner X = -1.10, Z = 3.05 */}
      <WallWithOpenings
        axis="x"
        fixedCoord={3.15}
        start={-1.10}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallHall}
        openings={[
          {
            start: -0.55,
            end: 0.15,
            sillHeight: 0.90,
            openingHeight: 1.60,
          },
          {
            start: 0.38,
            end: 1.58,
            sillHeight: 0.0,
            openingHeight: 2.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={-0.55}
        end={0.15}
        yBase={Y_GND}
        sillHeight={0.90}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <DoorAssembly
        axis="x"
        wallCoord={3.15}
        start={0.38}
        end={1.58}
        yBase={Y_GND}
        height={2.70}
        wallThickness={0.20}
        style="exterior-front"
        interactableId="keeper-house-exit-door"
      />

      {/* 4. Front East Facade (Dining Room Windows: X = 3.15m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={3.15}
        start={-2.60}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallDining}
        openings={[
          {
            start: -2.06,
            end: -1.02,
            sillHeight: 1.00,
            openingHeight: 1.60,
          },
          {
            start: 0.40,
            end: 1.44,
            sillHeight: 1.00,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={3.15}
        start={-2.06}
        end={-1.02}
        yBase={Y_GND}
        sillHeight={1.00}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <WindowAssembly
        axis="z"
        wallCoord={3.15}
        start={0.40}
        end={1.44}
        yBase={Y_GND}
        sillHeight={1.00}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 5. East Facade Offset Return (Z = -2.60m, X in [3.15, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={3.15}
        end={4.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallDining}
      />

      {/* 6. Rear East Facade (Scullery East Wall: X = 4.60m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={4.60}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallKitchen}
      />

      {/* 7. North Facade - Rear Wing (Rear Exit Door & Scullery Centered Window: Z = -7.10m, X in [-5.50, 4.60]) */}
      {/* Scullery window centered in room (X in [0.70, 4.60], center = 2.65m) - NO LONGER IN CORNER */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-7.10}
        start={-5.50}
        end={4.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallKitchen}
        openings={[
          {
            start: -4.95,
            end: -3.83,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
          {
            start: 2.10,
            end: 3.20,
            sillHeight: 1.10,
            openingHeight: 1.50,
          },
        ]}
      />
      <DoorAssembly
        axis="x"
        wallCoord={-7.10}
        start={-4.95}
        end={-3.83}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.20}
        style="exterior-rear"
        interactableId="keeper-house-rear-exit-door"
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={2.10}
        end={3.20}
        yBase={Y_GND}
        sillHeight={1.10}
        height={1.50}
        wallThickness={0.20}
        panesX={2}
        panesY={2}
        interiorNormal={1}
      />

      {/* 8. West Exterior Facade (X = -5.50m, Z in [-7.10, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-5.50}
        start={-7.10}
        end={5.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallParlor}
      />

      {/* ========================================================
          E. GROUND FLOOR INTERIOR PARTITIONS (Y: 0.60 to 3.65m)
          ======================================================== */}
      {/* 1. Central Spine Wall (Hall / Parlor & Staircase: X = -0.82m, Z in [-2.60, 3.15]) */}
      {/* Placed at X = -0.82m so interior face is at X = -0.75m, giving 5cm clearance for stair balustrade! */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-2.60}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallHall}
        openings={[
          {
            start: 0.825,
            end: 2.675,
            sillHeight: 0.0,
            openingHeight: 2.88,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={0.825}
        end={2.675}
        yBase={Y_GND}
        height={2.88}
        wallThickness={0.14}
        style="cased-opening"
      />
      <DoubleDoorFrame
        axis="z"
        wallCoord={-0.82}
        start={0.725}
        end={2.775}
        yBase={Y_GND}
        height={3.00}
      />

      {/* 2. Kitchen / Stairwell Solid Partition Wall (X = -0.82m, Z in [-7.10, -2.60]) */}
      {/* FULL-HEIGHT SOLID WALL from floor (Y = 0.60) to ceiling (Y = 3.65), sealing the kitchen and stairs completely */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallKitchen}
      />

      {/* 3. Parlor / Kitchen Partition Wall (Z = -2.60m, X in [-5.50, -0.75]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={-5.50}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallParlor}
        openings={[
          {
            start: -3.80,
            end: -2.60,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <KitchenDoorModel
        start={-3.80}
        yBase={Y_GND}
        wallCoord={-2.60}
        width={1.20}
        height={2.46}
      />

      {/* 4. Hall / Scullery Partition Wall (Z = -2.60m, X in [0.70, 3.15]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={0.70}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallDining}
        openings={[
          {
            start: 1.10,
            end: 2.30,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="x"
        wallCoord={-2.60}
        start={1.10}
        end={2.30}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={-0.45}
      />

      {/* 5. Kitchen / Scullery Partition Wall (X = 0.70m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={0.70}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallKitchen}
        openings={[
          {
            start: -5.40,
            end: -4.20,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={0.70}
        start={-5.40}
        end={-4.20}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.4}
      />

      {/* Parlor Wallpaper Visual Finish (Applied to interior faces of all 4 parlor walls) */}
      <ParlorWallpaperFinish />

      {/* Supplied aged wall photograph applied only to the kitchen interior walls. */}
      <KitchenAgedWallFinish />

      {/* ========================================================
          F. GROUND FLOOR BASEBOARDS & CROWN MOLDINGS (ALL ROOMS)
          ======================================================== */}
      {/* 1. Great Parlor: no automatic baseboard/crown trim. */}

      {/* 2. Entrance Hall & Dining Room: no automatic baseboard/crown trim. */}

      {/* 3. Kitchen & Scullery Baseboards & Crown Molding */}

      {/* ========================================================
          G. SECOND FLOOR EXTERIOR WALLS & OPENINGS (Y: 3.80 to 6.90m)
          ======================================================== */}
      {/* 1. South Facade - Master Bedroom Projecting Bow Window (Z = 6.30m, X in [-4.80, -2.20]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={6.30}
        start={-4.80}
        end={-2.20}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: -4.40,
            end: -2.60,
            sillHeight: 1.10,
            openingHeight: 1.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={6.30}
        start={-4.40}
        end={-2.60}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.70}
        wallThickness={0.20}
        panesX={3}
        panesY={3}
        interiorNormal={-1}
      />
      {/* Bow Window Return Side Walls */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-4.80}
        start={5.60}
        end={6.30}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="z"
        fixedCoord={-2.20}
        start={5.60}
        end={6.30}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-5.50}
        end={-4.80}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-2.20}
        end={-1.10}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />

      {/* 2. Facade Return between Wings (X = -1.20m, Z in [3.05, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-1.20}
        start={3.05}
        end={5.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
      />

      {/* 3. South Facade - Upper Gallery Grand Windows (Z = 3.15m, X in [-1.10, 3.15]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={3.15}
        start={-1.10}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
        openings={[
          {
            start: -0.55,
            end: 0.61,
            sillHeight: 1.20,
            openingHeight: 1.70,
          },
          {
            start: 1.31,
            end: 2.47,
            sillHeight: 1.20,
            openingHeight: 1.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={-0.55}
        end={0.61}
        yBase={Y_UPP}
        sillHeight={1.20}
        height={1.70}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={1.31}
        end={2.47}
        yBase={Y_UPP}
        sillHeight={1.20}
        height={1.70}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 4. East Facade Upper Floor (X = 3.15m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={3.15}
        start={-2.60}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
      />

      {/* 5. East Facade Return (Z = -2.60m, X in [3.15, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={3.15}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNEBeds}
      />

      {/* 6. Rear East Facade Upper Floor (NE Bedroom Window: X = 4.60m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={4.60}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNEBeds}
        openings={[
          {
            start: -4.55,
            end: -3.45,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={4.60}
        start={-4.55}
        end={-3.45}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 7. North Facade Upper Windows (Z = -7.10m, X in [-5.50, 4.60]) */}
      {/* NE Bedroom Window centered at X = 3.40m (NO LONGER IN CORNER) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-7.10}
        start={-5.50}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNWBeds}
        openings={[
          {
            start: -3.00,
            end: -1.98,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
          {
            start: 0.38,
            end: 1.40,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
          {
            start: 2.85,
            end: 3.95,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={-3.00}
        end={-1.98}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={0.38}
        end={1.40}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={2.85}
        end={3.95}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />

      {/* 8. West Exterior Facade Upper Floor (X = -5.50m, Z in [-7.10, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-5.50}
        start={-7.10}
        end={5.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: -6.37,
            end: -5.37,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={-5.50}
        start={-6.37}
        end={-5.37}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />

      {/* ========================================================
          H. SECOND FLOOR INTERIOR PARTITIONS (Y: 3.80 to 6.90m)
          ======================================================== */}
      {/* 1. Spine Wall: Master Bedroom / Upper Gallery (X = -0.82m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-2.60}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: 0.90,
            end: 2.10,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={0.90}
        end={2.10}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.4}
      />

      {/* 2. Master Bedroom / NW Bedroom Partition Wall (Z = -2.60m, X in [-5.50, -0.75]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={-5.50}
        end={-0.75}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallMasterBed}
      />

      {/* 3. Landing / NW Bedroom Partition Wall (X = -0.82m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNWBeds}
        openings={[
          {
            start: -6.20,
            end: -4.80,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={-6.20}
        end={-4.80}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={-0.45}
      />

      {/* 4. Landing / NE Bedroom Partition Wall (X = 2.20m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={2.20}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNEBeds}
        openings={[
          {
            start: -5.70,
            end: -4.30,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={2.20}
        start={-5.70}
        end={-4.30}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.45}
      />

      {/* 5. NE Bedroom / East Wing Partition Wall (Z = -2.60m, X in [2.20, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={2.20}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNEBeds}
      />

      {/* ========================================================
          I. SECOND FLOOR BASEBOARDS & CROWN MOLDINGS (ALL ROOMS)
          ======================================================== */}
      {/* Upper Floor Baseboards */}

      {/* Upper Floor Crown Moldings along Ceiling (Y = 6.78 to 6.90m) */}

      {/* ========================================================
          J. THIRD STOREY & CENTRAL BELVEDERE (ATTIC ROOMS & ACCESS)
          ======================================================== */}
      <AtticAndBelvedereStorey floorTextures={atticFloorTextures} />
    </group>
  );
}

export default KeeperHouseInterior;
