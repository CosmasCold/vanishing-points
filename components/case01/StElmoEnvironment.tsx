"use client";

import { Environment } from "@react-three/drei";
import { useMemo, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import StElmoLocationTerrain from "./StElmoLocationTerrain";
import Lighthouse from "./Lighthouse";
import KeeperHouse from "./KeeperHouse";
import StElmoGameplayColliders from "./StElmoGameplayColliders";

/**
 * ST. ELMO ENVIRONMENT
 * Night lighting pass using the user-supplied overcast pure-sky HDRI.
 * Architecture remains separate from the grounds/environment pass.
 */
export const ST_ELMO_SITE = {
  arrival: [0, 2.05, -18] as [number, number, number],
  trailhead: [0, 0, -21] as [number, number, number],
  houseCenter: [0, 0, -1] as [number, number, number],
  towerCenter: [0, 0, 10.5] as [number, number, number],
};

export const HOUSE = {
  targetWidth: 13.2,
  targetDepth: 12.0,
  south: -7.0,
  north: 5.0,
  lowerFloor: 0,
  upperFloor: 3.1,
  wall: 0.22,
};

// Retained only as a compatibility export for code that imports it.
// No tower geometry or tower collision is rendered in this phase.
export const TOWER = {
  centerX: 0,
  centerZ: 10.5,
  shaftRadius: 3.15,
  baseRadius: 3.55,
  shaftHeight: 18,
  galleryY: 18,
  lanternY: 19,
  lanternHeight: 3.3,
};

function ExitMarker() {
  return (
    <group
      position={ST_ELMO_SITE.trailhead}
      userData={{ interactable: "st-elmo-exit" }}
    >
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[0.22, 1.3, 0.22]} />
        <meshStandardMaterial color="#2c2117" roughness={0.9} />
      </mesh>

      <mesh position={[0, 1.0, 0.12]}>
        <boxGeometry args={[0.18, 0.24, 0.02]} />
        <meshStandardMaterial
          color="#9e8448"
          metalness={0.8}
          roughness={0.3}
        />
      </mesh>

      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.45, 0.08, 0.45]} />
        <meshStandardMaterial
          color="#141619"
          metalness={0.85}
          roughness={0.4}
        />
      </mesh>

      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[0.8, 1.6, 0.8]} />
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

/**
 * INVESTIGATOR FLASHLIGHT
 *
 * Stronger, longer-reaching warm flashlight.
 *
 * Illumination:
 *   70m
 *
 * Dynamic shadow coverage:
 *   40m
 *
 * The shadow distance is intentionally shorter than the illumination
 * distance so the flashlight can reach deep into the environment without
 * turning the entire forest into a massive dynamic shadow-map pass.
 */
export const FLASHLIGHT_CONFIG = {
  enabled: true,

  // Warm yellow flashlight character.
  color: 0xffdda0,

  // Stronger than the previous 120.
  intensity: 160,

  // Longer reach than the previous 55m.
  distance: 70,

  // Slightly wider than the previous 22.5° to keep the longer beam
  // useful rather than making it feel like a laser pointer.
  angle: THREE.MathUtils.degToRad(25),

  // Softer penumbra for natural outer falloff
  penumbra: 0.92,
  decay: 2,

  // Dynamic shadow coverage remains deliberately shorter than
  // the illumination distance.
  shadowDistance: 40,
};

const FLASHLIGHT_OFFSET = new THREE.Vector3(0.25, -0.35, 0);
const FLASHLIGHT_TARGET_OFFSET = new THREE.Vector3(0, -0.5, -10);
const tempFlashlightOffset = new THREE.Vector3();
const tempTargetOffset = new THREE.Vector3();

