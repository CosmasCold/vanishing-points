"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import IvyGrowth, { type IvyPatch } from "./IvyGrowth";
import { InvestigatorFlashlight } from "@/components/shared/FlashlightRig";

const SHED_GLB_PATH = "/objects/case01/worn_shed_pbr_game-ready.glb";
const CART_GLB_PATH = "/objects/case01/maintenance_cart/wooden_cart_01.glb";
const BOX_GLB_PATH = "/objects/repository/wooden_box.glb";
const GEAR_GLB_PATH = "/objects/case01/gear/cc0_gear.glb";
const TABLE_GLB_PATH = "/objects/repository/vintage_wooden_table_with_lower_shelf.glb";

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 

// ============================================================================
// MATERIAL PALETTE (Authentic Pacific Northwest Coastal Utility Outbuilding)
// ============================================================================
const PALETTE = {
  timberFraming: "#332417", // Dark creosote-treated fir structural posts, plates & studs
  timberStud: "#3d2b1c",    // Aged wall framing studs
  woodPlanks: "#453424",    // Horizontal rough-sawn pine interior wall planks
  woodPlanksLight: "#544332",// Accent wall boarding
  floorPlanks: "#34261a",   // Oiled, dirt-stained heavy Douglas fir floorboards
  timberTruss: "#2e2014",   // Heavy overhead roof trusses and collar ties
  ceilingDeck: "#281c12",   // Weathered underside roof decking
  trimWood: "#291d13",      // Door casing, jambs, and threshold
  doorLeaf: "#38291b",      // Heavy diagonal-battened wooden utility door
  ironDark: "#1a1d20",      // Cast iron machinery, vise, rim lock, strap hinges
  metalSteel: "#383c42",    // Galvanised sheet metal, oil drum steel
  metalBrass: "#a6884a",    // Aged brass gauges, lantern fittings, hardware
  metalCopper: "#8c4d32",   // Engine fuel and exhaust lines
  glassFrost: "#7a8a94",    // Aged coastal grimy window panes
  ropeHemp: "#8a7452",      // Coiled hemp rigging and mooring ropes
  concretePlinth: "#424240",// Generator foundation slab
  drumGreen: "#283b30",     // Stenciled kerosene drum
  drumRust: "#543022",      // Weathered lubricating oil drum
};

// Ivy patches for the maintenance shed (covers windows and door)
const SHED_IVY: IvyPatch[] = [
  // West window coverage
  { position: [25.68, 3.2, -31.964], rotation: [0, 0, 0], scale: [2.0, 2.4, 0.18] },
  // South window coverage
  { position: [31.995, 3.2, -28.77], rotation: [0, 0, 0], scale: [2.0, 2.4, 0.18] },
  // Door jambs (left and right)
  { position: [25.88, 3.2, -30.71], rotation: [0, 0, 0], scale: [0.8, 1.2, 0.1] },
  { position: [27.42, 3.2, -30.71], rotation: [0, 0, 0], scale: [0.8, 1.2, 0.1] },
];

const SHEDEXTERNAL_IVY: IvyPatch[] = [
  // West window: growth on the exterior face of the west wall (X = 25.65).
  {
    position: [25.48, 3.35, -31.964],
    rotation: [0, -Math.PI / 2, 0],
    scale: [1.8, 2.4, 0.18],
  },

  // West wall runners on either side of the window.
  {
    position: [25.48, 2.5, -33.25],
    rotation: [0, -Math.PI / 2, -0.04],
    scale: [0.65, 3.2, 0.14],
  },
  {
    position: [25.48, 2.2, -30.85],
    rotation: [0, -Math.PI / 2, 0.06],
    scale: [0.7, 2.8, 0.14],
  },

  // South window: ivy on the exterior face of the south wall (Z = -28.74).
  {
    position: [31.995, 3.35, -28.54],
    rotation: [0, 0, 0],
    scale: [2.1, 2.4, 0.18],
  },

  // Doorway jambs on the exterior south-entry face (Z = -30.71).
  {
    position: [25.88, 2.75, -30.53],
    rotation: [0, 0, -0.04],
    scale: [0.65, 2.8, 0.14],
  },
  {
    position: [27.42, 2.75, -30.53],
    rotation: [0, 0, 0.05],
    scale: [0.65, 2.8, 0.14],
  },

  // Additional low growth along the south-facing siding.
  {
    position: [29.15, 1.9, -28.54],
    rotation: [0, 0, 0.04],
    scale: [1.3, 1.8, 0.14],
  },
];

// ============================================================================
// ARCHITECTURAL PRIMITIVES WITH GAMEPLAY COLLIDERS & FLOORS
// ============================================================================
interface ArchitecturalBoxProps {
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  isFloor?: boolean;
  isCollider?: boolean;
  visible?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  userDataExtra?: Record<string, unknown>;
}

function ArchitecturalBox({
  position,
  size,
  rotation = [0, 0, 0],
  color = "#453424",
  roughness = 0.88,
  metalness = 0.05,
  transparent = false,
  opacity = 1.0,
  isFloor = false,
  isCollider = true,
  visible = true,
  castShadow = true,
  receiveShadow = true,
  userDataExtra,
}: ArchitecturalBoxProps) {
  const halfX = size[0] / 2;
  const halfY = size[1] / 2;
  const halfZ = size[2] / 2;

  const userData = useMemo(() => {
    const data: Record<string, unknown> = {};
    if (isFloor) {
      data.stElmoFloor = true;
      data.stElmoColliderFloor = true;
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
    }
    if (isCollider && !isFloor) {
      data.stElmoCollision = true;
      data.stElmoCollider = true;
      data.stElmoColliderShape = "box";
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
    }
    if (userDataExtra) {
      Object.assign(data, userDataExtra);
    }
    return data;
  }, [isFloor, isCollider, halfX, halfY, halfZ, userDataExtra]);

  return (
    <mesh
      position={position}
      rotation={rotation}
      userData={userData}
      visible={visible}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={metalness}
        transparent={transparent}
        opacity={opacity}
      />
    </mesh>
  );
}

