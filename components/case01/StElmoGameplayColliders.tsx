"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { stElmoTerrainHeight } from "./StElmoTerrainMath";

const COLLIDER_MATERIAL = new THREE.MeshBasicMaterial({
  visible: false,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
});

const HOUSE_Y = 9.906 + 0.03;
const HOUSE_COLLIDER_HEIGHT = 12.0;

const SHED = { x: 30, z: -31 };
const SHED_Y_OFFSET = -0.3048;

const LIGHTHOUSE = {
  x: 13.1564,
  z: 9.9946,
  radius: 4.7,
  height: 20.0,
};

const BOULDERS = [
  [-11.5, -122, 5.5],
  [29.5, -115.5, 6.2],
  [-34, -99, 5.8],
  [45, -93.5, 6.5],
  [8.5, -102.5, 5.4],
  [39.5, -86, 6.0],
  [-44, -76.5, 6.6],
  [7, -85, 5.6],
  [-42.5, -87, 6.3],
  [16, -70, 5.7],
  [-31.5, -59.5, 6.4],
  [19, -60.5, 5.3],
  [-44, -52.5, 6.1],
  [8.5, -51.5, 5.8],
  [7.5, -41.5, 6.5],
  [15, -36, 5.9],
] as const;

const SHARED_BOX_GEOM = new THREE.BoxGeometry(1, 1, 1);
const SHARED_CYLINDER_GEOM = new THREE.CylinderGeometry(1, 1, 1, 8);

function addBox(
  group: THREE.Group,
  name: string,
  position: [number, number, number],
  size: [number, number, number],
) {
  const mesh = new THREE.Mesh(SHARED_BOX_GEOM, COLLIDER_MATERIAL);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...size);
  mesh.userData.stElmoCollision = true;
  mesh.userData.stElmoCollider = true;
  mesh.userData.stElmoColliderShape = "box";
  mesh.userData.stElmoHalfX = size[0] * 0.5;
  mesh.userData.stElmoHalfY = size[1] * 0.5;
  mesh.userData.stElmoHalfZ = size[2] * 0.5;
  group.add(mesh);
}

function addCylinder(
  group: THREE.Group,
  name: string,
  position: [number, number, number],
  radius: number,
  height: number,
) {
  const mesh = new THREE.Mesh(SHARED_CYLINDER_GEOM, COLLIDER_MATERIAL);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(radius, height, radius);
  mesh.userData.stElmoCollision = true;
  mesh.userData.stElmoCollider = true;
  mesh.userData.stElmoColliderShape = "cylinder";
  mesh.userData.stElmoRadius = radius;
  mesh.userData.stElmoHalfY = height * 0.5;
  group.add(mesh);
}

function addHollowCylinder(
  group: THREE.Group,
  name: string,
  position: [number, number, number],
  radius: number,
  height: number,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 32, 1, true),
    COLLIDER_MATERIAL,
  );
  mesh.name = name;
  mesh.position.set(...position);
  mesh.userData.stElmoCollision = true;
  mesh.userData.stElmoCollider = true;
  mesh.userData.stElmoColliderShape = "hollow-cylinder";
  mesh.userData.stElmoRadius = radius;
  mesh.userData.stElmoHalfY = height * 0.5;
  group.add(mesh);
  return mesh;
}

function addAnnularFloor(
  group: THREE.Group,
  name: string,
  center: [number, number, number],
  innerRadius: number,
  outerRadius: number,
  thickness: number = 0.25,
  thetaSegments: number = 64,
) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: thetaSegments,
  });
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, COLLIDER_MATERIAL);
  mesh.name = name;
  mesh.position.set(...center);
  mesh.userData.stElmoFloor = true;
  mesh.userData.stElmoColliderFloor = true;
  group.add(mesh);
  return mesh;
}

