"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useTexture } from "@react-three/drei";
import { InvestigatorFlashlight } from "@/components/shared/FlashlightRig";
import {
  ProceduralLighthouseStaircase,
  LighthouseLevel1Platform,
  LighthouseLevel2Platform,
  LighthouseLevel3Platform,
  createArcTube,
  Y_GND,
  Y_LVL1,
  Y_LVL2,
  Y_LVL3,
  Y_LANTERN,
} from "./LighthouseProceduralStairs";

interface BlockoutBoxProps {
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
  isFloor?: boolean;
  isCollider?: boolean;
  stairStep?: boolean;
  visible?: boolean;
  minFeetY?: number;
  maxFeetY?: number;
}

const SHARED_LIGHTHOUSE_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const lighthouseBlockoutMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

function getLighthouseBlockoutMaterial(color: string): THREE.MeshStandardMaterial {
  let mat = lighthouseBlockoutMaterialCache.get(color);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.85,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    lighthouseBlockoutMaterialCache.set(color, mat);
  }
  return mat;
}

function BlockoutBox({
  position,
  size,
  rotation = [0, 0, 0],
  color = "#d6cfc2",
  isFloor = false,
  isCollider = true,
  stairStep = false,
  visible = true,
  minFeetY,
  maxFeetY,
}: BlockoutBoxProps) {
  const halfX = size[0] / 2;
  const halfY = size[1] / 2;
  const halfZ = size[2] / 2;

  const userData = useMemo(() => {
    const data: Record<string, unknown> = {};
    if (typeof minFeetY === "number") {
      data.stElmoMinFeetY = minFeetY;
    }
    if (typeof maxFeetY === "number") {
      data.stElmoMaxFeetY = maxFeetY;
    }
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
  }, [isFloor, isCollider, stairStep, halfX, halfY, halfZ, minFeetY, maxFeetY]);

  const material = useMemo(() => getLighthouseBlockoutMaterial(color), [color]);

  return (
    <mesh
      position={position}
      rotation={rotation}
      scale={size}
      geometry={SHARED_LIGHTHOUSE_BOX_GEO}
      material={material}
      userData={userData}
      visible={visible}
    />
  );
}

/**
 * Continuous Smooth Cylindrical Masonry Tower Wall
 * Built with 64 radial segments for silk smoothness and clean floor junctions.
 * Supports angular opening cutouts for ground and balcony doors.
 */
interface SmoothCylindricalWallProps {
  yBottom: number;
  yTop: number;
  rBottom: number;
  rTop: number;
  color?: string;
  doorOpening?: {
    centerAngleDeg: number; // in degrees (e.g. 180 for North / -Z)
    openingWidth: number;   // in meters
  };
}

function SmoothCylindricalWall({
  yBottom,
  yTop,
  rBottom,
  rTop,
  color = "#e2ddd5",
  doorOpening,
}: SmoothCylindricalWallProps) {
  const height = yTop - yBottom;
  const centerY = (yBottom + yTop) / 2;
  const midR = (rBottom + rTop) / 2;

  const textures = useTexture({
    map: "/textures/lighthouse/plaster_brick_01/plaster_brick_01_diff_1k.jpg",
    normalMap: "/textures/lighthouse/plaster_brick_01/plaster_brick_01_nor_gl_1k.jpg",
    roughnessMap: "/textures/lighthouse/plaster_brick_01/plaster_brick_01_rough_1k.jpg",
  });

  const wallTextures = useMemo(() => {
    const map = textures.map.clone();
    const normalMap = textures.normalMap.clone();
    const roughnessMap = textures.roughnessMap.clone();

    map.colorSpace = THREE.SRGBColorSpace;
    normalMap.colorSpace = THREE.NoColorSpace;
    roughnessMap.colorSpace = THREE.NoColorSpace;

    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(4, Math.max(1, height / 3.2));
      t.needsUpdate = true;
    }

    return { map, normalMap, roughnessMap };
  }, [textures, height]);

  useEffect(() => {
    return () => {
      wallTextures.map.dispose();
      wallTextures.normalMap.dispose();
      wallTextures.roughnessMap.dispose();
    };
  }, [wallTextures]);

  const wallMaterial = useMemo(() => {
    const { map, normalMap, roughnessMap } = wallTextures;

    return new THREE.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      color,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
  }, [wallTextures, color, height]);

  const cylinderArgs = useMemo((): [number, number, number, number, number, boolean, number, number] => {
    if (!doorOpening) {
      return [rTop, rBottom, height, 64, 1, true, 0, Math.PI * 2];
    }
    const halfWidth = doorOpening.openingWidth / 2;
    const halfAngleRad = Math.asin(Math.min(0.95, halfWidth / midR));
    const centerRad = THREE.MathUtils.degToRad(doorOpening.centerAngleDeg);
    const startRad = centerRad + halfAngleRad;
    const lengthRad = Math.PI * 2 - halfAngleRad * 2;
    return [rTop, rBottom, height, 64, 1, true, startRad, lengthRad];
  }, [rTop, rBottom, height, midR, doorOpening]);

  const doorOpeningBounds = useMemo(() => {
    if (!doorOpening) return null;
    const halfWidth = doorOpening.openingWidth / 2;
    const halfAngleRad = Math.asin(Math.min(0.95, halfWidth / midR));
    const halfAngleDeg = THREE.MathUtils.radToDeg(halfAngleRad);
    return {
      minAngleDeg: (doorOpening.centerAngleDeg - halfAngleDeg + 360) % 360,
      maxAngleDeg: (doorOpening.centerAngleDeg + halfAngleDeg + 360) % 360,
    };
  }, [doorOpening, midR]);

  return (
    <group>
      {/* 1. Visible Smooth Curved Wall Shell */}
      <mesh position={[0, centerY, 0]} material={wallMaterial}>
        <cylinderGeometry args={cylinderArgs} />
      </mesh>

      {/* 2. Mathematical Hollow Cylinder Collision containment */}
      <mesh
        position={[0, centerY, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: midR,
          stElmoHalfY: height / 2,
          ...(doorOpeningBounds
            ? {
                stElmoDoorAngleMin: doorOpeningBounds.minAngleDeg,
                stElmoDoorAngleMax: doorOpeningBounds.maxAngleDeg,
              }
            : {}),
        }}
        visible={false}
      >
        <cylinderGeometry args={[rTop, rBottom, height, 16, 1, true]} />
      </mesh>
    </group>
  );
}

/**
 * Fully Enclosed 16-Faceted Lantern Room Enclosure
 * Architecturally grounded in the St. Elmo exterior lighthouse model:
 * - Elevation:
 *     - Cast-Iron Floor Deck: Y = 24.60m
 *     - Solid Cast-Iron Murette / Parapet Sill: Y = 24.60m to 25.30m (H = 0.70m)
 *     - 16-Facet Glass Enclosure: Y = 25.30m to 27.20m (H = 1.90m, R = 1.86m)
 *     - Cornice / Dome Springline: Y = 27.20m
 *     - Curved Copper Dome Apex & Smoke Chimney: Y = 27.20m to 29.80m
 * - Solid diamond-plate floor deck with framed companionway hatch opening and brass balustrade.
 * - Under-deck structural cast-iron I-beams with rivets.
 * - Interior circular parapet with brass ventilation registers, butterfly valves, and tool hooks.
 * - 16 vertical heavy bronze astragals (mullions) and horizontal mid-rail transom.
 * - Double-sided physical glass panes reflecting ambient light and revealing the stormy coastal sky.
 * - Airtight exterior catwalk access bulkhead door on the North-West side with bronze dog-latches.
 * - Complete 3D curved interior copper dome ceiling with 16 structural ribs and central ventilator cowl.
 * - Centered St. Elmo Revolving Fresnel Lens Optic & Clockwork Drive [E-03].
 */
/**
 * Planar-Mapped Box Geometry for Cast-Iron Walkway Plates
 * Ensures waffle/grating texture coordinates are continuous and undistorted across the 360° circle.
 */
function createPlanarBoxGeometry(
  radialLen: number,
  height: number,
  tangWidth: number,
  worldX: number,
  worldZ: number,
  rotY: number,
  uvScale = 0.55
): THREE.BoxGeometry {
  const geom = new THREE.BoxGeometry(radialLen, height, tangWidth);
  const pos = geom.attributes.position;
  const uvs = geom.attributes.uv;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = worldX + lx * cosR - lz * sinR;
    const wz = worldZ + lx * sinR + lz * cosR;
    uvs.setXY(i, wx * uvScale, wz * uvScale);
  }
  uvs.needsUpdate = true;
  return geom;
}