// ============================================================================
// SHED EXTERIOR SHELL WRAPPER (Cloned GLB aligned with exact world coordinates)
// ============================================================================
function ShedExteriorShell() {
  const shedGltf = useGLTF(SHED_GLB_PATH);

  const model = useMemo(() => {
    const ownedMaterials = new Set<THREE.Material>();
    const root = shedGltf.scene.clone(true);
    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    bounds.getCenter(center);

    const normalizationScale = 0.015;
    root.position.set(
      -center.x * normalizationScale,
      -bounds.min.y * normalizationScale,
      -center.z * normalizationScale,
    );
    root.scale.setScalar(normalizationScale);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      // Hide the flat 92-triangle GLB placeholder interior so our handcrafted
      // architectural timber interior renders cleanly without z-fighting.
      if (child.name === "Main_Interior_0") {
        child.visible = false;
        return;
      }

      // Hide the static GLB door leaf so our functional interactive door can operate.
      if (child.name === "Door_Exterior4_0" || child.name === "DoorHandle_Exterior4_0") {
        child.visible = false;
        return;
      }

      child.castShadow = true;
      child.receiveShadow = true;

      const sourceMaterials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
        const material = sourceMaterial.clone();
        ownedMaterials.add(material);
        material.side = THREE.DoubleSide;
        material.needsUpdate = true;
        return material;
      });

      // Adjust window materials for opacity, minimal reflectivity, and grime overlay
      if (child.name.toLowerCase().includes('window')) {
        clonedMaterials.forEach((material) => {
          material.transparent = true;
          material.opacity = 0.15; // mostly opaque
          material.roughness = 0.9;
          material.metalness = 0.05;
          material.color = new THREE.Color('#4a4a4a'); // dark grime tone
        });
      }

      child.material = Array.isArray(child.material)
        ? clonedMaterials
        : clonedMaterials[0];
    });

    return { root, ownedMaterials: [...ownedMaterials] };
  }, [shedGltf]);

  useEffect(() => {
    return () => {
      model.ownedMaterials.forEach((material) => material.dispose());
    };
  }, [model]);

  return (
    <group
      name="shed-exterior-shell-backing"
      position={[30, 0.6438, -31]}
    >
      <primitive object={model.root} dispose={null} />
    </group>
  );
}