function addFloorBox(
  group: THREE.Group,
  name: string,
  position: [number, number, number],
  size: [number, number, number],
  isStair: boolean = false,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    COLLIDER_MATERIAL,
  );
  mesh.name = name;
  mesh.position.set(...position);
  mesh.userData.stElmoFloor = true;
  mesh.userData.stElmoColliderFloor = true;
  mesh.userData.stElmoHalfX = size[0] * 0.5;
  mesh.userData.stElmoHalfY = size[1] * 0.5;
  mesh.userData.stElmoHalfZ = size[2] * 0.5;
  if (isStair) {
    mesh.userData.stElmoStairStep = true;
  }
  group.add(mesh);
}

function buildStaticColliders() {
  const group = new THREE.Group();
  group.name = "st-elmo-gameplay-colliders-static";
  group.userData.stElmoColliderRoot = true;

  // Temporary QA diagnostics: expose the actual static collider footprint so
  // the camera-side collision scanner can be verified against the live scene.
  if (typeof window !== "undefined") {
    const debugColliders: Array<{
      name: string;
      shape: string | undefined;
      x: number;
      z: number;
      halfX: number | undefined;
      halfZ: number | undefined;
    }> = [];

    const originalAddBox = addBox;
    const originalAddCylinder = addCylinder;

    // The static collider group is intentionally inspected after construction
    // below. This hook is replaced immediately after all colliders are built.
    void originalAddBox;
    void originalAddCylinder;

    group.userData.stElmoGetColliderDebug = () =>
      group.children
        .filter((child): child is THREE.Mesh => child instanceof THREE.Mesh)
        .map((mesh) => ({
          name: mesh.name,
          shape: mesh.userData.stElmoColliderShape,
          x: mesh.position.x,
          z: mesh.position.z,
          halfX: mesh.userData.stElmoHalfX,
          halfZ: mesh.userData.stElmoHalfZ,
        }));
  }

  // KEEPER HOUSE
  // Precise solid architectural footprint. The front porch (Z in [3.12, 4.78], X in [-1.5, 5.0])
  // and front porch steps remain completely outside the blocker so the player can
  // comfortably approach the house, stand on the porch, access the front door, and exit
  // without clipping into collisions.
  // 1. Main enclosed house body: from rear wall (Z = -7.33) to front facade (Z = 3.12).
  addBox(
    group,
    "st-elmo-house-main-body",
    [0.20, 6.0, -2.10],
    [12.1, 12.0, 10.45],
  );

  // 2. West Victorian bay window projection: extends forward from front facade (Z = 3.12 to 5.70)
  // on the West flank (X in [-5.85, -1.80]).
  addBox(
    group,
    "st-elmo-house-west-bay",
    [-3.82, 6.0, 4.41],
    [4.05, 12.0, 2.58],
  );

  // 3. Porch safety boundaries (railings):
  // East side porch railing (X = 4.90, Z in [3.12, 4.55])
  addBox(
    group,
    "st-elmo-house-porch-rail-east",
    [4.90, 1.1, 3.84],
    [0.25, 1.2, 1.44],
  );
  // Front-right railing (X in [1.73, 4.90] at Z = 4.52)
  addBox(
    group,
    "st-elmo-house-porch-rail-front-right",
    [3.31, 1.1, 4.52],
    [3.18, 1.2, 0.25],
  );
  // Front-left railing (X in [-1.50, 0.05] at Z = 4.52)
  addBox(
    group,
    "st-elmo-house-porch-rail-front-left",
    [-0.72, 1.1, 4.52],
    [1.56, 1.2, 0.25],
  );

  // 4. Exterior cellar bulkhead doors on rear facade (X in [-1.91, -0.26], Z in [-8.95, -7.33])
  addBox(
    group,
    "st-elmo-house-cellar-bulkhead",
    [-1.084, 1.05, -8.16],
    [1.65, 0.80, 1.65],
  );

  // MAINTENANCE SHED
  // Precise L-shaped architectural footprint matching the GLB exterior model.
  // East wing projects further south (Z to -28.2), while West wing terminates at
  // the south entrance door wall (Z = -30.7) so the player can approach and interact
  // with the door without clipping collision boundaries.
  const shedGroundY = stElmoTerrainHeight(SHED.x, SHED.z) + SHED_Y_OFFSET;
  const shedHeight = 6.75;

  // 1. East Wing (projecting heavy utility bay)
  addBox(
    group,
    "st-elmo-shed-solid-body",
    [32.10, shedGroundY + shedHeight / 2, -31.20],
    [5.00, shedHeight, 6.00],
  );

  // 2. West Wing (workshop behind the entrance door)
  addBox(
    group,
    "st-elmo-shed-west-wing",
    [27.50, shedGroundY + shedHeight / 2, -32.45],
    [4.20, shedHeight, 3.50],
  );

  // 3. Shed Porch Platform & Steps
  // 3. Shed Porch Platform & Steps
  // The shed model includes an elevated timber porch deck (Y = 1.240) and two steps
  // (Y = 0.827, Y = 1.084) leading down to the ground terrain (Y ~ 0.65 - 0.71).
  // Tagging these as floors and walkable stair steps allows the player to walk up
  // the steps and stand on the porch deck instead of clipping through the deck boards.
  
  // Porch Platform Deck (Y = 1.240, Z from -30.65 to -28.55, X in [25.50, 29.50])
  addFloorBox(
    group,
    "st-elmo-shed-porch-deck",
    [27.50, 1.14, -29.60],
    [4.00, 0.20, 2.10],
    true,
  );

  // Porch Step 2 (upper step: Y = 1.084, Z from -28.60 to -28.20, X in [25.80, 27.43])
  addFloorBox(
    group,
    "st-elmo-shed-porch-step-2",
    [26.61, 0.984, -28.40],
    [1.80, 0.20, 0.40],
    true,
  );

  // Porch Step 1 (lower step: Y = 0.827, Z from -28.25 to -27.85, X in [25.80, 27.43])
  addFloorBox(
    group,
    "st-elmo-shed-porch-step-1",
    [26.61, 0.727, -28.05],
    [1.80, 0.20, 0.40],
    true,
  );

  // Porch West Edge Barrier (prevents walking through the side of the raised platform)
  addBox(
    group,
    "st-elmo-shed-porch-west-skirt",
    [25.48, 0.85, -29.35],
    [0.16, 0.80, 2.60],
  );

  // Porch Front East Skirt (prevents walking through the raised deck edge where there are no steps)
  addBox(
    group,
    "st-elmo-shed-porch-front-skirt",
    [28.46, 0.85, -28.55],
    [2.07, 0.80, 0.16],
  );

  // LIGHTHOUSE EXTERIOR ARCHITECTURAL COLLIDERS
  // 1. Tower base body (ground to balcony level)
  addCylinder(
    group,
    "st-elmo-lighthouse-base-collider",
    [LIGHTHOUSE.x, 2.375, LIGHTHOUSE.z],
    3.35,
    4.75,
  );

  // 2. Tower upper shaft (above balcony level)
  addCylinder(
    group,
    "st-elmo-lighthouse-shaft-collider",
    [LIGHTHOUSE.x, 4.75 + 12.625, LIGHTHOUSE.z],
    2.80,
    25.25,
  );

  // 3. Level 1 Balcony Walkway Floor (Y = 4.752m, continuous 360° ring from R = 2.75m to 4.60m)
  addAnnularFloor(
    group,
    "st-elmo-lighthouse-balcony-floor-ring",
    [LIGHTHOUSE.x, 4.752, LIGHTHOUSE.z],
    2.75,
    4.60,
    0.25,
    64,
  );

  // Outer Safety Railing (radius = 4.55m, hollow-cylinder volume from Y = 4.752m to 6.002m)
  // Keeps the player safely within the walkway corridor (R <= 4.15m) and prevents walking through or falling off the railing.
  addHollowCylinder(
    group,
    "st-elmo-lighthouse-balcony-railing-barrier",
    [LIGHTHOUSE.x, 4.752 + 0.625, LIGHTHOUSE.z],
    4.55,
    1.25,
  );

  // Major ground boulders/rocks.
  BOULDERS.forEach(([x, z, targetSize], index) => {
    const radius = Math.max(1.55, targetSize * 0.46);
    const y = stElmoTerrainHeight(x, z) + radius * 0.30;
    addCylinder(
      group,
      `st-elmo-boulder-collider-${index + 1}`,
      [x, y, z],
      radius,
      Math.max(1.2, radius * 1.5),
    );
  });

  // PLAYABLE AREA BOUNDARY COLLIDERS (compact 60 m radius approximate)
addBox(group, "st-elmo-boundary-north", [10, 6.0, 60], [120, 12, 4]);
addBox(group, "st-elmo-boundary-south", [10, 6.0, -60], [120, 12, 4]);
addBox(group, "st-elmo-boundary-east", [70, 6.0, 0], [4, 12, 120]);
addBox(group, "st-elmo-boundary-west", [-50, 6.0, 0], [4, 12, 120]);
addBox(group, "st-elmo-boundary-ne", [50, 6.0, 30], [30, 12, 30]);
addBox(group, "st-elmo-boundary-nw", [-30, 6.0, 30], [30, 12, 30]);
addBox(group, "st-elmo-boundary-se", [50, 6.0, -30], [30, 12, 30]);
addBox(group, "st-elmo-boundary-sw", [-30, 6.0, -30], [30, 12, 30]);


  if (typeof window !== "undefined") {
    const debug = group.userData.stElmoGetColliderDebug as
      (() => Array<{ name: string; shape: string | undefined; x: number; z: number; halfX: number | undefined; halfZ: number | undefined }>) | undefined;
    if (debug) {
      const entries = debug();
      const names = new Set(entries.map((entry) => entry.name));
      const find = (name: string) => entries.find((entry) => entry.name === name);
      const house = find("st-elmo-house-solid-body");
      const shed = find("st-elmo-shed-solid-body");
      const lighthouse = find("st-elmo-lighthouse-exterior-collider");
      const boulders = entries.filter((entry) => entry.name.startsWith("st-elmo-boulder-collider-"));
      console.log("[ST ELMO COLLISION QA]", {
        staticCount: entries.length,
        house: house ? { x: house.x, z: house.z, halfX: house.halfX, halfZ: house.halfZ } : "MISSING",
        shed: shed ? { x: shed.x, z: shed.z, halfX: shed.halfX, halfZ: shed.halfZ } : "MISSING",
        lighthouse: lighthouse ? { x: lighthouse.x, z: lighthouse.z, radius: lighthouse.halfX ?? "cylinder" } : "MISSING",
        boulders: boulders.length,
        names: [
          names.has("st-elmo-house-solid-body") ? "house:OK" : "house:MISSING",
          names.has("st-elmo-shed-solid-body") ? "shed:OK" : "shed:MISSING",
          names.has("st-elmo-lighthouse-exterior-collider") ? "lighthouse:OK" : "lighthouse:MISSING",
        ],
      });
    }
  }

  return group;
}

