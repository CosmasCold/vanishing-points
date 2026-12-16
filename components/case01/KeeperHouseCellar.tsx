"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  applyFloorWaterloggingShader,
  applyWallOrganicDecayShader,
  KeeperAcoustics,
  CELLAR_CEILING_LEAKS,
} from "./KeeperWaterlogging";

interface CellarBoxProps {
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
  roughness?: number;
  metalness?: number;
  isFloor?: boolean;
  isCollider?: boolean;
  stairStep?: boolean;
  visible?: boolean;
  userDataExtra?: Record<string, unknown>;
}

function CellarBox({
  position,
  size,
  rotation = [0, 0, 0],
  color = "#4a453f",
  roughness = 0.88,
  metalness = 0.05,
  isFloor = false,
  isCollider = true,
  stairStep = false,
  visible = true,
  userDataExtra,
}: CellarBoxProps) {
  const halfX = size[0] / 2;
  const halfY = size[1] / 2;
  const halfZ = size[2] / 2;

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
      data.stElmoCollision = true;
      data.stElmoCollider = true;
      data.stElmoColliderShape = "box";
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
    }
    return data;
  }, [isFloor, isCollider, stairStep, halfX, halfY, halfZ, userDataExtra]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      side: THREE.FrontSide,
    });
    if (isFloor) {
      applyFloorWaterloggingShader(mat, { floorElevation: -1.80, isCellar: true, isConcrete: true });
    } else if (isCollider) {
      applyWallOrganicDecayShader(mat, { floorElevation: -1.80, isStone: true });
    } else {
      applyWallOrganicDecayShader(mat, { floorElevation: -1.80, isWoodTimber: true });
    }
    return mat;
  }, [color, roughness, metalness, isFloor, isCollider]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <mesh position={position} rotation={rotation} userData={userData} visible={visible} material={material}>
      <boxGeometry args={size} />
    </mesh>
  );
}

// Architectural Dimensions
// Floor elevation: Y = -1.80m
// Ceiling underside: Y = 0.60m (clear height = 2.40m)
// Room bounds: X in [-4.50, 3.50], Z in [-7.20, 0.00]
const Y_FLOOR = -1.80;
const Y_CEILING = 0.60;
const CELLAR_HEIGHT = Y_CEILING - Y_FLOOR; // 2.40m
const WALL_THICKNESS = 0.35;