// ============================================================================
// STRUCTURAL TIMBER FRAMING (Studs, Posts, Top Plates, Roof Trusses)
// ============================================================================
function StructuralFraming() {
  const studs: React.ReactNode[] = [];

  // 1. North Wall Studs (Z = -33.80, X in [25.75, 34.25], spacing ~0.85m)
  const northXCoords = [25.75, 26.60, 27.45, 28.30, 29.15, 30.00, 30.85, 31.70, 32.55, 33.40, 34.25];
  northXCoords.forEach((x, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-north-${i}`}
        position={[x, 3.00, -33.80]}
        size={[0.10, 3.54, 0.12]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });

  // 2. West Wall Studs (X = 25.72, flanking window opening Z in [-32.56, -31.37])
  const westZCoords = [-33.70, -32.65, -31.28, -30.85];
  westZCoords.forEach((z, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-west-${i}`}
        position={[25.72, 3.00, z]}
        size={[0.12, 3.54, 0.10]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });
  studs.push(
    <ArchitecturalBox
      key="west-window-header"
      position={[25.72, 4.26, -31.964]}
      size={[0.12, 0.10, 1.28]}
      color={PALETTE.timberFraming}
      isCollider={false}
    />,
    <ArchitecturalBox
      key="west-window-sill"
      position={[25.72, 2.48, -31.964]}
      size={[0.12, 0.08, 1.28]}
      color={PALETTE.timberFraming}
      isCollider={false}
    />,
    <ArchitecturalBox
      key="west-window-cripple"
      position={[25.72, 1.85, -31.964]}
      size={[0.10, 1.18, 0.08]}
      color={PALETTE.timberStud}
      isCollider={false}
    />,
  );

  // 3. South Entry Wall Studs (Z = -30.76, flanking the door)
  const southWestXCoords = [25.72, 25.88, 27.42, 28.10, 28.80, 29.45];
  southWestXCoords.forEach((x, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-southwest-${i}`}
        position={[x, 3.00, -30.76]}
        size={[0.10, 3.54, 0.12]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });

  // 4. Partition Wall Studs at X = 29.50 (flanking walkthrough)
  const partZCoords = [-33.70, -33.15, -31.65, -30.85];
  partZCoords.forEach((z, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-part-${i}`}
        position={[29.50, 3.00, z]}
        size={[0.12, 3.54, 0.10]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
    );
  });

  // 5. South Step Wall Studs (X = 29.50, Z in [-30.70, -28.85])
  const stepZCoords = [-30.15, -29.50, -28.85];
  stepZCoords.forEach((z, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-step-${i}`}
        position={[29.50, 3.00, z]}
        size={[0.12, 3.54, 0.10]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });

  // 6. South Front Wall Studs (Z = -28.80, flanking window opening X in [31.15, 32.84])
  const southEastXCoords = [29.60, 30.35, 31.08, 32.92, 33.60, 34.25];
  southEastXCoords.forEach((x, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-southeast-${i}`}
        position={[x, 3.00, -28.80]}
        size={[0.10, 3.54, 0.12]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });
  studs.push(
    <ArchitecturalBox
      key="south-window-header"
      position={[31.995, 4.26, -28.80]}
      size={[1.76, 0.10, 0.12]}
      color={PALETTE.timberFraming}
      isCollider={false}
    />,
    <ArchitecturalBox
      key="south-window-sill"
      position={[31.995, 2.48, -28.80]}
      size={[1.76, 0.08, 0.12]}
      color={PALETTE.timberFraming}
      isCollider={false}
    />,
    <ArchitecturalBox
      key="south-window-cripple"
      position={[31.995, 1.85, -28.80]}
      size={[0.08, 1.18, 0.10]}
      color={PALETTE.timberStud}
      isCollider={false}
    />,
  );

  // 7. East Wall Studs (X = 34.30, Z in [-33.70, -28.85])
  const eastZCoords = [-33.70, -32.85, -32.00, -31.15, -30.30, -29.45, -28.85];
  eastZCoords.forEach((z, i) => {
    studs.push(
      <ArchitecturalBox
        key={`stud-east-${i}`}
        position={[34.30, 3.00, z]}
        size={[0.12, 3.54, 0.10]}
        color={PALETTE.timberStud}
        isCollider={false}
      />
    );
  });

  return (
    <group name="shed-structural-framing">
      {studs}

      {/* Top Plate Beams (Eave level Y = 4.77) */}
      {/* North Top Plate */}
      <ArchitecturalBox
        position={[30.015, 4.77, -33.80]}
        size={[8.73, 0.12, 0.14]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
      {/* West Top Plate */}
      <ArchitecturalBox
        position={[25.72, 4.77, -32.285]}
        size={[0.14, 0.12, 3.15]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
      {/* South-West Top Plate */}
      <ArchitecturalBox
        position={[27.585, 4.77, -30.76]}
        size={[3.87, 0.12, 0.14]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
      {/* South-Step Top Plate */}
      <ArchitecturalBox
        position={[29.50, 4.77, -29.725]}
        size={[0.14, 0.12, 1.97]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
      {/* South-East Top Plate */}
      <ArchitecturalBox
        position={[31.95, 4.77, -28.80]}
        size={[4.86, 0.12, 0.14]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />
      {/* East Top Plate */}
      <ArchitecturalBox
        position={[34.30, 4.77, -31.30]}
        size={[0.14, 0.12, 5.12]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />

      {/* Roof Trusses (4 heavy bents across the shed) */}
      {[27.50, 29.50, 31.75, 33.75].map((xPos, idx) => (
        <group key={`truss-${idx}`} position={[xPos, 4.77, 0]}>
          {/* Horizontal Tie Beam */}
          <ArchitecturalBox
            position={[0, 0, xPos < 29.5 ? -32.285 : -31.30]}
            size={[0.14, 0.14, xPos < 29.5 ? 3.15 : 5.12]}
            color={PALETTE.timberTruss}
            isCollider={false}
          />
          {/* King Post to Ridge (Center Z = -31.30) */}
          <ArchitecturalBox
            position={[0, 0.58, -31.30]}
            size={[0.12, 1.02, 0.12]}
            color={PALETTE.timberTruss}
            isCollider={false}
          />
          {/* North Rafter */}
          <ArchitecturalBox
            position={[0, 0.54, -32.55]}
            rotation={[-0.45, 0, 0]}
            size={[0.10, 0.12, 2.75]}
            color={PALETTE.timberTruss}
            isCollider={false}
          />
          {/* South Rafter */}
          <ArchitecturalBox
            position={[0, 0.54, -30.05]}
            rotation={[0.45, 0, 0]}
            size={[0.10, 0.12, 2.75]}
            color={PALETTE.timberTruss}
            isCollider={false}
          />
        </group>
      ))}

      {/* Ridge Beam running East-West at Y = 5.92, Z = -31.30 */}
      <ArchitecturalBox
        position={[30.015, 5.92, -31.30]}
        size={[8.73, 0.16, 0.14]}
        color={PALETTE.timberTruss}
        isCollider={false}
      />
    </group>
  );
}

// ============================================================================
// ARCHITECTURAL WALL PANELS, FLOORS, DOORS & ROOF UNDERSIDE
// ============================================================================
function ArchitectureStructure() {
  return (
    <group name="shed-architecture-structure">
      {/* 1. FLOORBOARDS & SUBFLOOR (Elevation Y = 1.230) */}
      {/* West Room Floor (Workshop) */}
      <ArchitecturalBox
        position={[27.585, 1.16, -32.285]}
        size={[3.87, 0.14, 3.15]}
        color={PALETTE.floorPlanks}
        roughness={0.82}
        isFloor={true}
        isCollider={false}
      />
      {/* East Room Floor (Generator & Heavy Utility Bay) */}
      <ArchitecturalBox
        position={[31.95, 1.16, -31.30]}
        size={[4.86, 0.14, 5.12]}
        color={PALETTE.floorPlanks}
        roughness={0.82}
        isFloor={true}
        isCollider={false}
      />

      {/* 2. PERIMETER WALLS (Interior Plank Siding & Solid Colliders) */}
      {/* North Wall: Full width from X = 25.65 to 34.38 at Z = -33.86 */}
      <ArchitecturalBox
        position={[30.015, 3.00, -33.86]}
        size={[8.73, 3.55, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />

      {/* West Wall with Window Opening at Z in [-32.56, -31.37], Y in [2.53, 4.22] */}
      {/* North Section: Z in [-33.86, -32.56] */}
      <ArchitecturalBox
        position={[25.65, 3.00, -33.21]}
        size={[0.16, 3.55, 1.30]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* South Section: Z in [-31.37, -30.71] */}
      <ArchitecturalBox
        position={[25.65, 3.00, -31.04]}
        size={[0.16, 3.55, 0.66]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Wall Apron below West Window: Y in [1.23, 2.53] */}
      <ArchitecturalBox
        position={[25.65, 1.88, -31.965]}
        size={[0.16, 1.30, 1.19]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Wall Header above West Window: Y in [4.22, 4.78] */}
      <ArchitecturalBox
        position={[25.65, 4.50, -31.965]}
        size={[0.16, 0.56, 1.19]}
        color={PALETTE.woodPlanks}
        isCollider={false}
      />

      {/* West Window Architectural Trim & Glazing Assembly */}
      <group name="shed-west-window-assembly">
        {/* Timber Sill */}
        <ArchitecturalBox
          position={[25.68, 2.51, -31.964]}
          size={[0.22, 0.06, 1.28]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Top Casing */}
        <ArchitecturalBox
          position={[25.68, 4.23, -31.964]}
          size={[0.22, 0.08, 1.28]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Left Jamb (North) */}
        <ArchitecturalBox
          position={[25.68, 3.37, -32.56]}
          size={[0.22, 1.66, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Right Jamb (South) */}
        <ArchitecturalBox
          position={[25.68, 3.37, -31.37]}
          size={[0.22, 1.66, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Vertical Central Sash Muntin */}
        <ArchitecturalBox
          position={[25.65, 3.37, -31.964]}
          size={[0.06, 1.64, 0.035]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Lower Horizontal Sash Muntin */}
        <ArchitecturalBox
          position={[25.65, 3.09, -31.964]}
          size={[0.06, 0.035, 1.15]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Upper Horizontal Sash Muntin */}
        <ArchitecturalBox
          position={[25.65, 3.65, -31.964]}
          size={[0.06, 0.035, 1.15]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Weathered Coastal Glazing Pane */}
        <mesh position={[25.61, 3.37, -31.964]}>
          <boxGeometry args={[0.02, 1.68, 1.19]} />
          <meshStandardMaterial
            color={PALETTE.glassFrost}
            roughness={0.25}
            metalness={0.10}
            transparent
            opacity={0.45}
          />
        </mesh>
      </group>

      {/* South-West Wall: Flanking the door opening at Z = -30.71 */}
      {/* Left Wall Segment: X in [25.65, 25.90] */}
      <ArchitecturalBox
        position={[25.775, 3.00, -30.71]}
        size={[0.25, 3.55, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Right Wall Segment: X in [27.40, 29.52] */}
      <ArchitecturalBox
        position={[28.46, 3.00, -30.71]}
        size={[2.12, 3.55, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Lintel over Entrance Door: X in [25.90, 27.40], Y in [4.21, 4.78] */}
      <ArchitecturalBox
        position={[26.65, 4.49, -30.71]}
        size={[1.50, 0.57, 0.20]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />

      {/* Partition Wall separating West Workshop and East Bay (X = 29.52) */}
      {/* North Segment: Z in [-33.86, -33.10] */}
      <ArchitecturalBox
        position={[29.52, 3.00, -33.48]}
        size={[0.16, 3.55, 0.76]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* South Segment: Z in [-31.70, -30.71] */}
      <ArchitecturalBox
        position={[29.52, 3.00, -31.205]}
        size={[0.16, 3.55, 0.99]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Walkthrough Header Lintel: Z in [-33.10, -31.70], Y in [3.80, 4.78] */}
      <ArchitecturalBox
        position={[29.52, 4.29, -32.40]}
        size={[0.20, 0.98, 1.40]}
        color={PALETTE.timberFraming}
        isCollider={false}
      />

      {/* South Step Wall: X = 29.52, Z in [-30.71, -28.74] */}
      <ArchitecturalBox
        position={[29.52, 3.00, -29.725]}
        size={[0.16, 3.55, 1.97]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />

      {/* South-East Wall with Window Opening at X in [31.15, 32.84], Y in [2.53, 4.22] */}
      {/* West Section: X in [29.52, 31.15] */}
      <ArchitecturalBox
        position={[30.335, 3.00, -28.74]}
        size={[1.63, 3.55, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* East Section: X in [32.84, 34.38] */}
      <ArchitecturalBox
        position={[33.61, 3.00, -28.74]}
        size={[1.54, 3.55, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Wall Apron below South Window: Y in [1.23, 2.53] */}
      <ArchitecturalBox
        position={[31.995, 1.88, -28.74]}
        size={[1.69, 1.30, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />
      {/* Wall Header above South Window: Y in [4.22, 4.78] */}
      <ArchitecturalBox
        position={[31.995, 4.50, -28.74]}
        size={[1.69, 0.56, 0.16]}
        color={PALETTE.woodPlanks}
        isCollider={false}
      />

      {/* South Window Architectural Trim & Glazing Assembly */}
      <group name="shed-south-window-assembly">
        {/* Timber Sill */}
        <ArchitecturalBox
          position={[31.995, 2.51, -28.77]}
          size={[1.78, 0.06, 0.22]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Top Casing */}
        <ArchitecturalBox
          position={[31.995, 4.23, -28.77]}
          size={[1.78, 0.08, 0.22]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Left Jamb (West) */}
        <ArchitecturalBox
          position={[31.15, 3.37, -28.77]}
          size={[0.06, 1.66, 0.22]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Right Jamb (East) */}
        <ArchitecturalBox
          position={[32.84, 3.37, -28.77]}
          size={[0.06, 1.66, 0.22]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Vertical Central Sash Muntin */}
        <ArchitecturalBox
          position={[31.995, 3.37, -28.74]}
          size={[0.035, 1.64, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Lower Horizontal Sash Muntin */}
        <ArchitecturalBox
          position={[31.995, 2.95, -28.74]}
          size={[1.65, 0.035, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Mid Horizontal Sash Muntin */}
        <ArchitecturalBox
          position={[31.995, 3.37, -28.74]}
          size={[1.65, 0.035, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Upper Horizontal Sash Muntin */}
        <ArchitecturalBox
          position={[31.995, 3.79, -28.74]}
          size={[1.65, 0.035, 0.06]}
          color={PALETTE.trimWood}
          isCollider={false}
        />
        {/* Weathered Coastal Glazing Pane */}
        <mesh position={[31.995, 3.37, -28.70]}>
          <boxGeometry args={[1.69, 1.68, 0.02]} />
          <meshStandardMaterial
            color={PALETTE.glassFrost}
            roughness={0.25}
            metalness={0.10}
            transparent
            opacity={0.45}
          />
        </mesh>
      </group>

      {/* East Wall: X = 34.38, Z in [-33.86, -28.74] */}
      <ArchitecturalBox
        position={[34.38, 3.00, -31.30]}
        size={[0.16, 3.55, 5.12]}
        color={PALETTE.woodPlanks}
        isCollider={true}
      />

      {/* 3. DOOR OPENING CASING, JAMBS & BEVELED THRESHOLD */}
      {/* Left Door Jamb */}
      <ArchitecturalBox
        position={[25.88, 2.74, -30.71]}
        size={[0.08, 2.94, 0.22]}
        color={PALETTE.trimWood}
        isCollider={false}
      />
      {/* Right Door Jamb */}
      <ArchitecturalBox
        position={[27.42, 2.74, -30.71]}
        size={[0.08, 2.94, 0.22]}
        color={PALETTE.trimWood}
        isCollider={false}
      />
      {/* Door Lintel Beam */}
      <ArchitecturalBox
        position={[26.65, 4.21, -30.71]}
        size={[1.62, 0.14, 0.24]}
        color={PALETTE.trimWood}
        isCollider={false}
      />
      {/* Beveled Hardwood Door Threshold */}
      <ArchitecturalBox
        position={[26.65, 1.25, -30.71]}
        size={[1.56, 0.06, 0.28]}
        color={PALETTE.trimWood}
        isCollider={false}
      />

      {/* 4. PASSAGEWAY CASING (Opening between workshop and generator bay) */}
      <ArchitecturalBox
        position={[29.52, 2.51, -33.10]}
        size={[0.22, 2.56, 0.08]}
        color={PALETTE.trimWood}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[29.52, 2.51, -31.70]}
        size={[0.22, 2.56, 0.08]}
        color={PALETTE.trimWood}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[29.52, 3.80, -32.40]}
        size={[0.24, 0.12, 1.48]}
        color={PALETTE.trimWood}
        isCollider={false}
      />

      {/* 5. ROOF UNDERSIDE DECKING (Sloped tongue-and-groove ceiling planks) */}
      {/* North Roof Pitch: from eave Y = 4.78 to ridge Y = 5.92 */}
      <mesh position={[30.015, 5.35, -32.55]} rotation={[-0.45, 0, 0]}>
        <planeGeometry args={[8.73, 2.80]} />
        <meshStandardMaterial
          color={PALETTE.ceilingDeck}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* South Roof Pitch: from eave Y = 4.78 to ridge Y = 5.92 */}
      <mesh position={[30.015, 5.35, -30.05]} rotation={[0.45, 0, 0]}>
        <planeGeometry args={[8.73, 2.80]} />
        <meshStandardMaterial
          color={PALETTE.ceilingDeck}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

// ============================================================================
// INTERACTIVE ENTRANCE / EXIT DOOR
// ============================================================================
function ShedExitDoor() {
  return (
    <group
      name="shed-exit-door-root"
      position={[26.64, 2.74, -30.70]}
    >
      {/* Realistic plank utility door leaf, mounted on cast iron strap hinges */}
      <group position={[0, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.40, 2.92, 0.06]} />
          <meshStandardMaterial
            color={PALETTE.doorLeaf}
            roughness={0.80}
            metalness={0.10}
          />
        </mesh>

        {/* Diagonal Z-bracing on interior door face */}
        <mesh position={[0, 0, -0.04]} castShadow>
          <boxGeometry args={[1.30, 0.12, 0.02]} />
          <meshStandardMaterial color={PALETTE.trimWood} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.0, -0.04]} castShadow>
          <boxGeometry args={[1.30, 0.12, 0.02]} />
          <meshStandardMaterial color={PALETTE.trimWood} roughness={0.85} />
        </mesh>
        <mesh position={[0, -1.0, -0.04]} castShadow>
          <boxGeometry args={[1.30, 0.12, 0.02]} />
          <meshStandardMaterial color={PALETTE.trimWood} roughness={0.85} />
        </mesh>

        {/* Cast Iron Heavy Rim Lock and Turn Latch */}
        <mesh position={[0.55, -0.15, -0.05]} castShadow>
          <boxGeometry args={[0.18, 0.24, 0.04]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.35} />
        </mesh>
        <mesh position={[0.55, -0.15, -0.09]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.14, 12]} />
          <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.90} roughness={0.30} />
        </mesh>

        {/* Cast Iron Strap Hinges (Left side) */}
        {[-0.9, 0.9].map((yOffset, i) => (
          <mesh key={`hinge-${i}`} position={[-0.45, yOffset, -0.04]} castShadow>
            <boxGeometry args={[0.42, 0.08, 0.015]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
          </mesh>
        ))}
      </group>

      {/* Interactive Raycast Trigger Volume */}
      <mesh
        userData={{ interactable: "shed-exit-door" }}
        position={[0, 0, 0.05]}
      >
        <boxGeometry args={[1.60, 2.95, 0.60]} />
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

// ============================================================================
// ROOM 1 PROPS: WORKSHOP & MAINTENANCE BENCH
// ============================================================================
function WorkshopStation() {
  const tableGltf = useGLTF(TABLE_GLB_PATH);

  const workTable = useMemo(() => {
    const root = tableGltf.scene.clone(true);
    root.position.set(28.45, 1.23, -31.75);
    root.rotation.set(0, -Math.PI / 2, 0);
    root.scale.setScalar(1.05);
    root.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return root;
  }, [tableGltf]);

  return (
    <group name="shed-workshop-station">
      {/* 1. Heavy Timber Woodworking & Machinery Workbench along North Wall */}
      {/* Position: X = 27.55, Y = 1.23, Z = -33.40 */}
      <group position={[27.55, 1.23, -33.40]}>
        {/* Heavy Table Top Slab */}
        <ArchitecturalBox
          position={[0, 0.90, 0]}
          size={[2.30, 0.10, 0.85]}
          color={PALETTE.timberFraming}
          roughness={0.78}
          isCollider={true}
        />
        {/* 4 Chunky 4x4 Legs */}
        {[
          [-1.05, 0.42, -0.32],
          [1.05, 0.42, -0.32],
          [-1.05, 0.42, 0.32],
          [1.05, 0.42, 0.32],
        ].map((legPos, i) => (
          <ArchitecturalBox
            key={`bench-leg-${i}`}
            position={legPos as [number, number, number]}
            size={[0.12, 0.85, 0.12]}
            color={PALETTE.timberStud}
            isCollider={false}
          />
        ))}
        {/* Lower Tool Storage Shelf */}
        <ArchitecturalBox
          position={[0, 0.22, 0]}
          size={[2.10, 0.05, 0.70]}
          color={PALETTE.timberStud}
          isCollider={false}
        />

        {/* Heavy Cast Iron Bench Vise on Left Front Corner */}
        <group position={[-0.95, 0.98, 0.38]}>
          {/* Vise Base */}
          <mesh castShadow receiveShadow position={[0, 0.06, 0]}>
            <boxGeometry args={[0.22, 0.12, 0.24]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.80} roughness={0.45} />
          </mesh>
          {/* Fixed Jaw */}
          <mesh castShadow position={[0, 0.16, -0.04]}>
            <boxGeometry args={[0.18, 0.10, 0.05]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.80} roughness={0.45} />
          </mesh>
          {/* Movable Front Jaw */}
          <mesh castShadow position={[0, 0.16, 0.06]}>
            <boxGeometry args={[0.18, 0.10, 0.05]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.80} roughness={0.45} />
          </mesh>
          {/* Lead Screw and Sliding T-Handle */}
          <mesh castShadow position={[0, 0.14, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.18, 12]} />
            <meshStandardMaterial color={PALETTE.metalSteel} metalness={0.85} roughness={0.30} />
          </mesh>
          <mesh castShadow position={[0, 0.14, 0.23]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 12]} />
            <meshStandardMaterial color={PALETTE.metalSteel} metalness={0.85} roughness={0.30} />
          </mesh>
        </group>

        {/* Hand Tools lying on the bench */}
        {/* Vintage Claw Hammer */}
        <group position={[0.25, 0.97, 0.15]} rotation={[0, 0.35, 0]}>
          <mesh castShadow position={[0, 0.015, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.015, 0.32, 10]} />
            <meshStandardMaterial color={PALETTE.timberStud} roughness={0.70} />
          </mesh>
          <mesh castShadow position={[0.16, 0.02, 0]}>
            <boxGeometry args={[0.09, 0.035, 0.04]} />
            <meshStandardMaterial color={PALETTE.metalSteel} metalness={0.85} roughness={0.35} />
          </mesh>
        </group>

        {/* Large Monkey Wrench */}
        <group position={[-0.30, 0.965, 0.22]} rotation={[0, -0.60, 0]}>
          <mesh castShadow position={[0, 0.01, 0]}>
            <boxGeometry args={[0.28, 0.015, 0.045]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
          </mesh>
          <mesh castShadow position={[0.12, 0.015, 0]}>
            <boxGeometry args={[0.07, 0.025, 0.08]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
          </mesh>
        </group>

        {/* Vintage Oiler Can with Spout */}
        <group position={[0.75, 0.95, -0.15]}>
          <mesh castShadow position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.14, 16]} />
            <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.80} roughness={0.35} />
          </mesh>
          <mesh castShadow position={[0, 0.22, 0]} rotation={[0, 0, 0.15]}>
            <coneGeometry args={[0.015, 0.18, 12]} />
            <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.80} roughness={0.35} />
          </mesh>
        </group>
      </group>

      {/* 2. Wall Tool Rack above workbench (North Wall) */}
      <group position={[27.55, 2.50, -33.74]}>
        {/* Wooden Tool Pegboard Backer */}
        <ArchitecturalBox
          position={[0, 0, 0]}
          size={[2.10, 0.45, 0.04]}
          color={PALETTE.timberStud}
          isCollider={false}
        />
        {/* Vintage Crosscut Hand Saw hanging on rack */}
        <group position={[-0.60, -0.05, 0.03]} rotation={[0, 0, -0.2]}>
          {/* Steel blade */}
          <mesh castShadow position={[0.25, 0, 0]}>
            <boxGeometry args={[0.55, 0.12, 0.005]} />
            <meshStandardMaterial color={PALETTE.metalSteel} metalness={0.90} roughness={0.25} />
          </mesh>
          {/* Wooden D-handle */}
          <mesh castShadow position={[-0.05, 0, 0]}>
            <boxGeometry args={[0.12, 0.16, 0.025]} />
            <meshStandardMaterial color={PALETTE.timberFraming} roughness={0.75} />
          </mesh>
        </group>
        {/* Set of Hanging Open-End Wrenches */}
        {[-0.10, 0.10, 0.30, 0.50, 0.70].map((xOff, i) => (
          <mesh key={`wrench-${i}`} position={[xOff, -0.05, 0.03]} rotation={[0, 0, 0]} castShadow>
            <boxGeometry args={[0.025, 0.18 + i * 0.03, 0.008]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
          </mesh>
        ))}
      </group>

      {/* 3. Wall Shelf above tool rack for glass jars, grease pots, and fuses */}
      <group position={[27.55, 3.10, -33.68]}>
        <ArchitecturalBox
          position={[0, 0, 0]}
          size={[2.10, 0.04, 0.28]}
          color={PALETTE.timberFraming}
          isCollider={false}
        />
        {/* Shelf Brackets */}
        {[-0.85, 0.85].map((bx, i) => (
          <mesh key={`bracket-${i}`} position={[bx, -0.10, -0.04]} castShadow>
            <boxGeometry args={[0.04, 0.18, 0.22]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.45} />
          </mesh>
        ))}
        {/* Amber glass lubricant jars on shelf */}
        {[-0.7, -0.5, 0.2, 0.4, 0.6].map((jx, i) => (
          <mesh key={`jar-${i}`} position={[jx, 0.10, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.16, 12]} />
            <meshStandardMaterial color="#6e5028" roughness={0.3} metalness={0.2} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>

      {/* 4. Secondary Work Desk & Lantern in West Room */}
      <primitive object={workTable} dispose={null} />

      {/* SE-04: county weather & tide ledger on the workbench
          [27.55, 1.23, -33.40]. Invisible hitbox only, matching the
          InvestigationTargets convention. */}
      <group
        name="target-weather-ledger"
        position={[27.55, 2.35, -33.40]}
        userData={{ interactable: "weather-ledger" }}
      >
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[2.2, 1.0, 1.3]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Atmospheric Workbench Hurricane Lantern emitting warm golden light */}
      <group position={[27.60, 2.95, -33.00]}>
        {/* Brass Lantern Base */}
        <mesh position={[0, -0.15, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.08, 16]} />
          <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.85} roughness={0.30} />
        </mesh>
        {/* Glass Chimney */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.20, 16]} />
          <meshStandardMaterial color="#ffeedd" transparent opacity={0.65} roughness={0.1} />
        </mesh>
        {/* Lantern Top Cap & Wire Cage */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <coneGeometry args={[0.08, 0.08, 16]} />
          <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.85} roughness={0.30} />
        </mesh>
        {/* Warm Tungsten Point Light */}
        <pointLight
          color="#ffaa44"
          intensity={2.4}
          distance={8.5}
          decay={2}
          castShadow={false}
        />
      </group>

      {/* 5. Coils of Heavy Hemp Mooring Rope hung from West Wall */}
      <group position={[25.76, 2.60, -30.95]} rotation={[0, Math.PI / 2, 0]}>
        {/* Timber Peg */}
        <mesh castShadow position={[0, 0, -0.10]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.22, 12]} />
          <meshStandardMaterial color={PALETTE.timberFraming} roughness={0.85} />
        </mesh>
        {/* Torus Coils */}
        <mesh castShadow position={[0, -0.22, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.22, 0.065, 12, 24]} />
          <meshStandardMaterial color={PALETTE.ropeHemp} roughness={0.92} />
        </mesh>
      </group>
    </group>
  );
}

// ============================================================================
// ROOM 2 PROPS: HISTORIC EMERGENCY GENERATOR & HEAVY STORAGE BAY
// ============================================================================
function GeneratorBay() {
  const cartGltf = useGLTF(CART_GLB_PATH);
  const boxGltf = useGLTF(BOX_GLB_PATH);
  const gearGltf = useGLTF(GEAR_GLB_PATH);

  // St. Elmo Maintenance Hand Cart
  const cart = useMemo(() => {
    const root = cartGltf.scene.clone(true);
    root.position.set(31.20, 1.23, -29.80);
    root.rotation.set(0, 0.85, 0);
    root.scale.setScalar(1.15);
    root.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return root;
  }, [cartGltf]);

  // Stacked Heavy Wooden Storage Crates
  const crates = useMemo(() => {
    const group = new THREE.Group();
    // Lower crate 1
    const c1 = boxGltf.scene.clone(true);
    c1.position.set(33.40, 1.23, -29.50);
    c1.rotation.set(0, 0.12, 0);
    c1.scale.setScalar(0.95);
    group.add(c1);

    // Lower crate 2
    const c2 = boxGltf.scene.clone(true);
    c2.position.set(33.50, 1.23, -30.40);
    c2.rotation.set(0, -0.25, 0);
    c2.scale.setScalar(0.95);
    group.add(c2);

    // Top crate 3
    const c3 = boxGltf.scene.clone(true);
    c3.position.set(33.42, 1.85, -29.90);
    c3.rotation.set(0, 0.40, 0);
    c3.scale.setScalar(0.85);
    group.add(c3);

    group.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return group;
  }, [boxGltf]);

  // Spare Lighthouse Lamp Mechanism Gears
  const gears = useMemo(() => {
    const group = new THREE.Group();
    const ownedMaterials = new Set<THREE.Material>();
    // Gear resting on storage shelf
    const g1 = gearGltf.scene.clone(true);
    g1.position.set(32.40, 2.15, -33.40);
    g1.rotation.set(Math.PI / 2, 0, 0.45);
    g1.scale.setScalar(0.35);
    group.add(g1);

    const g2 = gearGltf.scene.clone(true);
    g2.position.set(32.65, 2.15, -33.45);
    g2.rotation.set(Math.PI / 2, 0, -0.80);
    g2.scale.setScalar(0.22);
    group.add(g2);

    group.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        const sourceMaterials = Array.isArray(c.material)
          ? c.material
          : [c.material];
        const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
          const material = sourceMaterial.clone();
          ownedMaterials.add(material);
          material.color = new THREE.Color(PALETTE.metalBrass);
          material.metalness = 0.85;
          material.roughness = 0.35;
          material.needsUpdate = true;
          return material;
        });
        c.material = Array.isArray(c.material)
          ? clonedMaterials
          : clonedMaterials[0];
      }
    });
    return { group, ownedMaterials: [...ownedMaterials] };
  }, [gearGltf]);

  useEffect(() => {
    return () => {
      gears.ownedMaterials.forEach((material) => material.dispose());
    };
  }, [gears]);

  return (
    <group name="shed-generator-bay">
      {/* 1. ST. ELMO DIESEL-ELECTRIC EMERGENCY GENERATOR UNIT */}
      {/* Placed at X = 32.20, Z = -32.40 */}
      <group position={[32.20, 1.23, -32.40]}>
        {/* Concrete / Heavy Timber Foundation Plinth */}
        <ArchitecturalBox
          position={[0, 0.08, 0]}
          size={[1.85, 0.16, 1.45]}
          color={PALETTE.concretePlinth}
          roughness={0.92}
          isCollider={true}
        />

        {/* Heavy Cast Iron Engine Block */}
        <mesh position={[-0.25, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.98, 0.70]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.80} roughness={0.45} />
        </mesh>

        {/* Ribbed Cylinder Head on Top */}
        <mesh position={[-0.25, 1.20, 0]} castShadow>
          <boxGeometry args={[0.85, 0.16, 0.60]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
        </mesh>

        {/* Large Cast Iron Spoked Flywheel (Front side) */}
        <mesh position={[-0.25, 0.65, 0.40]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.10, 24]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
        </mesh>
        {/* Secondary Flywheel (Back side) */}
        <mesh position={[-0.25, 0.65, -0.40]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.10, 24]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
        </mesh>

        {/* Dynamo / Generator Cylindrical Housing (Right side) */}
        <mesh position={[0.45, 0.60, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.65, 20]} />
          <meshStandardMaterial color="#2d3339" metalness={0.75} roughness={0.50} />
        </mesh>

        {/* Electrical Terminal Junction Box */}
        <mesh position={[0.45, 1.05, 0]} castShadow>
          <boxGeometry args={[0.35, 0.25, 0.35]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.80} roughness={0.45} />
        </mesh>

        {/* Gauge Control Board (Mounted on East Face of Engine) */}
        <group position={[-0.25, 0.95, -0.38]}>
          <mesh castShadow>
            <boxGeometry args={[0.45, 0.35, 0.05]} />
            <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.40} />
          </mesh>
          {/* 3 Circular Brass Gauges */}
          {[-0.14, 0, 0.14].map((gx, i) => (
            <mesh key={`gauge-${i}`} position={[gx, 0.02, -0.03]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 0.02, 16]} />
              <meshStandardMaterial color={PALETTE.metalBrass} metalness={0.90} roughness={0.30} />
            </mesh>
          ))}
        </group>

        {/* Heavy Copper Exhaust Pipe routing upward and out through the East Wall */}
        <mesh position={[0.15, 1.45, 0.15]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.55, 16]} />
          <meshStandardMaterial color={PALETTE.metalCopper} metalness={0.85} roughness={0.35} />
        </mesh>
        <mesh position={[0.65, 1.70, 0.15]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 1.00, 16]} />
          <meshStandardMaterial color={PALETTE.metalCopper} metalness={0.85} roughness={0.35} />
        </mesh>
      </group>

      {/* 2. Fuel Storage Drums (55-gallon oil/kerosene barrels near generator) */}
      <group position={[33.65, 1.23, -33.10]}>
        {/* Green Kerosene Drum */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.90, 20]} />
          <meshStandardMaterial color={PALETTE.drumGreen} roughness={0.75} metalness={0.30} />
        </mesh>
        {/* Rusty Fuel Oil Drum */}
        <mesh position={[-0.60, 0.45, 0.15]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.90, 20]} />
          <meshStandardMaterial color={PALETTE.drumRust} roughness={0.82} metalness={0.25} />
        </mesh>
      </group>

      {/* 3. Industrial Spare Parts & Machinery Shelving along North Wall */}
      {/* Position: X = 32.50, Z = -33.55 */}
      <group position={[32.50, 1.23, -33.55]}>
        {/* Heavy Industrial Wood Shelving Unit */}
        {/* 4 Corner Uprights */}
        {[
          [-1.10, 1.10, -0.22],
          [1.10, 1.10, -0.22],
          [-1.10, 1.10, 0.22],
          [1.10, 1.10, 0.22],
        ].map((upPos, i) => (
          <ArchitecturalBox
            key={`shelf-up-${i}`}
            position={upPos as [number, number, number]}
            size={[0.08, 2.20, 0.08]}
            color={PALETTE.timberFraming}
            isCollider={false}
          />
        ))}
        {/* 3 Horizontal Shelves */}
        {[0.15, 0.85, 1.55, 2.20].map((sy, i) => (
          <ArchitecturalBox
            key={`shelf-tier-${i}`}
            position={[0, sy, 0]}
            size={[2.30, 0.05, 0.52]}
            color={PALETTE.timberStud}
            isCollider={true}
          />
        ))}

        {/* Spare Lighthouse Gears on Shelf */}
        <primitive object={gears.group} dispose={null} />
      </group>

      {/* 4. Maintenance Cart & Stacked Wooden Storage Crates */}
      <primitive object={cart} dispose={null} />
      <primitive object={crates} dispose={null} />

      {/* Ceiling Industrial Utility Cage Light above Generator Bay */}
      <group position={[32.00, 4.40, -31.30]}>
        {/* Porcelain/Metal Ceiling Socket */}
        <mesh castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.06, 16]} />
          <meshStandardMaterial color={PALETTE.metalSteel} metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Warm Utility Bulb */}
        <mesh position={[0, -0.08, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial color="#fff4dd" roughness={0.1} />
        </mesh>
        {/* Wire Protective Guard Cage */}
        <mesh position={[0, -0.10, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.16, 8, 1, true]} />
          <meshStandardMaterial color={PALETTE.ironDark} metalness={0.85} roughness={0.3} wireframe />
        </mesh>
        {/* Warm Incandescent Fill Light */}
        <pointLight
          color="#ffcc88"
          intensity={1.8}
          distance={8.0}
          decay={2}
          castShadow={false}
        />
      </group>
    </group>
  );
}

// ============================================================================
// MAIN ST. ELMO MAINTENANCE SHED INTERIOR COMPONENT
// ============================================================================
export default function StElmoShedInterior() {
  return (
    <group name="st-elmo-shed-interior">
      {/* 1. Ambient Lighting Pass (Moody maritime coastal dusk interior) */}
      <ambientLight color="#3d3730" intensity={0.72} />

      {/* Soft Moonbeam Spill from Window Panes */}
      <directionalLight
        color="#8fa4be"
        intensity={0.65}
        position={[20, 10, -35]}
        target-position={[30, 2, -31]}
      />
      {/* Cool Coastal Moonlight streaming through West Window onto Workbench */}
      <directionalLight
        color="#9db4cc"
        intensity={1.1}
        position={[22, 5.0, -31.96]}
        target-position={[27.5, 1.5, -31.96]}
      />
      {/* Cool Coastal Moonlight streaming through South Window into Generator Bay */}
      <directionalLight
        color="#9db4cc"
        intensity={0.9}
        position={[31.99, 5.0, -25.0]}
        target-position={[31.99, 1.5, -31.0]}
      />

      {/* Warm Workshop Ceiling Lantern Fill */}
      <pointLight
        position={[27.60, 3.80, -32.30]}
        color="#ffc87a"
        intensity={1.8}
        distance={10.0}
        decay={2}
      />

      {/* Warm Generator Bay Overhead Fill */}
      <pointLight
        position={[32.00, 3.80, -31.30]}
        color="#ffd288"
        intensity={2.2}
        distance={12.0}
        decay={2}
      />

      {/* 2. Investigator Flashlight */}
      <InvestigatorFlashlight waterInteraction={false} />

      {/* 3. Shed Exterior Cloned GLB Shell Backing */}
      <ShedExteriorShell />
      <IvyGrowth patches={SHEDEXTERNAL_IVY} />

      {/* 4. Handcrafted Architectural Timber Framing, Planks, Floors & Trusses */}
      <StructuralFraming />
      <ArchitectureStructure />

      {/* 5. Functional Interactive Exit Door to St. Elmo Exterior */}
      <ShedExitDoor />

      {/* 6. Authentic Room 1: Workshop & Bench Maintenance Area */}
      <WorkshopStation />

      {/* 7. Authentic Room 2: Generator & Heavy Utility Machinery Bay */}
      <GeneratorBay />
    </group>
  );
}

