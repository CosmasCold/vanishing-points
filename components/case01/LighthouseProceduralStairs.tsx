"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * ARCHITECTURAL SPECIFICATION: PROCEDURAL LIGHTHOUSE SPIRAL STAIRCASE & CIRCULATION SYSTEM
 * 
 * Tower Dimensions:
 * - Ground Floor: Y = 0.00m, R = 3.00m
 * - Level 1 (Balcony Exit): Y = 4.752m, R = 2.80m
 * - Level 2 (Observation): Y = 10.835m, R = 2.50m
 * - Level 3 (Watch Room): Y = 17.868m, R = 2.20m
 * 
 * Staircase Mathematics:
 * - Central column radius: R_CORE = 0.32m
 * - Inner tread slot radius: R_IN = 0.30m
 * - Outer stair radius: R_OUT = 1.65m (Stair width = 1.35m)
 * - Walking path radius: R_WALK = 1.00m
 * - Steps per revolution (360°): N_TURN = 14
 * - Angular rotation per step: D_ALPHA = 360° / 14 = 25.7142857°
 * - Riser height per step: H_STEP = 4.752m / 25 steps = 0.19008m (19.0cm)
 * - Rise per revolution: 14 * 0.19008m = 2.661m
 * - Headroom between successive loops: 2.661m - 0.08m = 2.581m (38.1cm clearance above 2.20m player!)
 * - Starting angle: ALPHA_0 = 45.0° (Step 0 center at X = 0.83m, Z = -0.52m, facing ground entrance)
 * - Total steps to Level 3 (Y = 17.868m): 94 steps
 * - Level 1 landing: Step 24 (Y = 4.752m exactly, center at X = -0.69m, Z = -0.69m, facing Balcony Door)
 * - Level 2 landing: Step 56 (Y = 10.835m, center at X = 0.83m, Z = -0.52m)
 * - Level 3 landing: Step 93 (Y = 17.868m, center at X = -0.92m, Z = -0.32m)
 */

export const R_CORE = 0.32;
export const R_IN = 0.30;
export const R_OUT = 1.65;
export const R_MID = (R_IN + R_OUT) / 2; // 0.975m
export const R_WALK = 1.00;

export const Y_GND = 0.00;
export const Y_LVL1 = 4.752;
export const Y_LVL2 = 10.835;
export const Y_LVL3 = 17.868;
export const Y_LANTERN = 24.60;

export const N_STEPS = 129;
export const N_TURN = 14;
export const D_ALPHA_DEG = 360.0 / N_TURN; // 25.7142857°
export const D_ALPHA_RAD = (2 * Math.PI) / N_TURN;
export const H_STEP = Y_LANTERN / N_STEPS; // 0.19069767m per step (19.07cm)
export const ALPHA_0_DEG = 45.0;

interface StepData {
  index: number;
  yTop: number;
  alphaDeg: number;
  centerAlphaDeg: number;
  centerRad: number;
  cx: number;
  cz: number;
  postX: number;
  postZ: number;
  tangDepth: number;
}

export function computeStepDataList(): StepData[] {
  const list: StepData[] = [];
  for (let i = 0; i < N_STEPS; i++) {
    const yTop = (i + 1) * H_STEP;
    const alphaDeg = (ALPHA_0_DEG + i * D_ALPHA_DEG) % 360.0;
    const centerAlphaDeg = alphaDeg + D_ALPHA_DEG / 2;
    const centerRad = THREE.MathUtils.degToRad(centerAlphaDeg);

    const cx = R_MID * Math.sin(centerRad);
    const cz = -R_MID * Math.cos(centerRad);

    const postX = (R_OUT - 0.06) * Math.sin(centerRad);
    const postZ = -(R_OUT - 0.06) * Math.cos(centerRad);

    // Tangential depth along walking arc with overlap
    const tangDepth = R_MID * D_ALPHA_RAD + 0.12;

    list.push({
      index: i,
      yTop,
      alphaDeg,
      centerAlphaDeg,
      centerRad,
      cx,
      cz,
      postX,
      postZ,
      tangDepth,
    });
  }
  return list;
}