export default function KeeperHouseCellar() {
  // 6 clean, simple wooden steps rising from cellar floor (Y = -1.80m) to landing threshold (Y = -0.40m)
  // Step run: Z in [-4.40, -6.32], width = 1.44m, centered at X = -1.084m
  const stairSteps = useMemo(() => {
    const count = 6;
    const startY = Y_FLOOR;
    const endY = -0.40;
    const totalRise = endY - startY; // 1.40m
    const riser = totalRise / count; // ~0.233m
    const startZ = -4.40;
    const endZ = -6.32;
    const totalRun = endZ - startZ; // -1.92m
    const treadDepth = Math.abs(totalRun / count); // 0.32m

    const steps = [];
    for (let i = 0; i < count; i++) {
      const stepY = startY + (i + 0.5) * riser;
      const stepZ = startZ + (i + 0.5) * (totalRun / count);
      steps.push({
        y: stepY,
        z: stepZ,
        riser,
        treadDepth: treadDepth + 0.04, // slight overlap for solid appearance
      });
    }
    return steps;
  }, []);

  return (
    <group name="st-elmo-keeper-house-cellar">
      {/* Environmental Acoustics, Waterlogged Foley & Visual Ceiling Drip Leaks */}
      <KeeperAcoustics leaks={CELLAR_CEILING_LEAKS} floorElevation={Y_FLOOR} />

      {/* ========================================================
          1. CELLAR AMBIENT & POINT LIGHTING
          ======================================================== */}
      <ambientLight color="#182230" intensity={0.45} />
      <directionalLight position={[0, 5, -5]} color="#ffeedd" intensity={0.15} />

      {/* Primary Kerosene Hanging Lantern in Center */}
      <group position={[-0.50, Y_CEILING - 0.55, -3.60]}>
        <pointLight
          color="#ff9d42"
          intensity={3.5}
          distance={11}
          decay={2}
          castShadow={true}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0001}
        />
        {/* Brass Lantern Body */}
        <CellarBox position={[0, 0, 0]} size={[0.18, 0.32, 0.18]} color="#7c633a" metalness={0.7} roughness={0.35} isCollider={false} />
        {/* Hanging wire */}
        <CellarBox position={[0, 0.25, 0]} size={[0.02, 0.22, 0.02]} color="#222" isCollider={false} />
      </group>

      {/* Entrance Chute Lantern */}
      <group position={[-1.084, 0.50, -5.80]}>
        <pointLight color="#ffaa55" intensity={2.6} distance={8} decay={2} castShadow={false} />
        <CellarBox position={[0, 0, 0]} size={[0.14, 0.26, 0.14]} color="#6b5532" metalness={0.6} roughness={0.4} isCollider={false} />
      </group>

      {/* Workshop Bay Wall Sconce */}
      <group position={[2.80, Y_FLOOR + 1.65, -5.50]}>
        <pointLight color="#ff8e32" intensity={2.2} distance={7} decay={2} castShadow={false} />
      </group>

      {/* ========================================================
          2. MAIN CELLAR FLOOR (Continuous Flagstone Slab)
          ======================================================== */}
      {/* Main Room Floor: X in [-4.50, 3.50], Z in [-7.20, 0.00] */}
      <CellarBox
        position={[-0.50, Y_FLOOR - 0.10, -3.60]}
        size={[8.00 + WALL_THICKNESS * 2, 0.20, 7.20 + WALL_THICKNESS * 2]}
        color="#2c2a27"
        roughness={0.92}
        metalness={0.06}
        isFloor={true}
      />

      {/* ========================================================
          3. CEILING & HEAVY TIMBER BEAMS
          ======================================================== */}
      {/* Plaster / Subfloor Underside (Y = 0.60m) */}
      {/* South ceiling section: Z in [-4.20, 0.00] */}
      <CellarBox
        position={[-0.50, Y_CEILING + 0.06, -2.10]}
        size={[8.00 + WALL_THICKNESS * 2, 0.12, 4.20 + WALL_THICKNESS]}
        color="#221e1a"
        roughness={0.95}
        isCollider={false}
      />
      {/* North-East ceiling section (East of stairwell): X in [-0.26, 3.50], Z in [-7.20, -4.20] */}
      <CellarBox
        position={[1.62 + WALL_THICKNESS / 2, Y_CEILING + 0.06, -5.70]}
        size={[3.76 + WALL_THICKNESS, 0.12, 3.00 + WALL_THICKNESS]}
        color="#221e1a"
        roughness={0.95}
        isCollider={false}
      />
      {/* North-West ceiling section (West of stairwell): X in [-4.50, -1.90], Z in [-7.20, -4.20] */}
      <CellarBox
        position={[-3.20 - WALL_THICKNESS / 2, Y_CEILING + 0.06, -5.70]}
        size={[2.60 + WALL_THICKNESS, 0.12, 3.00 + WALL_THICKNESS]}
        color="#221e1a"
        roughness={0.95}
        isCollider={false}
      />


      {/* Master Center Timber Girder (running North-South at X = -0.50m from Z = 0.00 to -4.20m) */}
      <CellarBox
        position={[-0.50, Y_CEILING - 0.12, -2.10]}
        size={[0.26, 0.24, 4.20]}
        color="#322417"
        roughness={0.8}
        isCollider={false}
      />

      {/* Heavy Structural Stairwell Trimmer & Header Joists */}
      {/* South Header Beam at Z = -4.20m */}
      <CellarBox
        position={[-1.08, Y_CEILING - 0.08, -4.20]}
        size={[1.64, 0.16, 0.16]}
        color="#322417"
        roughness={0.8}
        isCollider={false}
      />
      {/* West Trimmer Beam at X = -1.90m */}
      <CellarBox
        position={[-1.90, Y_CEILING - 0.08, -5.70]}
        size={[0.16, 0.16, 3.00]}
        color="#322417"
        roughness={0.8}
        isCollider={false}
      />
      {/* East Trimmer Beam at X = -0.26m */}
      <CellarBox
        position={[-0.26, Y_CEILING - 0.08, -5.70]}
        size={[0.16, 0.16, 3.00]}
        color="#322417"
        roughness={0.8}
        isCollider={false}
      />

      {/* Structural Timber Joists (Full Width in South half of Cellar) */}
      {[-0.60, -1.60, -2.60, -3.60].map((zCoord) => (
        <CellarBox
          key={`joist-south-${zCoord}`}
          position={[-0.50, Y_CEILING - 0.08, zCoord]}
          size={[8.00, 0.16, 0.16]}
          color="#38291b"
          roughness={0.8}
          isCollider={false}
        />
      ))}

      {/* Structural Timber Joists (Split around Stairwell Opening in North half) */}
      {[-4.60, -5.60, -6.60].map((zCoord) => (
        <group key={`joist-split-${zCoord}`}>
          {/* West of stairwell */}
          <CellarBox
            position={[-3.20, Y_CEILING - 0.08, zCoord]}
            size={[2.60, 0.16, 0.16]}
            color="#38291b"
            roughness={0.8}
            isCollider={false}
          />
          {/* East of stairwell */}
          <CellarBox
            position={[1.62, Y_CEILING - 0.08, zCoord]}
            size={[3.76, 0.16, 0.16]}
            color="#38291b"
            roughness={0.8}
            isCollider={false}
          />
        </group>
      ))}

      {/* Structural Heavy Wooden Support Posts under central girder */}
      <CellarBox
        position={[-0.50, Y_FLOOR + CELLAR_HEIGHT / 2 - 0.12, -1.80]}
        size={[0.22, CELLAR_HEIGHT - 0.24, 0.22]}
        color="#3a2a1d"
        roughness={0.78}
        isCollider={true}
      />
      <CellarBox
        position={[-0.50, Y_FLOOR + CELLAR_HEIGHT / 2 - 0.12, -3.80]}
        size={[0.22, CELLAR_HEIGHT - 0.24, 0.22]}
        color="#3a2a1d"
        roughness={0.78}
        isCollider={true}
      />

      {/* Stone Footing Pedestals under posts */}
      <CellarBox position={[-0.50, Y_FLOOR + 0.08, -1.80]} size={[0.34, 0.16, 0.34]} color="#44413c" roughness={0.9} isCollider={true} />
      <CellarBox position={[-0.50, Y_FLOOR + 0.08, -3.80]} size={[0.34, 0.16, 0.34]} color="#44413c" roughness={0.9} isCollider={true} />

      {/* ========================================================
          4. EXTERNAL FOUNDATION WALLS (Coastal Fieldstone/Basalt)
          ======================================================== */}
      {/* South Foundation Wall (Z = 0.00m) */}
      <CellarBox
        position={[-0.50, Y_FLOOR + CELLAR_HEIGHT / 2, 0.00 + WALL_THICKNESS / 2]}
        size={[8.00 + WALL_THICKNESS * 2, CELLAR_HEIGHT + 0.20, WALL_THICKNESS]}
        color="#3f3b36"
        isCollider={true}
      />

      {/* West Foundation Wall (X = -4.50m) */}
      <CellarBox
        position={[-4.50 - WALL_THICKNESS / 2, Y_FLOOR + CELLAR_HEIGHT / 2, -3.60]}
        size={[WALL_THICKNESS, CELLAR_HEIGHT + 0.20, 7.20 + WALL_THICKNESS * 2]}
        color="#433e38"
        isCollider={true}
      />

      {/* East Foundation Wall (X = 3.50m) */}
      <CellarBox
        position={[3.50 + WALL_THICKNESS / 2, Y_FLOOR + CELLAR_HEIGHT / 2, -3.60]}
        size={[WALL_THICKNESS, CELLAR_HEIGHT + 0.20, 7.20 + WALL_THICKNESS * 2]}
        color="#413c37"
        isCollider={true}
      />

      {/* North Foundation Wall (Z = -7.20m) with bulkhead cutout */}
      {/* East of Bulkhead: X in [-0.26, 3.50] (width = 3.76m, center = 1.62m) */}
      <CellarBox
        position={[1.62, Y_FLOOR + CELLAR_HEIGHT / 2, -7.20 - WALL_THICKNESS / 2]}
        size={[3.76, CELLAR_HEIGHT + 0.20, WALL_THICKNESS]}
        color="#3d3934"
        isCollider={true}
      />
      {/* West of Bulkhead: X in [-4.50, -1.90] (width = 2.60m, center = -3.20m) */}
      <CellarBox
        position={[-3.20, Y_FLOOR + CELLAR_HEIGHT / 2, -7.20 - WALL_THICKNESS / 2]}
        size={[2.60, CELLAR_HEIGHT + 0.20, WALL_THICKNESS]}
        color="#3d3934"
        isCollider={true}
      />
      {/* Raised Header above Bulkhead Chute opening: X in [-1.90, -0.26], Y = 1.80m */}
      <CellarBox
        position={[-1.084, 1.80, -7.20 - WALL_THICKNESS / 2]}
        size={[1.64, 0.24, WALL_THICKNESS]}
        color="#322417"
        isCollider={false}
      />

      {/* ========================================================
          5. CENTRAL BRICK CHIMNEY FOUNDATION PIER
          ======================================================== */}
      {/* Heavy solid red-brown brick chimney breast base (supports fireplaces above) */}
      <CellarBox
        position={[1.80, Y_FLOOR + CELLAR_HEIGHT / 2, -2.40]}
        size={[1.40, CELLAR_HEIGHT, 1.80]}
        color="#563022"
        roughness={0.92}
        metalness={0.04}
        isCollider={true}
      />
      {/* Stone footing corbel ring */}
      <CellarBox
        position={[1.80, Y_FLOOR + 0.10, -2.40]}
        size={[1.56, 0.20, 1.96]}
        color="#3a3733"
        roughness={0.94}
        isCollider={true}
      />

      {/* ========================================================
          6. BULKHEAD ACCESS STAIRWAY & CLOSED INTERIOR EXIT DOORS
          ======================================================== */}
      {/* North Bulkhead End Wall (Z = -8.60m): Patches the opening behind stairs so player cannot fall into oblivion */}
      <CellarBox
        position={[-1.084, 0.50, -8.60 - WALL_THICKNESS / 2]}
        size={[2.40, 4.60, WALL_THICKNESS]}
        color="#38342f"
        roughness={0.92}
        isCollider={true}
      />

      {/* West Bulkhead Chute Side Masonry Wall (X = -1.90m) spanning Z from -4.20 to -8.60 */}
      <CellarBox
        position={[-1.90 - WALL_THICKNESS / 2, 0.50, -6.40]}
        size={[WALL_THICKNESS, 4.60, 4.40 + WALL_THICKNESS]}
        color="#3a3631"
        roughness={0.92}
        isCollider={true}
      />

      {/* East Bulkhead Chute Side Masonry Wall (X = -0.26m) spanning Z from -4.20 to -8.60 */}
      <CellarBox
        position={[-0.26 + WALL_THICKNESS / 2, 0.50, -6.40]}
        size={[WALL_THICKNESS, 4.60, 4.40 + WALL_THICKNESS]}
        color="#3a3631"
        roughness={0.92}
        isCollider={true}
      />

      {/* Solid Chute Foundation Subfloor beneath stairs and landing */}
      <CellarBox
        position={[-1.084, Y_FLOOR - 0.10, -6.40]}
        size={[1.80, 0.20, 4.40]}
        color="#2c2a27"
        roughness={0.95}
        isFloor={true}
      />

      {/* Simple, Solid Wooden Cellar Steps (6 clean timber steps) */}
      {stairSteps.map((step, idx) => (
        <group key={`cellar-step-group-${idx}`}>
          {/* Plank Tread */}
          <CellarBox
            position={[-1.084, step.y + step.riser / 2 - 0.02, step.z]}
            size={[1.44, 0.05, step.treadDepth]}
            color="#3a2818"
            roughness={0.8}
            isFloor={true}
            stairStep={true}
          />
          {/* Solid Wooden Riser Board */}
          <CellarBox
            position={[-1.084, step.y, step.z + step.treadDepth / 2 - 0.02]}
            size={[1.44, step.riser, 0.04]}
            color="#302012"
            roughness={0.85}
            isCollider={true}
          />
        </group>
      ))}

      {/* Solid Top Landing Platform (Z in [-6.32, -7.00] at Y = -0.40m) */}
      <CellarBox
        position={[-1.084, -0.475, -6.66]}
        size={[1.44, 0.15, 0.68]}
        color="#3a2818"
        roughness={0.82}
        isFloor={true}
        stairStep={true}
      />

      {/* Solid Forward Barrier / Door Stop at North end of landing (stops player walking into doors) */}
      <CellarBox
        position={[-1.084, 0.60, -7.02]}
        size={[1.60, 2.20, 0.16]}
        color="#28190e"
        roughness={0.9}
        isCollider={true}
      />

      {/* Enclosed Wooden Side Stringers along Stair Run */}
      <CellarBox
        position={[-1.76, -1.15, -5.36]}
        size={[0.08, 0.35, 2.40]}
        rotation={[0.63, 0, 0]}
        color="#342316"
        roughness={0.8}
        isCollider={true}
      />
      <CellarBox
        position={[-0.41, -1.15, -5.36]}
        size={[0.08, 0.35, 2.40]}
        rotation={[0.63, 0, 0]}
        color="#342316"
        roughness={0.8}
        isCollider={true}
      />

      {/* Under-stair Solid Skirt / Foundation Enclosure */}
      <CellarBox
        position={[-1.084, Y_FLOOR + 0.35, -5.50]}
        size={[1.44, 0.70, 2.20]}
        color="#281c12"
        roughness={0.9}
        isCollider={true}
      />

      {/* Simple Sturdy Handrail along West wall */}
      <CellarBox
        position={[-1.76, -0.30, -5.36]}
        size={[0.06, 0.08, 2.40]}
        rotation={[0.63, 0, 0]}
        color="#2b1a10"
        roughness={0.7}
        isCollider={false}
      />
      {/* Handrail mounting brackets */}
      <CellarBox position={[-1.83, -0.85, -4.50]} size={[0.08, 0.04, 0.04]} color="#1a1a1a" metalness={0.8} isCollider={false} />
      <CellarBox position={[-1.83, -0.30, -5.36]} size={[0.08, 0.04, 0.04]} color="#1a1a1a" metalness={0.8} isCollider={false} />
      <CellarBox position={[-1.83, 0.25, -6.20]} size={[0.08, 0.04, 0.04]} color="#1a1a1a" metalness={0.8} isCollider={false} />

      {/* Stairwell Enclosed Upper Ceiling & Headroom Box (Watertight seal over stairwell opening) */}
      {/* Horizontal Roof at Y = 1.95m (Z from -4.20 to -6.85m) */}
      <CellarBox
        position={[-1.084, 1.95, -5.525]}
        size={[1.80, 0.15, 2.70]}
        color="#221e1a"
        roughness={0.95}
        isCollider={false}
      />
      {/* South Vertical Header Wall (drops from Y = 1.95 down to main ceiling Y = 0.60 at Z = -4.20m) */}
      <CellarBox
        position={[-1.084, 1.275, -4.20]}
        size={[1.80, 1.35, 0.15]}
        color="#221e1a"
        roughness={0.95}
        isCollider={false}
      />
      {/* Top Door Header Beam (seals from stair ceiling Y = 1.95 down to door top Y = 1.65 at Z = -6.85m) */}
      <CellarBox
        position={[-1.084, 1.80, -6.85]}
        size={[1.80, 0.32, 0.20]}
        color="#281c12"
        roughness={0.85}
        isCollider={false}
      />
      {/* West Upper Cheek Board (encloses between main ceiling Y = 0.60 and stair ceiling Y = 1.95) */}
      <CellarBox
        position={[-1.90, 1.275, -5.525]}
        size={[0.12, 1.35, 2.70]}
        color="#25201c"
        roughness={0.95}
        isCollider={false}
      />
      {/* East Upper Cheek Board */}
      <CellarBox
        position={[-0.26, 1.275, -5.525]}
        size={[0.12, 1.35, 2.70]}
        color="#25201c"
        roughness={0.95}
        isCollider={false}
      />

      {/* ========================================================
          CLOSED BULKHEAD CELLAR DOORS (OVERHEAD AT TOP OF STAIRS)
          ======================================================== */}
      {/* Slanted bulkhead frame and closed double doors sealing the top of the chute */}
      <group
        name="cellar-exit-door-interactable"
        position={[-1.084, 1.25, -7.725]}
        userData={{ interactable: "cellar-exit-door" }}
      >
        {/* Left closed door leaf (weathered dark oak planks) */}
        <CellarBox
          position={[-0.39, 0.00, 0.00]}
          size={[0.76, 0.06, 1.92]}
          rotation={[-0.457, 0, 0]}
          color="#382618"
          roughness={0.8}
          isCollider={true}
          userDataExtra={{ interactable: "cellar-exit-door" }}
        />
        {/* Right closed door leaf */}
        <CellarBox
          position={[0.39, 0.00, 0.00]}
          size={[0.76, 0.06, 1.92]}
          rotation={[-0.457, 0, 0]}
          color="#382618"
          roughness={0.8}
          isCollider={true}
          userDataExtra={{ interactable: "cellar-exit-door" }}
        />
        {/* Center weather batten seam */}
        <CellarBox
          position={[0.00, 0.035, 0.00]}
          size={[0.08, 0.03, 1.92]}
          rotation={[-0.457, 0, 0]}
          color="#2a1b10"
          roughness={0.85}
          isCollider={false}
        />
        {/* Heavy Wooden Locking Drop-Bar across the inside of the doors */}
        <CellarBox
          position={[0.00, -0.06, 0.00]}
          size={[1.38, 0.10, 0.08]}
          rotation={[-0.457, 0, 0]}
          color="#28190e"
          roughness={0.75}
          isCollider={false}
          userDataExtra={{ interactable: "cellar-exit-door" }}
        />
        {/* Heavy forged iron brackets holding the locking bar */}
        <CellarBox
          position={[-0.52, -0.06, 0.00]}
          size={[0.08, 0.14, 0.12]}
          rotation={[-0.457, 0, 0]}
          color="#181818"
          metalness={0.85}
          roughness={0.35}
          isCollider={false}
        />
        <CellarBox
          position={[0.52, -0.06, 0.00]}
          size={[0.08, 0.14, 0.12]}
          rotation={[-0.457, 0, 0]}
          color="#181818"
          metalness={0.85}
          roughness={0.35}
          isCollider={false}
        />
        {/* Iron pull ring latches */}
        <CellarBox
          position={[-0.18, -0.05, -0.25]}
          size={[0.06, 0.08, 0.10]}
          rotation={[-0.457, 0, 0]}
          color="#181818"
          metalness={0.85}
          roughness={0.35}
          isCollider={false}
        />
        <CellarBox
          position={[0.18, -0.05, -0.25]}
          size={[0.06, 0.08, 0.10]}
          rotation={[-0.457, 0, 0]}
          color="#181818"
          metalness={0.85}
          roughness={0.35}
          isCollider={false}
        />

        {/* Dedicated Interaction Raycast Hitbox covering landing & door */}
        <mesh position={[0, -0.10, 0.60]} userData={{ interactable: "cellar-exit-door" }}>
          <boxGeometry args={[1.80, 2.00, 2.00]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ========================================================
          7. HISTORIC CELLAR CONTENTS & ENVIRONMENTAL STORYTELLING
          ======================================================== */}
      {/* --- A. ROOT CELLAR / PANTRY STORAGE (South-West) --- */}
      {/* Wall Shelf Unit 1 along West Wall: X = -4.20, Z in [-3.50, -1.00] */}
      <group position={[-4.25, Y_FLOOR + 1.10, -2.25]}>
        {/* Vertical Uprights */}
        <CellarBox position={[0, 0, -1.15]} size={[0.32, 2.00, 0.05]} color="#38291b" isCollider={true} />
        <CellarBox position={[0, 0, 1.15]} size={[0.32, 2.00, 0.05]} color="#38291b" isCollider={true} />
        {/* 4 Shelves */}
        {[-0.80, -0.25, 0.30, 0.85].map((yOff) => (
          <CellarBox key={`shelf-a-${yOff}`} position={[0, yOff, 0]} size={[0.36, 0.04, 2.35]} color="#3e2e20" roughness={0.7} isCollider={false} />
        ))}
        {/* Jars & Preserves on Shelves */}
        {[-0.70, -0.30, 0.10, 0.50, 0.80].map((zOff, i) => (
          <CellarBox key={`jar-1-${i}`} position={[0, 0.30 + 0.10, zOff]} size={[0.12, 0.16, 0.12]} color={i % 2 === 0 ? "#7b5534" : "#4a6855"} roughness={0.3} metalness={0.1} isCollider={false} />
        ))}
        {[-0.50, -0.10, 0.30, 0.70].map((zOff, i) => (
          <CellarBox key={`jar-2-${i}`} position={[0, -0.25 + 0.11, zOff]} size={[0.14, 0.18, 0.14]} color={i % 2 === 0 ? "#885038" : "#8a7548"} roughness={0.35} metalness={0.1} isCollider={false} />
        ))}
      </group>

      {/* Storage Oak Barrels in Corner (X = -3.80, Z = -0.60) */}
      <CellarBox position={[-3.80, Y_FLOOR + 0.45, -0.60]} size={[0.65, 0.90, 0.65]} color="#463524" roughness={0.8} isCollider={true} />
      <CellarBox position={[-3.10, Y_FLOOR + 0.45, -0.60]} size={[0.62, 0.86, 0.62]} color="#423222" roughness={0.8} isCollider={true} />
      <CellarBox position={[-3.45, Y_FLOOR + 1.25, -0.60]} size={[0.58, 0.80, 0.58]} color="#483726" roughness={0.8} isCollider={true} />

      {/* Root Vegetable Storage Crates */}
      <CellarBox position={[-4.00, Y_FLOOR + 0.22, -4.50]} size={[0.65, 0.44, 0.85]} color="#503e2c" roughness={0.85} isCollider={true} />
      <CellarBox position={[-4.00, Y_FLOOR + 0.64, -4.50]} size={[0.65, 0.40, 0.80]} color="#483727" roughness={0.85} isCollider={true} />
      <CellarBox position={[-3.30, Y_FLOOR + 0.22, -4.60]} size={[0.60, 0.44, 0.65]} color="#52402e" roughness={0.85} isCollider={true} />

      {/* --- B. FIREWOOD & COAL BUNKER (South-East) --- */}
      {/* Low Timber Retaining Planks for Wood Bunker: X in [0.50, 3.20] at Z = -0.80m */}
      <CellarBox position={[1.85, Y_FLOOR + 0.35, -0.90]} size={[2.70, 0.70, 0.08]} color="#42301f" roughness={0.8} isCollider={true} />
      <CellarBox position={[0.50, Y_FLOOR + 0.35, -0.45]} size={[0.08, 0.70, 0.90]} color="#42301f" roughness={0.8} isCollider={true} />

      {/* Stacked Cordwood / Split Logs inside bunker */}
      <CellarBox position={[1.85, Y_FLOOR + 0.30, -0.45]} size={[2.50, 0.55, 0.75]} color="#382516" roughness={0.95} isCollider={true} />
      <CellarBox position={[1.85, Y_FLOOR + 0.65, -0.45]} size={[2.20, 0.40, 0.65]} color="#3c2919" roughness={0.95} isCollider={true} />

      {/* Cast Iron Coal Scuttle / Bucket */}
      <CellarBox position={[0.20, Y_FLOOR + 0.20, -1.20]} size={[0.32, 0.38, 0.32]} color="#1c1c1c" metalness={0.75} roughness={0.5} isCollider={true} />

      {/* --- C. WORKBENCH & LIGHTHOUSE UTILITY STORAGE (North-East) --- */}
      {/* Heavy Timber Carpenter's Workbench against North Wall: X in [1.50, 3.30] at Z = -6.65m */}
      <group position={[2.40, Y_FLOOR + 0.45, -6.65]}>
        {/* Thick Worktop */}
        <CellarBox position={[0, 0.40, 0]} size={[1.80, 0.10, 0.75]} color="#483626" roughness={0.7} isCollider={true} isFloor={true} />
        {/* 4 Heavy Legs */}
        <CellarBox position={[-0.80, -0.05, -0.28]} size={[0.12, 0.80, 0.12]} color="#38291b" isCollider={false} />
        <CellarBox position={[0.80, -0.05, -0.28]} size={[0.12, 0.80, 0.12]} color="#38291b" isCollider={false} />
        <CellarBox position={[-0.80, -0.05, 0.28]} size={[0.12, 0.80, 0.12]} color="#38291b" isCollider={false} />
        <CellarBox position={[0.80, -0.05, 0.28]} size={[0.12, 0.80, 0.12]} color="#38291b" isCollider={false} />
        {/* Lower Stretcher Shelf */}
        <CellarBox position={[0, -0.25, 0]} size={[1.56, 0.04, 0.55]} color="#3e2e20" isCollider={false} />
        {/* Tools on Bench: Cast Iron Vise, Wooden Tool Box */}
        <CellarBox position={[-0.75, 0.52, 0.28]} size={[0.18, 0.18, 0.18]} color="#222" metalness={0.8} roughness={0.4} isCollider={false} />
        <CellarBox position={[0.30, 0.52, -0.10]} size={[0.48, 0.14, 0.24]} color="#5a422d" isCollider={false} />
        {/* Oil Can / Lubricant Container */}
        <CellarBox position={[0.70, 0.52, 0.15]} size={[0.12, 0.20, 0.12]} color="#7c603a" metalness={0.7} roughness={0.3} isCollider={false} />
      </group>

      {/* Wall Shelf Unit 2 above Workbench on East Wall */}
      <group position={[3.35, Y_FLOOR + 1.40, -4.50]}>
        <CellarBox position={[0, 0, 0]} size={[0.28, 0.04, 1.80]} color="#423020" isCollider={false} />
        <CellarBox position={[0, 0.45, 0]} size={[0.28, 0.04, 1.80]} color="#423020" isCollider={false} />
        {/* Spare Lantern Chimneys & Bottles */}
        <CellarBox position={[0, 0.12, -0.50]} size={[0.10, 0.20, 0.10]} color="#c2d5db" metalness={0.1} roughness={0.1} isCollider={false} />
        <CellarBox position={[0, 0.12, -0.25]} size={[0.10, 0.20, 0.10]} color="#c2d5db" metalness={0.1} roughness={0.1} isCollider={false} />
        <CellarBox position={[0, 0.10, 0.20]} size={[0.14, 0.16, 0.14]} color="#685038" isCollider={false} />
        <CellarBox position={[0, 0.10, 0.55]} size={[0.14, 0.16, 0.14]} color="#455448" isCollider={false} />
      </group>

      {/* Coiled Heavy Manila Rope & Hardware Crate on Floor */}
      <CellarBox position={[3.10, Y_FLOOR + 0.12, -3.20]} size={[0.55, 0.22, 0.55]} color="#6e583c" roughness={0.9} isCollider={true} />
      <CellarBox position={[3.00, Y_FLOOR + 0.24, -2.20]} size={[0.70, 0.48, 0.70]} color="#4c3928" roughness={0.8} isCollider={true} />

      {/* Maintenance Shovel leaning near entrance */}
      <CellarBox position={[-2.15, Y_FLOOR + 0.65, -6.80]} size={[0.06, 1.30, 0.06]} rotation={[0.1, 0, 0.15]} color="#503822" isCollider={false} />
      <CellarBox position={[-2.18, Y_FLOOR + 0.15, -6.82]} size={[0.20, 0.28, 0.04]} rotation={[0.1, 0, 0.15]} color="#222" metalness={0.8} roughness={0.4} isCollider={false} />

      {/* Canonical Case 01 examination hitboxes (invisible, following the
          InvestigationTargets convention; no visible geometry added):
          SE-02 cellar-breaker on the north wall above the NE workbench
          (open steel breaker box, ground cable, earth spike);
          SE-06 sealed-log-tube in the deep rear sump, north-west corner
          behind the crates (waders required — gated in the modal). */}
      <group
        name="target-cellar-breaker"
        position={[2.40, Y_FLOOR + 1.55, -6.85]}
        userData={{ interactable: "cellar-breaker" }}
      >
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.6, 1.1, 0.9]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
      <group
        name="target-sealed-log-tube"
        position={[-3.90, Y_FLOOR + 0.55, -6.55]}
        userData={{ interactable: "sealed-log-tube" }}
      >
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.4, 1.1, 1.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