export function InvestigatorFlashlight() {
  const { camera } = useThree();

  const lightRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);
  const coneRef = useRef<THREE.Mesh>(null);
  const lastCamPosRef = useRef(new THREE.Vector3());
  const smoothSpeedRef = useRef(0);
  const handheldTimerRef = useRef(0);

  /**
   * Visible volumetric beam.
   *
   * The geometry is generated from the exact flashlight distance
   * and angle, so changing the flashlight reach automatically
   * changes the visible beam as well.
   */
  const coneGeo = useMemo(() => {
    const radius =
      FLASHLIGHT_CONFIG.distance *
      Math.tan(FLASHLIGHT_CONFIG.angle);

    const geo = new THREE.CylinderGeometry(
      0.04,
      radius,
      FLASHLIGHT_CONFIG.distance,
      32,
      1,
      true
    );

    geo.translate(
      0,
      -FLASHLIGHT_CONFIG.distance / 2,
      0
    );

    geo.rotateX(-Math.PI / 2);

    return geo;
  }, []);

  const beamUniforms = useMemo(
    () => ({
      uColor: {
        value: new THREE.Color(
          FLASHLIGHT_CONFIG.color
        ),
      },

      uDistance: {
        value: FLASHLIGHT_CONFIG.distance,
      },

      uAngle: {
        value: FLASHLIGHT_CONFIG.angle,
      },
    }),
    []
  );

  useEffect(() => {
    if (lightRef.current && targetRef.current) {
      lightRef.current.target = targetRef.current;
    }
  }, []);

  useFrame((_, delta) => {
    if (
      !lightRef.current ||
      !targetRef.current
    ) {
      return;
    }

    const frameDelta = Math.min(delta, 0.05);

    // Compute player movement speed from camera translation
    const camDeltaDist = camera.position.distanceTo(lastCamPosRef.current);
    const instantaneousSpeed = camDeltaDist / Math.max(0.0001, frameDelta);
    lastCamPosRef.current.copy(camera.position);

    // Smooth speed tracking
    smoothSpeedRef.current = THREE.MathUtils.lerp(
      smoothSpeedRef.current,
      instantaneousSpeed,
      1 - Math.exp(-9 * frameDelta)
    );

    // Check crouch state if available
    const isCrouched = (window as unknown as { __stElmoCameraControls?: { isCrouched?: () => boolean } }).__stElmoCameraControls?.isCrouched?.() ?? false;
    const crouchFactor = isCrouched ? 0.45 : 1.0;

    // Organic timer accumulator
    handheldTimerRef.current += frameDelta;
    const t = handheldTimerRef.current;

    // 1. Resting drift when stationary (noticeable natural handheld breathing / arm drift)
    const restX = (Math.sin(t * 1.1) * 0.018 + Math.cos(t * 2.2) * 0.009) * crouchFactor;
    const restY = (Math.cos(t * 0.8) * 0.016 + Math.sin(t * 1.7) * 0.008) * crouchFactor;

    // 2. Walking cadence bob when moving (clear, organic walking response)
    const moveWeight = THREE.MathUtils.clamp(smoothSpeedRef.current / 2.0, 0, 1);
    // Lateral swing across strides
    const walkBobX = Math.sin(t * 6.2) * 0.042 * crouchFactor;
    // Vertical footstep dip and recovery on each step
    const walkBobY = -Math.abs(Math.sin(t * 6.2)) * 0.052 * crouchFactor;

    const swayX = THREE.MathUtils.lerp(restX, walkBobX, moveWeight);
    const swayY = THREE.MathUtils.lerp(restY, walkBobY, moveWeight);

    // 3. Aim target sway (cone direction nod and lateral swing at distance)
    const restTargetX = (Math.sin(t * 0.9) * 0.08 + Math.cos(t * 1.8) * 0.04) * crouchFactor;
    const restTargetY = (Math.cos(t * 0.7) * 0.07 + Math.sin(t * 1.4) * 0.035) * crouchFactor;
    const walkTargetX = Math.sin(t * 6.2) * 0.22 * crouchFactor;
    const walkTargetY = -Math.sin(t * 12.4) * 0.15 * crouchFactor;

    const targetSwayX = THREE.MathUtils.lerp(restTargetX, walkTargetX, moveWeight);
    const targetSwayY = THREE.MathUtils.lerp(restTargetY, walkTargetY, moveWeight);

    /*
     * Keep the flashlight physically attached to the player's camera with handheld sway.
     */
    lightRef.current.position.copy(
      camera.position
    );

    tempFlashlightOffset
      .set(
        FLASHLIGHT_OFFSET.x + swayX,
        FLASHLIGHT_OFFSET.y + swayY,
        FLASHLIGHT_OFFSET.z
      )
      .applyQuaternion(camera.quaternion);

    lightRef.current.position.add(tempFlashlightOffset);

    /*
     * Aim the flashlight along the camera's view direction with subtle handheld drift.
     */
    targetRef.current.position.copy(
      camera.position
    );

    tempTargetOffset
      .set(
        FLASHLIGHT_TARGET_OFFSET.x + targetSwayX,
        FLASHLIGHT_TARGET_OFFSET.y + targetSwayY,
        FLASHLIGHT_TARGET_OFFSET.z
      )
      .applyQuaternion(camera.quaternion);

    targetRef.current.position.add(
      tempTargetOffset
    );

    if (
      lightRef.current.target !==
      targetRef.current
    ) {
      lightRef.current.target =
        targetRef.current;
    }

    lightRef.current.updateMatrixWorld();
    targetRef.current.updateMatrixWorld();

    /*
     * Keep the visible volumetric beam locked to the
     * actual spotlight.
     */
    if (coneRef.current) {
      coneRef.current.position.copy(
        lightRef.current.position
      );

      coneRef.current.lookAt(
        targetRef.current.position
      );

      coneRef.current.updateMatrixWorld();
    }

    /*
     * Keep the dynamic shadow camera aligned with the
     * actual flashlight cone.
     *
     * Illumination reaches 70m, while dynamic flashlight
     * shadows are limited to 40m for performance.
     */
    if (lightRef.current.shadow?.camera) {
      const shadowCamera =
        lightRef.current.shadow.camera as THREE.PerspectiveCamera;

      shadowCamera.near = 0.12;
      shadowCamera.far =
        FLASHLIGHT_CONFIG.shadowDistance;

      shadowCamera.fov =
        THREE.MathUtils.radToDeg(
          FLASHLIGHT_CONFIG.angle * 2
        );

      shadowCamera.updateProjectionMatrix();
    }
  });

  if (!FLASHLIGHT_CONFIG.enabled) {
    return null;
  }

  return (
    <>
      <spotLight
        ref={lightRef}
        color={FLASHLIGHT_CONFIG.color}
        intensity={FLASHLIGHT_CONFIG.intensity}
        distance={FLASHLIGHT_CONFIG.distance}
        angle={FLASHLIGHT_CONFIG.angle}
        penumbra={FLASHLIGHT_CONFIG.penumbra}
        decay={FLASHLIGHT_CONFIG.decay}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.12}
        shadow-camera-far={
          FLASHLIGHT_CONFIG.shadowDistance
        }
        shadow-bias={-0.00002}
        shadow-normalBias={0.008}
      />

      <object3D ref={targetRef} />

      <mesh
        ref={coneRef}
        geometry={coneGeo}
      >
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          uniforms={beamUniforms}
          vertexShader={`
            varying vec3 vLocalPosition;
            varying vec3 vWorldPosition;

            void main() {
              vLocalPosition = position;

              vec4 worldPos =
                modelMatrix *
                vec4(position, 1.0);

              vWorldPosition = worldPos.xyz;

              gl_Position =
                projectionMatrix *
                viewMatrix *
                worldPos;
            }
          `}
          fragmentShader={`
            varying vec3 vLocalPosition;
            varying vec3 vWorldPosition;

            uniform vec3 uColor;
            uniform float uDistance;
            uniform float uAngle;

            float hash(vec3 p) {
              p = fract(
                p *
                vec3(
                  443.897,
                  441.423,
                  437.195
                )
              );

              p += dot(
                p,
                p.yxz + 19.19
              );

              return fract(
                (p.x + p.y) * p.z
              );
            }

            float noise(vec3 x) {
              vec3 p = floor(x);
              vec3 f = fract(x);

              f = f * f * (
                3.0 - 2.0 * f
              );

              return mix(
                mix(
                  mix(
                    hash(
                      p +
                      vec3(
                        0.0,
                        0.0,
                        0.0
                      )
                    ),
                    hash(
                      p +
                      vec3(
                        1.0,
                        0.0,
                        0.0
                      )
                    ),
                    f.x
                  ),

                  mix(
                    hash(
                      p +
                      vec3(
                        0.0,
                        1.0,
                        0.0
                      )
                    ),
                    hash(
                      p +
                      vec3(
                        1.0,
                        1.0,
                        0.0
                      )
                    ),
                    f.x
                  ),

                  f.y
                ),

                mix(
                  mix(
                    hash(
                      p +
                      vec3(
                        0.0,
                        0.0,
                        1.0
                      )
                    ),
                    hash(
                      p +
                      vec3(
                        1.0,
                        0.0,
                        1.0
                      )
                    ),
                    f.x
                  ),

                  mix(
                    hash(
                      p +
                      vec3(
                        0.0,
                        1.0,
                        1.0
                      )
                    ),
                    hash(
                      p +
                      vec3(
                        1.0,
                        1.0,
                        1.0
                      )
                    ),
                    f.x
                  ),

                  f.y
                ),

                f.z
              );
            }

            void main() {
              float distZ =
                vLocalPosition.z;

              if (
                distZ < 0.0 ||
                distZ > uDistance
              ) {
                discard;
              }

              float r =
                length(
                  vLocalPosition.xy
                );

              float maxR =
                max(
                  0.01,
                  distZ *
                  tan(uAngle)
                );

              float normR =
                clamp(
                  r / maxR,
                  0.0,
                  1.0
                );

              float radialAlpha =
                pow(
                  1.0 - normR,
                  1.6
                );

              /*
               * Keep the beam visible farther out than
               * before, while still fading naturally.
               */
              float depthAlpha =
                pow(
                  max(
                    0.0,
                    1.0 -
                    (
                      distZ /
                      uDistance
                    )
                  ),
                  1.7
                );

              float n =
                noise(
                  vWorldPosition * 2.0
                );

              float noiseAlpha =
                0.5 +
                0.5 * n;

              float finalAlpha =
                radialAlpha *
                depthAlpha *
                noiseAlpha *
                0.42;

              gl_FragColor =
                vec4(
                  uColor,
                  finalAlpha
                );
            }
          `}
        />
      </mesh>
    </>
  );
}