function isTreeInstancedMesh(object: THREE.Object3D): object is THREE.InstancedMesh {
  if (!(object instanceof THREE.InstancedMesh)) return false;

  // Grass can live inside a group whose name contains "tree" (for example,
  // tree-base-grass chunks). Exclude explicitly tagged grass meshes and any
  // grass-named ancestor BEFORE testing tree names, so grass never becomes a
  // forest of invisible trunk colliders.
  let node: THREE.Object3D | null = object;
  while (node) {
    const name = node.name.toLowerCase();
    if (
      node.userData.stElmoTreeBaseGrass === true ||
      node.userData.stElmoAuthoredGLBGrass === true ||
      name.includes("grass")
    ) {
      return false;
    }
    node = node.parent;
  }

  // The vegetation system often gives the InstancedMesh an empty/generated
  // name. Identify actual tree populations by the mesh itself OR any ancestor.
  node = object;
  while (node) {
    const name = node.name.toLowerCase();
    if (
      name.includes("tree") ||
      name.includes("pine") ||
      name.includes("fir") ||
      name.includes("forest-tree")
    ) return true;
    node = node.parent;
  }

  return false;
}

function isShorelineBoulderInstancedMesh(object: THREE.Object3D): object is THREE.InstancedMesh {
  if (!(object instanceof THREE.InstancedMesh)) return false;

  // StElmoRockyShoreline names its rendered boulder/mossy-rock batches with
  // these prefixes. Bedrock meshes are ordinary Meshes and are deliberately
  // excluded, because this pass is for discrete boulder collision only.
  const name = object.name.toLowerCase();
  return (
    name.includes("st-elmo-coastal-boulder-") ||
    name.includes("st-elmo-coastal-mossy-")
  );
}