/**
 * Creates single wedge tread geometry at origin.
 * Extends radially along +X from R_IN to R_OUT with angular span D_ALPHA_RAD + overlap.
 */
function createTreadGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const overlapRad = THREE.MathUtils.degToRad(3.0);
  const halfAngle = D_ALPHA_RAD / 2 + overlapRad;
  const segments = 8;

  // Outer arc
  for (let i = 0; i <= segments; i++) {
    const angle = -halfAngle + (2 * halfAngle * i) / segments;
    const x = R_OUT * Math.cos(angle);
    const y = R_OUT * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // Inner arc
  for (let i = segments; i >= 0; i--) {
    const angle = -halfAngle + (2 * halfAngle * i) / segments;
    const x = R_IN * Math.cos(angle);
    const y = R_IN * Math.sin(angle);
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });

  // Rotate so extrusion is along -Y (downwards)
  geom.rotateX(Math.PI / 2);
  return geom;
}

/**
 * Creates single wedge tread floor collider geometry at origin.
 * Extends radially from R_CORE to R_OUT + 0.05 with generous angular overlap (+4° each side)
 * and 0.14m downward extrusion depth.
 * Guarantees 100% continuous floor coverage across the entire radial tread band.
 */
function createTreadColliderGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const overlapRad = THREE.MathUtils.degToRad(4.0);
  const halfAngle = D_ALPHA_RAD / 2 + overlapRad;
  const segments = 12;
  const rIn = R_CORE;
  const rOut = R_OUT + 0.05;

  for (let i = 0; i <= segments; i++) {
    const angle = -halfAngle + (2 * halfAngle * i) / segments;
    const x = rOut * Math.cos(angle);
    const y = rOut * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  for (let i = segments; i >= 0; i--) {
    const angle = -halfAngle + (2 * halfAngle * i) / segments;
    const x = rIn * Math.cos(angle);
    const y = rIn * Math.sin(angle);
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: false,
  });

  geom.rotateX(Math.PI / 2);
  return geom;
}

/**
 * Creates a smooth tubular circular arc geometry at elevation y.
 */
export function createArcTube(
  radius: number,
  startDeg: number,
  endDeg: number,
  y: number,
  tubeRadius = 0.026,
  samples = 36
): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const deg = startDeg + (endDeg - startDeg) * (i / samples);
    const rad = THREE.MathUtils.degToRad(deg);
    const x = radius * Math.sin(rad);
    const z = -radius * Math.cos(rad);
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
  return new THREE.TubeGeometry(curve, samples, tubeRadius, 12, false);
}

/**
 * Master Procedural Spiral Staircase Component
 */
