"use client";

import { Environment } from "@react-three/drei";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { useThree } from "@react-three/fiber";

import * as THREE from "three";

import StElmoLocationTerrain from "./StElmoLocationTerrain";

import Lighthouse from "./Lighthouse";

import KeeperHouse from "./KeeperHouse";

import StElmoGameplayColliders from "./StElmoGameplayColliders";

// import StElmoLighthouseSweepingBeam from "./StElmoLighthouseBeam"; // REMOVED

import WetSurfaceModifier from "./WetSurfaceModifier";

import PostProcessStack from "./PostProcessStack";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";

import { StElmoVisibilityCulling } from "./StElmoVisibilityCulling";

import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG, type FlashlightRigProps } from "@/components/shared/FlashlightRig";

import StormVegetation from "./StormVegetation";

import StElmoVegetationManager from "./StElmoVegetationManager";

import CoastalShoreEffects from "./CoastalShoreEffects";

import ColdBreath from "./ColdBreath";

import StElmoRecurringVictorianLamp from "./StElmoRecurringVictorianLamp";
import StElmoRainOptimized from "./StElmoRainOptimized";
import { StElmoExteriorWeatheringPass } from "./StElmoExteriorWeathering";
import ThinVolumetricFog from "./ThinVolumetricFog";

import StElmoEffectClock from "./StElmoEffectClock";
import { registerTabletWeatherProvider } from "@/components/shared/survey/tablet/TabletGlassRain";

declare global {

  interface Window {

    __stElmoTogglePostProcessing?: (enabled?: boolean) => void;

    __stElmoPostProcessingActive?: () => boolean;

  }

}

/**
 * ST. ELMO ENVIRONMENT
 *
 * Night lighting pass using the user-supplied overcast pure-sky HDRI.
 *
 * Architecture remains separate from the grounds/environment pass.
 */