function LanternRoomEnclosure() {
  const Y_DECK = Y_LANTERN; // 24.60m
  const Y_SILL = 25.35;
  const Y_EAVES = 27.50;
  const Y_APEX = 30.50;
  const R_DECK = 2.90;
  const R_GLASS = 2.88;

  const gratingTextures = useTexture({
    map: "/textures/lighthouse/cast_iron_grating_diff.png",
    bumpMap: "/textures/lighthouse/cast_iron_grating_bump.png",
  });

  const gratingTextureClones = useMemo(() => {
    const map = gratingTextures.map.clone();
    const bumpMap = gratingTextures.bumpMap.clone();

    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;

    return { map, bumpMap };
  }, [gratingTextures]);

  useEffect(() => {
    return () => {
      gratingTextureClones.map.dispose();
      gratingTextureClones.bumpMap.dispose();
    };
  }, [gratingTextureClones]);

  const floorMaterial = useMemo(() => {
    const { map, bumpMap } = gratingTextureClones;

    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.012,
      roughness: 0.65,
      metalness: 0.50,
    });
  }, [gratingTextureClones]);

  const ironMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#20242b",
        roughness: 0.65,
        metalness: 0.60,
      }),
    []
  );

  const bronzeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#7e6234",
        roughness: 0.40,
        metalness: 0.80,
      }),
    []
  );

  const copperDomeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#32443e", // Oxidized verdigris copper dome interior
        roughness: 0.68,
        metalness: 0.55,
        side: THREE.BackSide,
      }),
    []
  );

  // Floor layout:
  // 1. Solid South/Arrival deck directly in front of Step 128: 125° to 200° (75° arc, R = 0.62m to 2.88m, 2.26m wide platform)
  // 2. Continuous outer perimeter catwalk ringing the lantern room: 200° to 485° (125°) (285° arc, R = 1.75m to 2.88m, 1.13m wide walkway)
  // 3. The dedicated stairwell well: strictly R = 0.62m to 1.75m from 200° to 125° (285° arc).
  //    This open well allows the continuous spiral stairs (Steps 117 to 128) to emerge cleanly with 100% full headroom clearance!
  const floorSectors = useMemo(() => {
    const list = [];

    // 1. Solid South/Arrival deck: 125° to 200° (12 cast-iron plates, 2.26m radial width)
    const fullCount = 12;
    const fullStart = 125.0;
    const fullEnd = 200.0;
    const fullStep = (fullEnd - fullStart) / fullCount; // 6.25°
    const fullRIn = 0.62;
    const fullROut = 2.88;
    const fullRadLen = fullROut - fullRIn; // 2.26m
    const fullRMid = (fullRIn + fullROut) / 2; // 1.75m
    const fullTangW = fullRMid * THREE.MathUtils.degToRad(fullStep) + 0.04;

    for (let i = 0; i < fullCount; i++) {
      const deg = fullStart + (i + 0.5) * fullStep;
      const rad = THREE.MathUtils.degToRad(deg);
      const rotY = -rad + Math.PI / 2;
      const x = fullRMid * Math.sin(rad);
      const z = -fullRMid * Math.cos(rad);
      const geom = createPlanarBoxGeometry(fullRadLen, 0.12, fullTangW, x, z, rotY, 0.55);
      list.push({ deg, rad, rotY, x, z, radialLen: fullRadLen, tangWidth: fullTangW, geom });
    }

    // 2. Outer continuous catwalk across stairwell sector: 200° to 485° (125°) (38 cast-iron plates, 1.13m radial width)
    const catCount = 38;
    const catStart = 200.0;
    const catEnd = 485.0; // 125° + 360°
    const catStep = (catEnd - catStart) / catCount; // 7.50°
    const catRIn = 1.75; // Stairwell well outer coaming boundary
    const catROut = 2.88;
    const catRadLen = catROut - catRIn; // 1.13m wide outer walkway
    const catRMid = (catRIn + catROut) / 2; // 2.315m
    const catTangW = catRMid * THREE.MathUtils.degToRad(catStep) + 0.04;

    for (let i = 0; i < catCount; i++) {
      const deg = (catStart + (i + 0.5) * catStep) % 360.0;
      const rad = THREE.MathUtils.degToRad(deg);
      const rotY = -rad + Math.PI / 2;
      const x = catRMid * Math.sin(rad);
      const z = -catRMid * Math.cos(rad);
      const geom = createPlanarBoxGeometry(catRadLen, 0.12, catTangW, x, z, rotY, 0.55);
      list.push({ deg, rad, rotY, x, z, radialLen: catRadLen, tangWidth: catTangW, geom });
    }

    return list;
  }, []);

  // Complete 360° Circular Exterior Catwalk Gallery Deck (R = 2.88m to 3.80m)
  const exteriorDeckSectors = useMemo(() => {
    const list = [];
    const count = 48; // Full 360° continuous circle
    const startDeg = 0.0;
    const endDeg = 360.0;
    const stepDeg = (endDeg - startDeg) / count; // 7.50°
    const rIn = 2.88;
    const rOut = 3.80;
    const radialLen = rOut - rIn; // 0.92m
    const rMid = (rIn + rOut) / 2; // 3.34m
    const tangWidth = rMid * THREE.MathUtils.degToRad(stepDeg) + 0.04;

    for (let i = 0; i < count; i++) {
      const deg = (startDeg + (i + 0.5) * stepDeg) % 360.0;
      const rad = THREE.MathUtils.degToRad(deg);
      const rotY = -rad + Math.PI / 2;
      const x = rMid * Math.sin(rad);
      const z = -rMid * Math.cos(rad);
      const geom = createPlanarBoxGeometry(radialLen, 0.08, tangWidth, x, z, rotY, 0.55);
      list.push({ deg, rad, rotY, x, z, radialLen, tangWidth, geom });
    }
    return list;
  }, []);

  const mergedLanternMullionsGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const deg = (i * 360) / 16;
      if (deg >= 315 && deg <= 335) continue; // Framed by door portal jambs
      const rad = THREE.MathUtils.degToRad(deg);
      const mx = R_GLASS * Math.sin(rad);
      const mz = -R_GLASS * Math.cos(rad);
      const mat = new THREE.Matrix4()
        .makeRotationY(-rad + Math.PI / 2)
        .setPosition(mx, (Y_SILL + Y_EAVES) / 2, mz);
      const geo = new THREE.BoxGeometry(0.06, Y_EAVES - Y_SILL, 0.07).applyMatrix4(mat);
      geos.push(geo);
    }
    return mergeGeometries(geos, false);
  }, []);

  const mergedExtCorbelsGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const rMid = (2.88 + 3.80) / 2; // 3.34m
    const len = 3.80 - 2.88; // 0.92m
    for (let idx = 0; idx < 16; idx++) {
      const deg = (idx * 360) / 16;
      const rad = THREE.MathUtils.degToRad(deg);
      const groupMat = new THREE.Matrix4()
        .makeRotationY(-rad + Math.PI / 2)
        .setPosition(rMid * Math.sin(rad), Y_DECK - 0.12, -rMid * Math.cos(rad));

      // Horizontal T-Beam flange
      const g1 = new THREE.BoxGeometry(len, 0.12, 0.08).applyMatrix4(groupMat);
      geos.push(g1);
      // Diagonal Strut Brace
      const strutMat = groupMat.clone().multiply(
        new THREE.Matrix4().makeRotationZ(Math.PI / 4).setPosition(-0.15, -0.22, 0)
      );
      const g2 = new THREE.BoxGeometry(0.55, 0.06, 0.06).applyMatrix4(strutMat);
      geos.push(g2);
      // Wall mounting plate
      const plateMat = groupMat.clone().multiply(new THREE.Matrix4().setPosition(-len / 2, -0.15, 0));
      const g3 = new THREE.BoxGeometry(0.04, 0.45, 0.14).applyMatrix4(plateMat);
      geos.push(g3);
    }
    return mergeGeometries(geos, false);
  }, []);

  const { mergedExtRailStanchionsGeo, mergedExtRailFinialsGeo } = useMemo(() => {
    const ironGeos: THREE.BufferGeometry[] = [];
    const bronzeGeos: THREE.BufferGeometry[] = [];
    for (let idx = 0; idx < 16; idx++) {
      const deg = (idx * 360) / 16;
      const rad = THREE.MathUtils.degToRad(deg);
      const px = 3.80 * Math.sin(rad);
      const pz = -3.80 * Math.cos(rad);

      // Base mounting foot flange
      const gFoot = new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12);
      gFoot.applyMatrix4(new THREE.Matrix4().setPosition(px, Y_DECK + 0.01, pz));
      ironGeos.push(gFoot);

      // Round stanchion pipe
      const gPipe = new THREE.CylinderGeometry(0.022, 0.025, 1.10, 12);
      gPipe.applyMatrix4(new THREE.Matrix4().setPosition(px, Y_DECK + 0.55, pz));
      ironGeos.push(gPipe);

      // Polished bronze spherical ball finial
      const gFinial = new THREE.SphereGeometry(0.028, 12, 12);
      gFinial.applyMatrix4(new THREE.Matrix4().setPosition(px, Y_DECK + 1.12, pz));
      bronzeGeos.push(gFinial);
    }
    return {
      mergedExtRailStanchionsGeo: mergeGeometries(ironGeos, false),
      mergedExtRailFinialsGeo: mergeGeometries(bronzeGeos, false),
    };
  }, []);

  return (
    <group name="lighthouse-lantern-room-enclosure">
      {/* ========================================================
          1. CAST-IRON DECK FLOOR WITH PRECISE PROCEDURAL STAIRWELL
             (Solid South Deck: 125° to 200°; Outer Catwalk: 200° to 125°)
             (Stairwell Opening: R = 0.62m to 1.75m from 200° to 125°)
          ======================================================== */}
      {floorSectors.map((s, idx) => (
        <group key={`lantern-floor-${idx}`} position={[s.x, Y_DECK - 0.06, s.z]} rotation={[0, s.rotY, 0]}>
          <mesh geometry={s.geom} material={floorMaterial} receiveShadow />
          <mesh
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoHalfX: s.radialLen / 2,
              stElmoHalfY: 0.06,
              stElmoHalfZ: s.tangWidth / 2,
            }}
            visible={false}
          >
            <boxGeometry args={[s.radialLen, 0.12, s.tangWidth]} />
          </mesh>
        </group>
      ))}

      {/* Under-Deck Radial Structural Cast-Iron Cantilever Beams & Brackets */}
      {/* 1. Heavy radial beams beneath full-width south deck */}
      {[145, 165, 185].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const bx = 1.75 * Math.sin(rad);
        const bz = -1.75 * Math.cos(rad);
        return (
          <mesh
            key={`lantern-beam-full-${idx}`}
            position={[bx, Y_DECK - 0.14, bz]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            material={ironMaterial}
          >
            <boxGeometry args={[2.26, 0.14, 0.08]} />
          </mesh>
        );
      })}
      {/* 2. Cantilever brackets beneath continuous outer catwalk */}
      {[215, 235, 255, 275, 295, 315, 335, 355, 15, 35, 55, 75, 95, 115].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const bx = 2.315 * Math.sin(rad);
        const bz = -2.315 * Math.cos(rad);
        return (
          <mesh
            key={`lantern-beam-cat-${idx}`}
            position={[bx, Y_DECK - 0.14, bz]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            material={ironMaterial}
          >
            <boxGeometry args={[1.13, 0.14, 0.08]} />
          </mesh>
        );
      })}

      {/* Structural Trimmer Header Beams framing the stairwell opening */}
      {/* 1. Trimmer beam at 200° across west edge of stairwell (from R = 0.62m to 1.75m) */}
      {(() => {
        const rad = THREE.MathUtils.degToRad(200);
        const rMid = (0.62 + 1.75) / 2;
        const len = 1.75 - 0.62;
        return (
          <mesh
            position={[rMid * Math.sin(rad), Y_DECK - 0.14, -rMid * Math.cos(rad)]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            material={ironMaterial}
          >
            <boxGeometry args={[len, 0.18, 0.12]} />
          </mesh>
        );
      })()}
      {/* 2. Trimmer threshold beam at 125° supporting arrival edge of Step 128 (from R = 0.62m to 1.75m) */}
      {(() => {
        const rad = THREE.MathUtils.degToRad(125);
        const rMid = (0.62 + 1.75) / 2;
        const len = 1.75 - 0.62;
        return (
          <group position={[rMid * Math.sin(rad), Y_DECK, -rMid * Math.cos(rad)]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh position={[0, -0.14, 0]} material={ironMaterial}>
              <boxGeometry args={[len, 0.18, 0.12]} />
            </mesh>
            {/* Cast-iron arrival threshold bullnose plate */}
            <mesh position={[0, -0.005, 0]} material={ironMaterial}>
              <boxGeometry args={[len, 0.02, 0.14]} />
            </mesh>
          </group>
        );
      })()}
      {/* 3. Curved Coaming Girder along R = 1.75m framing outer stairwell edge (200° to 125°) */}
      <mesh geometry={createArcTube(1.75, 200, 485, Y_DECK - 0.07, 0.035, 48)} material={ironMaterial} />

      {/* ========================================================
          SAFETY BALUSTRADES FRAMING THE STAIRWELL OPENING
          ======================================================== */}
      {/* 1. Curved Outer Safety Balustrade along R = 1.75m (from 200° to 125°) protecting outer catwalk */}
      {[200, 222.5, 245, 267.5, 290, 312.5, 335, 357.5, 20, 42.5, 65, 87.5, 110, 125].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg % 360);
        const isNewel = deg === 125 || deg === 200;
        return (
          <group key={`balustrade-outer-post-${idx}`} position={[1.75 * Math.sin(rad), Y_DECK, -1.75 * Math.cos(rad)]}>
            <mesh position={[0, isNewel ? 0.48 : 0.45, 0]} material={ironMaterial}>
              <cylinderGeometry args={[isNewel ? 0.024 : 0.016, isNewel ? 0.028 : 0.018, isNewel ? 0.96 : 0.90, 12]} />
            </mesh>
            <mesh position={[0, isNewel ? 0.98 : 0.92, 0]} material={bronzeMaterial}>
              <sphereGeometry args={[isNewel ? 0.032 : 0.022, 12, 12]} />
            </mesh>
          </group>
        );
      })}
      <mesh geometry={createArcTube(1.75, 200, 485, Y_DECK + 0.90, 0.018, 48)} material={bronzeMaterial} />
      <mesh geometry={createArcTube(1.75, 200, 485, Y_DECK + 0.45, 0.012, 48)} material={ironMaterial} />
      {/* Raised cast-iron toe-board curb along R = 1.75m */}
      <mesh geometry={createArcTube(1.75, 200, 485, Y_DECK + 0.05, 0.016, 48)} material={ironMaterial} />

      {/* 2. Straight Radial Safety Balustrade along 200° floor edge (from R = 0.62m to 1.75m) */}
      {[0.62, 1.18].map((r, idx) => {
        const rad = THREE.MathUtils.degToRad(200);
        return (
          <group key={`balustrade-200-post-${idx}`} position={[r * Math.sin(rad), Y_DECK, -r * Math.cos(rad)]}>
            <mesh position={[0, 0.45, 0]} material={ironMaterial}>
              <cylinderGeometry args={[0.016, 0.018, 0.90, 8]} />
            </mesh>
            <mesh position={[0, 0.92, 0]} material={bronzeMaterial}>
              <sphereGeometry args={[0.022, 12, 12]} />
            </mesh>
          </group>
        );
      })}
      {(() => {
        const rad = THREE.MathUtils.degToRad(200);
        const rMid = (0.62 + 1.75) / 2;
        const len = 1.75 - 0.62;
        return (
          <group position={[rMid * Math.sin(rad), Y_DECK, -rMid * Math.cos(rad)]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh position={[0, 0.90, 0]} rotation={[0, 0, Math.PI / 2]} material={bronzeMaterial}>
              <cylinderGeometry args={[0.018, 0.018, len, 8]} />
            </mesh>
            <mesh position={[0, 0.45, 0]} rotation={[0, 0, Math.PI / 2]} material={ironMaterial}>
              <cylinderGeometry args={[0.012, 0.012, len, 8]} />
            </mesh>
            <mesh position={[0, 0.05, 0]} material={ironMaterial}>
              <boxGeometry args={[len, 0.10, 0.04]} />
            </mesh>
          </group>
        );
      })()}

      {/* 3. Curved Inner Safety Balustrade along R = 0.62m (from 125° to 200°) facing central mechanism */}
      {[125, 150, 175, 200].map((deg, idx) => {
        const rad = THREE.MathUtils.degToRad(deg);
        return (
          <group key={`balustrade-inner-post-${idx}`} position={[0.62 * Math.sin(rad), Y_DECK, -0.62 * Math.cos(rad)]}>
            <mesh position={[0, 0.45, 0]} material={ironMaterial}>
              <cylinderGeometry args={[0.016, 0.018, 0.90, 8]} />
            </mesh>
            <mesh position={[0, 0.92, 0]} material={bronzeMaterial}>
              <sphereGeometry args={[0.022, 12, 12]} />
            </mesh>
          </group>
        );
      })}
      <mesh geometry={createArcTube(0.62, 125, 200, Y_DECK + 0.90, 0.018, 16)} material={bronzeMaterial} />
      <mesh geometry={createArcTube(0.62, 125, 200, Y_DECK + 0.45, 0.012, 16)} material={ironMaterial} />

      {/* 4. Physical Wall Colliders for Inner Stairwell Balustrade (Blocks player from falling into stairwell) */}
      {/* 20 Tangential Box Colliders along R = 1.75m from 200° to 125° */}
      {Array.from({ length: 20 }).map((_, idx) => {
        const startDeg = 200.0;
        const endDeg = 485.0; // 125° + 360°
        const stepDeg = (endDeg - startDeg) / 20;
        const deg = (startDeg + (idx + 0.5) * stepDeg) % 360;
        const rad = THREE.MathUtils.degToRad(deg);
        const rotY = -rad + Math.PI / 2;
        const x = 1.75 * Math.sin(rad);
        const z = -1.75 * Math.cos(rad);
        const tangW = 1.75 * THREE.MathUtils.degToRad(stepDeg) + 0.05;
        return (
          <mesh
            key={`inner-rail-box-col-${idx}`}
            position={[x, Y_DECK + 0.60, z]}
            rotation={[0, rotY, 0]}
            userData={{
              stElmoCollision: true,
              stElmoCollider: true,
              stElmoColliderShape: "box",
              stElmoHalfX: 0.12,
              stElmoHalfY: 0.60,
              stElmoHalfZ: tangW / 2,
              stElmoMinFeetY: 24.45,
            }}
            visible={false}
          >
            <boxGeometry args={[0.24, 1.20, tangW]} />
          </mesh>
        );
      })}

      {/* Radial Balustrade Collider along 200° floor edge (from R = 0.62m to 1.75m) */}
      {(() => {
        const rad = THREE.MathUtils.degToRad(200);
        const rMid = (0.62 + 1.75) / 2;
        const len = 1.75 - 0.62;
        return (
          <mesh
            position={[rMid * Math.sin(rad), Y_DECK + 0.60, -rMid * Math.cos(rad)]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            userData={{
              stElmoCollision: true,
              stElmoCollider: true,
              stElmoColliderShape: "box",
              stElmoHalfX: len / 2,
              stElmoHalfY: 0.60,
              stElmoHalfZ: 0.10,
              stElmoMinFeetY: 24.45,
            }}
            visible={false}
          >
            <boxGeometry args={[len, 1.20, 0.20]} />
          </mesh>
        );
      })()}

      {/* Inner Balustrade Collider along R = 0.62m facing central mechanism (125° to 200°) */}
      {Array.from({ length: 6 }).map((_, idx) => {
        const startDeg = 125.0;
        const endDeg = 200.0;
        const stepDeg = (endDeg - startDeg) / 6;
        const deg = startDeg + (idx + 0.5) * stepDeg;
        const rad = THREE.MathUtils.degToRad(deg);
        const rotY = -rad + Math.PI / 2;
        const x = 0.62 * Math.sin(rad);
        const z = -0.62 * Math.cos(rad);
        const tangW = 0.62 * THREE.MathUtils.degToRad(stepDeg) + 0.04;
        return (
          <mesh
            key={`inner-mech-rail-col-${idx}`}
            position={[x, Y_DECK + 0.60, z]}
            rotation={[0, rotY, 0]}
            userData={{
              stElmoCollision: true,
              stElmoCollider: true,
              stElmoColliderShape: "box",
              stElmoHalfX: 0.10,
              stElmoHalfY: 0.60,
              stElmoHalfZ: tangW / 2,
              stElmoMinFeetY: 24.45,
            }}
            visible={false}
          >
            <boxGeometry args={[0.20, 1.20, tangW]} />
          </mesh>
        );
      })}

      {/* NOTE ON STAIR ARRIVAL AT 125°:
          The threshold between R = 0.62m and R = 1.75m at 125° is COMPLETELY OPEN.
          The spiral staircase handrail terminates cleanly at the master newel post at (R = 1.75m, 125°).
          The player steps unobstructed off Step 128 directly onto the solid 2.26m wide deck! */}

      {/* ========================================================
          2. LOWER CAST-IRON PARAPET WALL (Y = 24.60 to 25.35m, R = 2.90m)
             Cutout for Exterior Bulkhead Door (θ = 325°, arc 314.5° to 335.5°)
          ======================================================== */}
      {/* Interior Parapet Lining with Door Cutout (startRad = 3.935 rad, lengthRad = 5.918 rad) */}
      <mesh position={[0, (Y_DECK + Y_SILL) / 2, 0]}>
        <cylinderGeometry args={[R_DECK, R_DECK, Y_SILL - Y_DECK, 64, 1, true, 3.935, 5.918]} />
        <meshStandardMaterial color="#22262d" roughness={0.7} side={THREE.BackSide} />
      </mesh>
      {/* Exterior Parapet Facing with Door Cutout */}
      <mesh position={[0, (Y_DECK + Y_SILL) / 2, 0]}>
        <cylinderGeometry args={[R_DECK + 0.02, R_DECK + 0.02, Y_SILL - Y_DECK, 64, 1, true, 3.935, 5.918]} />
        <meshStandardMaterial color="#1a1e24" roughness={0.75} side={THREE.FrontSide} />
      </mesh>
      {/* Heavy Murette Sill Shelf Ring at Y = 25.35m with Door Cutout */}
      <mesh position={[0, Y_SILL, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[R_DECK - 0.14, R_DECK + 0.04, 64, 1, 3.935, 5.918]} />
        <meshStandardMaterial color="#30353e" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Parapet Wall Hollow Cylinder Collider with Door Angle Bypass */}
      <mesh
        position={[0, (Y_DECK + Y_SILL) / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: R_DECK,
          stElmoHalfY: (Y_SILL - Y_DECK) / 2 + 0.10,
          stElmoHasExteriorWalkway: true,
          stElmoDoorAngleMin: 314.5,
          stElmoDoorAngleMax: 335.5,
        }}
        visible={false}
      >
        <cylinderGeometry args={[R_DECK, R_DECK, Y_SILL - Y_DECK + 0.20, 16, 1, true]} />
      </mesh>

      {/* 7 Circular Brass Ventilation Registers on Murette (omitting doorway at 315°) */}
      {[0, 45, 90, 135, 180, 225, 270].map((deg) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const vx = (R_DECK - 0.02) * Math.sin(rad);
        const vz = -(R_DECK - 0.02) * Math.cos(rad);
        return (
          <group key={`vent-${deg}`} position={[vx, (Y_DECK + Y_SILL) / 2, vz]} rotation={[0, -rad + Math.PI / 2, 0]}>
            <mesh material={bronzeMaterial} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.09, 0.09, 0.03, 16]} />
            </mesh>
            <mesh position={[0.02, 0, 0]} material={bronzeMaterial}>
              <boxGeometry args={[0.02, 0.14, 0.02]} />
            </mesh>
          </group>
        );
      })}

      {/* ========================================================
          3. 16-FACETED GLASS LANTERN ENCLOSURE (Y = 25.35 to 27.50m, R = 2.88m)
             Cutout for Exterior Bulkhead Door (θ = 325°)
          ======================================================== */}
      {/* Vertical Astragals / Mullions (Merged into 1 Draw Call) */}
      {mergedLanternMullionsGeo && <mesh geometry={mergedLanternMullionsGeo} material={ironMaterial} castShadow={false} />}

      {/* Horizontal Mid-Transom Ring at Y = 26.40m with Door Cutout */}
      <mesh position={[0, 26.40, 0]}>
        <cylinderGeometry args={[R_GLASS + 0.01, R_GLASS + 0.01, 0.04, 64, 1, true, 3.935, 5.918]} />
        <meshStandardMaterial color="#22262d" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Physical Glass Panes with Door Cutout */}
      <mesh position={[0, (Y_SILL + Y_EAVES) / 2, 0]}>
        <cylinderGeometry args={[R_GLASS, R_GLASS, Y_EAVES - Y_SILL, 64, 1, true, 3.935, 5.918]} />
        <meshPhysicalMaterial
          color="#d8ebf5"
          transmission={0.95}
          opacity={0.35}
          transparent
          roughness={0.08}
          ior={1.52}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer Radial Glass Safety Barrier Collider with Door Angle Bypass */}
      <mesh
        position={[0, (Y_SILL + Y_EAVES) / 2, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: R_GLASS,
          stElmoHalfY: (Y_EAVES - Y_SILL) / 2,
          stElmoHasExteriorWalkway: true,
          stElmoDoorAngleMin: 314.5,
          stElmoDoorAngleMax: 335.5,
        }}
        visible={false}
      >
        <cylinderGeometry args={[R_GLASS, R_GLASS, Y_EAVES - Y_SILL, 16, 1, true]} />
      </mesh>

      {/* ========================================================
          HUMAN-SCALE EXTERIOR CATWALK BULKHEAD DOOR PORTAL
          Elevation: Y = 24.60m (floor level) to 26.86m (H = 2.26m)
          Clear Width: 0.96m (framed by cast-iron portal jambs)
          Location: North-West θ = 325°, R = 2.88m
          ======================================================== */}
      <group position={[-1.652, Y_DECK, -2.359]} rotation={[0, THREE.MathUtils.degToRad(35), 0]}>
        {/* Heavy Cast-Iron Doorway Portal Frame */}
        {/* Left Jamb (H = 2.26m) */}
        <mesh position={[-0.48, 1.13, 0]} material={ironMaterial}>
          <boxGeometry args={[0.08, 2.26, 0.18]} />
        </mesh>
        {/* Right Jamb (H = 2.26m) */}
        <mesh position={[0.48, 1.13, 0]} material={ironMaterial}>
          <boxGeometry args={[0.08, 2.26, 0.18]} />
        </mesh>
        {/* Overhead Lintel Header Beam */}
        <mesh position={[0, 2.26, 0]} material={ironMaterial}>
          <boxGeometry args={[1.04, 0.08, 0.20]} />
        </mesh>
        {/* Weatherproof Hardened Bronze Threshold Treadplate */}
        <mesh position={[0, 0.015, 0]} material={bronzeMaterial}>
          <boxGeometry args={[1.04, 0.03, 0.24]} />
        </mesh>

        {/* Watertight Steel/Iron Bulkhead Door Slab
            Hinged at right jamb, swung 65° outward onto the exterior catwalk gallery.
            Clear unobstructed walk-through passage for the player! */}
        <group position={[0.46, 1.13, 0]} rotation={[0, -1.13, 0]}>
          {/* Door Leaf (H = 2.22m, W = 0.94m, D = 0.06m) */}
          <mesh position={[-0.47, 0, 0]} material={ironMaterial}>
            <boxGeometry args={[0.94, 2.22, 0.06]} />
          </mesh>
          {/* Heavy Bronze Perimeter Gasket Channel */}
          <mesh position={[-0.47, 0, -0.032]} material={bronzeMaterial}>
            <boxGeometry args={[0.92, 2.20, 0.01]} />
          </mesh>
          {/* Maritime Circular Porthole Window at standing eye height */}
          <mesh position={[-0.47, 0.38, 0]} material={bronzeMaterial} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.07, 24]} />
          </mesh>
          <mesh position={[-0.47, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.08, 24]} />
            <meshPhysicalMaterial color="#c2e0f0" transmission={0.9} opacity={0.6} transparent roughness={0.08} ior={1.5} />
          </mesh>
          {/* 3 Heavy Marine Bronze Dog Latches */}
          {[-0.65, 0, 0.65].map((yOff, idx) => (
            <mesh key={`dog-${idx}`} position={[-0.92, yOff, 0.04]} material={bronzeMaterial}>
              <boxGeometry args={[0.10, 0.045, 0.08]} />
            </mesh>
          ))}
          {/* Heavy Bronze Wheel Handle for Locking Dogs */}
          <mesh position={[-0.75, 0.05, 0.05]} material={bronzeMaterial} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.09, 0.014, 12, 24]} />
          </mesh>
        </group>
      </group>

      {/* ========================================================
          COMPLETE 360° CIRCULAR EXTERIOR CATWALK GALLERY & OVERLOOK (R = 2.88m to 3.80m)
          Accessible through the Northwest Bulkhead Door
          ======================================================== */}
      {/* 1. Exterior Gallery Deck Planks (Full 360° circle, R = 2.88m to 3.80m) */}
      {exteriorDeckSectors.map((s, idx) => (
        <group key={`exterior-deck-${idx}`} position={[s.x, Y_DECK - 0.02, s.z]} rotation={[0, s.rotY, 0]}>
          <mesh geometry={s.geom} material={floorMaterial} receiveShadow />
          <mesh
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoHalfX: s.radialLen / 2,
              stElmoHalfY: 0.04,
              stElmoHalfZ: s.tangWidth / 2,
            }}
            visible={false}
          >
            <boxGeometry args={[s.radialLen, 0.08, s.tangWidth]} />
          </mesh>
        </group>
      ))}

      {/* 16 Radial Cast-Iron Under-Gallery Cantilever Corbel Brackets (Merged into 1 Draw Call) */}
      {mergedExtCorbelsGeo && <mesh geometry={mergedExtCorbelsGeo} material={ironMaterial} />}

      {/* 2. Complete 360° Exterior Gallery Perimeter Safety Railing (Merged into 2 Draw Calls) */}
      {mergedExtRailStanchionsGeo && <mesh geometry={mergedExtRailStanchionsGeo} material={ironMaterial} />}
      {mergedExtRailFinialsGeo && <mesh geometry={mergedExtRailFinialsGeo} material={bronzeMaterial} />}
      {/* Full 360° Continuous Smooth Tubular Handrails (Seamless Torus Geometry) */}
      {/* Top Handrail along R = 3.80m (H = 1.10m above catwalk) */}
      <mesh position={[0, Y_DECK + 1.10, 0]} rotation={[Math.PI / 2, 0, 0]} material={bronzeMaterial}>
        <torusGeometry args={[3.80, 0.022, 12, 64]} />
      </mesh>
      {/* Mid Rail */}
      <mesh position={[0, Y_DECK + 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMaterial}>
        <torusGeometry args={[3.80, 0.014, 12, 64]} />
      </mesh>
      {/* Lower Rail */}
      <mesh position={[0, Y_DECK + 0.25, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMaterial}>
        <torusGeometry args={[3.80, 0.014, 12, 64]} />
      </mesh>
      {/* Perimeter Toe-Board Curb */}
      <mesh position={[0, Y_DECK + 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMaterial}>
        <torusGeometry args={[3.80, 0.020, 12, 64]} />
      </mesh>

      {/* Exterior Catwalk Gallery Safety Boundary Collider (Full 360° circle) */}
      <mesh
        position={[0, Y_DECK + 0.90, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "hollow-cylinder",
          stElmoRadius: 3.80,
          stElmoHalfY: 1.10,
        }}
        visible={false}
      >
        <cylinderGeometry args={[3.80, 3.80, 2.20, 32, 1, true]} />
      </mesh>

      {/* 24 Tangential Box Colliders along Exterior Railing (R = 3.80m) ensuring 100% impassable boundary */}
      {Array.from({ length: 24 }).map((_, idx) => {
        const deg = (idx * 360) / 24;
        const rad = THREE.MathUtils.degToRad(deg);
        const rotY = -rad + Math.PI / 2;
        const x = 3.80 * Math.sin(rad);
        const z = -3.80 * Math.cos(rad);
        const tangW = 3.80 * THREE.MathUtils.degToRad(360 / 24) + 0.08;
        return (
          <mesh
            key={`ext-rail-box-col-${idx}`}
            position={[x, Y_DECK + 0.60, z]}
            rotation={[0, rotY, 0]}
            userData={{
              stElmoCollision: true,
              stElmoCollider: true,
              stElmoColliderShape: "box",
              stElmoHalfX: 0.16,
              stElmoHalfY: 0.70,
              stElmoHalfZ: tangW / 2,
            }}
            visible={false}
          >
            <boxGeometry args={[0.32, 1.40, tangW]} />
          </mesh>
        );
      })}

      {/* ========================================================
          4. ENCLOSED 3D COPPER DOME CEILING / CUPOLA (Y = 27.50 to 30.50m, R = 2.90m)
          ======================================================== */}
      {/* Molded Cornice Band at Dome Springline */}
      <mesh position={[0, Y_EAVES + 0.04, 0]}>
        <cylinderGeometry args={[R_DECK + 0.06, R_DECK, 0.14, 32, 1, true]} />
        <meshStandardMaterial color="#242e2a" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Interior Curved Copper Dome Hemispherical Ceiling */}
      <mesh
        position={[0, Y_EAVES, 0]}
        scale={[1, (Y_APEX - Y_EAVES) / R_DECK, 1]}
        material={copperDomeMaterial}
      >
        <sphereGeometry args={[R_DECK, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>

      {/* 16 Radiating Curved Structural Copper/Iron Ribs */}
      {Array.from({ length: 16 }).map((_, i) => {
        const deg = (i * 360) / 16;
        const rad = THREE.MathUtils.degToRad(deg);
        const curvePoints = [
          new THREE.Vector3(R_DECK * Math.sin(rad), Y_EAVES, -R_DECK * Math.cos(rad)),
          new THREE.Vector3(R_DECK * 0.72 * Math.sin(rad), Y_EAVES + 1.35, -R_DECK * 0.72 * Math.cos(rad)),
          new THREE.Vector3(R_DECK * 0.35 * Math.sin(rad), Y_EAVES + 2.25, -R_DECK * 0.35 * Math.cos(rad)),
          new THREE.Vector3(0.20 * Math.sin(rad), Y_APEX - 0.18, -0.20 * Math.cos(rad)),
        ];
        const ribCurve = new THREE.CatmullRomCurve3(curvePoints);
        const ribGeom = new THREE.TubeGeometry(ribCurve, 12, 0.026, 8, false);
        return <mesh key={`dome-rib-${deg}`} geometry={ribGeom} material={bronzeMaterial} />;
      })}

      {/* Central Brass Ventilator Collar & Chimney Flue */}
      <mesh position={[0, Y_APEX - 0.22, 0]} material={bronzeMaterial}>
        <cylinderGeometry args={[0.26, 0.34, 0.44, 24, 1, true]} />
      </mesh>
      {/* Hanging Brass Heat Deflector / Smoke Bell directly above burner */}
      <group position={[0, Y_EAVES + 0.65, 0]}>
        <mesh material={bronzeMaterial} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.52, 0.25, 24, 1, true]} />
        </mesh>
        <mesh position={[0, 0.20, 0]} material={ironMaterial}>
          <cylinderGeometry args={[0.016, 0.016, 0.40, 8]} />
        </mesh>
      </group>

      {/* ========================================================
          5. CENTERED REFINED PROCEDURAL FRESNEL LENS ASSEMBLY [E-03]
          ======================================================== */}
      <FresnelLanternAssembly />
    </group>
  );
}