export function ProceduralLighthouseStaircase() {
  const stepList = useMemo(() => computeStepDataList(), []);
  const treadGeom = useMemo(() => createTreadGeometry(), []);
  const treadColliderGeom = useMemo(() => createTreadColliderGeometry(), []);

  // Shared neutral architectural materials
  const ironMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#282d34",
        roughness: 0.65,
        metalness: 0.45,
      }),
    []
  );

  const treadMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#3a4049",
        roughness: 0.75,
        metalness: 0.30,
      }),
    []
  );

  const handrailMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#4a3c2c", // Aged maritime dark bronze/brass
        roughness: 0.50,
        metalness: 0.70,
      }),
    []
  );

  // Instanced Meshes for high performance (1 draw call for all 94 treads!)
  const treadInstances = useMemo(() => {
    const inst = new THREE.InstancedMesh(treadGeom, treadMaterial, N_STEPS);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Euler();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < N_STEPS; i++) {
      const s = stepList[i];
      // In local tread geom, radius is along +X. Rotate so +X points in world direction (s.cx, s.cz)
      rotation.set(0, Math.PI / 2 - s.centerRad, 0);
      quaternion.setFromEuler(rotation);
      position.set(0, s.yTop, 0);

      matrix.compose(position, quaternion, scale);
      inst.setMatrixAt(i, matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  }, [stepList, treadGeom, treadMaterial]);

  // Cantilever structural brackets under each tread
  const bracketInstances = useMemo(() => {
    const bracketGeom = new THREE.BoxGeometry(R_OUT - R_IN - 0.08, 0.12, 0.035);
    bracketGeom.translate((R_OUT - R_IN - 0.08) / 2 + R_IN + 0.02, -0.07, 0);

    const inst = new THREE.InstancedMesh(bracketGeom, ironMaterial, N_STEPS);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Euler();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < N_STEPS; i++) {
      const s = stepList[i];
      rotation.set(0, Math.PI / 2 - s.centerRad, 0);
      quaternion.setFromEuler(rotation);
      position.set(0, s.yTop, 0);

      matrix.compose(position, quaternion, scale);
      inst.setMatrixAt(i, matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  }, [stepList, ironMaterial]);

  // Uniform Vertical Balusters: strictly upright, constant 0.90m height, resting flush on tread outer edge
  const balusterInstances = useMemo(() => {
    const H_RAIL = 0.90;
    const balusterGeom = new THREE.CylinderGeometry(0.012, 0.012, H_RAIL, 8);
    // Base of cylinder rests at y = 0, top connects flush to handrail center at y = H_RAIL
    balusterGeom.translate(0, H_RAIL / 2, 0);

    const inst = new THREE.InstancedMesh(balusterGeom, ironMaterial, N_STEPS);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion(); // strictly identity = vertically upright
    const scale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < N_STEPS; i++) {
      if (i === 0 || i === 24 || i === 25 || i === N_STEPS - 1) {
        matrix.makeScale(0, 0, 0);
        inst.setMatrixAt(i, matrix);
        continue;
      }
      const s = stepList[i];
      position.set(s.postX, s.yTop, s.postZ);
      matrix.compose(position, quaternion, scale);
      inst.setMatrixAt(i, matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    return inst;
  }, [stepList, ironMaterial]);

  // Lower Flight Helical Handrail Tube (Step 0 to Step 24 - Level 1 Landing)
  const handrailLowerGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const SAMPLES = 120;
    const H_RAIL = 0.90;
    const postRadius = R_OUT - 0.06;
    for (let i = 0; i <= SAMPLES; i++) {
      const s = (i / SAMPLES) * 24;
      const alphaDeg = ALPHA_0_DEG + s * D_ALPHA_DEG + D_ALPHA_DEG / 2;
      const rad = THREE.MathUtils.degToRad(alphaDeg);
      const x = postRadius * Math.sin(rad);
      const z = -postRadius * Math.cos(rad);
      const y = (s + 1) * H_STEP + H_RAIL;
      points.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
    return new THREE.TubeGeometry(curve, 120, 0.026, 12, false);
  }, []);

  // Upper Flight Helical Handrail Tube (Step 25 to Step 128 - Lantern Room Floor)
  const handrailUpperGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const SAMPLES = 420;
    const H_RAIL = 0.90;
    const postRadius = R_OUT - 0.06;
    for (let i = 0; i <= SAMPLES; i++) {
      const s = 25 + (i / SAMPLES) * (N_STEPS - 1 - 25);
      const alphaDeg = ALPHA_0_DEG + s * D_ALPHA_DEG + D_ALPHA_DEG / 2;
      const rad = THREE.MathUtils.degToRad(alphaDeg);
      const x = postRadius * Math.sin(rad);
      const z = -postRadius * Math.cos(rad);
      const y = (s + 1) * H_STEP + H_RAIL;
      points.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
    return new THREE.TubeGeometry(curve, 420, 0.026, 12, false);
  }, []);

  // Continuous Helical Outer Stringer / Rim Fascia Band binding tread tips (Step 0 to 128)
  const outerStringerGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const SAMPLES = 500;
    for (let i = 0; i <= SAMPLES; i++) {
      const s = (i / SAMPLES) * (N_STEPS - 1);
      const alphaDeg = ALPHA_0_DEG + s * D_ALPHA_DEG + D_ALPHA_DEG / 2;
      const rad = THREE.MathUtils.degToRad(alphaDeg);
      const stringerRadius = R_OUT - 0.02;
      const x = stringerRadius * Math.sin(rad);
      const z = -stringerRadius * Math.cos(rad);
      const y = (s + 1) * H_STEP - 0.025;
      points.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
    return new THREE.TubeGeometry(curve, 500, 0.016, 8, false);
  }, []);

  return (
    <group name="procedural-lighthouse-staircase">
      {/* ========================================================
          1. CENTRAL CAST-IRON STRUCTURAL COLUMN & COLLARS
          ======================================================== */}
      {/* Main Fluted Column Shaft from Ground to Lantern Room Floor */}
      <mesh position={[0, Y_LANTERN / 2, 0]} material={ironMaterial} castShadow receiveShadow>
        <cylinderGeometry args={[R_CORE, R_CORE, Y_LANTERN, 24]} />
      </mesh>

      {/* Ground Stepped Base Plinth */}
      <mesh position={[0, 0.06, 0]} material={ironMaterial}>
        <cylinderGeometry args={[0.44, 0.44, 0.12, 24]} />
      </mesh>
      <mesh position={[0, 0.16, 0]} material={ironMaterial}>
        <cylinderGeometry args={[0.38, 0.42, 0.08, 24]} />
      </mesh>

      {/* Structural Collar Rings at Floor Transitions */}
      {[Y_LVL1, Y_LVL2, Y_LVL3, Y_LANTERN].map((y, idx) => (
        <mesh key={`column-collar-${idx}`} position={[0, y, 0]} material={ironMaterial}>
          <cylinderGeometry args={[R_CORE + 0.04, R_CORE + 0.04, 0.16, 24]} />
        </mesh>
      ))}

      {/* Central Column Physical Collider (keeps player outside core) */}
      <mesh
        position={[0, Y_LANTERN / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "cylinder",
          stElmoRadius: R_CORE,
          stElmoHalfY: Y_LANTERN / 2,
        }}
        visible={false}
      >
        <cylinderGeometry args={[R_CORE, R_CORE, Y_LANTERN, 16]} />
      </mesh>

      {/* ========================================================
          2. GROUND LEVEL STARTER RISER & MASTER NEWEL (FACING NORTH DOOR)
          ======================================================== */}
      {/* Ground Starter Riser beneath Step 0 (closes gap flush to ground slab) */}
      <mesh
        position={[
          R_MID * Math.sin(THREE.MathUtils.degToRad(ALPHA_0_DEG)),
          H_STEP / 2,
          -R_MID * Math.cos(THREE.MathUtils.degToRad(ALPHA_0_DEG)),
        ]}
        rotation={[0, -THREE.MathUtils.degToRad(ALPHA_0_DEG) + Math.PI / 2, 0]}
        material={ironMaterial}
        receiveShadow
      >
        <boxGeometry args={[R_OUT - R_IN, H_STEP, 0.035]} />
      </mesh>

      {/* Bottom Master Newel Post at Step 0 Outer Edge */}
      <group position={[stepList[0].postX, 0, stepList[0].postZ]}>
        <mesh position={[0, (H_STEP + 0.90) / 2, 0]} material={ironMaterial} castShadow>
          <cylinderGeometry args={[0.032, 0.038, H_STEP + 0.90, 16]} />
        </mesh>
        <mesh position={[0, H_STEP + 0.90 + 0.015, 0]} material={handrailMaterial} castShadow>
          <cylinderGeometry args={[0.040, 0.034, 0.03, 16]} />
        </mesh>
        <mesh position={[0, H_STEP + 0.90 + 0.045, 0]} material={handrailMaterial} castShadow>
          <sphereGeometry args={[0.036, 16, 16]} />
        </mesh>
      </group>

      {/* ========================================================
          3. PROCEDURAL TREADS & STRUCTURAL BRACKETS (129 STEPS)
          ======================================================== */}
      <primitive object={treadInstances} />
      <primitive object={bracketInstances} />
      <primitive object={balusterInstances} />

      {/* ========================================================
          4. SEAMLESS CONTINUOUS HELICAL HANDRAIL & OUTER STRINGER
          ======================================================== */}
      {/* Lower Flight Helical Handrail Tube (Step 0 to Step 24) */}
      <mesh geometry={handrailLowerGeometry} material={handrailMaterial} castShadow />

      {/* Upper Flight Helical Handrail Tube (Step 25 to Step 128) */}
      <mesh geometry={handrailUpperGeometry} material={handrailMaterial} castShadow />

      {/* Continuous Helical Outer Stringer / Rim Band (Step 0 to 128) */}
      <mesh geometry={outerStringerGeometry} material={ironMaterial} receiveShadow />

      {/* Level 1 Landing Newel Post at Step 24 Outer Edge */}
      <group position={[stepList[24].postX, Y_LVL1, stepList[24].postZ]}>
        <mesh position={[0, 0.45, 0]} material={ironMaterial} castShadow>
          <cylinderGeometry args={[0.030, 0.034, 0.90, 16]} />
        </mesh>
        <mesh position={[0, 0.915, 0]} material={handrailMaterial} castShadow>
          <cylinderGeometry args={[0.036, 0.032, 0.03, 16]} />
        </mesh>
        <mesh position={[0, 0.945, 0]} material={handrailMaterial} castShadow>
          <sphereGeometry args={[0.032, 16, 16]} />
        </mesh>
      </group>

      {/* Level 1 Upper Flight Starter Newel Post at Step 25 Outer Edge */}
      <group position={[stepList[25].postX, stepList[25].yTop, stepList[25].postZ]}>
        <mesh position={[0, 0.45, 0]} material={ironMaterial} castShadow>
          <cylinderGeometry args={[0.030, 0.034, 0.90, 16]} />
        </mesh>
        <mesh position={[0, 0.915, 0]} material={handrailMaterial} castShadow>
          <cylinderGeometry args={[0.036, 0.032, 0.03, 16]} />
        </mesh>
        <mesh position={[0, 0.945, 0]} material={handrailMaterial} castShadow>
          <sphereGeometry args={[0.032, 16, 16]} />
        </mesh>
      </group>

      {/* Top Landing Master Newel Post at Step 128 Outer Edge (Arriving onto Lantern Floor Y = 24.60m) */}
      <group position={[stepList[N_STEPS - 1].postX, Y_LANTERN, stepList[N_STEPS - 1].postZ]}>
        <mesh position={[0, 0.45, 0]} material={ironMaterial} castShadow>
          <cylinderGeometry args={[0.034, 0.038, 0.90, 16]} />
        </mesh>
        <mesh position={[0, 0.915, 0]} material={handrailMaterial} castShadow>
          <cylinderGeometry args={[0.040, 0.036, 0.03, 16]} />
        </mesh>
        <mesh position={[0, 0.945, 0]} material={handrailMaterial} castShadow>
          <sphereGeometry args={[0.036, 16, 16]} />
        </mesh>
      </group>

      {/* ========================================================
          5. 129 CONTINUOUS OVERLAPPING TREAD FLOOR COLLIDERS
          ======================================================== */}
      {/* Generous wedge geometry with +4° overlap: 100% gap-free floor across full width R in [0.32, 1.70m] */}
      {stepList.map((s) => (
        <mesh
          key={`step-floor-collider-${s.index}`}
          geometry={treadColliderGeom}
          position={[0, s.yTop, 0]}
          rotation={[0, Math.PI / 2 - s.centerRad, 0]}
          userData={{
            stElmoFloor: true,
            stElmoColliderFloor: true,
            stElmoStairStep: true,
            stElmoHalfY: 0.07,
          }}
          visible={false}
        />
      ))}

      {/* ========================================================
          6. CONTINUOUS OUTER HELICAL GUARD COLLIDERS
          ======================================================== */}
      {/* Flight 1 Outer Helical Safety Barrier (Ground to Level 1: Y = 0.00 to 4.752m) */}
      <mesh
        position={[0, Y_LVL1 / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: 1.68,
          stElmoHalfY: Y_LVL1 / 2,
        }}
        visible={false}
      >
        <cylinderGeometry args={[1.68, 1.68, Y_LVL1, 32, 1, true]} />
      </mesh>

      {/* Flight 2 Outer Helical Safety Barrier (Level 1 to Lantern Well Transition: Y = 4.752m to 21.80m) */}
      {/* Terminates at Y = 21.80m where the stair emerges into the large lantern stairwell void */}
      <mesh
        position={[0, (Y_LVL1 + 21.80) / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: 1.68,
          stElmoHalfY: (21.80 - Y_LVL1) / 2,
        }}
        visible={false}
      >
        <cylinderGeometry args={[1.68, 1.68, 21.80 - Y_LVL1, 32, 1, true]} />
      </mesh>
    </group>
  );
}