export const ST_ELMO_SITE = {

  // Player arrives at the southern/opposite end of the arrival trail.

  // The physical return marker remains at the trailhead interaction point below.

  arrival: [0, 1.9484, -29.5] as [number, number, number],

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

      {/* Canonical recurring Vanishing Points lamp. The interaction remains at the

          original return point, while the player now spawns at the opposite end

          of the arrival trail. */}

      <StElmoRecurringVictorianLamp />

      {/* Extended raycast interaction hitbox. No gameplay logic is changed. */}

      <mesh position={[0, 0.8, 0]} visible={false}>

        <boxGeometry args={[1.0, 2.0, 1.0]} />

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
 *
 *   70m
 *
 * Dynamic shadow coverage:
 *
 *   40m
 *
 * The shadow distance is intentionally shorter than the illumination
 *
 * distance so the flashlight can reach deep into the environment without
 * turning the entire forest into a massive dynamic shadow-map pass.
 */

export const FLASHLIGHT_CONFIG = DEFAULT_FLASHLIGHT_CONFIG;

export function InvestigatorFlashlight(props?: FlashlightRigProps) {

  return <FlashlightRig {...props} />;

}

export const MOONLIGHT_CONFIG = {

  color: "#6a82a0",

  intensity: 0.42,

  position: [48, 75, -55] as [number, number, number],

  target: [0, 2, 15] as [number, number, number],

  castShadow: false,

  shadowMapSize: 1024,

  shadowBias: -0.0005,

};

export const ST_ELMO_LIGHTING_MODE:

  "NIGHT_HDRI" | "NIGHT_CUSTOM" =

  "NIGHT_HDRI";

export const ST_ELMO_AMBIENT_CONFIG = {

  name: "st-elmo-dusk-ambient-fill",

  color: "#1c2a38",

  intensity: 0.14,

};

export const ST_ELMO_HDRI_CONFIG = {

  file:

    "/objects/case01/EveningSkyHDRI045B_1K_HDR.exr",

  backgroundIntensity: 0.00025, // Strongly suppresses the HDRI sun disc while retaining the night-sky background

  environmentIntensity: 0.008, // Keep subtle HDRI reflections while suppressing warm sun-driven ground illumination

};

function KeeperHouseFrontDoor() {

  return (

    <group

      name="keeper-house-front-door"

      position={[0.985, 1.94, 3.12]}

      userData={{ interactable: "keeper-house-front-door" }}

    >

      <mesh userData={{ interactable: "keeper-house-front-door" }} visible={false}>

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

      <mesh userData={{ interactable: "keeper-house-rear-door" }} visible={false}>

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

      <mesh userData={{ interactable: "lighthouse-exterior-door" }} visible={false}>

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

      <mesh userData={{ interactable: "lighthouse-balcony-door" }} visible={false}>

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

      <mesh userData={{ interactable: "st-elmo-shed-door" }} visible={false}>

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

      <mesh userData={{ interactable: "keeper-house-cellar-door" }} visible={false}>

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

  const { scene } = useThree();

  useLayoutEffect(() => {
    // This environment renders inside a Group. A declarative attach="fog"
    // there targets that group, which WebGLRenderer never reads for fog.
    const previousFog = scene.fog;
    const coastalFog = new THREE.FogExp2(0x141818, 0.026);
    scene.fog = coastalFog;
    return () => {
      if (scene.fog === coastalFog) scene.fog = previousFog;
    };
  }, [scene]);

  // Opt-in Survey Tablet weather: St Elmo's storm rain and interior shelter.
  useEffect(() => {
    return registerTabletWeatherProvider("case-01", () => {
      const controls = window as unknown as {
        __stElmoSubsceneActive?: boolean;
        __stElmoIsInterior?: boolean;
        __stElmoCameraControls?: { isInterior?: () => boolean };
      };
      return {
        intensity: 0.9,
        windWorld: [-1.8, 0, -0.75],
        isSheltered: Boolean(
          controls.__stElmoSubsceneActive ||
            controls.__stElmoIsInterior ||
            controls.__stElmoCameraControls?.isInterior?.(),
        ),
      };
    });
  }, []);

  // Diagnostic Pass: Temporarily disable EffectComposer / PostProcessStack to test raw 3D scene FPS

  const [enablePostProcessing, setEnablePostProcessing] = useState(true);

  useEffect(() => {

    window.__stElmoTogglePostProcessing = (enabled?: boolean) => {

      setEnablePostProcessing((prev) => (typeof enabled === "boolean" ? enabled : !prev));

    };

    window.__stElmoPostProcessingActive = () => enablePostProcessing;

    return () => {

      delete window.__stElmoTogglePostProcessing;

      delete window.__stElmoPostProcessingActive;

    };

  }, [enablePostProcessing]);

  const sceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {

    sceneRef.current = scene;

    const activeScene = sceneRef.current;

    if (activeScene) {

      activeScene.backgroundIntensity = ST_ELMO_HDRI_CONFIG.backgroundIntensity;

    }

  }, [scene]);

  return (

    <group name="st-elmo-environment-night">

      {/* Height-integrated coastal atmosphere is resolved in the shared grade;
          a restrained distance extinction remains for transparent surfaces. */}

      <ThinVolumetricFog />

      {/* 2. Night Ambient Fill (Directional Moonlight removed per instruction) */}

      <ambientLight color={ST_ELMO_AMBIENT_CONFIG.color} intensity={ST_ELMO_AMBIENT_CONFIG.intensity} />
      <hemisphereLight args={["#4a5c6e", "#141c16", 0.18]} />

      {/* 3. Sweeping Lighthouse Lantern Beam atop the 30m tower */}

      {/* <StElmoLighthouseSweepingBeam /> */}

      {/* 5. Dynamic Wet PBR Surface System (Roughness >= 0.22, Broad Clearcoat) */}

      <WetSurfaceModifier maxRoughness={0.24} />

      {/* 6. Environmental Coastal Storm Dynamics: Wind-Driven Vegetation Vertex Shader */}

      <StormVegetation windIntensity={0.18} windSpeed={1.15} />

      {/* Canonical renderer-facing flora pass. Keeps authored trees, bushes, ferns and grass mounted. */}

      <StElmoVegetationManager />

      {/* 7. Rocky Shoreline Sea Spray System with Reactive Flashlight Scattering */}

      <CoastalShoreEffects sprayCount={220} sprayHeight={8.5} sprayIntensity={0.85} />

      {/* 8. Camera-Centric Non-Spear Volumetric Light Rain */}

      <StElmoRainOptimized />

      {/* Global exterior wetness, weathering, and wind pass. */}

      <StElmoExteriorWeatheringPass />

      {/* Authoritative Single SharedPostProcessing Pipeline */}
      {enablePostProcessing && (
        <PostProcessStack
          enableDroplets={true}
          dropletIntensity={0.85}
        />
      )}

      {/* 10. Dynamic Distance-Based Shadow & Visibility Culling (Foliage & InstancedMeshes) */}

      <StElmoVisibilityCulling />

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

      {/* 11. Decoupled Handheld Flashlight Rig with Indirect Bounce Fill Light & Spring Lag Inertia */}

      <FlashlightRig {...FLASHLIGHT_CONFIG} thermalDrift />

      {/* 12. Periodic Exhaled Cold Breath (Condensation Plumes in front of camera) */}

      <ColdBreath />

      {/* Shared animation clock for shader-driven wind and player-following rain. */}

      <StElmoEffectClock />

    </group>

  );

}