function rebuildTreeColliders(scene: THREE.Scene, group: THREE.Group) {
  while (group.children.length) {
    const child = group.children.pop();
    child?.parent?.remove(child);
  }

  const instanceMatrix = new THREE.Matrix4();
  const worldMatrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();

  scene.updateMatrixWorld(true);

  const seenTreePlacements = new Set<string>();
  const seenBoulderPlacements = new Set<string>();

  scene.traverse((object) => {
    if (object.userData.stElmoColliderRoot) return;

    if (isShorelineBoulderInstancedMesh(object)) {
      const boulderMatrix = new THREE.Matrix4();
      const boulderWorldMatrix = new THREE.Matrix4();
      const boulderPosition = new THREE.Vector3();
      const boulderScale = new THREE.Vector3();
      const boulderQuaternion = new THREE.Quaternion();

      object.geometry.computeBoundingSphere();
      const nativeRadius = object.geometry.boundingSphere?.radius ?? 0.5;

      for (let i = 0; i < object.count; i += 1) {
        object.getMatrixAt(i, boulderMatrix);
        boulderWorldMatrix.multiplyMatrices(object.matrixWorld, boulderMatrix);
        boulderWorldMatrix.decompose(
          boulderPosition,
          boulderQuaternion,
          boulderScale,
        );

        // The shoreline prototypes are normalized to a 1m maximum dimension.
        // Use their actual X/Z footprint, with a modest reduction so the player
        // can brush around irregular edges instead of hitting an oversized sphere.
        const radius = THREE.MathUtils.clamp(
          nativeRadius * Math.max(boulderScale.x, boulderScale.z) * 0.90,
          0.35,
          3.5,
        );

        const boulderKey = `${boulderPosition.x.toFixed(4)}:${boulderPosition.z.toFixed(4)}`;
        if (seenBoulderPlacements.has(boulderKey)) continue;
        seenBoulderPlacements.add(boulderKey);

        const collider = new THREE.Mesh(
          SHARED_CYLINDER_GEOM,
          COLLIDER_MATERIAL,
        );
        collider.name = `${object.name}-boulder-collider-${i}`;
        collider.position.set(boulderPosition.x, boulderPosition.y + 0.75, boulderPosition.z);
        collider.scale.set(radius, 1.5, radius);
        collider.userData.stElmoCollision = true;
        collider.userData.stElmoCollider = true;
        collider.userData.stElmoBoulderCollider = true;
        collider.userData.stElmoColliderShape = "cylinder";
        collider.userData.stElmoRadius = radius;
        collider.userData.stElmoHalfY = 0.75;
        group.add(collider);
      }

      return;
    }

    if (!isTreeInstancedMesh(object)) return;

    for (let i = 0; i < object.count; i += 1) {
      object.getMatrixAt(i, instanceMatrix);
      worldMatrix.multiplyMatrices(object.matrixWorld, instanceMatrix);
      worldMatrix.decompose(position, quaternion, scale);

      const treeKey = `${position.x.toFixed(4)}:${position.z.toFixed(4)}`;
      if (seenTreePlacements.has(treeKey)) continue;
      seenTreePlacements.add(treeKey);

      const name = object.name.toLowerCase();
      const isLargeTree =
        name.includes("large") ||
        name.includes("fir-tree") ||
        name.includes("forest-tree");

      // Trunk-only footprint. The canopy is intentionally ignored.
      const radius = isLargeTree
        ? THREE.MathUtils.clamp(Math.max(scale.x, scale.z) * 0.045, 0.45, 1.25)
        : 0.28;

      const terrainY = stElmoTerrainHeight(position.x, position.z) - 0.05;
      const height = isLargeTree ? 4.0 : 2.4;

      const collider = new THREE.Mesh(
        SHARED_CYLINDER_GEOM,
        COLLIDER_MATERIAL,
      );
      collider.name = `${object.name}-trunk-collider-${i}`;
      collider.position.set(position.x, terrainY + height / 2, position.z);
      collider.scale.set(radius, height, radius);
      collider.userData.stElmoCollision = true;
      collider.userData.stElmoCollider = true;
      collider.userData.stElmoTreeCollider = true;
      collider.userData.stElmoColliderShape = "cylinder";
      collider.userData.stElmoRadius = radius;
      collider.userData.stElmoHalfY = height * 0.5;
      group.add(collider);
    }
  });

  return {
    dedupedTreePlacements: seenTreePlacements.size,
    dedupedBoulderPlacements: seenBoulderPlacements.size,
  };
}

