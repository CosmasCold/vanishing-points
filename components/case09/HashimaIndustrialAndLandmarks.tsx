"use client";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BEACON, SHRINE, SOURCE_GEOGRAPHY } from "./hashimaSurvey";
import { createHashimaMaterials, type HashimaMaterialSet } from "./hashimaMaterials";
import { createHashimaConcreteEdgeGeometry } from "./hashimaConcreteEdgeGeometry";
import { HashimaLighthouseV3 } from "./HashimaLighthouseV3";
import { HashimaBlock65FullV1 } from "./HashimaBlock65FullV1";
import {
  createFracturedRockGeometry,
  createPipeGeometry,
  createPressureVesselGeometry,
  createSiloGeometries,
  createConveyorHeadPulleyGeometry,
  createTroughingIdlerSetGeometry,
  createPillowBlockBearingGeometry,
  createIndustrialMotorGeometry,
  createSpeedReducerGearboxGeometry,
  createForgedTurnbuckleGeometry,
  createLadderSafetyCageGeometry,
  createThickenerStairFlightGeometry,
  createThickenerStairFoundationGeometry,
  createThickenerCounterfortButtressGeometry,
  createCatwalkBridgeRefinedGeometry,
  createSlurryFeedTrestleBentGeometry,
  createFlangedSlurryPipeSpoolGeometry,
  createCenterStillingFeedWellGeometry,
  createPostTensioningBandClampGeometry,
  createOliverRotaryDrumFilterGeometry,
  createOliverFilterVatGeometry,
  createOliverFoundationPlinthGeometry,
  createFilterPortalFrameBentGeometry,
  createVacuumReceiverVesselGeometry,
  createIndustrialFireTankBasinGeometry,
  createTankCounterfortButtressGeometry,
  createConicalSlurryTankGeometry,
  createIndustrialCentrifugalPumpGeometry,
  createFlangedGateValveGeometry,
  createTankCatwalkAndStairGeometry,
  createShaft4CollarConcreteGeometry,
  createShaft4CollarSteelGeometry,
  createShaft4HeadframePierGeometry,
  createShaft4WindTunnelGeometry,
  createMainFanRoomAndEvaseeGeometry,
  createAirCompressorPlinthsGeometry,
  createAirCompressorReceiversGeometry,
  createBaumWasherBentsGeometry,
  createBaumWasherMachineryGeometry,
  createBlock71ConcreteGeometry,
  createBlock71SteelTrussGeometry,
  createBlock71GymInteriorGeometry,
  createBlock71GroundFloorInteriorGeometry,
  createSchool70BridgeGeometry,
  createBlock57ConcreteRuinGeometry,
  createBlock57CollapseSlabsGeometry,
  createBlock57MetalShoringGeometry,
  createBlock57DebrisGeometry,
  createBlock57VegetationGeometry,
  createHospitalConcreteGeometry,
  createHospitalInteriorsGeometry,
  createHospitalMedicalPropsGeometry,
  createHospitalMetalDetailGeometry,
  createHospitalDebrisGeometry,
  createHospitalVegetationGeometry,
  createBlowerConcreteGeometry,
  createBlowerMachineryGeometry,
  createBlowerSteelGeometry,
  createBlowerDebrisGeometry,
  createBlowerVegetationGeometry,
  createDolphinSouthConcreteGeometry,
  createDolphinSouthSteelGeometry,
  createDolphinSouthPipesGeometry,
  createDolphinSouthDebrisGeometry,
  createDolphinSouthVegetationGeometry,
  createShaft2ConcreteGeometry,
  createShaft2SteelGeometry,
  createShaft2MachineryGeometry,
  createShaft2DebrisGeometry,
  createShaft2VegetationGeometry,
  createWorkshopConcreteGeometry,
  createWorkshopSteelGeometry,
  createWorkshopMachineryGeometry,
  createWorkshopDebrisGeometry,
  createWorkshopVegetationGeometry,
  createOfficeConcreteGeometry,
  createOfficeBrickGeometry,
  createOfficeSteelGeometry,
  createOfficeTileGeometry,
  createOfficeDebrisGeometry,
  createOfficeVegetationGeometry,
  createMeetingConcreteGeometry,
  createMeetingSteelGeometry,
  createMeetingInteriorGeometry,
  createMeetingDebrisGeometry,
  createMeetingVegetationGeometry,
  createProwConcreteGeometry,
  createProwSteelGeometry,
  createProwInteriorGeometry,
  createProwDebrisGeometry,
  createProwVegetationGeometry,
  createBlock3ConcreteGeometry,
  createBlock3SteelGeometry,
  createBlock3InteriorGeometry,
  createBlock3DebrisGeometry,
  createBlock3VegetationGeometry,
  createBlock8ConcreteGeometry,
  createBlock8TimberGeometry,
  createBlock8SteelGeometry,
  createBlock8DebrisGeometry,
  createBlock8VegetationGeometry,
} from "./hashimaDetailGeometry";
import {
  createReservoirAccessGeometry,
  createReservoirGeometry,
} from "./hashimaReservoirGeometry";
import { RESERVOIR_FRAME } from "./hashimaReservoirPlan";

type BoxMatKey =
  | "concrete"
  | "plaster"
  | "brick"
  | "rust"
  | "darkIron"
  | "interior"
  | "wood"
  | "glass"
  | "whiteConcrete"
  | "rubble"
  | "edgeConcrete"
  | "chunkA"
  | "chunkB"
  | "chunkC"
  | "pipeRust"
  | "pipeIron"
  | "idler"
  | "turnbuckle"
  | "thickenerButtress"
  | "trestleBent"
  | "bandClamp"
  | "filterPortal"
  | "oliverPlinth"
  | "oliverVat"
  | "vacuumReceiver"
  | "tankButtress"
  | "tankPump"
  | "tankValve"
  | "shaft4Pier";

interface Props {
  materials?: HashimaMaterialSet;
  boxGeo?: THREE.BufferGeometry;
}

function InstancedBoxes({
  geometry,
  material,
  matrices,
  castShadow = true,
  receiveShadow = true,
  name,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: readonly THREE.Matrix4[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  name: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || !matrices.length) return;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices, geometry, material]);
  if (!matrices.length) return null;
  return (
    <instancedMesh
      key={`${name}-${matrices.length}`}
      ref={ref}
      name={name}
      args={[geometry, material, matrices.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
}


/**
 * Hizen Hashima light: white group flash every 3 s (JCG 6345), a small sealed
 * optic and a low-cost rotating beam. No shadow pass; the emissive core and the
 * two additive cones are the only extra draw calls.
 */
/**
 * Reference-informed 2013 east conveyor ruins, visual geometry only.
 * Vertices are baked in the scene's existing WORLD coordinates.
 */
function HashimaEastConveyorRuinsV3() {
  const gltf = useLoader(GLTFLoader, "/objects/hashima_east_conveyor_ruins_v3.glb");
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  useEffect(() => {
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = true;
      }
    });
  }, [scene]);
  return <primitive name="hashima-east-conveyor-ruins-v3" object={scene} />;
}