/**
 * Highly Refined Procedural Fresnel Lens & Pedestal Assembly [E-03]
 * Period: 1942 US Coast Guard / late-Victorian maritime installation.
 * - Multi-layered mechanical pedestal with fluted cast-iron pillars, relief moldings, and anchor bolts.
 * - Clockwork & motor rotational drive housing with interactive Inspection Door [E-03].
 * - Rotational machinery: 36-tooth bronze bull gear ring, vertical drive pinion, bevel gearing, governor flyweights.
 * - Annular mercury float trough and precision steel roller bearings.
 * - Rotating turntable carriage with 8 radial structural spider arms.
 * - Central illuminant: brass burner stand, electrical conduit, fused silica mantle chimney, and glowing filament.
 * - Classical 8-panel polyvalve Fresnel optic (R = 0.68m, focal height Y = 26.05m):
 *     - Dioptric central belt with 4 cardinal bullseye lenses and concentric stepped prism rings.
 *     - Upper catadioptric section: 5 tiered arched triangular glass prisms.
 *     - Lower catadioptric section: 3 tiered arched triangular glass prisms.
 *     - Slender architectural brass astragals, equatorial girdle band, lower sill ring, and upper crown with 8 finials.
 */
function FresnelLanternAssembly() {
  const Y_BASE = Y_LANTERN; // 24.60m

  const ironMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#24322b", // Patinated maritime bronze-green cast iron
        roughness: 0.66,
        metalness: 0.58,
      }),
    []
  );

  const machineryMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#283038", // Machined heavy iron casing
        roughness: 0.60,
        metalness: 0.70,
      }),
    []
  );

  const brassMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#d8a846", // Polished instrument brass
        roughness: 0.28,
        metalness: 0.85,
      }),
    []
  );

  const bronzeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#7e6234", // Structural marine bronze
        roughness: 0.42,
        metalness: 0.78,
      }),
    []
  );

  const steelMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#8a94a0", // Hardened mechanical roller steel
        roughness: 0.35,
        metalness: 0.90,
      }),
    []
  );

  const mercuryMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#b0bcc8", // Liquid mercury pool surface
        roughness: 0.05,
        metalness: 0.98,
      }),
    []
  );

  const opticalGlassMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#eef6fc",
        transmission: 0.94,
        opacity: 0.82,
        transparent: true,
        roughness: 0.03,
        ior: 1.54, // Crown optical glass
        side: THREE.DoubleSide,
      }),
    []
  );

  const burnerGlassMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#fff8ec",
        transmission: 0.90,
        opacity: 0.70,
        transparent: true,
        roughness: 0.06,
        ior: 1.48, // Heat-resistant fused silica
        side: THREE.DoubleSide,
      }),
    []
  );

  // 10 control points along the meridian profile (from base shoe to top crown collar)
  // Radius R vs Height Y: smoothly swells from base to equator (R = 0.78m), then arches INWARD to top crown collar
  const ribGeometries = useMemo(() => {
    const profile = [
      { r: 0.60, y: 1.04 }, // Shoe mount on turntable spider
      { r: 0.68, y: 1.16 }, // Lower sill ring
      { r: 0.75, y: 1.30 }, // Lower dioptric belt
      { r: 0.78, y: 1.45 }, // Equatorial girdle (widest point)
      { r: 0.76, y: 1.62 }, // Upper dioptric sill
      { r: 0.71, y: 1.82 }, // Lower catadioptric arch
      { r: 0.62, y: 2.05 }, // Mid catadioptric arch (curving inward!)
      { r: 0.50, y: 2.24 }, // Upper catadioptric arch (curving inward!)
      { r: 0.36, y: 2.38 }, // Dome shoulder (curving inward!)
      { r: 0.24, y: 2.46 }, // Top collar crown ring
    ];

    return Array.from({ length: 16 }).map((_, i) => {
      const deg = (i * 360) / 16;
      const rad = THREE.MathUtils.degToRad(deg);
      const points = profile.map(
        (p) => new THREE.Vector3(p.r * Math.sin(rad), p.y, -p.r * Math.cos(rad))
      );
      const curve = new THREE.CatmullRomCurve3(points);
      return new THREE.TubeGeometry(curve, 32, 0.014, 8, false);
    });
  }, []);

  return (
    <group name="st-elmo-fresnel-lantern-assembly" position={[0, Y_BASE, 0]}>
      {/* ========================================================
          1. LAYERED STRUCTURAL PEDESTAL & BASE PLINTH
          ======================================================== */}
      {/* Tier 1 Base Plinth Flange (R = 0.62m, H = 0.10m) */}
      <mesh position={[0, 0.05, 0]} material={ironMaterial} receiveShadow>
        <cylinderGeometry args={[0.62, 0.64, 0.10, 24]} />
      </mesh>
      {/* 12 Perimeter Foundation Anchor Bolt Heads & Washers */}
      {Array.from({ length: 12 }).map((_, i) => {
        const deg = (i * 360) / 12;
        const rad = THREE.MathUtils.degToRad(deg);
        return (
          <group key={`anchor-bolt-${i}`} position={[0.58 * Math.sin(rad), 0.105, -0.58 * Math.cos(rad)]}>
            <mesh material={steelMaterial}>
              <cylinderGeometry args={[0.016, 0.016, 0.02, 6]} />
            </mesh>
            <mesh position={[0, -0.008, 0]} material={ironMaterial}>
              <cylinderGeometry args={[0.024, 0.024, 0.006, 12]} />
            </mesh>
          </group>
        );
      })}

      {/* Tier 2 Molded Plinth Step (R = 0.54m, H = 0.08m) with Victorian Ogee Chamfer */}
      <mesh position={[0, 0.14, 0]} material={ironMaterial} receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.08, 24]} />
      </mesh>
      <mesh position={[0, 0.185, 0]} material={ironMaterial}>
        <cylinderGeometry args={[0.54, 0.52, 0.02, 24]} />
      </mesh>

      {/* 4 Classical Fluted Cast-Iron Pedestal Columns */}
      {[45, 135, 225, 315].map((deg) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const cx = 0.38 * Math.sin(rad);
        const cz = -0.38 * Math.cos(rad);
        return (
          <group key={`column-${deg}`} position={[cx, 0.20, cz]}>
            {/* Column Base */}
            <mesh position={[0, 0.03, 0]} material={ironMaterial}>
              <cylinderGeometry args={[0.065, 0.075, 0.06, 16]} />
            </mesh>
            {/* Fluted Column Shaft */}
            <mesh position={[0, 0.32, 0]} material={ironMaterial} castShadow>
              <cylinderGeometry args={[0.048, 0.055, 0.52, 16]} />
            </mesh>
            {/* Column Capital */}
            <mesh position={[0, 0.61, 0]} material={ironMaterial}>
              <cylinderGeometry args={[0.075, 0.055, 0.06, 16]} />
            </mesh>
          </group>
        );
      })}

      {/* Central Machinery Housing Enclosure (Clockwork Rotational Drive) */}
      <mesh position={[0, 0.51, 0]} material={machineryMaterial} receiveShadow>
        <cylinderGeometry args={[0.30, 0.32, 0.62, 24]} />
      </mesh>
      <mesh position={[0, 0.51, 0]} material={machineryMaterial}>
        <cylinderGeometry args={[0.325, 0.325, 0.04, 24]} />
      </mesh>

      {/* Interactive Maintenance Inspection Door [E-03] (North Face: Z = -0.315m) */}
      <group
        name="lamp-mechanism-inspection-panel"
        position={[0, 0.52, -0.315]}
        userData={{ interactable: "lantern-receiver" }}
      >
        {/* Cast-Iron Hatch Frame */}
        <mesh material={ironMaterial}>
          <boxGeometry args={[0.34, 0.40, 0.04]} />
        </mesh>
        {/* Brass Access Door Panel */}
        <mesh position={[0, 0, 0.02]} material={brassMaterial}>
          <boxGeometry args={[0.29, 0.35, 0.02]} />
        </mesh>
        {/* Builder's Commemorative Plaque */}
        <mesh position={[0, 0.06, 0.032]} material={bronzeMaterial}>
          <boxGeometry args={[0.22, 0.08, 0.008]} />
        </mesh>
        {/* Heavy Bronze Dog-Latch Handle */}
        <mesh position={[-0.10, -0.06, 0.04]} material={bronzeMaterial}>
          <boxGeometry args={[0.06, 0.024, 0.03]} />
        </mesh>
        {/* Sheared / Loosened Fastener Bolt [E-03] (Evidence Feature) */}
        <group position={[0.11, 0.13, 0.035]} rotation={[0.25, 0.40, -0.30]}>
          <mesh material={steelMaterial}>
            <cylinderGeometry args={[0.012, 0.012, 0.03, 6]} />
          </mesh>
          <mesh position={[0, 0.015, 0]} material={steelMaterial}>
            <boxGeometry args={[0.022, 0.008, 0.022]} />
          </mesh>
        </group>
      </group>

      {/* ========================================================
          2. ROTATIONAL GEARING & CENTRIFUGAL GOVERNOR ASSEMBLY
          ======================================================== */}
      {/* Heavy Bronze Bull Gear Ring (Encircling turntable undercarriage) */}
      <mesh position={[0, 0.85, 0]} material={bronzeMaterial}>
        <cylinderGeometry args={[0.53, 0.53, 0.05, 32]} />
      </mesh>
      {/* 36 Precision Spur Gear Teeth along Bull Gear Rim */}
      {Array.from({ length: 36 }).map((_, i) => {
        const deg = (i * 360) / 36;
        const rad = THREE.MathUtils.degToRad(deg);
        return (
          <mesh
            key={`gear-tooth-${i}`}
            position={[0.535 * Math.sin(rad), 0.85, -0.535 * Math.cos(rad)]}
            rotation={[0, -rad + Math.PI / 2, 0]}
            material={bronzeMaterial}
          >
            <boxGeometry args={[0.024, 0.046, 0.022]} />
          </mesh>
        );
      })}

      {/* Drive Pinion Gear Assembly (Northeast side: meshes with Bull Gear) */}
      <group position={[0.36, 0.85, -0.26]}>
        {/* Pinion Gear Cylinder with 12 Teeth */}
        <mesh material={steelMaterial}>
          <cylinderGeometry args={[0.065, 0.065, 0.06, 16]} />
        </mesh>
        {/* Vertical Drive Shaft down to reduction gear box */}
        <mesh position={[0, -0.25, 0]} material={steelMaterial}>
          <cylinderGeometry args={[0.018, 0.018, 0.44, 8]} />
        </mesh>
        {/* Cast Bronze Pillow-Block Shaft Bearing */}
        <mesh position={[0, -0.15, 0]} material={bronzeMaterial}>
          <boxGeometry args={[0.09, 0.06, 0.09]} />
        </mesh>
      </group>

      {/* Centrifugal Ball Governor (Classical Watt Governor for Speed Regulation) */}
      <group position={[0.36, 0.52, -0.26]}>
        {/* Vertical Spindle */}
        <mesh material={steelMaterial}>
          <cylinderGeometry args={[0.012, 0.012, 0.28, 8]} />
        </mesh>
        {/* Cross Arm & Linkage */}
        <mesh position={[0, 0.05, 0]} material={bronzeMaterial} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.008, 0.16, 8]} />
        </mesh>
        {/* Two Brass Spherical Flyweights */}
        <mesh position={[0.08, 0.02, 0]} material={brassMaterial}>
          <sphereGeometry args={[0.032, 12, 12]} />
        </mesh>
        <mesh position={[-0.08, 0.02, 0]} material={brassMaterial}>
          <sphereGeometry args={[0.032, 12, 12]} />
        </mesh>
      </group>

      {/* Manual Winding Hub Boss on East Face (Emergency hand-crank coupling) */}
      <group position={[0.31, 0.52, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh material={bronzeMaterial}>
          <cylinderGeometry args={[0.05, 0.06, 0.04, 16]} />
        </mesh>
        <mesh position={[0, 0.025, 0]} material={steelMaterial}>
          <boxGeometry args={[0.025, 0.03, 0.025]} />
        </mesh>
      </group>

      {/* ========================================================
          3. MERCURY BATH TROUGH & TURNTABLE SPIDER ASSEMBLY
          ======================================================== */}
      {/* Annular Cast-Iron Mercury Basin / Trough */}
      <group position={[0, 0.94, 0]}>
        {/* Outer Trough Lip */}
        <mesh material={ironMaterial}>
          <cylinderGeometry args={[0.58, 0.58, 0.08, 32, 1, true]} />
        </mesh>
        {/* Inner Trough Lip */}
        <mesh material={ironMaterial}>
          <cylinderGeometry args={[0.36, 0.36, 0.08, 32, 1, true]} />
        </mesh>
        {/* Trough Bottom Floor */}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={ironMaterial}>
          <ringGeometry args={[0.36, 0.58, 32]} />
        </mesh>
        {/* Gleaming Liquid Mercury Pool Surface */}
        <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]} material={mercuryMaterial}>
          <ringGeometry args={[0.37, 0.57, 32]} />
        </mesh>
      </group>

      {/* 8 Precision Conical Steel Roller Bearings in Bronze Cages */}
      {Array.from({ length: 8 }).map((_, i) => {
        const deg = (i * 360) / 8;
        const rad = THREE.MathUtils.degToRad(deg);
        return (
          <group
            key={`roller-bearing-${i}`}
            position={[0.47 * Math.sin(rad), 0.98, -0.47 * Math.cos(rad)]}
            rotation={[0, -rad + Math.PI / 2, 0]}
          >
            <mesh material={steelMaterial} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.024, 0.028, 0.08, 12]} />
            </mesh>
            <mesh material={bronzeMaterial}>
              <boxGeometry args={[0.09, 0.03, 0.04]} />
            </mesh>
          </group>
        );
      })}

      {/* Rotating Turntable Carriage Hub & 8 Structural Spider Arms */}
      <mesh position={[0, 1.02, 0]} material={brassMaterial}>
        <cylinderGeometry args={[0.42, 0.42, 0.04, 24]} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => {
        const deg = (i * 360) / 8;
        const rad = THREE.MathUtils.degToRad(deg);
        return (
          <group
            key={`spider-arm-${i}`}
            position={[0.57 * Math.sin(rad), 1.04, -0.57 * Math.cos(rad)]}
            rotation={[0, -rad + Math.PI / 2, 0]}
          >
            {/* Tapered Structural Arm */}
            <mesh material={brassMaterial}>
              <boxGeometry args={[0.34, 0.035, 0.06]} />
            </mesh>
            {/* Outer Mounting Shoe Pad supporting Lens Astragal Base */}
            <mesh position={[0.16, 0.025, 0]} material={bronzeMaterial}>
              <boxGeometry args={[0.08, 0.025, 0.09]} />
            </mesh>
          </group>
        );
      })}

      {/* ========================================================
          4. CENTRAL STATIONARY ILLUMINANT & BURNER ASSEMBLY
          ======================================================== */}
      {/* Central Fixed Pillar Rising Through Hollow Axis */}
      <mesh position={[0, 1.15, 0]} material={machineryMaterial}>
        <cylinderGeometry args={[0.042, 0.042, 0.70, 16]} />
      </mesh>
      {/* Heavy Brass Burner Gallery Cup with Ventilation Slots */}
      <group position={[0, 1.30, 0]}>
        <mesh material={brassMaterial}>
          <cylinderGeometry args={[0.08, 0.06, 0.06, 16]} />
        </mesh>
        <mesh position={[0, 0.04, 0]} material={brassMaterial}>
          <cylinderGeometry args={[0.065, 0.08, 0.03, 16]} />
        </mesh>
      </group>
      {/* Cylindrical Fused-Silica Quartz Mantle Chimney */}
      <mesh position={[0, 1.45, 0]} material={burnerGlassMaterial}>
        <cylinderGeometry args={[0.052, 0.052, 0.32, 16, 1, true]} />
      </mesh>
      {/* Heavy Perforated Brass Chimney Cap */}
      <mesh position={[0, 1.62, 0]} material={brassMaterial}>
        <cylinderGeometry args={[0.055, 0.055, 0.024, 16]} />
      </mesh>

      {/* Extinguished Cold Thorium Mantle Mesh at Optical Focal Center (Y = 1.45m -> Y_world = 26.05m) */}
      <mesh position={[0, 1.45, 0]}>
        <sphereGeometry args={[0.036, 16, 16]} />
        <meshStandardMaterial color="#3a3835" roughness={0.96} metalness={0.1} />
      </mesh>
      {/* NOTE: Lighthouse is abandoned - NO pointLight or emissive source at the lantern */}

      {/* ========================================================
          5. SUPER-REFINED HISTORIC FRESNEL LENS OPTIC (R = 0.72m)
             Inward-curving ovoid dome profile matching Victorian maritime canon.
             All optical elements reside strictly INSIDE the structural brass rib cage.
          ======================================================== */}
      {/* 3 Tiers of Lower Catadioptric Concentric Prisms (Smooth 48-segment rings, Y = 1.09 to 1.32m) */}
      {[
        { rTop: 0.70, rBot: 0.66, y: 1.32, h: 0.055 },
        { rTop: 0.65, rBot: 0.61, y: 1.23, h: 0.050 },
        { rTop: 0.59, rBot: 0.55, y: 1.15, h: 0.045 },
      ].map((tier, tidx) => (
        <mesh key={`lower-prism-${tidx}`} position={[0, tier.y, 0]} material={opticalGlassMaterial}>
          <cylinderGeometry args={[tier.rTop, tier.rBot, tier.h, 48, 1, true]} />
        </mesh>
      ))}

      {/* Equatorial Dioptric Central Section (Y = 1.28 to 1.62m, centered on Y = 1.45m) */}
      {/* Smooth 48-segment Dioptric Crown Glass Cylinder (R = 0.715m, well inside R = 0.78m ribs) */}
      <mesh position={[0, 1.45, 0]} material={opticalGlassMaterial}>
        <cylinderGeometry args={[0.715, 0.715, 0.34, 48, 1, true]} />
      </mesh>

      {/* 4 Large Cardinal Bullseye Lens Discs (North, East, South, West) */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const bx = 0.715 * Math.sin(rad);
        const bz = -0.715 * Math.cos(rad);
        const rotY = Math.atan2(Math.sin(rad), -Math.cos(rad));
        return (
          <group key={`bullseye-${deg}`} position={[bx, 1.45, bz]} rotation={[0, rotY, 0]}>
            {/* Center Plano-Convex Bullseye Optic - shallow convex dome staying strictly inside rib cage */}
            <mesh material={opticalGlassMaterial} rotation={[-Math.PI / 2, 0, 0]}>
              <sphereGeometry args={[0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 8]} />
            </mesh>
            {/* 4 Concentric Stepped Dioptric Prism Rings flush in tangent plane */}
            {[0.14, 0.17, 0.20, 0.23].map((ringR, rIdx) => (
              <mesh key={`bullseye-ring-${rIdx}`} material={opticalGlassMaterial}>
                <ringGeometry args={[ringR - 0.024, ringR, 32]} />
              </mesh>
            ))}
            {/* Heavy Molded Cast Brass Bullseye Retaining Bezel Ring */}
            <mesh material={brassMaterial}>
              <ringGeometry args={[0.23, 0.25, 32]} />
            </mesh>
          </group>
        );
      })}

      {/* 4 Intermediate Panels: Stepped Cylindrical Glass Prism Bars (Cylinders with smooth round cross-section) */}
      {[45, 135, 225, 315].map((deg) => {
        const rad = THREE.MathUtils.degToRad(deg);
        const px = 0.70 * Math.sin(rad);
        const pz = -0.70 * Math.cos(rad);
        const rotY = Math.atan2(Math.sin(rad), -Math.cos(rad));
        return (
          <group key={`dioptric-bars-${deg}`} position={[px, 1.45, pz]} rotation={[0, rotY, 0]}>
            {[-0.14, -0.07, 0, 0.07, 0.14].map((yOff, bIdx) => (
              <mesh key={`prism-bar-${bIdx}`} position={[0, yOff, 0]} rotation={[0, 0, Math.PI / 2]} material={opticalGlassMaterial}>
                <cylinderGeometry args={[0.016, 0.016, 0.36, 16]} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* 6 Tiers of Upper Catadioptric Concentric Prisms (Curving smoothly inward to the top collar) */}
      {[
        { rTop: 0.64, rBot: 0.68, y: 1.74, h: 0.065 },
        { rTop: 0.58, rBot: 0.63, y: 1.88, h: 0.060 },
        { rTop: 0.51, rBot: 0.56, y: 2.01, h: 0.055 },
        { rTop: 0.43, rBot: 0.48, y: 2.14, h: 0.050 },
        { rTop: 0.33, rBot: 0.39, y: 2.26, h: 0.045 },
        { rTop: 0.22, rBot: 0.28, y: 2.37, h: 0.040 },
      ].map((tier, tidx) => (
        <mesh key={`upper-prism-${tidx}`} position={[0, tier.y, 0]} material={opticalGlassMaterial}>
          <cylinderGeometry args={[tier.rTop, tier.rBot, tier.h, 48, 1, true]} />
        </mesh>
      ))}

      {/* ========================================================
          6. CONTINUOUS CURVED ARCHITECTURAL BRASS FRAMEWORK
             16 Inward-Arched Tubular Ribs and 6 Circular Brass Girdles
          ======================================================== */}
      {/* 16 Arched Curved Brass Astragals (Tubular continuous spline curves) */}
      {ribGeometries.map((geom, idx) => (
        <mesh key={`curved-astragal-${idx}`} geometry={geom} material={brassMaterial} />
      ))}

      {/* 6 Seamless Circular Structural Brass Girdles / Hoop Rings (Smooth Torus Geometry) */}
      {/* Lower Sill Ring (Y = 1.16m, R = 0.68m) */}
      <mesh position={[0, 1.16, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.68, 0.013, 12, 48]} />
      </mesh>
      {/* Equatorial Girdle Ring at focal height (Y = 1.45m, R = 0.78m) */}
      <mesh position={[0, 1.45, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.78, 0.014, 12, 48]} />
      </mesh>
      {/* Upper Dioptric Sill Ring (Y = 1.62m, R = 0.76m) */}
      <mesh position={[0, 1.62, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.76, 0.013, 12, 48]} />
      </mesh>
      {/* Mid Catadioptric Ring (Y = 2.05m, R = 0.62m) */}
      <mesh position={[0, 2.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.62, 0.012, 12, 48]} />
      </mesh>
      {/* Upper Catadioptric Ring (Y = 2.24m, R = 0.50m) */}
      <mesh position={[0, 2.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.50, 0.011, 12, 48]} />
      </mesh>
      {/* Top Crown Rim Collar (Y = 2.46m, R = 0.24m) */}
      <mesh position={[0, 2.46, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
        <torusGeometry args={[0.24, 0.014, 12, 32]} />
      </mesh>

      {/* Top Crown Ventilator Cap & Maritime Finials atop the collar */}
      <group position={[0, 2.46, 0]}>
        <mesh position={[0, 0.02, 0]} material={brassMaterial}>
          <cylinderGeometry args={[0.24, 0.24, 0.04, 32]} />
        </mesh>
        <mesh position={[0, 0.05, 0]} material={brassMaterial}>
          <sphereGeometry args={[0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.12, 0]} material={brassMaterial}>
          <cylinderGeometry args={[0.035, 0.045, 0.08, 16]} />
        </mesh>
        <mesh position={[0, 0.18, 0]} material={brassMaterial}>
          <sphereGeometry args={[0.04, 16, 16]} />
        </mesh>
        {/* 8 Miniature Perimeter Finials around Collar */}
        {Array.from({ length: 8 }).map((_, i) => {
          const deg = (i * 360) / 8;
          const rad = THREE.MathUtils.degToRad(deg);
          return (
            <mesh key={`collar-finial-${i}`} position={[0.24 * Math.sin(rad), 0.04, -0.24 * Math.cos(rad)]} material={brassMaterial}>
              <sphereGeometry args={[0.014, 8, 8]} />
            </mesh>
          );
        })}
      </group>

      {/* ========================================================
          7. GAMEPLAY COLLIDERS (Prevent player clipping into machinery)
          ======================================================== */}
      {/* Lower Pedestal Plinth Collider (R = 0.62m, H = 0.90m) */}
      <mesh
        position={[0, 0.45, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "cylinder",
          stElmoRadius: 0.62,
          stElmoHalfY: 0.45,
        }}
        visible={false}
      >
        <cylinderGeometry args={[0.62, 0.62, 0.90, 16]} />
      </mesh>

      {/* Upper Fresnel Optic Cage Collider (R = 0.80m, H = 1.50m) */}
      <mesh
        position={[0, 1.75, 0]}
        userData={{
          stElmoCollision: true,
          stElmoCollider: true,
          stElmoColliderShape: "cylinder",
          stElmoRadius: 0.80,
          stElmoHalfY: 0.75,
        }}
        visible={false}
      >
        <cylinderGeometry args={[0.80, 0.80, 1.50, 16]} />
      </mesh>
    </group>
  );
}

export default function LighthouseInterior() {
  // Master Architectural Elevations derived from exterior geometry:
  // - Ground Entrance: Y = 0.00m
  // - Level 1 (Lower Balcony / Service Store): Y = 4.752m
  // - Level 2 (Mid-Tower Observation Landing): Y = 10.80m
  // - Level 3 (Keeper's Watch Room): Y = 17.811m (Step 53 landing)
  // - Level 4 (Upper Catwalk Deck & Machinery Floor): Y = 21.94m
  // - Level 5 (Lantern Room & Lamp Mechanism): Y = 24.80m
  // - Lantern Room Ceiling / Cornice: Y = 27.20m
  // - Roof Cap Apex: Y = 29.80m

  // Tower radii (tapering upward smoothly):
  const R_GND = 3.00;
  const R_LVL1 = 2.80;
  const R_LVL2 = 2.50;
  const R_LVL3 = 2.18;

  const lanternCorbelMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1a1e24", roughness: 0.65 }),
    []
  );

  const mergedLanternDeckCorbelsGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const deg = (i * 360) / 16;
      if (deg >= 20 && deg <= 130) continue;
      const rad = THREE.MathUtils.degToRad(deg);
      const bx = 2.45 * Math.sin(rad);
      const bz = -2.45 * Math.cos(rad);
      const groupMat = new THREE.Matrix4()
        .makeRotationY(-rad + Math.PI / 2)
        .setPosition(bx, Y_LANTERN - 0.55, bz);

      // Diagonal strut
      const strutMat = groupMat.clone().multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4));
      geos.push(new THREE.BoxGeometry(0.75, 0.08, 0.12).applyMatrix4(strutMat));

      // Vertical mounting plate
      const plateMat = groupMat.clone().multiply(new THREE.Matrix4().setPosition(-0.30, -0.15, 0));
      geos.push(new THREE.BoxGeometry(0.06, 0.70, 0.14).applyMatrix4(plateMat));

      // Horizontal upper beam pad
      const beamMat = groupMat.clone().multiply(new THREE.Matrix4().setPosition(0.10, 0.22, 0));
      geos.push(new THREE.BoxGeometry(0.65, 0.06, 0.14).applyMatrix4(beamMat));
    }
    return mergeGeometries(geos, false);
  }, []);

  return (
    <group name="st-elmo-lighthouse-interior">
      {/* Atmospheric Interior Ambient Lighting */}
      <ambientLight color="#2c3848" intensity={0.55} />
      <directionalLight position={[6, 28, -8]} color="#ffecd1" intensity={0.35} />
      <directionalLight position={[-4, 28, 8]} color="#b0c8dc" intensity={0.32} />

      {/* Atmospheric Lantern Room Twilight Ambient Fill (Natural light entering through 360° glazing) */}
      <pointLight position={[0, 26.6, 0]} color="#b8d2e8" intensity={0.85} distance={8} decay={2} />

      {/* Operational Flashlight */}
      <InvestigatorFlashlight waterInteraction={false} />

      {/* Atmospheric Sconce Lanterns */}
      <group position={[0, 2.4, -1.8]}>
        <pointLight color="#ffab4d" intensity={2.8} distance={9} decay={2} />
      </group>
      <group position={[0, 6.8, -1.6]}>
        <pointLight color="#ffab4d" intensity={2.4} distance={9} decay={2} />
      </group>
      <group position={[0, 12.8, -1.4]}>
        <pointLight color="#ffab4d" intensity={2.4} distance={9} decay={2} />
      </group>
      <group position={[0, 18.6, -1.2]}>
        <pointLight color="#ffab4d" intensity={2.4} distance={9} decay={2} />
      </group>
      <group position={[0, 20.5, -1.1]}>
        <pointLight color="#ffab4d" intensity={1.2} distance={6} decay={2} />
      </group>

      {/* ========================================================
          1. UNIFIED CONTINUOUS PROCEDURAL SPIRAL STAIRCASE SYSTEM
          ======================================================== */}
      {/* Complete continuous 129-step procedural staircase, central column, handrail & collision (Ground Y = 0.00m to Lantern Room Y = 24.60m) */}
      <ProceduralLighthouseStaircase />

      {/* ========================================================
          2. FLOORS & LANDINGS
          ======================================================== */}
      {/* Ground Floor (Continuous solid stone disc at Y = 0.00m) */}
      <mesh position={[0, -0.075, 0]} userData={{ stElmoFloor: true, stElmoColliderFloor: true, stElmoHalfX: R_GND, stElmoHalfY: 0.075, stElmoHalfZ: R_GND }}>
        <cylinderGeometry args={[R_GND, R_GND, 0.15, 64]} />
        <meshStandardMaterial color="#382b20" roughness={0.88} />
      </mesh>

      {/* Level 1 Balcony Gallery Platform (Y = 4.752m): Connects Step 24 directly to Balcony Door */}
      <LighthouseLevel1Platform />

      {/* Level 2 Observation Gallery Platform (Y = 10.835m): Connects Step 56 to East embrasure window */}
      <LighthouseLevel2Platform />

      {/* Level 3 Watch Room Full Landing Floor (Y = 17.868m): Connects Step 93/94 arrival */}
      <LighthouseLevel3Platform />

      {/* ========================================================
          3. SMOOTH CYLINDRICAL TOWER WALLS & INTEGRATED DOORWAYS
          ======================================================== */}
      {/* Level 0 Walls (Y = 0.00 to 4.752m): Ground Entrance Door at North (Z = -R_GND, Angle = 180°) */}
      <SmoothCylindricalWall
        yBottom={Y_GND}
        yTop={2.44}
        rBottom={R_GND}
        rTop={2.90}
        doorOpening={{ centerAngleDeg: 180, openingWidth: 1.30 }}
      />
      <SmoothCylindricalWall
        yBottom={2.44}
        yTop={Y_LVL1}
        rBottom={2.90}
        rTop={R_LVL1}
      />
      {/* Architectural Timber Lintel Framing Ground Entrance */}
      <BlockoutBox
        position={[0, 2.42, -2.90]}
        size={[1.40, 0.08, 0.18]}
        color="#423528"
        isCollider={false}
      />
      {/* Heavy Masonry Door Jambs */}
      <BlockoutBox position={[-0.68, 1.22, -R_GND + 0.05]} size={[0.08, 2.44, 0.35]} color="#423528" isCollider={false} />
      <BlockoutBox position={[0.68, 1.22, -R_GND + 0.05]} size={[0.08, 2.44, 0.35]} color="#423528" isCollider={false} />

      {/* Level 1 Walls (Y = 4.752 to 10.80m): Doorway to Balcony Walkway at North (Z = -R_LVL1, Angle = 180°) */}
      <SmoothCylindricalWall
        yBottom={Y_LVL1}
        yTop={Y_LVL1 + 2.44}
        rBottom={R_LVL1}
        rTop={2.68}
        doorOpening={{ centerAngleDeg: 180, openingWidth: 1.25 }}
      />
      <SmoothCylindricalWall
        yBottom={Y_LVL1 + 2.44}
        yTop={Y_LVL2}
        rBottom={2.68}
        rTop={R_LVL2}
      />
      {/* Architectural Timber Lintel Framing Level 1 Balcony Doorway */}
      <BlockoutBox
        position={[0, Y_LVL1 + 2.42, -2.68]}
        size={[1.36, 0.08, 0.16]}
        color="#36281c"
        isCollider={false}
      />
      {/* Level 1 Door Jambs & Casing */}
      <BlockoutBox position={[-0.65, Y_LVL1 + 1.22, -R_LVL1 + 0.05]} size={[0.08, 2.44, 0.32]} color="#36281c" isCollider={false} />
      <BlockoutBox position={[0.65, Y_LVL1 + 1.22, -R_LVL1 + 0.05]} size={[0.08, 2.44, 0.32]} color="#36281c" isCollider={false} />
      <BlockoutBox position={[0, Y_LVL1 + 2.40, -R_LVL1 + 0.05]} size={[1.36, 0.08, 0.32]} color="#36281c" isCollider={false} />

      {/* Level 2 Walls (Y = 10.80 to 17.811m): Continuous Cylinder */}
      <SmoothCylindricalWall
        yBottom={Y_LVL2}
        yTop={Y_LVL3}
        rBottom={R_LVL2}
        rTop={R_LVL3}
      />
      {/* Deep-set Sea Observation Embrasure Window at Level 2 (facing East/North-East) */}
      <group position={[Math.sin(THREE.MathUtils.degToRad(35)) * (R_LVL2 - 0.05), Y_LVL2 + 1.45, Math.cos(THREE.MathUtils.degToRad(35)) * (R_LVL2 - 0.05)]} rotation={[0, THREE.MathUtils.degToRad(35), 0]}>
        <BlockoutBox position={[0, 0, 0]} size={[0.85, 1.10, 0.32]} color="#1a202a" isCollider={true} />
        <BlockoutBox position={[0, -0.58, 0.05]} size={[0.95, 0.08, 0.38]} color="#3a2e24" isCollider={false} />
      </group>

      {/* Level 3 & 4 Walls: Watch Room & Flared Cornice Transition to Lantern Room */}
      {/* Upper tower shaft: Y = 17.868m to 23.40m, smoothly tapering from R = 2.18m down to R = 2.05m */}
      <SmoothCylindricalWall
        yBottom={Y_LVL3}
        yTop={23.40}
        rBottom={R_LVL3}
        rTop={2.05}
      />

      {/* Flared Masonry Cornice Drum: Y = 23.40m to 24.60m, flaring outward from R = 2.05m to R = 2.90m */}
      <SmoothCylindricalWall
        yBottom={23.40}
        yTop={Y_LANTERN}
        rBottom={2.05}
        rTop={2.90}
      />

      {/* Cast-Iron Perimeter Cornice & Deck Fascia Ring at Y = 24.55m */}
      <mesh position={[0, Y_LANTERN - 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.75, 2.95, 32]} />
        <meshStandardMaterial color="#1f232a" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, Y_LANTERN - 0.08, 0]}>
        <cylinderGeometry args={[2.95, 2.95, 0.16, 32, 1, true]} />
        <meshStandardMaterial color="#1a1e24" roughness={0.65} side={THREE.DoubleSide} />
      </mesh>

      {/* Radial Cast-Iron Corbel Brackets beneath the enlarged lantern deck (Merged into 1 Draw Call) */}
      {mergedLanternDeckCorbelsGeo && <mesh geometry={mergedLanternDeckCorbelsGeo} material={lanternCorbelMaterial} />}

      {/* ========================================================
          4. LEVEL 5: FULLY ENCLOSED 16-FACETED LANTERN ROOM
          ======================================================== */}
      <LanternRoomEnclosure />

      {/* ========================================================
          6. INTERACTIVE DOORS (Exit back to St. Elmo exterior)
          ======================================================== */}
      {/* Ground Exit Door: positioned at Z = -R_GND = -3.00m (Height = 2.44m) */}
      <group
        name="lighthouse-exit-door-interactable"
        position={[0, 1.22, -R_GND]}
        userData={{ interactable: "lighthouse-exit-door" }}
      >
        {/* Door Slab (2.44m tall) */}
        <BlockoutBox
          position={[0, 0, 0]}
          size={[1.25, 2.44, 0.12]}
          color="#423223"
          isCollider={false}
        />
        {/* Architectural Wooden Door Frame / Jambs */}
        <BlockoutBox position={[-0.64, 0, 0]} size={[0.06, 2.48, 0.18]} color="#302318" isCollider={false} />
        <BlockoutBox position={[0.64, 0, 0]} size={[0.06, 2.48, 0.18]} color="#302318" isCollider={false} />
        <BlockoutBox position={[0, 1.22, 0]} size={[1.34, 0.06, 0.18]} color="#302318" isCollider={false} />
        {/* Hardwood Threshold */}
        <BlockoutBox position={[0, -1.22, 0.05]} size={[1.34, 0.04, 0.28]} color="#261b12" isCollider={false} />
        {/* Aged Brass Rim Lock & Knob Hardware */}
        <BlockoutBox position={[0.45, -0.19, 0.08]} size={[0.08, 0.18, 0.04]} color="#a6884a" isCollider={false} />

        {/* Physical threshold collider: keeps the player inside until interaction */}
        <BlockoutBox
          position={[0, 0.02, 0.34]}
          size={[1.45, 2.48, 0.18]}
          color="#423223"
          isCollider={true}
          visible={false}
        />
        {/* Dedicated interaction hitbox facing interior */}
        <mesh position={[0, 0, 0.25]} userData={{ interactable: "lighthouse-exit-door" }}>
          <boxGeometry args={[1.50, 2.70, 0.80]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Level 1 Balcony Exit Door: positioned at Z = -R_LVL1 = -2.80m, elevation Y = 4.752m */}
      <group
        name="lighthouse-balcony-exit-door-interactable"
        position={[0, Y_LVL1 + 1.22, -R_LVL1]}
        userData={{ interactable: "lighthouse-balcony-exit-door" }}
      >
        {/* Door Slab (2.44m tall) */}
        <BlockoutBox
          position={[0, 0, 0]}
          size={[1.20, 2.44, 0.12]}
          color="#38291b"
          isCollider={false}
        />
        {/* Architectural Wooden Door Frame / Jambs */}
        <BlockoutBox position={[-0.62, 0, 0]} size={[0.06, 2.48, 0.18]} color="#2d2116" isCollider={false} />
        <BlockoutBox position={[0.62, 0, 0]} size={[0.06, 2.48, 0.18]} color="#2d2116" isCollider={false} />
        <BlockoutBox position={[0, 1.22, 0]} size={[1.30, 0.06, 0.18]} color="#2d2116" isCollider={false} />
        {/* Hardwood Threshold */}
        <BlockoutBox position={[0, -1.22, 0.05]} size={[1.30, 0.04, 0.28]} color="#261b12" isCollider={false} />
        {/* Aged Brass Rim Lock & Knob Hardware */}
        <BlockoutBox position={[0.42, -0.19, 0.08]} size={[0.08, 0.18, 0.04]} color="#a6884a" isCollider={false} />

        {/* Physical threshold collider: keeps the player inside until interaction */}
        <BlockoutBox
          position={[0, 0.02, 0.34]}
          size={[1.40, 2.48, 0.18]}
          color="#423223"
          isCollider={true}
          visible={false}
        />
        {/* Dedicated interaction hitbox facing interior */}
        <mesh position={[0, 0, 0.25]} userData={{ interactable: "lighthouse-balcony-exit-door" }}>
          <boxGeometry args={[1.50, 2.70, 0.80]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