export default function StElmoGameplayColliders() {
  const { scene } = useThree();
  const staticColliders = useMemo(() => buildStaticColliders(), []);
  const treeGroupRef = useRef<THREE.Group>(null);
  const scanClock = useRef(0);
  const lastTreeSignature = useRef("");
  const stableScanCount = useRef(0);

  useEffect(() => {
    const group = treeGroupRef.current;
    return () => {
      if (group) {
        // Dynamic colliders borrow the module-level shared box/cylinder geometry
        // and invisible collider material. Removing them is sufficient; those
        // shared resources must never be disposed here.
        while (group.children.length > 0) {
          group.remove(group.children[0]);
        }
      }

      // Static colliders own the hollow-cylinder, annular-floor, and floor-box
      // geometries created inside buildStaticColliders(). The ordinary box and
      // cylinder primitives use module-level shared geometry and are protected.
      const ownedGeometries = new Set<THREE.BufferGeometry>();
      staticColliders.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if (object.geometry === SHARED_BOX_GEOM || object.geometry === SHARED_CYLINDER_GEOM) return;
        ownedGeometries.add(object.geometry);
      });
      ownedGeometries.forEach((geometry) => geometry.dispose());
    };
  }, [staticColliders]);

  useFrame((_, delta) => {
    const group = treeGroupRef.current;
    if (!group) return;

    scanClock.current -= delta;
    if (scanClock.current > 0) return;

    const dynamicParts: string[] = [];
    let treeMeshCount = 0;
    let treeInstanceCount = 0;
    let boulderMeshCount = 0;
    let boulderInstanceCount = 0;

    scene.traverse((object) => {
      if (isTreeInstancedMesh(object)) {
        treeMeshCount += 1;
        treeInstanceCount += object.count;
        dynamicParts.push(`tree:${object.uuid}:${object.count}`);
      }
      if (isShorelineBoulderInstancedMesh(object)) {
        boulderMeshCount += 1;
        boulderInstanceCount += object.count;
        dynamicParts.push(`boulder:${object.uuid}:${object.count}`);
      }
    });
    const dynamicSignature = dynamicParts.sort().join("|");

    if (dynamicSignature !== lastTreeSignature.current) {
      const deduped = rebuildTreeColliders(scene, group);
      // The camera caches collision meshes at startup and on this scene-updated
      // event. Rebuilding thousands of dynamic tree/boulder colliders changes the
      // collision set without changing the React scene tree, so explicitly notify
      // the camera after the generated meshes have been attached.
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("st-elmo:scene-updated"));
      }
      lastTreeSignature.current = dynamicSignature;
      stableScanCount.current = 0;
      scanClock.current = 0.75;
      console.log("[ST ELMO COLLISION]", {
        treeMeshes: treeMeshCount,
        treeInstances: treeInstanceCount,
        shorelineBoulderMeshes: boulderMeshCount,
        shorelineBoulderInstances: boulderInstanceCount,
        generatedDynamicColliders: group.children.length,
        ...deduped,
      });
    } else {
      stableScanCount.current += 1;
      // Exponential backoff up to 10s once scene instances have stabilized
      scanClock.current = Math.min(10.0, 0.75 * Math.pow(1.5, Math.min(stableScanCount.current, 8)));
    }
  });

  return (
    <group name="st-elmo-gameplay-colliders" visible={false}>
      <primitive object={staticColliders} dispose={null} />
      <group
        ref={treeGroupRef}
        name="st-elmo-tree-trunk-colliders"
      />
    </group>
  );
}