export default function HashimaIndustrialAndLandmarks({
  materials: externalMaterials,
  boxGeo: externalBoxGeo,
}: Props = {}) {
  const ownMaterials = useMemo(() => createHashimaMaterials(), []);
  const ownBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const materials = externalMaterials ?? ownMaterials;
  const boxGeo = externalBoxGeo ?? ownBox;
  const { buckets, customGeos } = useMemo(() => {
    const buckets: Record<BoxMatKey, THREE.Matrix4[]> = {
      concrete: [],
      plaster: [],
      brick: [],
      rust: [],
      darkIron: [],
      interior: [],
      wood: [],
      glass: [],
      whiteConcrete: [],
      rubble: [],
      edgeConcrete: [],
      chunkA: [],
      chunkB: [],
      chunkC: [],
      pipeRust: [],
      pipeIron: [],
      idler: [],
      turnbuckle: [],
      thickenerButtress: [],
      trestleBent: [],
      bandClamp: [],
      filterPortal: [],
      oliverPlinth: [],
      oliverVat: [],
      vacuumReceiver: [],
      tankButtress: [],
      tankPump: [],
      tankValve: [],
      shaft4Pier: [],
    };
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();

    const addBox = (
      mat: BoxMatKey,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      e.set(rx, ry, rz, "YXZ");
      q.setFromEuler(e);
      pos.set(x, y, z);
      scl.set(sx, sy, sz);
      buckets[mat].push(new THREE.Matrix4().compose(pos, q, scl));
    };

    const addBeamBetween = (
      mat: BoxMatKey,
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      thickness: number,
      height = thickness,
    ) => {
      const dx = bx - ax;
      const dy = by - ay;
      const dz = bz - az;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) return;
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(1, 0, 0),
        dir,
      );
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
        quat,
        new THREE.Vector3(len, height, thickness),
      );
      buckets[mat].push(m);
    };

    /** Round-section pipe run, diameters in metres. */
    const addPipeBetween = (
      mat: "pipeRust" | "pipeIron",
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      diameter: number,
    ) => {
      const dx = bx - ax;
      const dy = by - ay;
      const dz = bz - az;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) return;
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(1, 0, 0),
        dir,
      );
      buckets[mat].push(
        new THREE.Matrix4().compose(
          new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
          quat,
          new THREE.Vector3(len, diameter, diameter),
        ),
      );
    };

    // Fractured rubble rotates through three break patterns so piles read as
    // stone rather than repeated blocks.
    let chunkCursor = 0;
    const addChunk = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      const key: BoxMatKey = (["chunkA", "chunkB", "chunkC"] as const)[
        chunkCursor % 3
      ];
      chunkCursor++;
      addBox(key, x, y, z, sx, sy, sz, ry, rx, rz);
    };

    const addIdler = (x: number, y: number, z: number, ry = 0, scale = 1.0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.idler.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(scale, scale, scale),
        ),
      );
    };

    const addTurnbuckleAt = (
      x: number,
      y: number,
      z: number,
      dirX: number,
      dirY: number,
      dirZ: number,
      scale = 1.0,
    ) => {
      const dir = new THREE.Vector3(dirX, dirY, dirZ).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir,
      );
      buckets.turnbuckle.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(scale, scale, scale),
        ),
      );
    };

    const addThickenerButtressAt = (
      x: number,
      y: number,
      z: number,
      ry = 0,
      scale = 1.0,
    ) => {
      const euler = new THREE.Euler(0, ry, 0);
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.thickenerButtress.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(scale, scale, scale),
        ),
      );
    };

    const addTrestleBentAt = (
      x: number,
      y: number,
      z: number,
      ry = 0,
      scale = 1.0,
    ) => {
      const euler = new THREE.Euler(0, ry, 0);
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.trestleBent.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(scale, scale, scale),
        ),
      );
    };

    const addBandClampAt = (
      x: number,
      y: number,
      z: number,
      ry = 0,
      scale = 1.0,
    ) => {
      const euler = new THREE.Euler(0, ry, 0);
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.bandClamp.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(scale, scale, scale),
        ),
      );
    };

    const addFilterPortalAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.filterPortal.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addOliverPlinthAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.oliverPlinth.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addOliverVatAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.oliverVat.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addVacuumReceiverAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.vacuumReceiver.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addTankButtressAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.tankButtress.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addTankPumpAt = (x: number, y: number, z: number, ry = 0) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.tankPump.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addTankValveAt = (
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      const euler = new THREE.Euler(rx, ry, rz, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.tankValve.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    const addShaft4PierAt = (
      x: number,
      y: number,
      z: number,
      ry = 0,
    ) => {
      const euler = new THREE.Euler(0, ry, 0, "YXZ");
      const quat = new THREE.Quaternion().setFromEuler(euler);
      buckets.shaft4Pier.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    };

    // =========================================================================
    // 1. CIRCULAR COAL THICKENER (20.8m Dia Dorr Settling Tank, tx=60.7, tz=40.6)
    //    Historically documented mechanical coal-washing settling basin
    // =========================================================================
    const tx = 60.7;
    const tz = 40.6;
    const tR = 10.2;

    const catStartX = tx - 10.4; // 50.3
    const catEndX = tx; // 60.7

    // 16 Bespoke Tapered Concrete Counterfort Buttresses (Instanced)
    // Replaces primitive stacked boxes with monolithic tapered buttresses, beveled chamfers,
    // spread foundation footings, coping caps, and cast steel clamp plates.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      addThickenerButtressAt(
        tx + cosA * 10.42,
        4.0,
        tz + sinA * 10.42,
        -a + Math.PI / 2,
      );
    }

    // Horizontal structural steel post-tensioning bands clamped around the circular concrete basin
    for (const by of [4.75, 5.35, 5.95]) {
      for (let s = 0; s < 32; s++) {
        const a0 = (s / 32) * Math.PI * 2;
        const a1 = ((s + 1) / 32) * Math.PI * 2;
        addBeamBetween(
          "rust",
          tx + Math.cos(a0) * 10.42,
          by,
          tz + Math.sin(a0) * 10.42,
          tx + Math.cos(a1) * 10.42,
          by,
          tz + Math.sin(a1) * 10.42,
          0.04,
          0.06,
        );
      }
      // Bolted two-piece post-tensioning band splice clamp boxes at 4 quadrant points
      for (let q = 0; q < 4; q++) {
        const qa = (q / 4) * Math.PI * 2;
        addBandClampAt(
          tx + Math.cos(qa) * 10.45,
          by,
          tz + Math.sin(qa) * 10.45,
          -qa + Math.PI / 2,
        );
      }
    }

    // Inner overflow launder V-notch steel weir bracket plates around the inner rim
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      addBox(
        "darkIron",
        tx + Math.cos(a) * 9.42,
        6.02,
        tz + Math.sin(a) * 9.42,
        0.06,
        0.28,
        0.22,
        -a,
      );
    }

    // Central concrete pier stepped base collar & sludge discharge sump
    addBox("concrete", tx, 4.25, tz, 4.2, 0.5, 4.2);
    addBox("edgeConcrete", tx, 4.55, tz, 3.6, 0.22, 3.6);
    // Sump discharge pipe conduit running westward toward vacuum filter house
    addPipeBetween("pipeIron", tx - 1.2, 4.3, tz, tx - 11.5, 4.3, tz, 0.36);

    // Mechanical central drive mechanism on pier top (y = 6.70m):
    // 1. Cast-iron turntable bull-gear base ring
    addBox("darkIron", tx, 6.75, tz, 2.7, 0.22, 2.7);
    addBox("rust", tx, 6.9, tz, 2.4, 0.12, 2.4);
    // 2. Heavy worm-gear speed reducer casing with split flange and hex bolts
    addBox("darkIron", tx - 0.2, 7.35, tz, 1.6, 0.85, 1.25);
    addBox("darkIron", tx - 0.2, 7.82, tz, 1.3, 0.12, 1.05); // top inspection cover
    addBox("rust", tx - 0.95, 7.35, tz, 0.18, 0.65, 0.65); // bearing retainer cap
    // 3. Cylindrical electric drive motor with cooling fins and terminal junction box
    addBox("darkIron", tx + 0.85, 7.35, tz, 0.75, 0.75, 0.95);
    addBox("rust", tx + 0.85, 7.82, tz + 0.3, 0.24, 0.22, 0.22); // junction box
    // 4. Drive torque cage descending into the settling pool
    for (const [cx, cz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
      addBeamBetween("rust", tx + cx, 6.7, tz + cz, tx + cx * 0.75, 4.6, tz + cz * 0.75, 0.12);
    }
    for (const hoopY of [6.0, 5.2, 4.6]) {
      addBox("darkIron", tx, hoopY, tz, 1.8, 0.08, 1.8);
    }
    // 5. Two submerged radial scraper rake arms (rotated by bridgeAng = 0.38)
    const bridgeAng = 0.38;
    const cosB = Math.cos(bridgeAng);
    const sinB = Math.sin(bridgeAng);
    for (const dir of [-1, 1]) {
      const armEndX = tx + cosB * (dir * 9.4);
      const armEndZ = tz + sinB * (dir * 9.4);
      // Tapered structural angle-iron rake arm
      addBeamBetween("rust", tx + cosB * (dir * 1.2), 4.75, tz + sinB * (dir * 1.2), armEndX, 4.45, armEndZ, 0.14, 0.22);
      // Angled scraper squeegee blades sweeping settled fines toward center well
      for (let s = 1.6; s <= 9.0; s += 1.2) {
        const sx = tx + cosB * (dir * s);
        const sz = tz + sinB * (dir * s);
        addBox("rust", sx, 4.25, sz, 0.45, 0.26, 0.08, -bridgeAng + 0.45 * dir);
      }
    }

    // --- RECONSTRUCTED OVERHEAD SLURRY FEED GANTRY & FLANGED PIPING ---
    // 3 Engineered double-angle A-frame trestle bents (instanced via customGeos.trestleBent)
    const gantryBents: readonly [number, number][] = [
      [45.8, 26.2],
      [51.2, 31.5],
      [56.5, 36.8],
    ];
    const pipeAng = Math.atan2(36.8 - 26.2, 56.5 - 45.8); // ~44.7 deg
    for (let b = 0; b < gantryBents.length; b++) {
      const [bx, bz] = gantryBents[b];
      addTrestleBentAt(bx, 4.0, bz, -(pipeAng + Math.PI / 2));
    }

    // Main 35cm (14-inch) slurry feed pipe running along the trestle bents
    addPipeBetween("pipeRust", 44.0, 8.8, 24.5, 56.5, 8.28, 36.8, 0.38);
    // 8-Bolt raised-face pipe flanges every 4.2m along the run
    for (let f = 0.25; f <= 0.85; f += 0.28) {
      const px = 44.0 + (56.5 - 44.0) * f;
      const pz = 24.5 + (36.8 - 24.5) * f;
      const py = 8.8 + (8.28 - 8.8) * f;
      addBox("darkIron", px, py, pz, 0.54, 0.54, 0.1, -pipeAng);
      // Flange perimeter bolts
      for (let b = 0; b < 8; b++) {
        const ba = (b / 8) * Math.PI * 2;
        addBox("rust", px + Math.cos(ba) * 0.22, py + Math.sin(ba) * 0.22, pz, 0.04, 0.04, 0.14, -pipeAng);
      }
    }

    // At the thickener rim arrival (56.5, 8.28, 36.8):
    // 1. Cast-iron isolation knife-gate valve with rising stem & spoke handwheel
    addBox("darkIron", 56.5, 8.28, 36.8, 0.6, 0.6, 0.35, -pipeAng);
    addBox("rust", 56.5, 8.78, 36.8, 0.08, 0.42, 0.08); // rising stem
    addBox("darkIron", 56.5, 9.02, 36.8, 0.45, 0.05, 0.45); // handwheel rim
    addBox("darkIron", 56.5, 9.02, 36.8, 0.42, 0.04, 0.08); // handwheel cross-spoke
    addBox("darkIron", 56.5, 9.02, 36.8, 0.08, 0.04, 0.42);

    // 2. Cleanout tee with blind flange & drain petcock
    addBox("darkIron", 57.1, 8.24, 37.4, 0.48, 0.48, 0.48, -pipeAng);
    addBox("darkIron", 57.4, 8.24, 37.7, 0.54, 0.54, 0.08, -pipeAng); // blind flange

    // 3. 45-degree elbow & inclined pipe leading directly into center feed well
    addPipeBetween("pipeRust", 57.1, 8.24, 37.4, tx, 7.35, tz, 0.36);
    addPipeBetween("pipeRust", tx, 7.35, tz, tx, 6.45, tz, 0.36); // vertical drop into stilling well

    // The eastern conveyor concrete portal remains are rendered from the independent
    // reference-informed GLB. Do not recreate speculative operational machinery here.

    // =========================================================================
    // 3. OLIVER ROTARY DRUM VACUUM FILTER PLANT (オリバーフィルター室 / OSM 191468790)
    //    x ∈ [35.8, 47.6], z ∈ [-33.8, 13.1] — Historical 2-story RC coal dewatering facility
    // =========================================================================
    // Ground floor industrial concrete slab with chamfered edges
    addBox("concrete", 41.7, 4.12, -10.2, 11.0, 0.24, 46.4);
    addBox("edgeConcrete", 41.7, 4.12, -10.2, 11.2, 0.28, 46.6);

    // 6 Transverse Reinforced Concrete Portal Frame Bents (width 10.6m, height 6.3m, roof cap y=10.3m)
    for (const bz of [-33.2, -24.0, -14.8, -5.6, 3.6, 12.8]) {
      addFilterPortalAt(41.7, 4.0, bz);
    }

    // Longitudinal RC Tie-Beams connecting portal columns along west line (x = 36.4) and east line (x = 47.0)
    for (const cx of [36.4, 47.0]) {
      // Intermediate tie-beams at y = 7.2m (supporting 2F maintenance gallery)
      addBox("concrete", cx, 7.2, -10.2, 0.5, 0.65, 46.0);
      addBox("edgeConcrete", cx, 7.2, -10.2, 0.54, 0.68, 46.0);
      // Roof cap tie-beams at y = 10.0m
      addBox("concrete", cx, 10.0, -10.2, 0.5, 0.6, 46.0);
      addBox("edgeConcrete", cx, 10.0, -10.2, 0.54, 0.64, 46.0);
    }

    // Structural steel diagonal wind bracing in gable bays
    for (const sideX of [36.4, 47.0]) {
      // South bay bracing (z = -33.2 to -24.0)
      addBeamBetween("rust", sideX, 4.4, -33.0, sideX, 7.0, -24.2, 0.08);
      addBeamBetween("rust", sideX, 7.0, -33.0, sideX, 4.4, -24.2, 0.08);
      // North bay bracing (z = 3.6 to 12.8)
      addBeamBetween("rust", sideX, 4.4, 3.8, sideX, 7.0, 12.6, 0.08);
      addBeamBetween("rust", sideX, 7.0, 3.8, sideX, 4.4, 12.6, 0.08);
    }

    // Heavy overhead machinery maintenance monorail I-beam (W300x35, spanning north-south at y = 9.62m)
    addBeamBetween("darkIron", 41.7, 9.62, -26.0, 41.7, 9.62, 5.0, 0.16, 0.3);
    // Chain hoist trolley carriages hanging above Unit 1 and Unit 2
    for (const tz of [-18.0, -2.0]) {
      addBox("darkIron", 41.7, 9.42, tz, 0.32, 0.18, 0.26);
      addBox("rust", 41.7, 9.22, tz, 0.08, 0.24, 0.08);
    }

    // Surviving corrugated galvalume roof sheeting remnants hanging from roof beams
    for (const rz of [-28.0, -8.0, 8.0]) {
      addBox("rust", 41.7, 10.2, rz, 4.5, 0.02, 1.8, 0, 0, 0.12);
    }

    // Monolithic concrete foundation plinths and slurry vats for both filter units
    for (const fz of [-18.0, -2.0]) {
      addOliverPlinthAt(41.7, 4.0, fz);
      addOliverVatAt(41.7, 5.85, fz);
    }

    // Unit 2 (South location z = -18.0): Surviving dismantled trunnion pedestals and axle stub (circa 2013)
    addBox("darkIron", 41.7, 5.85, -18.0 - 2.05, 0.55, 0.45, 0.45);
    addBox("darkIron", 41.7, 5.85, -18.0 + 2.05, 0.55, 0.45, 0.45);
    addBox("rust", 41.7, 5.85, -18.0, 0.36, 0.36, 4.8);

    // Dewatered Coal Cake Collection Conveyor Trench (runs along east side of drums at x = 43.6m)
    addBox("concrete", 43.6, 3.88, -10.0, 1.2, 0.28, 30.0);
    addBox("darkIron", 43.0, 4.02, -10.0, 0.06, 0.06, 30.0);
    addBox("darkIron", 44.2, 4.02, -10.0, 0.06, 0.06, 30.0);
    for (let iz = -24.0; iz <= 4.0; iz += 2.5) {
      addBox("darkIron", 43.6, 3.96, iz, 0.95, 0.06, 0.06);
      addBox("rust", 43.6, 4.02, iz, 0.85, 0.08, 0.08);
    }

    // Upper Maintenance Gallery Catwalk (West bay y = 7.2m, x in [36.4, 38.8], z in [-24.0, 4.0])
    addBox("darkIron", 37.6, 7.22, -10.0, 2.4, 0.04, 28.0);
    // Cantilever steel support brackets under catwalk
    for (const bz of [-24.0, -14.8, -5.6, 3.6]) {
      addBeamBetween("darkIron", 36.4, 6.6, bz, 38.8, 7.2, bz, 0.12);
    }
    // Catwalk East Edge Double Pipe Safety Railing (x = 38.8m)
    addBeamBetween("darkIron", 38.8, 8.32, -24.0, 38.8, 8.32, 4.0, 0.045);
    addBeamBetween("rust", 38.8, 7.82, -24.0, 38.8, 7.82, 4.0, 0.035);
    addBox("rust", 38.8, 7.3, -10.0, 0.02, 0.14, 28.0);
    for (let rz = -24.0; rz <= 4.0; rz += 2.0) {
      addBox("darkIron", 38.8, 7.76, rz, 0.05, 1.1, 0.05);
    }

    // Catwalk Access Stair (x = 37.6m, rising from ground y = 4.0m, z = -28.0m to gallery y = 7.2m, z = -23.8m)
    for (const side of [-0.6, 0.6]) {
      addBeamBetween("darkIron", 37.6 + side, 4.0, -28.0, 37.6 + side, 7.2, -23.8, 0.08, 0.22);
      addBeamBetween("darkIron", 37.6 + side, 5.0, -28.0, 37.6 + side, 8.2, -23.8, 0.045);
      addBeamBetween("rust", 37.6 + side, 4.5, -28.0, 37.6 + side, 7.7, -23.8, 0.035);
      for (let s = 0; s <= 4; s++) {
        const u = s / 4;
        addBox("darkIron", 37.6 + side, 4.5 + u * 3.2, -28.0 + u * 4.2, 0.05, 1.0, 0.05);
      }
    }
    for (let st = 0; st <= 16; st++) {
      const u = st / 16;
      addBox("darkIron", 37.6, 4.1 + u * 3.1, -28.0 + u * 4.2, 1.15, 0.04, 0.28);
    }

    // Yard Vacuum Receivers & Moisture Separators (x = 37.5m, z = -18.5m and -14.2m)
    addVacuumReceiverAt(37.5, 5.1, -18.5);
    addVacuumReceiverAt(37.5, 5.1, -14.2);
    // Flanged Vacuum Header Piping (elevated under 2F catwalk along west portal line x = 37.2m)
    addPipeBetween("pipeRust", 37.5, 5.1, -18.5, 37.2, 6.8, -18.5, 0.24);
    addPipeBetween("pipeRust", 37.5, 5.1, -14.2, 37.2, 6.8, -14.2, 0.24);
    addPipeBetween("pipeRust", 37.2, 6.8, -19.0, 37.2, 6.8, -0.2, 0.28);
    // Overhead branch drop into Unit 1 Oliver distributor valve
    addPipeBetween("pipeRust", 37.2, 6.8, -0.2, 41.7, 6.8, -0.2, 0.22);
    addPipeBetween("pipeRust", 41.7, 6.8, -0.2, 41.7, 5.85, -0.2, 0.22);
    // Centrifugal Filtrate Evacuation Pump Skid
    addBox("concrete", 38.2, 4.25, -11.5, 1.2, 0.3, 1.8);
    addBox("darkIron", 38.2, 4.65, -11.5, 0.65, 0.5, 0.85);
    addPipeBetween("pipeIron", 37.5, 4.3, -14.2, 38.2, 4.65, -11.5, 0.18);
    addPipeBetween("pipeRust", 38.2, 4.65, -11.5, 46.5, 4.65, -11.5, 0.18);

    // Thickener Slurry Feed Pipeline Connection (Underflow from Thickener basin z = 40.6m, routed along East service curb)
    addPipeBetween("pipeRust", 49.2, 4.2, 40.6, 49.2, 4.2, 28.0, 0.32);
    addPipeBetween("pipeRust", 49.2, 4.2, 28.0, 46.5, 4.3, 12.8, 0.32);
    addPipeBetween("pipeRust", 46.5, 4.3, 12.8, 46.5, 4.3, -19.0, 0.28);
    // Feed inlet branch lines into bottom of Unit 1 and Unit 2 vats
    for (const fz of [-18.0, -2.0]) {
      addPipeBetween("pipeRust", 46.5, 4.3, fz, 41.7, 4.4, fz, 0.22);
      addBox("darkIron", 41.7, 4.55, fz, 0.35, 0.35, 0.35);
      addBox("rust", 41.7, 4.85, fz, 0.28, 0.04, 0.28);
    }

    // Concrete Perimeter Spandrel Walls & Portals (leaving unobstructed pedestrian passages)
    // South wall (z = -33.2m, leaving 2.8m main entrance doorway at x in [40.3, 43.1])
    addBox("concrete", 38.4, 4.7, -33.2, 4.0, 1.4, 0.4);
    addBox("concrete", 45.1, 4.7, -33.2, 3.8, 1.4, 0.4);
    addBox("concrete", 41.7, 7.4, -33.2, 2.8, 0.4, 0.4);
    // East apron wall (x = 47.0m, leaving doors at z = -10.0m and z = +3.0m)
    addBox("concrete", 47.0, 4.7, -22.0, 0.4, 1.4, 16.0);
    addBox("concrete", 47.0, 4.7, -3.5, 0.4, 1.4, 9.0);
    addBox("concrete", 47.0, 4.7, 8.0, 0.4, 1.4, 8.0);
    // West hillside wall (x = 36.4m, leaving door at z = -4.0m)
    addBox("concrete", 36.4, 4.7, -19.0, 0.4, 1.4, 10.0);
    addBox("concrete", 36.4, 4.7, 4.0, 0.4, 1.4, 12.0);
    // North wall (z = 12.8m, leaving wide portal connecting to Flotation Plant at x in [38.0, 45.4])
    addBox("concrete", 37.1, 4.7, 12.8, 1.8, 1.4, 0.4);
    addBox("concrete", 46.3, 4.7, 12.8, 1.8, 1.4, 0.4);
    addBox("concrete", 41.7, 7.6, 12.8, 7.4, 0.4, 0.4);

    // Weathered rubble piles and fallen spalled concrete along portal bases
    addChunk(46.2, 4.25, -10.0, 1.1, 0.4, 1.2, 0.3);
    addChunk(37.0, 4.25, -20.0, 0.9, 0.35, 0.9, -0.4);
    addChunk(41.7, 4.25, -26.0, 0.8, 0.3, 0.8, 0.2);
    addChunk(41.7, 4.25, 6.0, 0.95, 0.35, 1.0, 0.5);

    // =========================================================================
    // 4. FROTH FLOTATION MACHINE PLANT (浮選機室 / OSM 507180750)
    //    x ∈ [29.9, 44.3], z ∈ [13.7, 25.3] — Separated microscopic coal fines by froth flotation
    // =========================================================================
    addBox("concrete", 37.0, 4.15, 19.5, 11.5, 0.3, 8.5);
    for (let c = 0; c < 4; c++) {
      const cz = 15.5 + c * 2.5;
      addBox("concrete", 37.0, 5.1, cz, 2.6, 1.6, 2.2);
      addBox("darkIron", 37.0, 5.82, cz, 2.4, 0.14, 2.0);
      addBox("darkIron", 37.0, 6.45, cz, 0.45, 0.95, 0.45);
      addBox("rust", 37.0, 7.05, cz, 0.55, 0.55, 0.55);
      addBox("rust", 38.45, 5.65, cz, 0.32, 0.35, 2.2);
    }
    for (const rz of [14.5, 16.5, 18.5]) {
      addBox("rust", 33.5, 4.85, rz, 0.65, 0.95, 0.65);
    }

    // =========================================================================
    // 5. SHAFT NO. 2 BRICK WINDING HOUSE (winder: x ∈ [-3,23], z ∈ [145,167])
    //    & SHAFT NO. 4 HEADFRAME & AIR COMPRESSOR COMPLEX (OSM 507180752 & 507180751)
    // =========================================================================
    // Concrete winding-drum engine pedestals inside winder
    addBox("concrete", 8.5, 4.95, 155.5, 4.2, 1.9, 6.2);
    addBox("concrete", 14.8, 4.95, 155.5, 3.8, 1.9, 6.2);
    addBox("darkIron", 11.6, 6.3, 155.5, 5.4, 0.75, 0.75);
    addBox("rust", 11.6, 6.3, 153.8, 2.2, 2.1, 2.1, 0, 0, 0.35);
    addBox("rust", 11.6, 6.3, 157.2, 2.2, 2.1, 2.1, 0, 0, 0.15);
    addBox("darkIron", 11.6, 5.4, 153.8, 2.4, 0.45, 0.45);
    addBox("darkIron", 11.6, 5.4, 157.2, 2.4, 0.45, 0.45);
    addBox("rust", 11.6, 9.65, 155.5, 13.6, 0.55, 0.44);
    addBox("darkIron", 11.6, 9.25, 155.5, 1.6, 0.65, 0.85);
    for (const gx of [5.1, 18.1]) {
      addBox("rust", gx, 6.9, 154.7, 0.32, 5.8, 0.32);
      addBox("rust", gx, 6.9, 156.3, 0.32, 5.8, 0.32);
      addBox("rust", gx, 9.55, 155.5, 0.42, 0.38, 1.95);
      addBeamBetween("darkIron", gx, 4.4, 154.7, gx, 9.4, 156.3, 0.08);
    }

    // =========================================================================
    // SHAFT NO. 4 PITHEAD, HEADFRAME PIERS & WINDING PEDESTALS (OSM 507180752)
    // =========================================================================
    const s4x = 40.55;
    const s4z = -101.37;
    const s4y = 4.0;

    // 4 Concrete Headframe Footing Piers (四坑櫓基礎) around the collar
    for (const [dx, dz] of [
      [-3.4, -3.4],
      [3.4, -3.4],
      [-3.4, 3.4],
      [3.4, 3.4],
    ]) {
      addShaft4PierAt(s4x + dx, s4y, s4z + dz, 0);
    }

    // =========================================================================
    // 6. MULTI-TIER INDUSTRIAL PIPE RACK & SUBSTATION (OSM 191468792 & Colliery Yard)
    //    Welded structural steel H-beam bents with concrete footings (z = -88 to 12)
    // =========================================================================
    for (let z = -88; z <= 12; z += 10) {
      addBox("concrete", 49.5, 4.3, z, 0.65, 0.6, 0.65);
      addBox("darkIron", 49.5, 6.8, z, 0.22, 4.4, 0.22);
      addBox("darkIron", 49.5, 7.2, z, 2.2, 0.16, 0.2);
      addBeamBetween("rust", 49.5, 6.4, z, 48.6, 7.2, z, 0.08);
      addBeamBetween("rust", 49.5, 6.4, z, 50.4, 7.2, z, 0.08);
      addBox("darkIron", 49.5, 8.8, z, 2.4, 0.16, 0.2);
    }
    addPipeBetween("pipeRust", 48.8, 7.42, -88, 48.8, 7.42, 12, 0.28);
    addPipeBetween("pipeIron", 50.2, 7.42, -88, 50.2, 7.42, 12, 0.24);
    addPipeBetween("pipeRust", 48.7, 9.02, -88, 48.7, 9.02, 12, 0.2);
    addBox("darkIron", 50.1, 9.02, -38.0, 0.65, 0.12, 100.0);

    // Electrical Substation Transformers (OSM 191468792, x ≈ 27, z ≈ -101)
    for (const tzOff of [-103.5, -99.5]) {
      addBox("concrete", 27.2, 4.35, tzOff, 3.4, 0.7, 2.6);
      addBox("edgeConcrete", 27.2, 4.75, tzOff, 3.6, 0.14, 2.8);
      addBox("darkIron", 27.2, 5.65, tzOff, 2.2, 1.6, 1.5);
      for (const rx of [-0.9, -0.45, 0, 0.45, 0.9]) {
        addBox("rust", 27.2 + rx, 5.65, tzOff + 0.82, 0.08, 1.4, 0.25);
        addBox("rust", 27.2 + rx, 5.65, tzOff - 0.82, 0.08, 1.4, 0.25);
      }
      addBox("darkIron", 27.2, 6.65, tzOff - 0.4, 0.65, 0.55, 1.6);
      for (const insX of [-0.6, 0, 0.6]) {
        addBox("whiteConcrete", 27.2 + insX, 6.85, tzOff + 0.25, 0.16, 0.75, 0.16);
      }
    }

    // =========================================================================
    // 4. BUILDING 71 GYMNASIUM (端島小中学校体育館 · 71号棟)
    //    Rendered as dedicated AAA hero architectural meshes below (block71Concrete,
    //    block71SteelTruss, block71GymInterior, block71GroundFloorInterior).
    // =========================================================================

    // =========================================================================
    // 5. BUILDINGS 16–20 WESTERN CANYON ELEVATED CONCRETE SKYBRIDGES
    // =========================================================================
    const bridges: readonly [number, number, number, number, number][] = [
      [-38.5, -72.0, -36.5, -67.0, 20.0], // 16 <-> 17
      [-32.5, -59.5, -30.5, -53.5, 25.8], // 17 <-> 18
      [-26.5, -45.5, -24.5, -40.0, 19.6], // 18 <-> 19
      [-29.0, -32.2, -29.0, -28.0, 22.8], // 19 <-> 20
    ];
    for (const [ax, az, bx, bz, by] of bridges) {
      const len = Math.hypot(bx - ax, bz - az) + 1.8;
      const ang = -Math.atan2(bz - az, bx - ax);
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      addBox("concrete", mx, by, mz, len, 0.34, 2.2, ang);
      addBox("concrete", mx, by + 0.65, mz, len, 0.95, 0.22, ang);
      const nx = -(bz - az) / Math.hypot(bx - ax, bz - az);
      const nz = (bx - ax) / Math.hypot(bx - ax, bz - az);
      addBox(
        "concrete",
        mx + nx * 1.0,
        by + 0.65,
        mz + nz * 1.0,
        len,
        0.95,
        0.2,
        ang,
      );
      addBox(
        "concrete",
        mx - nx * 1.0,
        by + 0.65,
        mz - nz * 1.0,
        len,
        0.95,
        0.2,
        ang,
      );
    }

    // =========================================================================
    // 6. BUILDING 65 ROOFTOP KINDERGARTEN + PLAYGROUND FENCE + WATER TANKS
    //    East spine rooftop at y = 32.35 (9 floors * 3.15 + 4 = 32.35)
    // =========================================================================
    const kBase = 32.35;
    const kx = 1.6;
    const kz = -153.5;
    // Main kindergarten classroom hall (recessed windows + mullions + overhanging eave roof)
    addBox("plaster", kx, kBase + 0.55, kz, 7.6, 1.1, 24.5);
    addBox("plaster", kx, kBase + 2.85, kz, 7.6, 0.55, 24.5);
    addBox("concrete", kx, kBase + 3.25, kz, 8.6, 0.26, 25.6); // overhanging roof eave
    addBox("interior", kx, kBase + 1.85, kz, 6.5, 1.5, 23.4); // interior room depth
    // Vertical concrete piers & multi-pane kindergarten windows along west & east walls
    for (let w = 0; w <= 8; w++) {
      const wz = kz - 11.8 + w * 2.95;
      addBox("plaster", kx - 3.65, kBase + 1.85, wz, 0.34, 1.6, 0.34);
      addBox("plaster", kx + 3.65, kBase + 1.85, wz, 0.34, 1.6, 0.34);
      if (w < 8) {
        const wm = wz + 1.475;
        addBox("darkIron", kx - 3.62, kBase + 1.85, wm, 0.08, 1.5, 0.06);
        addBox("darkIron", kx + 3.62, kBase + 1.85, wm, 0.08, 1.5, 0.06);
        addBox("darkIron", kx - 3.62, kBase + 1.85, wm, 0.08, 0.06, 2.65);
        addBox("darkIron", kx + 3.62, kBase + 1.85, wm, 0.08, 0.06, 2.65);
        if (w % 3 !== 1) {
          addBox("glass", kx - 3.6, kBase + 1.85, wm, 0.03, 1.48, 2.55);
          addBox("glass", kx + 3.6, kBase + 1.85, wm, 0.03, 1.48, 2.55);
        }
      }
    }
    // Two rooftop stair penthouses & elevated concrete water tanks (safely inset on B65 wings!)
    addBox("plaster", 1.2, kBase + 1.6, -173.5, 4.4, 3.2, 5.2);
    addBox("concrete", 1.2, kBase + 3.3, -173.5, 4.9, 0.24, 5.7);
    addBox("plaster", -22.0, kBase + 1.6, -175.0, 4.2, 3.2, 4.4);
    // Rooftop elevated water tank on 4 concrete piers
    for (const [ox, oz] of [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ]) {
      addBox("concrete", 1.2 + ox, kBase + 4.05, -173.5 + oz, 0.28, 1.3, 0.28);
    }
    addBox("concrete", 1.2, kBase + 5.45, -173.5, 3.1, 1.65, 3.1);
    // Rooftop kindergarten playground safety fence along west edge of east spine (z = -168..-139)
    for (let fz = -168; fz <= -139; fz += 2.9) {
      addBox("darkIron", -5.2, kBase + 0.9, fz, 0.08, 1.8, 0.08);
    }
    addBox("darkIron", -5.2, kBase + 1.75, -153.5, 0.06, 0.06, 29.0);
    addBox("darkIron", -5.2, kBase + 0.95, -153.5, 0.06, 0.06, 29.0);
    // Rusted playground slide & concrete sandbox curb on kindergarten terrace (z ≈ -136)
    addBox("concrete", -1.5, kBase + 0.22, -135.5, 3.8, 0.44, 0.25);
    addBox("concrete", -1.5, kBase + 0.22, -131.5, 3.8, 0.44, 0.25);
    addBox("concrete", -3.4, kBase + 0.22, -133.5, 0.25, 0.44, 4.0);
    addBox("concrete", 0.4, kBase + 0.22, -133.5, 0.25, 0.44, 4.0);
    addBeamBetween(
      "rust",
      2.8,
      kBase + 0.1,
      -136.5,
      2.8,
      kBase + 1.9,
      -136.5,
      0.1,
    );
    addBeamBetween(
      "rust",
      2.8,
      kBase + 1.9,
      -136.5,
      2.8,
      kBase + 0.2,
      -133.0,
      0.65,
      0.08,
    );

    // =========================================================================
    // 7. BUILDING 30 EXPLORABLE PASSAGE & LIGHTWELL INTERIOR DETAIL
    //    Passage: x ∈ [-8.5, 12], z ∈ [125.5, 129.0] (y = 4.0, keep center clear!)
    //    Lightwell hole: [-7.6, 131], [-6.42, 123.36], [-0.4, 124.09], [-1.39, 131.73]
    // =========================================================================
    // Framed east entrance portal & passage ceiling beams (x = -0.8 to 9.2, z = 127.25)
    addBox("concrete", 4.1, 7.12, 127.25, 10.4, 0.28, 4.4); // solid overhead passage ceiling
    for (const bx of [-0.6, 2.4, 5.6, 8.9]) {
      addBox("concrete", bx, 6.82, 127.25, 0.46, 0.48, 4.35); // concrete ceiling drop beams
    }
    // Passage flanking side walls (safely outside z ∈ [125.4, 129.1])
    addBox("concrete", 4.1, 5.55, 125.05, 9.8, 3.1, 0.36);
    addBox("concrete", 4.1, 5.55, 129.45, 9.8, 3.1, 0.36);
    // Rusted utility conduits & switchbox along passage south wall
    addBox("darkIron", 4.1, 6.35, 129.22, 9.2, 0.08, 0.08);
    addBox("rust", 4.1, 6.18, 129.22, 9.2, 0.06, 0.06);
    addBox("darkIron", 2.8, 5.55, 129.2, 0.55, 0.72, 0.22);
    // Recessed aged timber sliding-door frame on north lightwell wall (south & west are open walkable entrances!)
    addBox("wood", -4.5, 6.22, 132.3, 2.4, 0.14, 0.16);
    addBox("wood", -5.65, 5.15, 132.3, 0.12, 2.2, 0.16);
    addBox("wood", -3.35, 5.15, 132.3, 0.12, 2.2, 0.16);
    addBox("wood", -5.05, 5.12, 132.3, 0.85, 1.95, 0.06, 0.12);
    // Open framed jambs flanking walkable South & West lightwell doorways (keep center 100% unobstructed!)
    addBox("wood", -5.3, 5.2, 123.35, 0.14, 2.4, 0.24);
    addBox("wood", -2.7, 5.2, 123.35, 0.14, 2.4, 0.24);
    addBox("wood", -7.55, 5.2, 126.0, 0.24, 2.4, 0.14);
    addBox("wood", -7.55, 5.2, 128.6, 0.24, 2.4, 0.14);
    // Lightwell concrete corner rubble & spalled plaster slabs (strictly in corners, leaving [-4, 127] walk clear!)
    const b30Rubble: readonly [number, number, number, number, number][] = [
      [-6.8, 124.2, 1.1, 0.42, 0.9],
      [-6.3, 124.7, 0.65, 0.28, 0.55],
      [-1.4, 124.6, 0.95, 0.36, 0.85],
      [-6.9, 130.3, 1.05, 0.45, 0.95],
      [-2.0, 130.9, 0.85, 0.34, 0.72],
      [7.8, 125.45, 0.72, 0.28, 0.42],
      [6.2, 129.1, 0.8, 0.3, 0.45],
    ];
    for (let i = 0; i < b30Rubble.length; i++) {
      const [rx, rz, sx, sy, sz] = b30Rubble[i];
      addChunk(
        rx,
        4.0 + sy / 2,
        rz,
        sx,
        sy,
        sz,
        i * 0.7 + 0.2,
        0.08,
        -0.05,
      );
    }

    // =========================================================================
    // 8. BUILDING 65 COURTYARD GROUND-FLOOR INTERIOR DOORS, CURBS & RUBBLE
    //    Courtyard: x ∈ [-38.5, -7.2], z ∈ [-167.2, -138.5]
    // =========================================================================
    // Concrete courtyard drainage curb bordering the inner U (broken cleanly at walkable entrances!)
    addBox("concrete", -8.9, 4.12, -145.5, 0.35, 0.22, 9.8);
    addBox("concrete", -8.9, 4.12, -158.0, 0.35, 0.22, 6.2);
    addBox("concrete", -30.6, 4.12, -140.4, 12.0, 0.22, 0.35);
    addBox("concrete", -14.8, 4.12, -140.4, 11.4, 0.22, 0.35);
    addBox("concrete", -22.8, 4.12, -165.4, 27.5, 0.22, 0.35);
    // Recessed aged timber apartment entry doors along non-portal ground bays (leaves z=-153 & z=-163 open!)
    for (const dz of [-143, -148, -158]) {
      addBox("wood", -7.1, 5.15, dz, 0.14, 2.15, 1.05, 0.14);
      addBox("darkIron", -7.2, 6.28, dz, 0.12, 0.1, 1.35);
    }
    // Weathered rubble clusters tucked along Building 65 courtyard corners
    const b65Rubble: readonly [number, number, number, number][] = [
      [-10.2, -141.6, 1.3, 0.42],
      [-11.1, -142.3, 0.85, 0.28],
      [-10.4, -164.2, 1.4, 0.48],
      [-34.2, -164.0, 1.25, 0.38],
      [-34.8, -141.4, 1.15, 0.35],
    ];
    for (let i = 0; i < b65Rubble.length; i++) {
      const [rx, rz, s, h] = b65Rubble[i];
      addChunk(
        rx,
        4.0 + h / 2,
        rz,
        s,
        h,
        s * 0.85,
        i * 0.9,
        0.06,
        0.04,
      );
    }

    // =========================================================================
    // 9B. RESTORED FRONT-ISLAND & EAST-COASTAL COLLIERY / MINING STRUCTURES
    //     Reconstructed directly on their verified OSM SOURCE_GEOGRAPHY footprints
    //     that were previously absent from the front & coastal apron!
    // =========================================================================
    const buildRuinedFootprint = (
      sourceId: string,
      floors: number,
      primaryMat: BoxMatKey,
      opts: {
        openSides?: boolean;
        overheadTruss?: boolean;
        hopper?: boolean;
        bunkerWalls?: boolean;
      } = {},
    ) => {
      const rec = SOURCE_GEOGRAPHY.records.find((r) => r.id === sourceId);
      if (!rec) return;
      const pts = rec.points;
      const xs = pts.map((p) => p[0]);
      const zs = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const totalH = floors * 3.15;

      // Grounded concrete foundation slab (y = 4.02)
      addBox(
        "concrete",
        cx,
        4.04,
        cz,
        Math.max(2, Math.max(...xs) - Math.min(...xs) - 0.4),
        0.1,
        Math.max(2, Math.max(...zs) - Math.min(...zs) - 0.4),
      );

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const c = pts[(i + 1) % pts.length];
        const dx = c[0] - a[0];
        const dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1.0) continue;
        const ang = -Math.atan2(dz, dx);
        const bays = Math.max(1, Math.round(len / 3.8));
        const step = len / bays;
        const ux = dx / len;
        const uz = dz / len;

        for (let k = 0; k <= bays; k++) {
          const px = a[0] + ux * (k * step);
          const pz = a[1] + uz * (k * step);
          const corner = k === 0 || k === bays;
          const h = corner ? totalH : totalH * (0.68 + ((i * 7 + k * 13) % 5) * 0.08);
          // Reinforced concrete/brick structural column pier
          addBox(primaryMat, px, 4.0 + h / 2, pz, 0.46, h, 0.46, ang);
          // Bent rusted rebar stubs protruding from weathered pier tops
          addBox("rust", px + 0.05, 4.0 + h + 0.34, pz, 0.045, 0.68, 0.045, ang, 0.14, -0.12);
          addBox("rust", px - 0.06, 4.0 + h + 0.28, pz + 0.04, 0.04, 0.54, 0.04, ang, -0.1, 0.16);
        }

        for (let k = 0; k < bays; k++) {
          const bx = a[0] + ux * ((k + 0.5) * step);
          const bz = a[1] + uz * ((k + 0.5) * step);
          // Leave wide pass-through ground doorways on middle bays so player can explore inside!
          const isPassThrough = opts.openSides && k === Math.floor(bays / 2);
          if (!isPassThrough) {
            const wallH = opts.bunkerWalls ? 2.15 : 1.05;
            addBox(primaryMat, bx, 4.0 + wallH / 2, bz, step - 0.32, wallH, 0.38, ang);
          }
          // Upper concrete tie-beam / lintel framing industrial bays
          if (floors >= 2 && (k + i) % 3 !== 1) {
            const beamY = 4.0 + 3.15 - 0.22;
            if (primaryMat === "concrete" && step > 2.6 && (k + i) % 5 === 0) {
              // A failed upper tie beam: two bearing ends and exposed bars.
              // The opening below stays exactly as surveyed.
              const half = (step - 0.7) / 2;
              for (const side of [-1, 1]) {
                addBox("edgeConcrete", bx + ux * side * (half / 2 + 0.35),
                  beamY, bz + uz * side * (half / 2 + 0.35),
                  half, 0.44, 0.38, ang);
              }
              addBox("rust", bx, beamY + 0.1, bz, 0.66, 0.035, 0.035, ang, 0, 0.12);
            } else {
              addBox(primaryMat === "concrete" ? "edgeConcrete" : primaryMat,
                bx, beamY, bz, step - 0.24, 0.44, 0.38, ang);
            }
          }
          if (floors >= 2 && !isPassThrough && (k + i) % 2 === 0) {
            addBox(primaryMat, bx, 4.0 + 3.15 + 0.48, bz, step - 0.3, 0.92, 0.32, ang);
          }
        }
      }

      // Optional overhead rusted steel roof trusses & crane rails
      if (opts.overheadTruss) {
        const minX = Math.min(...xs) + 1.2;
        const maxX = Math.max(...xs) - 1.2;
        const minZ = Math.min(...zs) + 1.2;
        const maxZ = Math.max(...zs) - 1.2;
        const spanZ = maxZ - minZ;
        const trY = 4.0 + totalH - 0.3;
        const count = Math.max(2, Math.round((maxX - minX) / 4.8));
        for (let t = 0; t <= count; t++) {
          const tx = minX + ((maxX - minX) * t) / count;
          addBeamBetween("rust", tx, trY, minZ, tx, trY, maxZ, 0.18);
          if (spanZ > 4) {
            addBeamBetween("rust", tx, trY, minZ, tx, trY + 1.45, cz, 0.16);
            addBeamBetween("rust", tx, trY, maxZ, tx, trY + 1.45, cz, 0.16);
          }
        }
        addBeamBetween("rust", minX, trY + 1.45, cz, maxX, trY + 1.45, cz, 0.14);
      }
      // Optional industrial coal storage hopper chute & service catwalk inside coal bunkers
      if (opts.hopper) {
        addBox("concrete", cx - 3.6, 5.2, cz, 1.2, 2.4, 5.8);
        addBox("concrete", cx + 3.6, 5.2, cz, 1.2, 2.4, 5.8);
        addBox("rust", cx, 6.7, cz, 7.6, 1.4, 4.2);
        addBox("darkIron", cx, 5.75, cz, 5.4, 0.55, 2.8);
        addBeamBetween("rust", cx - 5.2, 7.8, cz - 2.4, cx + 5.2, 7.8, cz - 2.4, 0.14);
        addBeamBetween("rust", cx - 5.2, 7.8, cz + 2.4, cx + 5.2, 7.8, cz + 2.4, 0.14);
      }
    };

    // 1. Southern Prow Colliery Service & Maintenance Ruins (OSM 507180774 — Facilities 106/108 & Observation Deck 3)
    // Reconstructed via dedicated AAA custom geometries: createProwConcreteGeometry,
    // createProwSteelGeometry, createProwInteriorGeometry, createProwDebrisGeometry,
    // and createProwVegetationGeometry mounted in customGeos below.

    // 2. Shaft 2 Coal Bunker & Screening Hall (OSM 507180764 — No. 2 Pit-Mouth Trestle & Raw-Coal Pocket)
    // Reconstructed via dedicated AAA custom geometries: createShaft2ConcreteGeometry,
    // createShaft2SteelGeometry, createShaft2MachineryGeometry, createShaft2DebrisGeometry,
    // and createShaft2VegetationGeometry mounted in customGeos below.

    // 3. Dolphin-South Coal Sorting Terrace & Pipe Yard (OSM 507180772 — directly south of Blower House)
    // Reconstructed via dedicated AAA custom geometries: createDolphinSouthConcreteGeometry,
    // createDolphinSouthSteelGeometry, createDolphinSouthPipesGeometry, createDolphinSouthDebrisGeometry,
    // and createDolphinSouthVegetationGeometry mounted in customGeos below.

    // 4. South-East Seawall Industrial Workshop Ruins (OSM 507180773)
    // Reconstructed via dedicated AAA custom geometries: createWorkshopConcreteGeometry,
    // createWorkshopSteelGeometry, createWorkshopMachineryGeometry, createWorkshopDebrisGeometry,
    // and createWorkshopVegetationGeometry mounted in customGeos below.

    // 5. Central-East Coal Washing & Preparation Ruins (OSM 200928874 & 507180754)
    // Reconstructed via dedicated hero Baum jig coal washer and RC bents below
    // Dedicated AAA Reconstruction: Industrial Fire-Suppression & Slurry Tanks (OSM 507180754)
    // Centroid: (60.59, 4.0, -95.13). Dual-cell RC basin: 16.8m (X) x 12.0m (Z) x 3.6m (Y)
    const TANK_X = 60.59;
    const TANK_Y = 4.0;
    const TANK_Z = -95.13;

    // 10 Exterior RC Counterfort Buttresses supporting hydrostatic loading
    // North wall buttresses (z = -101.13, facing North: ry = Math.PI)
    for (const bx of [-6.0, -2.0, 2.0, 6.0]) {
      addTankButtressAt(TANK_X + bx, TANK_Y, TANK_Z - 6.0, Math.PI);
    }
    // South wall buttresses (z = -89.13, facing South: ry = 0)
    for (const bx of [-6.0, -2.0, 2.0, 6.0]) {
      addTankButtressAt(TANK_X + bx, TANK_Y, TANK_Z + 6.0, 0);
    }
    // East wall buttresses (x = 68.99, facing East: ry = -Math.PI / 2)
    for (const bz of [-3.0, 3.0]) {
      addTankButtressAt(TANK_X + 8.4, TANK_Y, TANK_Z + bz, -Math.PI / 2);
    }

    // Western Booster Pump Skid Island (elevated monolithic concrete plinth)
    const PUMP_PAD_X = 50.8;
    const PUMP_PAD_Z = -91.5;
    addBox("concrete", PUMP_PAD_X, TANK_Y + 0.175, PUMP_PAD_Z, 2.8, 0.35, 4.8);
    // Twin horizontal split-case centrifugal deluge booster pumps
    addTankPumpAt(PUMP_PAD_X, TANK_Y + 0.35, -90.2, Math.PI / 2);
    addTankPumpAt(PUMP_PAD_X, TANK_Y + 0.35, -92.8, Math.PI / 2);

    // Suction piping & flanged gate valves drawing from West cell emergency cistern
    addPipeBetween("pipeIron", 52.2, TANK_Y + 0.8, -90.2, PUMP_PAD_X, TANK_Y + 0.8, -90.2, 0.16);
    addPipeBetween("pipeIron", 52.2, TANK_Y + 0.8, -92.8, PUMP_PAD_X, TANK_Y + 0.8, -92.8, 0.16);
    addTankValveAt(51.5, TANK_Y + 0.8, -90.2, 0, 0, 0);
    addTankValveAt(51.5, TANK_Y + 0.8, -92.8, 0, 0, 0);

    // High-pressure discharge risers, gate valves, and header spanning to western pipe rack
    addPipeBetween("pipeRust", PUMP_PAD_X, TANK_Y + 0.8, -90.2, PUMP_PAD_X, TANK_Y + 2.6, -90.2, 0.13);
    addPipeBetween("pipeRust", PUMP_PAD_X, TANK_Y + 0.8, -92.8, PUMP_PAD_X, TANK_Y + 2.6, -92.8, 0.13);
    addTankValveAt(PUMP_PAD_X, TANK_Y + 1.8, -90.2, 0, 0, Math.PI / 2);
    addTankValveAt(PUMP_PAD_X, TANK_Y + 1.8, -92.8, 0, 0, Math.PI / 2);
    // Discharge header bridging west to industrial pipe rack line at x = 49.5
    addPipeBetween("pipeRust", PUMP_PAD_X, TANK_Y + 2.6, -93.5, PUMP_PAD_X, TANK_Y + 2.6, -89.5, 0.16);
    addPipeBetween("pipeRust", PUMP_PAD_X, TANK_Y + 2.6, PUMP_PAD_Z, 49.5, TANK_Y + 2.6, PUMP_PAD_Z, 0.16);

    // Auxiliary Conical Slurry Settling Vessel (Cyclonic Clarifier)
    const CONE_X = 64.5;
    const CONE_Z = -83.5;
    // 4 Concrete pier foundation pads under steel legs
    for (const lx of [-1.45, 1.45]) {
      for (const lz of [-1.45, 1.45]) {
        addBox("concrete", CONE_X + lx, TANK_Y + 0.15, CONE_Z + lz, 0.55, 0.3, 0.55);
      }
    }
    // High-level slurry overflow launder pipe discharging into East settling basin
    addPipeBetween("pipeRust", CONE_X, TANK_Y + 2.2, CONE_Z - 2.05, CONE_X, TANK_Y + 2.2, TANK_Z + 6.0, 0.15);
    addPipeBetween("pipeRust", CONE_X, TANK_Y + 2.2, TANK_Z + 6.0, CONE_X, TANK_Y + 0.8, TANK_Z + 5.6, 0.15);
    addTankValveAt(CONE_X, TANK_Y + 2.2, CONE_Z - 2.8, 0, 0, Math.PI / 2);
    // Slurry inflow pipe arriving from preparation wash circuit
    addPipeBetween("pipeRust", 68.5, TANK_Y + 2.8, CONE_Z, CONE_X, TANK_Y + 2.8, CONE_Z, 0.16);

    // Basin Interior Contents:
    // West Cell: standing dark brackish emergency deluge water pool (slight oily sheen)
    addBox("darkIron", 56.28, TANK_Y + 0.58, TANK_Z, 7.7, 0.05, 11.0);
    // Submerged low-level suction bellmouth intake pipe in West cell
    addBox("rust", 53.0, TANK_Y + 0.5, -91.5, 0.6, 0.4, 0.6);

    // East Cell: dense settled bituminous coal sludge bed & weathered dry crust slabs
    addBox("darkIron", 64.89, TANK_Y + 0.62, TANK_Z, 7.7, 0.15, 11.0);
    addBox("rubble", 64.0, TANK_Y + 0.72, -96.5, 2.4, 0.1, 3.2);
    addBox("rubble", 66.2, TANK_Y + 0.72, -93.0, 2.6, 0.1, 2.8);

    // Apron debris: fallen coping fragments, corroded spalled concrete, and discarded valve
    addBox("concrete", 54.0, TANK_Y + 0.12, -88.4, 0.6, 0.24, 0.45, 0, 0.3, 0);
    addBox("concrete", 67.2, TANK_Y + 0.12, -88.3, 0.7, 0.24, 0.5, 0, -0.4, 0);
    addBox("concrete", 61.5, TANK_Y + 0.12, -101.8, 0.8, 0.24, 0.4, 0, 0.2, 0);
    addTankValveAt(54.6, TANK_Y + 0.1, -87.8, Math.PI / 2, 0.4, 0);

    // 6. East-Coastal Coal-Loading Seawall Piers, Crane Bases & Bunkers (OSM 507180733, 490662178, 507180741, 507180743-745)
    for (const pierId of [
      "507180733",
      "490662178",
      "507180741",
      "507180743",
      "507180744",
      "507180745",
      "507180742",
    ]) {
      const rec = SOURCE_GEOGRAPHY.records.find((r) => r.id === pierId);
      if (!rec) continue;
      const xs = rec.points.map((p) => p[0]);
      const zs = rec.points.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const sx = Math.max(2.4, Math.max(...xs) - Math.min(...xs));
      const sz = Math.max(2.4, Math.max(...zs) - Math.min(...zs));
      // Heavy battered concrete coal-loader pedestal / quay pier rising cleanly to seawall crest
      addBox("concrete", cx, 5.4, cz, sx, 2.8, sz);
      addBox("darkIron", cx, 6.9, cz, sx * 0.65, 0.24, sz * 0.65);
      // Corroded steel crane turntable ring & broken jib stub
      addBox("rust", cx, 7.65, cz, 1.8, 1.3, 1.8);
      addBeamBetween("rust", cx, 8.1, cz, cx + 2.8, 10.6, cz + 0.6, 0.22);
    }

    // 7. Front-Island Dockside Equipment, Broken Fence Lines & Walkable Rubble Scramble Slabs
    // Rusted industrial cable winch drum & concrete anchor pad just inside Dolphin Pier gate
    addBox("concrete", 85.8, 4.45, 51.4, 2.8, 0.9, 2.2);
    addBox("darkIron", 85.8, 5.25, 51.4, 1.8, 0.85, 1.2);
    addBox("rust", 85.8, 5.25, 51.4, 1.1, 1.15, 1.15, 0, 0, 0.4);
    // Concrete cable trench covers & storm drain grates running along front coastal apron
    for (let z = 62; z <= 165; z += 14) {
      addBox("concrete", 46.0, 4.04, z, 1.1, 0.08, 10.5);
      addBox("darkIron", 46.0, 4.09, z + 5.6, 0.85, 0.04, 0.85);
    }
    // Weathered broken steel-post industrial perimeter fence along observation apron (wide passable breaks!)
    for (let fz = 66; fz <= 148; fz += 4.2) {
      if (fz > 88 && fz < 104) continue; // wide broken walk-through gap to coal bunker!
      if (fz > 122 && fz < 134) continue; // open gap to workshop ruins!
      addBox("rust", 82.8, 4.72, fz, 0.07, 1.44, 0.07);
      if (fz + 4.2 <= 148 && !(fz > 84 && fz < 104) && !(fz > 118 && fz < 134)) {
        addBox("darkIron", 82.8, 5.25, fz + 2.1, 0.04, 0.04, 4.2);
        addBox("rust", 82.8, 4.72, fz + 2.1, 0.035, 0.035, 4.2);
      }
    }

    // Visual 3D stepped masonry/rubble slabs along the 3 new traversable rubble-scramble shortcuts!
    const scrambleRamps: readonly [number, number, number, number, number, number][] = [
      // Shortcut 1: South-West Building 25 hillside rubble scramble (ground y=4 -> B25 NW terrace y=11.0)
      [-24.0, 94.0, 4.0, -22.0, 82.0, 11.0],
      // Shortcut 2: East Colliery Filter -> Lower Switchback rubble side-ascent
      [35.0, 4.0, 4.0, 24.5, 14.5, 12.6],
      [24.5, 14.5, 12.6, 18.6, 25.4, 18.0],
      // Shortcut 3: Northern Switchback (五十段) upper stone-and-rubble scramble to Hashima Shrine!
      [-6.04, -108.21, 12.2, -6.2, -94.0, 22.0],
      [-6.2, -94.0, 22.0, -5.2, -83.0, 28.4],
    ];
    for (const [ax, az, ay, bx, bz, by] of scrambleRamps) {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const ang = -Math.atan2(dz, dx);
      const steps = Math.max(8, Math.ceil(Math.abs(by - ay) / 0.24));
      for (let k = 0; k < steps; k++) {
        const f = (k + 0.5) / steps;
        const px = ax + dx * f;
        const pz = az + dz * f;
        const py = ay + (by - ay) * f;
        const jitter = ((k * 37) % 7 - 3) * 0.05;
        // Walkable scramble: solid stepped slabs, not loose boulders.
        addBox(
          k % 3 === 0 ? "rubble" : "concrete",
          px + jitter,
          py - 0.55,
          pz - jitter,
          len / steps + 0.35,
          1.12,
          2.6 + (k % 2) * 0.28,
          ang + jitter * 0.25,
        );
      }
    }

    // =========================================================================
    // 10. RECONSTRUCTED SOUTH PEAK LIGHTHOUSE BEACON & PANORAMIC VIEWING TERRACE
    // =========================================================================
    const bx = BEACON.x;
    const by = BEACON.base;
    const bz = BEACON.z;

    // --- A. Finished Reinforced Concrete Summit Viewing Terrace ---
    // Expansive 13m x 12m perimeter observation deck encircling the Beacon at y = 34.20m
    const deckCenterX = -3.0;
    const deckCenterZ = 82.5;
    const deckW = 13.0;
    const deckD = 12.0;
    addBox("concrete", deckCenterX, by - 0.14, deckCenterZ, deckW, 0.28, deckD);
    // Deep structural battered retaining foundations keyed into craggy summit bedrock
    addBox("concrete", deckCenterX, by - 2.8, deckCenterZ, deckW - 0.4, 5.0, deckD - 0.4);

    // --- B. Perimeter Safety Parapets & Galvanized Guardrails ---
    // West drop-off edge (x = -9.5)
    addBox("concrete", -9.4, by + 0.38, deckCenterZ, 0.28, 0.76, deckD - 0.2);
    addBeamBetween("darkIron", -9.4, by + 1.10, deckCenterZ - deckD / 2 + 0.2, -9.4, by + 1.10, deckCenterZ + deckD / 2 - 0.2, 0.05);
    addBeamBetween("rust", -9.4, by + 0.78, deckCenterZ - deckD / 2 + 0.2, -9.4, by + 0.78, deckCenterZ + deckD / 2 - 0.2, 0.035);
    for (let pz = deckCenterZ - 5.0; pz <= deckCenterZ + 5.0; pz += 2.5) {
      addBox("darkIron", -9.4, by + 0.76, pz, 0.05, 0.72, 0.05);
    }
    // South drop-off edge (z = 88.5)
    addBox("concrete", deckCenterX, by + 0.38, 88.4, deckW - 0.4, 0.76, 0.28);
    addBeamBetween("darkIron", -9.4, by + 1.10, 88.4, 3.4, by + 1.10, 88.4, 0.05);
    addBeamBetween("rust", -9.4, by + 0.78, 88.4, 3.4, by + 0.78, 88.4, 0.035);
    for (let px = -8.0; px <= 2.5; px += 2.6) {
      addBox("darkIron", px, by + 0.76, 88.4, 0.05, 0.72, 0.05);
    }
    // East drop-off edge (x = 3.5, south of the stair arrival portal)
    addBox("concrete", 3.4, by + 0.38, 84.0, 0.28, 0.76, 8.8);
    addBeamBetween("darkIron", 3.4, by + 1.10, 79.6, 3.4, by + 1.10, 88.4, 0.05);
    addBeamBetween("rust", 3.4, by + 0.78, 79.6, 3.4, by + 0.78, 88.4, 0.035);
    for (let pz = 80.0; pz <= 88.0; pz += 2.6) {
      addBox("darkIron", 3.4, by + 0.76, pz, 0.05, 0.72, 0.05);
    }

    // --- C. Summit Stair Arrival Flanking Cheek Walls ---
    addBox("concrete", -1.2, by + 0.35, 77.0, 0.30, 0.70, 1.8);
    addBox("concrete", -1.2, by + 0.72, 77.0, 0.36, 0.10, 1.9);
    addBox("concrete", 2.2, by + 0.35, 77.0, 0.30, 0.70, 1.8);
    addBox("concrete", 2.2, by + 0.72, 77.0, 0.36, 0.10, 1.9);

    // --- D. Directional Azimuth Compass Rose & Summit Amenities ---
    // Embedded bronze orientation compass disk set flush in terrace paving
    addBox("darkIron", bx, by + 0.015, bz + 3.0, 2.6, 0.03, 2.6);
    addBox("rust", bx, by + 0.025, bz + 3.0, 2.2, 0.01, 2.2);
    // Cardinal orientation cross arms
    addBox("concrete", bx, by + 0.03, bz + 3.0, 0.14, 0.01, 2.5);
    addBox("concrete", bx, by + 0.03, bz + 3.0, 2.5, 0.01, 0.14);
    // Weathered concrete observation bench along north-east wall
    addBox("concrete", 0.5, by + 0.24, 79.5, 2.4, 0.48, 0.65);
    addBox("concrete", 0.5, by + 0.05, 79.5, 2.5, 0.10, 0.75);
    // Weather instrument casing / survey marker on iron stanchion
    addBox("darkIron", -7.5, by + 0.65, 78.5, 0.45, 0.85, 0.35);
    addBox("rust", -7.5, by + 0.25, 78.5, 0.08, 0.50, 0.08);

    // --- E. Lighthouse Foundation Plinth & Tower Structure ---
    // Note: Stepped plinth & equipment shelter foundations are modeled with CAD precision in lighthouseConcrete.

    // =========================================================================
    // 11. HASHIMA SHRINE (SHRINE = [-4.14, -84.79], seated cleanly above B1 roof at y = 32.6m)
    // =========================================================================
    const sx = SHRINE.x;
    const sy = SHRINE.base + 0.55;
    const sz = SHRINE.z;
    // Stepped stone retaining sanctuary dais grounded cleanly into the northern knoll
    addBox("concrete", sx, sy - 1.35, sz, 7.8, 2.85, 8.8);
    addBox("concrete", sx, sy + 0.14, sz, 7.1, 0.2, 8.1);
    // Stone approach steps ascending from terrace (y = 32.6) onto sanctuary dais
    for (let st = 0; st < 4; st++) {
      addBox(
        "concrete",
        sx,
        SHRINE.base + 0.08 + st * 0.16,
        sz + 4.85 - st * 0.32,
        2.6,
        0.18,
        0.38,
      );
    }
    // Iconic ruined Concrete/Stone Torii Gate at z = sz + 3.1
    const tzGate = sz + 3.1;
    // Pedestal bases (kamebara)
    addBox("concrete", sx - 1.35, sy + 0.62, tzGate, 0.62, 0.5, 0.62);
    addBox("concrete", sx + 1.35, sy + 0.62, tzGate, 0.62, 0.5, 0.62);
    // Slightly inward-battered pillars (hashira)
    addBeamBetween(
      "whiteConcrete",
      sx - 1.35,
      sy + 0.8,
      tzGate,
      sx - 1.24,
      sy + 4.15,
      tzGate,
      0.32,
    );
    addBeamBetween(
      "whiteConcrete",
      sx + 1.35,
      sy + 0.8,
      tzGate,
      sx + 1.24,
      sy + 4.15,
      tzGate,
      0.32,
    );
    // Lower tie beam (nuki) & central tablet (gakuzuka)
    addBox("whiteConcrete", sx, sy + 3.42, tzGate, 3.55, 0.24, 0.26);
    addBox("concrete", sx, sy + 3.76, tzGate, 0.32, 0.46, 0.24);
    // Upper kasagi lintel (weathered / slightly fractured east end as in 2013 photos)
    addBox("whiteConcrete", sx - 0.15, sy + 4.18, tzGate, 4.15, 0.28, 0.42);
    addBox("concrete", sx - 0.15, sy + 4.35, tzGate, 4.35, 0.14, 0.48);
    // Weathered Stone Toro Lanterns flanking approach
    for (const lx of [-2.45, 2.45]) {
      addBox("concrete", sx + lx, sy + 0.55, sz + 1.4, 0.72, 0.38, 0.72);
      addBox("concrete", sx + lx, sy + 1.15, sz + 1.4, 0.34, 0.9, 0.34);
      if (lx < 0) {
        // Intact stone fire-box & cap on west lantern; east lantern weathered/broken
        addBox("concrete", sx + lx, sy + 1.82, sz + 1.4, 0.52, 0.48, 0.52);
        addBox("concrete", sx + lx, sy + 2.18, sz + 1.4, 0.85, 0.22, 0.85);
      } else {
        addBox(
          "rubble",
          sx + lx + 0.55,
          sy + 0.52,
          sz + 1.7,
          0.65,
          0.24,
          0.65,
          0.4,
        );
      }
    }
    // Raised pale RC shrine visible in the December 2012 sea photograph.
    // Open concrete supports and a small elevated sanctuary, not a timber
    // apartment-sized pavilion. Member dimensions remain photo estimates.
    const hz = sz - 1.7;
    addBox("concrete", sx, sy + 0.7, hz, 3.4, 0.55, 3.0);
    for (const cx of [-1.1, 1.1])
      for (const cz of [-0.9, 0.9]) {
        addBox("whiteConcrete", sx + cx, sy + 2.7, hz + cz, 0.24, 4.0, 0.24);
        addBox("concrete", sx + cx, sy + 1.6, hz + cz, 0.29, 0.22, 2.0);
      }
    addBox("concrete", sx, sy + 4.55, hz, 2.7, 0.26, 2.35);
    addBox("whiteConcrete", sx, sy + 5.15, hz - 0.8, 2.2, 1.2, 0.2);
    for (const side of [-1, 1])
      addBox("whiteConcrete", sx + side * 1.0, sy + 5.15, hz, 0.2, 1.2, 1.8);
    addBox(
      "whiteConcrete",
      sx,
      sy + 5.9,
      hz - 0.65,
      3.05,
      0.16,
      1.5,
      0,
      -0.32,
      0,
    );
    addBox(
      "whiteConcrete",
      sx,
      sy + 5.9,
      hz + 0.65,
      3.05,
      0.16,
      1.5,
      0,
      0.32,
      0,
    );
    addBox("concrete", sx, sy + 6.18, hz, 3.1, 0.18, 0.22);

    // =========================================================================
    // CUSTOM CURVED GEOMETRIES (Thickener basin wall, Beacon tower/dome, Tanks)
    // =========================================================================
    // 1. Thickener cylindrical hollow concrete basin wall
    // 1. Thickener cylindrical concrete basin wall with refined 64-segment beveled coping
    const outerRing = new THREE.Shape();
    outerRing.absarc(0, 0, 10.42, 0, Math.PI * 2, false);
    const innerHole = new THREE.Path();
    innerHole.absarc(0, 0, 9.78, 0, Math.PI * 2, true);
    outerRing.holes.push(innerHole);
    const thickenerWallMain = new THREE.ExtrudeGeometry(outerRing, {
      depth: 2.35,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      curveSegments: 64,
    });
    thickenerWallMain.rotateX(-Math.PI / 2);

    // Continuous spread foundation footing ring toe curb at basin base (R=10.75m, y=4.0 to 4.38m)
    const toeRing = new THREE.Shape();
    toeRing.absarc(0, 0, 10.75, 0, Math.PI * 2, false);
    const toeHole = new THREE.Path();
    toeHole.absarc(0, 0, 9.78, 0, Math.PI * 2, true);
    toeRing.holes.push(toeHole);
    const thickenerToe = new THREE.ExtrudeGeometry(toeRing, {
      depth: 0.38,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      curveSegments: 64,
    });
    thickenerToe.rotateX(-Math.PI / 2);

    const thickenerWall = mergeGeometries([thickenerWallMain, thickenerToe], false);
    thickenerWall.computeVertexNormals();
    thickenerWall.translate(tx, 4.0, tz);

    // Inner overflow launder trough ledge
    const launderRing = new THREE.Shape();
    launderRing.absarc(0, 0, 9.8, 0, Math.PI * 2, false);
    const launderHole = new THREE.Path();
    launderHole.absarc(0, 0, 9.05, 0, Math.PI * 2, true);
    launderRing.holes.push(launderHole);
    const thickenerLaunder = new THREE.ExtrudeGeometry(launderRing, {
      depth: 0.26,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      curveSegments: 64,
    });
    thickenerLaunder.rotateX(-Math.PI / 2);
    thickenerLaunder.translate(tx, 5.75, tz);

    const thickenerPier = new THREE.CylinderGeometry(1.35, 1.55, 2.7, 32);
    thickenerPier.translate(tx, 5.35, tz);

    const thickenerPool = new THREE.CircleGeometry(9.72, 64);
    thickenerPool.rotateX(-Math.PI / 2);
    thickenerPool.translate(tx, 4.38, tz);

    // Central cylindrical slurry feed well baffle suspended around center pier
    const feedWellFn =
      typeof createCenterStillingFeedWellGeometry === "function"
        ? createCenterStillingFeedWellGeometry
        : () => new THREE.CylinderGeometry(0.95, 0.95, 1.35, 32, 1, true);
    const thickenerFeedWell = feedWellFn();
    thickenerFeedWell.translate(tx, 5.85, tz);

    // 2. Lighthouse: Hizen Hashima Lighthouse (肥前端島灯台) 1998 White FRP Reconstruction
    // Replaced by CAD-accurate geometry in customGeos (lighthouseWhite, lighthouseSteel, lighthouseOptic, lighthouseConcrete)

    // 3. Horizontal riveted receivers on cast saddles (filter / substation yard).
    const vesselGeo = createPressureVesselGeometry();
    for (const tzTank of [-18.5, -14.2]) {
      // Twin cast-in-situ saddle plinths with a chamfered bearing top.
      addBox("concrete", 51.0, 4.75, tzTank, 0.52, 1.5, 2.24);
      addBox("concrete", 55.4, 4.75, tzTank, 0.52, 1.5, 2.24);
      addBox("concrete", 53.2, 5.02, tzTank, 5.4, 0.44, 1.08);
      addBox("edgeConcrete", 53.2, 5.27, tzTank, 5.6, 0.1, 1.24);
    }

    // 4. Banded coastal concrete silo / loading drum (OSM 507180740).
    const silo = createSiloGeometries();
    silo.body.translate(92.2, 4.1, 109.6);
    silo.cap.translate(92.2, 8.66, 109.6);
    silo.inspectionHatch.translate(92.2, 8.99, 109.6);
    // Steel access ladder with standoff arms on the seaward face.
    for (const lz of [-0.26, 0.26]) {
      addPipeBetween(
        "pipeIron",
        90.22,
        4.25,
        109.6 + lz,
        90.22,
        8.9,
        109.6 + lz,
        0.05,
      );
    }
    for (let ly = 4.45; ly <= 8.85; ly += 0.36) {
      addPipeBetween(
        "pipeIron",
        90.22,
        ly,
        109.34,
        90.22,
        ly,
        109.86,
        0.034,
      );
    }
    for (const ly of [5.4, 6.6, 7.8]) {
      addBox("darkIron", 90.3, ly, 109.6, 0.22, 0.06, 0.82);
    }
    addPipeBetween(
      "pipeRust",
      92.2,
      4.6,
      111.35,
      92.2,
      3.3,
      111.95,
      0.3,
    );

    const safeGeo = (fn: any, fallback: () => THREE.BufferGeometry): THREE.BufferGeometry => {
      try {
        if (typeof fn === "function") return fn();
      } catch (err) {
        console.warn("Detail geometry creation warning:", err);
      }
      return fallback();
    };

    return {
      buckets,
      customGeos: {
        concreteEdge: safeGeo(createHashimaConcreteEdgeGeometry, () => new THREE.BufferGeometry()),
        thickenerWall,
        thickenerLaunder,
        thickenerPier,
        thickenerPool,
        thickenerFeedWell,
        pipe: safeGeo(createPipeGeometry, () => new THREE.CylinderGeometry(0.1, 0.1, 1)),
        chunkA: safeGeo(() => createFracturedRockGeometry(1), () => new THREE.BoxGeometry(0.5, 0.5, 0.5)),
        chunkB: safeGeo(() => createFracturedRockGeometry(2), () => new THREE.BoxGeometry(0.5, 0.5, 0.5)),
        chunkC: safeGeo(() => createFracturedRockGeometry(3), () => new THREE.BoxGeometry(0.5, 0.5, 0.5)),
        conveyorHeadPulley: safeGeo(createConveyorHeadPulleyGeometry, () => new THREE.CylinderGeometry(0.6, 0.6, 1.8)),
        idlerSet: safeGeo(createTroughingIdlerSetGeometry, () => new THREE.BoxGeometry(1.8, 0.3, 0.2)),
        pillowBlock: safeGeo(createPillowBlockBearingGeometry, () => new THREE.BoxGeometry(0.4, 0.3, 0.4)),
        driveMotor: safeGeo(createIndustrialMotorGeometry, () => new THREE.CylinderGeometry(0.4, 0.4, 0.8)),
        speedReducer: safeGeo(createSpeedReducerGearboxGeometry, () => new THREE.BoxGeometry(0.8, 0.8, 0.8)),
        turnbuckle: safeGeo(createForgedTurnbuckleGeometry, () => new THREE.CylinderGeometry(0.05, 0.05, 0.5)),
        ladderSafetyCage: safeGeo(() => createLadderSafetyCageGeometry(8.2, 0.45), () => new THREE.CylinderGeometry(0.4, 0.4, 8.2)),
        thickenerStair: safeGeo(createThickenerStairFlightGeometry, () => new THREE.BoxGeometry(1, 2, 3)),
        thickenerStairFoundation: safeGeo(createThickenerStairFoundationGeometry, () => new THREE.BoxGeometry(1.5, 0.5, 1.5)),
        thickenerCatwalkBridge: safeGeo(createCatwalkBridgeRefinedGeometry, () => new THREE.BoxGeometry(1.2, 0.3, 10)),
        thickenerButtress: safeGeo(createThickenerCounterfortButtressGeometry, () => new THREE.BoxGeometry(0.8, 2.5, 1.2)),
        trestleBent: safeGeo(() => createSlurryFeedTrestleBentGeometry(4.3), () => new THREE.BoxGeometry(1.5, 4.3, 0.5)),
        flangedPipeSpool: safeGeo(() => createFlangedSlurryPipeSpoolGeometry(5.5), () => new THREE.CylinderGeometry(0.2, 0.2, 5.5)),
        bandClamp: safeGeo(createPostTensioningBandClampGeometry, () => new THREE.BoxGeometry(0.3, 0.2, 0.1)),
        oliverDrum: safeGeo(createOliverRotaryDrumFilterGeometry, () => new THREE.CylinderGeometry(1.2, 1.2, 3.6)),
        oliverVat: safeGeo(createOliverFilterVatGeometry, () => new THREE.BoxGeometry(3, 1.5, 4.2)),
        oliverPlinth: safeGeo(createOliverFoundationPlinthGeometry, () => new THREE.BoxGeometry(4.6, 1.4, 4.4)),
        filterPortal: safeGeo(() => createFilterPortalFrameBentGeometry(10.6, 6.3), () => new THREE.BoxGeometry(10.6, 6.3, 0.6)),
        vacuumReceiver: safeGeo(createVacuumReceiverVesselGeometry, () => new THREE.CylinderGeometry(0.8, 0.8, 4.2)),
        tankBasin: safeGeo(createIndustrialFireTankBasinGeometry, () => new THREE.BoxGeometry(16.8, 3.6, 12.0)),
        tankButtress: safeGeo(createTankCounterfortButtressGeometry, () => new THREE.BoxGeometry(0.75, 3.6, 1.3)),
        conicalSlurryTank: safeGeo(createConicalSlurryTankGeometry, () => new THREE.CylinderGeometry(1.8, 0.4, 6.7)),
        tankPump: safeGeo(createIndustrialCentrifugalPumpGeometry, () => new THREE.BoxGeometry(2.4, 1.0, 1.2)),
        tankValve: safeGeo(createFlangedGateValveGeometry, () => new THREE.BoxGeometry(0.5, 0.8, 0.5)),
        tankCatwalkAndStair: safeGeo(createTankCatwalkAndStairGeometry, () => new THREE.BoxGeometry(1.0, 3.7, 16.2)),
        shaft4CollarConcrete: safeGeo(createShaft4CollarConcreteGeometry, () => new THREE.BoxGeometry(9.6, 1.2, 9.6)),
        shaft4CollarSteel: safeGeo(createShaft4CollarSteelGeometry, () => new THREE.BoxGeometry(6.0, 0.4, 6.0)),
        shaft4Pier: safeGeo(createShaft4HeadframePierGeometry, () => new THREE.BoxGeometry(1.6, 1.4, 1.6)),
        shaft4WindTunnel: safeGeo(createShaft4WindTunnelGeometry, () => new THREE.BoxGeometry(4.2, 3.2, 16.0)),
        mainFanRoom: safeGeo(createMainFanRoomAndEvaseeGeometry, () => new THREE.BoxGeometry(8.8, 6.0, 11.0)),
        airCompressorPlinths: safeGeo(createAirCompressorPlinthsGeometry, () => new THREE.BoxGeometry(8.8, 2.0, 8.8)),
        airCompressorReceivers: safeGeo(createAirCompressorReceiversGeometry, () => new THREE.CylinderGeometry(0.8, 0.8, 4.8)),
        baumWasherBents: safeGeo(createBaumWasherBentsGeometry, () => new THREE.BoxGeometry(8.4, 6.4, 12.0)),
        baumWasherMachinery: safeGeo(createBaumWasherMachineryGeometry, () => new THREE.BoxGeometry(7.6, 3.8, 7.6)),
        block71Concrete: safeGeo(createBlock71ConcreteGeometry, () => new THREE.BoxGeometry(26.0, 8.0, 16.4)),
        block71SteelTruss: safeGeo(createBlock71SteelTrussGeometry, () => new THREE.BoxGeometry(26.0, 4.0, 16.4)),
        block71GymInterior: safeGeo(createBlock71GymInteriorGeometry, () => new THREE.BoxGeometry(25.0, 2.0, 15.6)),
        block71GroundFloorInterior: safeGeo(createBlock71GroundFloorInteriorGeometry, () => new THREE.BoxGeometry(25.0, 3.5, 15.6)),
        school70Bridge: safeGeo(createSchool70BridgeGeometry, () => new THREE.BoxGeometry(4.2, 3.0, 3.4)),
        block57Concrete: safeGeo(createBlock57ConcreteRuinGeometry, () => new THREE.BoxGeometry(10, 10, 20)),
        block57CollapseSlabs: safeGeo(createBlock57CollapseSlabsGeometry, () => new THREE.BoxGeometry(10, 5, 20)),
        block57MetalShoring: safeGeo(createBlock57MetalShoringGeometry, () => new THREE.BoxGeometry(10, 10, 20)),
        block57Debris: safeGeo(createBlock57DebrisGeometry, () => new THREE.BoxGeometry(10, 2, 20)),
        block57Vegetation: safeGeo(createBlock57VegetationGeometry, () => new THREE.BoxGeometry(10, 2, 20)),
        hospitalConcrete: safeGeo(createHospitalConcreteGeometry, () => new THREE.BoxGeometry(50, 16, 50)),
        hospitalInteriors: safeGeo(createHospitalInteriorsGeometry, () => new THREE.BoxGeometry(50, 16, 50)),
        hospitalMedicalProps: safeGeo(createHospitalMedicalPropsGeometry, () => new THREE.BoxGeometry(50, 16, 50)),
        hospitalMetalDetail: safeGeo(createHospitalMetalDetailGeometry, () => new THREE.BoxGeometry(50, 16, 50)),
        hospitalDebris: safeGeo(createHospitalDebrisGeometry, () => new THREE.BoxGeometry(50, 2, 50)),
        hospitalVegetation: safeGeo(createHospitalVegetationGeometry, () => new THREE.BoxGeometry(50, 2, 50)),
        blowerConcrete: safeGeo(createBlowerConcreteGeometry, () => new THREE.BoxGeometry(10, 6, 12)),
        blowerMachinery: safeGeo(createBlowerMachineryGeometry, () => new THREE.BoxGeometry(10, 6, 12)),
        blowerSteel: safeGeo(createBlowerSteelGeometry, () => new THREE.BoxGeometry(10, 6, 12)),
        blowerDebris: safeGeo(createBlowerDebrisGeometry, () => new THREE.BoxGeometry(10, 1, 12)),
        blowerVegetation: safeGeo(createBlowerVegetationGeometry, () => new THREE.BoxGeometry(10, 1, 12)),
        dolphinSouthConcrete: safeGeo(createDolphinSouthConcreteGeometry, () => new THREE.BoxGeometry(20, 2, 20)),
        dolphinSouthSteel: safeGeo(createDolphinSouthSteelGeometry, () => new THREE.BoxGeometry(20, 6, 30)),
        dolphinSouthPipes: safeGeo(createDolphinSouthPipesGeometry, () => new THREE.BoxGeometry(6, 6, 30)),
        dolphinSouthDebris: safeGeo(createDolphinSouthDebrisGeometry, () => new THREE.BoxGeometry(20, 1, 20)),
        dolphinSouthVegetation: safeGeo(createDolphinSouthVegetationGeometry, () => new THREE.BoxGeometry(20, 1, 20)),
        shaft2Concrete: safeGeo(createShaft2ConcreteGeometry, () => new THREE.BoxGeometry(26, 6, 18)),
        shaft2Steel: safeGeo(createShaft2SteelGeometry, () => new THREE.BoxGeometry(26, 6, 18)),
        shaft2Machinery: safeGeo(createShaft2MachineryGeometry, () => new THREE.BoxGeometry(20, 4, 10)),
        shaft2Debris: safeGeo(createShaft2DebrisGeometry, () => new THREE.BoxGeometry(26, 1, 18)),
        shaft2Vegetation: safeGeo(createShaft2VegetationGeometry, () => new THREE.BoxGeometry(26, 1, 18)),
        workshopConcrete: safeGeo(createWorkshopConcreteGeometry, () => new THREE.BoxGeometry(15, 6, 25)),
        workshopSteel: safeGeo(createWorkshopSteelGeometry, () => new THREE.BoxGeometry(15, 6, 25)),
        workshopMachinery: safeGeo(createWorkshopMachineryGeometry, () => new THREE.BoxGeometry(12, 4, 20)),
        workshopDebris: safeGeo(createWorkshopDebrisGeometry, () => new THREE.BoxGeometry(15, 1, 25)),
        workshopVegetation: safeGeo(createWorkshopVegetationGeometry, () => new THREE.BoxGeometry(15, 1, 25)),
        officeConcrete: safeGeo(createOfficeConcreteGeometry, () => new THREE.BoxGeometry(37, 8, 44)),
        officeBrick: safeGeo(createOfficeBrickGeometry, () => new THREE.BoxGeometry(22, 6, 20)),
        officeSteel: safeGeo(createOfficeSteelGeometry, () => new THREE.BoxGeometry(37, 6, 44)),
        officeTile: safeGeo(createOfficeTileGeometry, () => new THREE.BoxGeometry(15, 2, 20)),
        officeDebris: safeGeo(createOfficeDebrisGeometry, () => new THREE.BoxGeometry(37, 1, 44)),
        officeVegetation: safeGeo(createOfficeVegetationGeometry, () => new THREE.BoxGeometry(37, 1, 44)),
        meetingConcrete: safeGeo(createMeetingConcreteGeometry, () => new THREE.BoxGeometry(16, 8, 25)),
        meetingSteel: safeGeo(createMeetingSteelGeometry, () => new THREE.BoxGeometry(16, 6, 25)),
        meetingInterior: safeGeo(createMeetingInteriorGeometry, () => new THREE.BoxGeometry(16, 4, 25)),
        meetingDebris: safeGeo(createMeetingDebrisGeometry, () => new THREE.BoxGeometry(16, 1, 25)),
        meetingVegetation: safeGeo(createMeetingVegetationGeometry, () => new THREE.BoxGeometry(16, 1, 25)),
        prowConcrete: safeGeo(createProwConcreteGeometry, () => new THREE.BoxGeometry(14, 8, 19)),
        prowSteel: safeGeo(createProwSteelGeometry, () => new THREE.BoxGeometry(14, 6, 19)),
        prowInterior: safeGeo(createProwInteriorGeometry, () => new THREE.BoxGeometry(14, 4, 19)),
        prowDebris: safeGeo(createProwDebrisGeometry, () => new THREE.BoxGeometry(14, 1, 19)),
        prowVegetation: safeGeo(createProwVegetationGeometry, () => new THREE.BoxGeometry(14, 1, 19)),
        block3Concrete: safeGeo(createBlock3ConcreteGeometry, () => new THREE.BoxGeometry(10, 15, 40)),
        block3Steel: safeGeo(createBlock3SteelGeometry, () => new THREE.BoxGeometry(10, 15, 40)),
        block3Interior: safeGeo(createBlock3InteriorGeometry, () => new THREE.BoxGeometry(10, 15, 40)),
        block3Debris: safeGeo(createBlock3DebrisGeometry, () => new THREE.BoxGeometry(10, 1, 40)),
        block3Vegetation: safeGeo(createBlock3VegetationGeometry, () => new THREE.BoxGeometry(10, 1, 40)),
        block8Concrete: safeGeo(createBlock8ConcreteGeometry, () => new THREE.BoxGeometry(10, 12, 18)),
        block8Timber: safeGeo(createBlock8TimberGeometry, () => new THREE.BoxGeometry(10, 8, 18)),
        block8Steel: safeGeo(createBlock8SteelGeometry, () => new THREE.BoxGeometry(10, 8, 18)),
        block8Debris: safeGeo(createBlock8DebrisGeometry, () => new THREE.BoxGeometry(10, 2, 18)),
        block8Vegetation: safeGeo(createBlock8VegetationGeometry, () => new THREE.BoxGeometry(10, 2, 18)),
        ...vesselGeo,
        ...silo,
        // 5. Summit water reservoir (貯水槽): Taishō-era main tank, fresh-water
        // cell and 1957 receiving annex, with its rock-cut service steps.
        reservoir: (() => {
          try {
            return createReservoirGeometry();
          } catch (err) {
            console.warn("Reservoir geometry warning:", err);
            return null;
          }
        })(),
        reservoirAccess: (() => {
          try {
            return createReservoirAccessGeometry();
          } catch (err) {
            console.warn("Reservoir access warning:", err);
            return null;
          }
        })(),
      },
    };
  }, []);

  return (
    <group name="hashima-industrial-and-landmarks">
      <Suspense fallback={null}>
        <HashimaEastConveyorRuinsV3 />
      </Suspense>

      {/* Batched instanced structural & storytelling detail */}
      <InstancedBoxes
        name="hl-concrete"
        geometry={boxGeo}
        material={materials.concrete}
        matrices={buckets.concrete}
      />
      <InstancedBoxes
        name="hl-chamfered-concrete-edges"
        geometry={customGeos.concreteEdge}
        material={materials.concrete}
        matrices={buckets.edgeConcrete}
      />
      <InstancedBoxes
        name="hl-plaster"
        geometry={boxGeo}
        material={materials.plaster}
        matrices={buckets.plaster}
      />
      <InstancedBoxes
        name="hl-brick"
        geometry={boxGeo}
        material={materials.brick}
        matrices={buckets.brick}
      />
      <InstancedBoxes
        name="hl-rust"
        geometry={boxGeo}
        material={materials.rust}
        matrices={buckets.rust}
      />
      <InstancedBoxes
        name="hl-darkIron"
        geometry={boxGeo}
        material={materials.darkIron}
        matrices={buckets.darkIron}
      />
      <InstancedBoxes
        name="hl-interior"
        geometry={boxGeo}
        material={materials.interior}
        matrices={buckets.interior}
        castShadow={false}
      />
      <InstancedBoxes
        name="hl-wood"
        geometry={boxGeo}
        material={materials.wood}
        matrices={buckets.wood}
      />
      <InstancedBoxes
        name="hl-glass"
        geometry={boxGeo}
        material={materials.glass}
        matrices={buckets.glass}
        castShadow={false}
        receiveShadow={false}
      />
      <InstancedBoxes
        name="hl-whiteConcrete"
        geometry={boxGeo}
        material={materials.whiteConcrete}
        matrices={buckets.whiteConcrete}
      />
      <InstancedBoxes
        name="hl-rubble"
        geometry={boxGeo}
        material={materials.rubble}
        matrices={buckets.rubble}
        castShadow={false}
      />

      {/* Circular Coal Thickener custom curved meshes */}
      <mesh
        geometry={customGeos.thickenerWall}
        material={materials.concrete}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={customGeos.thickenerFeedWell}
        material={materials.darkIron}
        castShadow
      />
      <mesh
        geometry={customGeos.thickenerLaunder}
        material={materials.concrete}
        receiveShadow
      />
      <mesh
        geometry={customGeos.thickenerPier}
        material={materials.concrete}
        castShadow
        receiveShadow
      />
      <mesh geometry={customGeos.thickenerPool} receiveShadow>
        <meshStandardMaterial
          color="#2f3a38"
          roughness={0.28}
          metalness={0.18}
        />
      </mesh>

      {/* Hizen Hashima Lighthouse (肥前端島灯台) — AAA Reconstructed V3 */}
      <HashimaLighthouseV3 />

      {/* Summit reinforced-concrete water reservoir (貯水槽). Open-top Taishō
          main tank divided between seawater and fresh water, with the narrow
          1957 receiving annex at the seaward end and its supply pipework. */}
      {customGeos.reservoir && (
        <group
          name="hashima-summit-reservoir"
          position={[RESERVOIR_FRAME.ox, 0, RESERVOIR_FRAME.oz]}
          rotation={[0, RESERVOIR_FRAME.yaw, 0]}
        >
          <mesh geometry={customGeos.reservoir.concrete} material={materials.concrete} castShadow receiveShadow />
          <mesh geometry={customGeos.reservoir.whiteConcrete} material={materials.whiteConcrete} castShadow receiveShadow />
          <mesh geometry={customGeos.reservoir.edgeConcrete} material={materials.concrete} receiveShadow />
          <mesh geometry={customGeos.reservoir.interior} material={materials.interior} receiveShadow />
          <mesh geometry={customGeos.reservoir.rubble} material={materials.rubble} receiveShadow />
          <mesh geometry={customGeos.reservoir.rust} material={materials.rust} castShadow />
          <mesh geometry={customGeos.reservoir.pipeIron} material={materials.darkIron} castShadow />
          <mesh geometry={customGeos.reservoir.darkIron} material={materials.darkIron} />
          <mesh geometry={customGeos.reservoir.water} receiveShadow>
            <meshStandardMaterial color="#2c3431" roughness={0.24} metalness={0.16} />
          </mesh>
        </group>
      )}

      {/* Rock-cut maintenance steps from the lighthouse terrace to the tank pad */}
      {customGeos.reservoirAccess && (
        <group name="hashima-summit-reservoir-access">
          <mesh geometry={customGeos.reservoirAccess.concrete} material={materials.concrete} castShadow receiveShadow />
          <mesh geometry={customGeos.reservoirAccess.edgeConcrete} material={materials.concrete} receiveShadow />
        </group>
      )}

      {/* Horizontal riveted receivers: dished heads, manway, nozzle and band */}
      {[-18.5, -14.2].map((tzTank) => (
        <group key={`receiver-${tzTank}`} position={[53.2, 6.25, tzTank]}>
          <mesh
            geometry={customGeos.geometry}
            material={materials.rust}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={customGeos.manway}
            material={materials.darkIron}
            position={[0, 1.4, 0]}
            castShadow
          />
          <mesh
            geometry={customGeos.manwayRing}
            material={materials.rust}
            position={[0, 1.5, 0]}
          />
          <mesh
            geometry={customGeos.nozzle}
            material={materials.darkIron}
            position={[1.7, 1.22, 0]}
          />
          <mesh
            geometry={customGeos.nozzleFlange}
            material={materials.rust}
            position={[1.7, 1.4, 0]}
          />
          <mesh
            geometry={customGeos.saddleBand}
            material={materials.darkIron}
            rotation={[0, Math.PI / 2, 0]}
          />
          {[-1.9, 0, 1.9].map((hx) => (
            <mesh
              key={`hoop-${hx}`}
              geometry={customGeos.hoop}
              material={materials.darkIron}
              position={[hx, 0, 0]}
            />
          ))}
          <mesh
            geometry={customGeos.shellCover}
            material={materials.rust}
            position={[3.26, 0, 0]}
          />
          <mesh
            geometry={customGeos.shellCoverRing}
            material={materials.darkIron}
            position={[3.2, 0, 0]}
          />
        </group>
      ))}

      {/* Banded coastal concrete silo / loading drum on the east seawall (OSM 507180740) */}
      <mesh
        geometry={customGeos.body}
        material={materials.concrete}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={customGeos.cap}
        material={materials.concrete}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={customGeos.inspectionHatch}
        material={materials.darkIron}
        castShadow
      />

      {/* Round-section process pipework (replaces square bar stock) */}
      <InstancedBoxes
        name="hl-pipe-rust"
        geometry={customGeos.pipe}
        material={materials.rust}
        matrices={buckets.pipeRust}
      />
      <InstancedBoxes
        name="hl-pipe-iron"
        geometry={customGeos.pipe}
        material={materials.darkIron}
        matrices={buckets.pipeIron}
      />

      {/* Fractured rubble: three break patterns, flat-shaded stone */}
      <InstancedBoxes
        name="hl-rubble-chunks-a"
        geometry={customGeos.chunkA}
        material={materials.rubble}
        matrices={buckets.chunkA}
        castShadow={false}
      />
      <InstancedBoxes
        name="hl-rubble-chunks-b"
        geometry={customGeos.chunkB}
        material={materials.rubble}
        matrices={buckets.chunkB}
        castShadow={false}
      />
      <InstancedBoxes
        name="hl-rubble-chunks-c"
        geometry={customGeos.chunkC}
        material={materials.rubble}
        matrices={buckets.chunkC}
        castShadow={false}
      />

      {/* Triple troughing idler sets along conveyor gallery & bents */}
      <InstancedBoxes
        name="hl-troughing-idlers"
        geometry={customGeos.idlerSet}
        material={materials.darkIron}
        matrices={buckets.idler}
      />

      {/* Forged turnbuckles along cantilevered seawall chute stays */}
      <InstancedBoxes
        name="hl-turnbuckles"
        geometry={customGeos.turnbuckle}
        material={materials.rust}
        matrices={buckets.turnbuckle}
      />

      {/* The former transfer-tower drive, pulley, motor and ladder were unverified
          operational-era equipment. Do not mount those legacy meshes as duplicates. */}

      {/* 16 Tapered Concrete Counterfort Buttresses around Thickener Basin */}
      <InstancedBoxes
        name="hl-thickener-buttresses"
        geometry={customGeos.thickenerButtress}
        material={materials.concrete}
        matrices={buckets.thickenerButtress}
      />

      {/* 3 Pipe Trestle Bents along Slurry Feed Gantry */}
      <InstancedBoxes
        name="hl-slurry-trestle-bents"
        geometry={customGeos.trestleBent}
        material={materials.darkIron}
        matrices={buckets.trestleBent}
      />

      {/* Circumferential Post-Tensioning Band Splice Clamps */}
      <InstancedBoxes
        name="hl-band-clamps"
        geometry={customGeos.bandClamp}
        material={materials.rust}
        matrices={buckets.bandClamp}
      />

      {/* Oliver Filter Plant 2-Storey RC Portal Frames */}
      <InstancedBoxes
        name="hl-filter-portals"
        geometry={customGeos.filterPortal}
        material={materials.concrete}
        matrices={buckets.filterPortal}
      />

      {/* Oliver Filter Equipment Concrete Plinths */}
      <InstancedBoxes
        name="hl-oliver-plinths"
        geometry={customGeos.oliverPlinth}
        material={materials.concrete}
        matrices={buckets.oliverPlinth}
      />

      {/* Oliver Filter Slurry Containment Vats */}
      <InstancedBoxes
        name="hl-oliver-vats"
        geometry={customGeos.oliverVat}
        material={materials.darkIron}
        matrices={buckets.oliverVat}
      />

      {/* Yard Vacuum Receivers & Moisture Separators */}
      <InstancedBoxes
        name="hl-vacuum-receivers"
        geometry={customGeos.vacuumReceiver}
        material={materials.rust}
        matrices={buckets.vacuumReceiver}
      />

      {/* Hero Unit 1: Reconstructed Oliver Rotary Vacuum Drum Filter */}
      <mesh
        geometry={customGeos.oliverDrum}
        material={materials.darkIron}
        position={[41.7, 5.85, -2.0]}
        castShadow
        receiveShadow
      />

      {/* Reconstructed Thickener West Rim Access Stair & Foundation Plinth */}
      <mesh
        geometry={customGeos.thickenerStairFoundation}
        material={materials.concrete}
        position={[47.65, 4.0, 40.6]}
        receiveShadow
      />
      <mesh
        geometry={customGeos.thickenerStair}
        material={materials.darkIron}
        position={[48.1, 4.15, 40.6]}
        castShadow
        receiveShadow
      />

      {/* Reconstructed Catwalk Bridge spanning from Rim to Central Pier */}
      <mesh
        geometry={customGeos.thickenerCatwalkBridge}
        material={materials.darkIron}
        position={[50.3, 6.42, 40.6]}
        castShadow
        receiveShadow
      />

      {/* 10 Tapered RC Counterfort Buttresses around Industrial Reservoir Basin */}
      <InstancedBoxes
        name="hl-tank-buttresses"
        geometry={customGeos.tankButtress}
        material={materials.concrete}
        matrices={buckets.tankButtress}
      />

      {/* Industrial Split-Case Centrifugal Deluge Booster Pumps */}
      <InstancedBoxes
        name="hl-tank-pumps"
        geometry={customGeos.tankPump}
        material={materials.darkIron}
        matrices={buckets.tankPump}
      />

      {/* Flanged Gate Valves with 4-Spoke Handwheels on Reservoir & Slurry Piping */}
      <InstancedBoxes
        name="hl-tank-valves"
        geometry={customGeos.tankValve}
        material={materials.rust}
        matrices={buckets.tankValve}
      />

      {/* Hero Unit: Reconstructed Dual-Cell Industrial Water & Fire-Suppression Basin */}
      <mesh
        geometry={customGeos.tankBasin}
        material={materials.concrete}
        position={[60.59, 4.0, -95.13]}
        castShadow
        receiveShadow
      />

      {/* Hero Unit: Auxiliary Conical Slurry Settling Vessel / Cyclonic Clarifier */}
      <mesh
        geometry={customGeos.conicalSlurryTank}
        material={materials.rust}
        position={[64.5, 4.0, -83.5]}
        castShadow
        receiveShadow
      />

      {/* Hero Unit: Elevated Basin Dividing Wall Catwalk & Southern Access Stair Flight */}
      <mesh
        geometry={customGeos.tankCatwalkAndStair}
        material={materials.darkIron}
        position={[60.59, 4.0, -95.13]}
        castShadow
        receiveShadow
      />

      {/* 4 Heavy Headframe Foundation Piers (Shaft 4) */}
      <InstancedBoxes
        name="hl-shaft4-piers"
        geometry={customGeos.shaft4Pier}
        material={materials.concrete}
        matrices={buckets.shaft4Pier}
      />

      {/* Shaft No. 4 Pithead Collar, Lining & Winding Engine Plinths */}
      <mesh
        geometry={customGeos.shaft4CollarConcrete}
        material={materials.concrete}
        position={[40.55, 4.0, -101.37]}
        castShadow
        receiveShadow
      />
      {/* Shaft No. 4 Steel Buntons, Safety Grates & Sole Plates */}
      <mesh
        geometry={customGeos.shaft4CollarSteel}
        material={materials.darkIron}
        position={[40.55, 4.0, -101.37]}
        castShadow
        receiveShadow
      />

      {/* Shaft No. 4 Aircourse Wind Tunnel (第四竪坑風洞) */}
      <mesh
        geometry={customGeos.shaft4WindTunnel}
        material={materials.concrete}
        position={[33.8, 4.0, -90.5]}
        rotation={[0, 0.22, 0]}
        castShadow
        receiveShadow
      />

      {/* Main Ventilation Fan Room & Expanding Evasee Diffuser Stack (主要扇風機室) */}
      <mesh
        geometry={customGeos.mainFanRoom}
        material={materials.concrete}
        position={[28.78, 4.0, -83.41]}
        castShadow
        receiveShadow
      />

      {/* Underground Air Compressor House Concrete Plinths & Beds (圧気機室) */}
      <mesh
        geometry={customGeos.airCompressorPlinths}
        material={materials.concrete}
        position={[44.2, 4.0, -87.19]}
        castShadow
        receiveShadow
      />
      {/* Underground Air Compressor High-Pressure Receivers & Header */}
      <mesh
        geometry={customGeos.airCompressorReceivers}
        material={materials.rust}
        position={[44.2, 4.0, -87.19]}
        castShadow
        receiveShadow
      />

      {/* Coal Preparation Plant RC Bents & Launders (選炭場跡) */}
      <mesh
        geometry={customGeos.baumWasherBents}
        material={materials.concrete}
        position={[48.0, 4.0, -54.0]}
        castShadow
        receiveShadow
      />
      {/* Baum-Type Jig Coal Washer Machinery & Refuse Elevators (バウム水洗機) */}
      <mesh
        geometry={customGeos.baumWasherMachinery}
        material={materials.darkIron}
        position={[48.0, 4.0, -54.0]}
        castShadow
        receiveShadow
      />

      {/* Block 71: Hashima Elementary & Junior High School Gymnasium (端島小中学校体育館 · 71号棟) */}
      <group position={[31.0, 4.0, -130.0]} rotation={[0, 0, 0]}>
        {/* Reinforced Concrete 2-Story Superstructure, Pilasters, Doorways, Windows, Stairs */}
        <mesh
          geometry={customGeos.block71Concrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Steel-Truss Arched Roof Framework & Collapsed Center Breach */}
        <mesh
          geometry={customGeos.block71SteelTruss}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Upper Gymnasium Athletic Hall Interior (Hardwood Court, Line Markings, Stage, Basketball Backboards, Debris) */}
        <mesh
          geometry={customGeos.block71GymInterior}
          material={materials.wood}
          receiveShadow
        />
        {/* Ground Floor Interior (Judo Dojo Tatami Arena, Kendo Sprung Hardwood, School-Meal Steam Cauldrons & Prep) */}
        <mesh
          geometry={customGeos.block71GroundFloorInterior}
          material={materials.interior}
          receiveShadow
        />
      </group>

      {/* Block 65 Rebuild V1 (65号棟・端島公園) — Dedicated AAA Reconstructed Megastructure */}
      <HashimaBlock65FullV1 />

      {/* 3F School 70 Enclosed Skybridge Connection (X: 9.4 -> 13.5, Z: -159.5, Y: 10.30) */}
      <mesh
        name="b65-school70-skybridge"
        geometry={customGeos.school70Bridge}
        material={materials.concrete}
        castShadow
        receiveShadow
      />

      {/* Block 57: Miyanoshita Residential & Commercial Ruins (57号棟) */}
      <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
        {/* Reinforced Concrete Standing Frame, Pilotis Shops, Floor Slabs & Retaining Walls */}
        <mesh
          geometry={customGeos.block57Concrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Collapsed Floor Slabs, Tilted Roof Segments & Sheared Beams */}
        <mesh
          geometry={customGeos.block57CollapseSlabs}
          material={materials.rubble}
          castShadow
          receiveShadow
        />
        {/* Historic Balcony Pipe Shoring & Exposed Corroded Steel Rebar */}
        <mesh
          geometry={customGeos.block57MetalShoring}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Crushed Masonry Rubble & Concrete Fracture Debris */}
        <mesh
          geometry={customGeos.block57Debris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Pioneer Coastal Weeds & Spall Crevice Vegetation */}
        <mesh
          geometry={customGeos.block57Vegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* Blocks 68 & 69: Hospital Complex & Isolation Ward (68号棟 隔離病棟 · 69号棟 端島病院) */}
      <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
        {/* Reinforced Concrete Superstructure: 4F Hospital, 2F Isolation Ward & Covered Bridge */}
        <mesh
          geometry={customGeos.hospitalConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Interior Architecture: Corridors, Partitions, Surgery Suites, Maternity & Morgue */}
        <mesh
          geometry={customGeos.hospitalInteriors}
          material={materials.interior}
          castShadow
          receiveShadow
        />
        {/* Medical Assets & Props: Shadowless Surgical Lamp, Operating Table, Delivery Bed, X-Ray, Inpatient Beds */}
        <mesh
          geometry={customGeos.hospitalMedicalProps}
          material={materials.wood}
          castShadow
          receiveShadow
        />
        {/* Corroded Steel Infrastructure: Stair Rails, Window Mullions, Rebar Loops */}
        <mesh
          geometry={customGeos.hospitalMetalDetail}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Broken Plaster Rubble & Spall Aggregate */}
        <mesh
          geometry={customGeos.hospitalDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Pioneer Coastal Weeds & Crevice Vegetation */}
        <mesh
          geometry={customGeos.hospitalVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* Building 111: Coal-Washing Blower Machinery Room (111号施設 水洗機ブロワー室) */}
      <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
        {/* Reinforced Concrete Hall: Columns, Crane Girders, Spandrels, Weathered Ruin Walls & Plinths */}
        <mesh
          geometry={customGeos.blowerConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Mechanical Equipment: Twin Roots Blowers, 150kW Induction Motors, Air Discharge Header & Switchgear */}
        <mesh
          geometry={customGeos.blowerMachinery}
          material={materials.darkIron}
          castShadow
          receiveShadow
        />
        {/* Structural Steel Infrastructure: Traveling Bridge Crane, Runway Rails, Roof Purlins, Rebar Loops */}
        <mesh
          geometry={customGeos.blowerSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Concrete Spall Rubble, Broken Masonry & Abandoned Oil Drums */}
        <mesh
          geometry={customGeos.blowerDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Pioneer Coastal Weeds & Foundation Moss */}
        <mesh
          geometry={customGeos.blowerVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* Dolphin-South Coal Sorting Terrace & Pipe Yard (ドルフィン南選炭テラス・配管ヤード · OSM 507180772) */}
      <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
        {/* Exact Polygonal Foundation Slab, Elevated Machinery Deck, Flotation Plinths, Screen Plinths, RC Columns */}
        <mesh
          geometry={customGeos.dolphinSouthConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Engineered Structural Steel Pipe Rack Bents, Baseplates, Sway Rods, Rebar Cages & Trench Grating */}
        <mesh
          geometry={customGeos.dolphinSouthSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Mechanical Utility Piping Runs: 450mm Air Main, 350mm Water Supply, 280mm Slurry Line, Valves, Cable Tray */}
        <mesh
          geometry={customGeos.dolphinSouthPipes}
          material={materials.darkIron}
          castShadow
          receiveShadow
        />
        {/* Concrete Spalls, Rubble Mounds, Abandoned Pipe Spool & Discarded Industrial Scrap */}
        <mesh
          geometry={customGeos.dolphinSouthDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Maritime Brake Ferns, Coastal Moss & Silt Deposits */}
        <mesh
          geometry={customGeos.dolphinSouthVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 20. RECONSTRUCTED SHAFT 2 COAL BUNKER & SCREENING HALL (OSM 507180764)     */}
      {/* Dedicated AAA Architectural Reconstruction: No. 2 Pit-Mouth Trestle,      */}
      {/* Rotary Wagon Tippler, Raw-Coal Pocket Bunker & Screening Feeder Gallery   */}
      {/* ========================================================================= */}
      <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
        {/* Exact Polygonal Foundation Slab, 7 Transverse RC Bents, Counterforts & 45-Deg Pyramidal Hopper */}
        <mesh
          geometry={customGeos.shaft2Concrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Dual 610mm Narrow-Gauge Rail Tracks, Sleepers, Rotary Wagon Tippler Skeleton, Grizzly Scalper, Catwalk & Stairs */}
        <mesh
          geometry={customGeos.shaft2Steel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Under-Bunker Transfer Conveyor Truss, Idlers, Drive Motor, Crushed 1-Ton Mining Tub (炭車), Feeder Chute */}
        <mesh
          geometry={customGeos.shaft2Machinery}
          material={materials.darkIron}
          castShadow
          receiveShadow
        />
        {/* Anthracite Coal Slack Mounds, Shattered Slab Rubble & Fallen Corrugated Sheet Metal */}
        <mesh
          geometry={customGeos.shaft2Debris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Maritime Brake Ferns & Coastal Lichen Growing in Moist Foundation Joints */}
        <mesh
          geometry={customGeos.shaft2Vegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 21. RECONSTRUCTED SOUTH-EAST SEAWALL WORKSHOP RUINS (OSM 507180773)       */}
      {/* ========================================================================= */}
      <group name="hashima-seawall-workshop-reconstructed">
        {/* Monolithic Extruded Foundation Slab, Bedrock Frost Footings, 6 RC Portal Bents, Spandrel Walls, Pit & Plinths */}
        <mesh
          geometry={customGeos.workshopConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Bent Column Rebar Cages, 610mm Narrow-Gauge Rails, Overhead Hoist Monorail I-Beam, Anchor Studs & Angle Curbing */}
        <mesh
          geometry={customGeos.workshopSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Gap-Bed Engine Lathe, Hydraulic Wheel Press, Pedestal Drill Press, Blacksmith Forge Hearth & 150kg Anvil */}
        <mesh
          geometry={customGeos.workshopMachinery}
          material={materials.darkIron}
          castShadow
          receiveShadow
        />
        {/* Spalled Concrete Rubble, Mine Tub Wheel Sets, Crumpled Corrugated Iron Sheets & Coal Slack Drifts */}
        <mesh
          geometry={customGeos.workshopDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Coastal Brake Ferns (Pteris vittata) Sprouting in Moist Concrete Joints & Shaded Pit Crevices */}
        <mesh
          geometry={customGeos.workshopVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 22. RECONSTRUCTED GENERAL COLLIERY MANAGEMENT BUILDING (総合事務所跡 · OSM 507180766) */}
      {/* ========================================================================= */}
      <group name="hashima-office-reconstructed">
        {/* Monolithic Extruded Slab, RC Columns, Tie Beams, Rounded Corner, Bathhouse Basins, Stairs, 2F Slabs & Corbels */}
        <mesh
          geometry={customGeos.officeConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Historic Meiji 1896 Third Shaft Winding Room Red-Brick Walls, Arched Openings & Winding Engine Pedestals */}
        <mesh
          geometry={customGeos.officeBrick}
          material={materials.brick}
          castShadow
          receiveShadow
        />
        {/* Exposed 22mm Column Rebar Cages, Stair/Gallery Railings, Bridge Cantilever I-Beams, Plumbing & Tag Board */}
        <mesh
          geometry={customGeos.officeSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Bathhouse Glazed Ceramic Tile Pool Linings, Splash Wainscoting, Sitting Ledges & Bullnose Curbs */}
        <mesh
          geometry={customGeos.officeTile}
          material={materials.plaster}
          receiveShadow
        />
        {/* Fractured Slab Chunks, Fallen Red-Brick Scree, Shattered Tile Shards & Anthracite Coal Silt Mounds */}
        <mesh
          geometry={customGeos.officeDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Maritime Brake Ferns (Pteris vittata) & Coastal Spleenworts in Moist Foundation Recesses */}
        <mesh
          geometry={customGeos.officeVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 23. COLLIERY MEETING HALL (鉱山会議室 / 107号施設 · OSM 507180767) */}
      {/* Dedicated AAA Historical Reconstruction: 2-storey RC frame, 1F assembly */}
      {/* hall, supervisor briefing room, dog-leg stairs, 2F bridge gallery, */}
      {/* elevated 2F bridge across alleyway to General Office, executive room & scree */}
      {/* ========================================================================= */}
      <group name="hashima-meeting-hall-reconstructed">
        {/* Monolithic Extruded Slab, RC Columns, Tie Beams, Walls, Stairs, 2F Slabs, Corbels & Elevated Bridge Deck */}
        <mesh
          geometry={customGeos.meetingConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Bridge Steel I-Beams, Corrugated Canopy Framing, Stair/Gallery Railings & Exposed 22mm Rebar Cages */}
        <mesh
          geometry={customGeos.meetingSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Meeting Tables, Perimeter Benches, Presentation Rostrum Podium, Desks & 2F Executive Boardroom Table */}
        <mesh
          geometry={customGeos.meetingInterior}
          material={materials.wood}
          castShadow
          receiveShadow
        />
        {/* Fractured Slab Chunks, Fallen Plaster Scree & Anthracite Coal Silt Mounds */}
        <mesh
          geometry={customGeos.meetingDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Maritime Brake Ferns (Pteris vittata) & Coastal Spleenworts in Damp Foundation Recesses */}
        <mesh
          geometry={customGeos.meetingVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 20. SOUTHERN PROW SERVICE HALL & WORKSHOP RUINS (507180774 / FACILITY 106 & 108) */}
      {/* Dedicated AAA Historical Reconstruction: Facilities 106/108 forge & canister halls, */}
      {/* 3-ton overhead gantry crane, seawall pump manifold, dog-leg stairs, 2F mezzanine, */}
      {/* UNESCO Observation Deck 3 timber promenade, exposed rebar & marine scree */}
      {/* ========================================================================= */}
      <group name="hashima-prow-hall-reconstructed">
        {/* Monolithic Extruded Slab, Bedrock Footings, RC Columns, Tie Beams, Walls, Stairs & Machine Plinths */}
        <mesh
          geometry={customGeos.prowConcrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* 3-Ton Crane Runway I-Beams, Gantry Girder, Rebar Cages, Pipe Manifold & Safety Stanchions */}
        <mesh
          geometry={customGeos.prowSteel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Blacksmith Forge Hearth, Anvil Block, Quenching Tank, Plate Roller Frame & Visitor Boardwalk */}
        <mesh
          geometry={customGeos.prowInterior}
          material={materials.wood}
          castShadow
          receiveShadow
        />
        {/* Delaminated Slab Chunks, Weathered Scree & Anthracite Coal Fines */}
        <mesh
          geometry={customGeos.prowDebris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Halophytic Coastal Ferns (Pteris vittata) in Damp Foundation Joint Seams */}
        <mesh
          geometry={customGeos.prowVegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 21. BLOCK 3: MITSUBISHI SENIOR MANAGEMENT HOUSING (3号棟・幹部職員社宅) */}
      {/* ========================================================================= */}
      <group name="hashima-block-3-reconstructed">
        {/* Monolithic Retaining Foundation, 4 Residential Slabs, Columns, Facade Walls & Grand South Portico */}
        <mesh
          geometry={customGeos.block3Concrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Balcony Railings, Stair Handrails, Plumbing Risers, Rebar Cages & Door Chimes */}
        <mesh
          geometry={customGeos.block3Steel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* 20 Apartments: Private Baths (内風呂), Toilets, Kitchens, Tatami Rooms, Closets & Basement Storage */}
        <mesh
          geometry={customGeos.block3Interior}
          material={materials.wood}
          castShadow
          receiveShadow
        />
        {/* Weathered Balcony Chunks, Rooftop Scree & Fallen Plaster Debris */}
        <mesh
          geometry={customGeos.block3Debris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Maritime Brake Ferns (Pteris vittata) Rooted in Bedrock and Balcony Seams */}
        <mesh
          geometry={customGeos.block3Vegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>

      {/* ========================================================================= */}
      {/* 22. BLOCK 8: UPPER RIDGE HOUSING & UEBURO BATHHOUSE (8号棟・上風呂・職員社宅) */}
      {/* ========================================================================= */}
      <group name="hashima-block-8-reconstructed">
        {/* Monolithic Retaining Footings, RC Bathhouse Slabs & Pools, Central Firewall, Plinths & Stairs */}
        <mesh
          geometry={customGeos.block8Concrete}
          material={materials.concrete}
          castShadow
          receiveShadow
        />
        {/* Fractured Timber Posts, Dodai Sill Plates, Changing Room Benches, Shelving & Block 12 Bridge Decking */}
        <mesh
          geometry={customGeos.block8Timber}
          material={materials.wood}
          castShadow
          receiveShadow
        />
        {/* Water Piping, Karan Brass Taps, Boiler Steam Manifold, Rebar Cages & Bridge Tie-Rods */}
        <mesh
          geometry={customGeos.block8Steel}
          material={materials.rust}
          castShadow
          receiveShadow
        />
        {/* Japanese Clay Roof Tile Scree (Kawara), Spalled Concrete & Pool Sediment */}
        <mesh
          geometry={customGeos.block8Debris}
          material={materials.rubble}
          receiveShadow
        />
        {/* Halophytic Brake Ferns (Pteris vittata) & Weathered Lichen */}
        <mesh
          geometry={customGeos.block8Vegetation}
          material={materials.verdigris}
          receiveShadow
        />
      </group>
    </group>
  );
}