/**
 * Level 1 Balcony Gallery Platform (Y = 4.752m)
 * Connects Step 24 to the North Balcony Exit Door.
 * Curving annular gallery along outer cylindrical wall (R = 2.80m).
 * Guardrail along inner stairwell edge (R = 1.65m).
 */
export function LighthouseLevel1Platform() {
  const platformMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#46382a", // Pine deck planking
        roughness: 0.80,
        metalness: 0.10,
      }),
    []
  );

  const guardrailMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#282d34",
        roughness: 0.60,
        metalness: 0.45,
      }),
    []
  );

  // Platform sectors from alpha = 265° (West/Step 24) to alpha = 50° (North-East)
  // Step 24 center is at alpha = 328° (North-West)
  const segments = [
    { alpha: 265, width: 0.85, depth: 1.15, r: 2.22 },
    { alpha: 290, width: 0.95, depth: 1.15, r: 2.22 },
    { alpha: 315, width: 1.05, depth: 1.25, r: 2.22 }, // Meets Step 24 landing
    { alpha: 340, width: 1.10, depth: 1.35, r: 2.22 }, // In front of Balcony Door
    { alpha:   5, width: 1.10, depth: 1.35, r: 2.22 }, // Direct door threshold
    { alpha:  30, width: 1.00, depth: 1.15, r: 2.22 },
    { alpha:  50, width: 0.90, depth: 1.15, r: 2.22 },
  ];

  return (
    <group name="lighthouse-level-1-platform" position={[0, Y_LVL1, 0]}>
      {/* 1. Walkable Platform Planks */}
      {segments.map((seg, idx) => {
        const rad = THREE.MathUtils.degToRad(seg.alpha);
        const x = seg.r * Math.sin(rad);
        const z = -seg.r * Math.cos(rad);
        return (
          <group key={`lvl1-slab-${idx}`} position={[x, -0.06, z]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh material={platformMaterial} receiveShadow>
              <boxGeometry args={[seg.depth, 0.12, seg.width]} />
            </mesh>
            {/* Walkable Floor Collider */}
            <mesh
              userData={{
                stElmoFloor: true,
                stElmoColliderFloor: true,
                stElmoHalfX: seg.depth / 2,
                stElmoHalfY: 0.06,
                stElmoHalfZ: seg.width / 2,
              }}
              visible={false}
            >
              <boxGeometry args={[seg.depth, 0.12, seg.width]} />
            </mesh>
          </group>
        );
      })}

      {/* 2. West Inner Guardrail (Alpha = 265° to 308° - guards drop behind landing) */}
      <mesh geometry={createArcTube(R_OUT, 265, 308, 0.90, 0.026)} material={guardrailMaterial} castShadow />

      {/* West Guardrail Balusters */}
      {[278, 294].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl1-west-rail-post-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.90, 8]} />
            </mesh>
          </group>
        );
      })}

      {/* West Guardrail Terminal Newel Posts */}
      {[265, 308].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl1-west-newel-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.030, 0.034, 0.90, 16]} />
            </mesh>
            <mesh position={[0, 0.915, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.036, 0.032, 0.03, 16]} />
            </mesh>
          </group>
        );
      })}

      {/* West Guardrail Blocker Collider (Guards void behind landing) */}
      <mesh
        position={[
          (R_OUT - 0.05) * Math.sin(THREE.MathUtils.degToRad(286)),
          0.55,
          -(R_OUT - 0.05) * Math.cos(THREE.MathUtils.degToRad(286)),
        ]}
        rotation={[0, -THREE.MathUtils.degToRad(286) + Math.PI / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.08,
          stElmoHalfY: 0.55,
          stElmoHalfZ: 0.55,
          stElmoMinFeetY: Y_LVL1 - 0.15,
          stElmoMaxFeetY: Y_LVL1 + 0.25,
        }}
        visible={false}
      >
        <boxGeometry args={[0.16, 1.10, 1.10]} />
      </mesh>

      {/* ========================================================
          3. PEDESTRIAN GATEWAY TO BALCONY DOOR (Alpha = 308° to 22°)
          Completely open architectural opening! Unobstructed walking path
          from Step 24 -> Landing Platform -> [E] Balcony Door & Step 25.
          ======================================================== */}

      {/* 4. East Inner Guardrail (Alpha = 22° to 50° - guards drop at gallery end) */}
      <mesh geometry={createArcTube(R_OUT, 22, 50, 0.90, 0.026)} material={guardrailMaterial} castShadow />

      {/* East Guardrail Balusters */}
      {[36].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl1-east-rail-post-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.90, 8]} />
            </mesh>
          </group>
        );
      })}

      {/* East Guardrail Terminal Newel Posts */}
      {[22, 50].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl1-east-newel-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.030, 0.034, 0.90, 16]} />
            </mesh>
            <mesh position={[0, 0.915, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.036, 0.032, 0.03, 16]} />
            </mesh>
          </group>
        );
      })}

      {/* East Guardrail Blocker Collider */}
      <mesh
        position={[
          (R_OUT - 0.05) * Math.sin(THREE.MathUtils.degToRad(36)),
          0.55,
          -(R_OUT - 0.05) * Math.cos(THREE.MathUtils.degToRad(36)),
        ]}
        rotation={[0, -THREE.MathUtils.degToRad(36) + Math.PI / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.08,
          stElmoHalfY: 0.55,
          stElmoHalfZ: 0.40,
          stElmoMinFeetY: Y_LVL1 - 0.15,
          stElmoMaxFeetY: Y_LVL1 + 0.25,
        }}
        visible={false}
      >
        <boxGeometry args={[0.16, 1.10, 0.80]} />
      </mesh>
    </group>
  );
}