export const MOONLIGHT_CONFIG = {
  color: "#7e98bc",
  intensity: 0.0,
  position: [48, 75, -55] as [number, number, number],
  target: [0, 2, -65] as [number, number, number],
  castShadow: false,
  shadowMapSize: 1024,
  shadowBias: -0.0005,
};

function StElmoMoonlight() {
  return null;
}

export const ST_ELMO_LIGHTING_MODE:
  "NIGHT_HDRI" | "NIGHT_CUSTOM" =
  "NIGHT_HDRI";

export const ST_ELMO_AMBIENT_CONFIG = {
  name: "st-elmo-dusk-ambient-fill",
  color: "#4a5b78",
  intensity: 0.0,
};

export const ST_ELMO_HDRI_CONFIG = {
  file:
    "/objects/case01/EveningSkyHDRI045B_4K_HDR.exr",
  backgroundIntensity: 0.20,
  environmentIntensity: 0.0,
};

function KeeperHouseFrontDoor() {
  return (
    <group
      name="keeper-house-front-door"
      position={[0.985, 1.94, 3.12]}
      userData={{ interactable: "keeper-house-front-door" }}
    >
      <mesh userData={{ interactable: "keeper-house-front-door" }}>
        <boxGeometry args={[1.62, 2.85, 0.60]} />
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

function KeeperHouseRearDoor() {
  return (
    <group
      name="keeper-house-rear-door"
      position={[-4.39, 1.50, -7.45]}
      userData={{ interactable: "keeper-house-rear-door" }}
    >
      <mesh userData={{ interactable: "keeper-house-rear-door" }}>
        <boxGeometry args={[1.50, 2.80, 0.60]} />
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

function LighthouseExteriorDoor() {
  return (
    <group
      name="lighthouse-exterior-door"
      position={[13.1564, 1.50, 6.65]}
      userData={{ interactable: "lighthouse-exterior-door" }}
    >
      <mesh userData={{ interactable: "lighthouse-exterior-door" }}>
        <boxGeometry args={[1.80, 2.80, 1.00]} />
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

function LighthouseBalconyExteriorDoor() {
  return (
    <group
      name="lighthouse-balcony-door"
      position={[13.1564, 5.972, 7.15]}
      userData={{ interactable: "lighthouse-balcony-door" }}
    >
      <mesh userData={{ interactable: "lighthouse-balcony-door" }}>
        <boxGeometry args={[1.60, 2.50, 0.90]} />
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

function StElmoShedExteriorDoor() {
  return (
    <group
      name="st-elmo-shed-door"
      position={[26.64, 2.10, -30.65]}
      userData={{ interactable: "st-elmo-shed-door" }}
    >
      <mesh userData={{ interactable: "st-elmo-shed-door" }}>
        <boxGeometry args={[1.50, 2.80, 0.60]} />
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

function KeeperHouseCellarDoor() {
  return (
    <group
      name="keeper-house-cellar-door"
      position={[-1.084, 1.20, -8.16]}
      userData={{ interactable: "keeper-house-cellar-door" }}
    >
      <mesh userData={{ interactable: "keeper-house-cellar-door" }}>
        <boxGeometry args={[1.70, 1.20, 1.80]} />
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

export default function StElmoEnvironment() {
  if (
    ST_ELMO_LIGHTING_MODE ===
    "NIGHT_CUSTOM"
  ) {
    return (
      <group name="st-elmo-environment-custom-night">
        <StElmoLocationTerrain />
        <KeeperHouse />
        <KeeperHouseFrontDoor />
        <KeeperHouseRearDoor />
        <KeeperHouseCellarDoor />
        <Lighthouse />
        <LighthouseExteriorDoor />
        <LighthouseBalconyExteriorDoor />
        <StElmoShedExteriorDoor />
        <StElmoGameplayColliders />
        <ExitMarker />
        <InvestigatorFlashlight />
      </group>
    );
  }

  return (
    <group name="st-elmo-environment-night">
      <Environment
        files={
          ST_ELMO_HDRI_CONFIG.file
        }
        background
        environmentIntensity={
          ST_ELMO_HDRI_CONFIG.environmentIntensity
        }
        backgroundIntensity={
          ST_ELMO_HDRI_CONFIG.backgroundIntensity
        }
      />

      <StElmoLocationTerrain />
      <KeeperHouse />
      <KeeperHouseFrontDoor />
      <KeeperHouseRearDoor />
      <KeeperHouseCellarDoor />
      <Lighthouse />
      <LighthouseExteriorDoor />
      <LighthouseBalconyExteriorDoor />
      <StElmoShedExteriorDoor />
      <StElmoGameplayColliders />
      <ExitMarker />
      <InvestigatorFlashlight />
    </group>
  );
}