/**
 * Level 2 Observation Gallery Platform (Y = 10.835m)
 * Connects Step 56 to East Embrasure Window.
 */
export function LighthouseLevel2Platform() {
  const platformMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#46382a",
        roughness: 0.80,
        metalness: 0.10,
      }),
    []
  );

  const guardrailMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#282d34",
        roughness: 0.60,
        metalness: 0.45,
      }),
    []
  );

  const segments = [
    { alpha: 25, width: 0.80, depth: 0.85, r: 2.07 },
    { alpha: 45, width: 0.90, depth: 0.85, r: 2.07 }, // Connects Step 56
    { alpha: 65, width: 0.90, depth: 0.85, r: 2.07 },
    { alpha: 85, width: 0.80, depth: 0.85, r: 2.07 },
  ];

  return (
    <group name="lighthouse-level-2-platform" position={[0, Y_LVL2, 0]}>
      {segments.map((seg, idx) => {
        const rad = THREE.MathUtils.degToRad(seg.alpha);
        const x = seg.r * Math.sin(rad);
        const z = -seg.r * Math.cos(rad);
        return (
          <group key={`lvl2-slab-${idx}`} position={[x, -0.06, z]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh material={platformMaterial} receiveShadow>
              <boxGeometry args={[seg.depth, 0.12, seg.width]} />
            </mesh>
            <mesh
              userData={{
                stElmoFloor: true,
                stElmoColliderFloor: true,
                stElmoHalfX: seg.depth / 2,
                stElmoHalfY: 0.06,
                stElmoHalfZ: seg.width / 2,
              }}
              visible={false}
            >
              <boxGeometry args={[seg.depth, 0.12, seg.width]} />
            </mesh>
          </group>
        );
      })}

      {/* Guardrail overlooking stairwell (R = 1.65m, Height = 0.90m) */}
      {[35, 55, 75].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl2-rail-post-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.90, 8]} />
            </mesh>
          </group>
        );
      })}

      {/* Continuous Curved Top Handrail Tube */}
      <mesh geometry={createArcTube(R_OUT, 25, 85, 0.90, 0.026)} material={guardrailMaterial} castShadow />

      {/* Terminal Newel Posts at Platform Ends */}
      {[25, 85].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = R_OUT * Math.sin(rad);
        const pz = -R_OUT * Math.cos(rad);
        return (
          <group key={`lvl2-term-newel-${idx}`} position={[px, 0, pz]}>
            <mesh position={[0, 0.45, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.030, 0.034, 0.90, 16]} />
            </mesh>
            <mesh position={[0, 0.915, 0]} material={guardrailMaterial} castShadow>
              <cylinderGeometry args={[0.036, 0.032, 0.03, 16]} />
            </mesh>
          </group>
        );
      })}

      {/* Guardrail Blocker Colliders (2 segmented chords following arc at 40° and 70°) */}
      {[40, 70].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = 1.72 * Math.sin(rad);
        const pz = -1.72 * Math.cos(rad);
        return (
          <mesh
            key={`lvl2-rail-blocker-${idx}`}
            position={[px, 0.55, pz]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            userData={{
              stElmoCollision: true,
              stElmoCollider: true,
              stElmoColliderShape: "box",
              stElmoHalfX: 0.06,
              stElmoHalfY: 0.55,
              stElmoHalfZ: 0.45,
              stElmoMinFeetY: Y_LVL2 - 0.15,
              stElmoMaxFeetY: Y_LVL2 + 0.25,
            }}
            visible={false}
          >
            <boxGeometry args={[0.12, 1.10, 0.90]} />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Level 3 Architectural Wall Stringcourse & Corbel Band (Y = 17.868m)
 * Elegant perimeter decorative masonry detail along the outer wall (R in [1.90m, 2.18m]),
 * leaving the central circular stairwell (R < 1.80m) completely 100% open void so the
 * continuous spiral staircase passes unobstructed from bottom to top.
 */
export function LighthouseLevel3Platform() {
  const ironMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#22262d",
        roughness: 0.65,
        metalness: 0.50,
      }),
    []
  );

  return (
    <group name="lighthouse-level-3-wall-band" position={[0, Y_LVL3, 0]}>
      {/* 12 Cast-iron architectural corbel brackets against the outer wall */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const bx = 2.10 * Math.sin(rad);
        const bz = -2.10 * Math.cos(rad);
        return (
          <group key={`lvl3-corbel-${idx}`} position={[bx, -0.15, bz]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh material={ironMaterial} castShadow>
              <boxGeometry args={[0.16, 0.20, 0.05]} />
            </mesh>
            <mesh position={[-0.04, -0.06, 0]} material={ironMaterial} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.12, 0.03, 0.04]} />
            </mesh>
          </group>
        );
      })}

      {/* Decorative Wall Cornice Ring along perimeter wall (R in [2.00m, 2.18m]) */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[2.18, 2.18, 0.08, 48, 1, true]} />
        <meshStandardMaterial color="#2e241b" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Legacy stub: LighthouseLanternFlight is replaced by the unified continuous spiral staircase
 */
export function LighthouseLanternFlight() {
  return null;
}

