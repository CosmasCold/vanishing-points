"use client";

import SiteTerrain from "./SiteTerrain";
import SitePaths from "./SitePaths";
import KeeperHouse from "./KeeperHouse";
import Lighthouse from "./Lighthouse";
import SiteVegetation from "./SiteVegetation";
import InvestigationTargets from "./InvestigationTargets";

/**
 * Authoritative Site Metrics and Coordinate Constants
 *
 * StElmoCamera imports ST_ELMO_SITE and TOWER directly.
 */
export const ST_ELMO_SITE = {
  arrival: [0, 1.76, -18] as [number, number, number],
  trailhead: [0, 0, -21] as [number, number, number],
  houseCenter: [0, 0, -1] as [number, number, number],
  towerCenter: [0, 0, 10.5] as [number, number, number],
};

export const HOUSE = {
  targetWidth: 10.36,
  targetDepth: 17.65,
  south: -9.83,
  north: 7.83,
  lowerFloor: 0.0,
  upperFloor: 3.35,
  wall: 0.22,
};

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

// Conservative wall bounds retained for StElmoCamera compatibility
export const ST_ELMO_GROUND_WALLS = [
  { minX: -5.3, maxX: -5.0, minZ: -9.8, maxZ: 7.8 },
  { minX: 5.0, maxX: 5.3, minZ: -9.8, maxZ: 7.8 },
  { minX: -5.0, maxX: -1.2, minZ: -9.8, maxZ: -9.5 },
  { minX: 1.2, maxX: 5.0, minZ: -9.8, maxZ: -9.5 },
  { minX: -5.0, maxX: -1.1, minZ: 7.5, maxZ: 7.8 },
  { minX: 1.1, maxX: 5.0, minZ: 7.5, maxZ: 7.8 },
] as const;

export const ST_ELMO_UPPER_WALLS = ST_ELMO_GROUND_WALLS;
export const ST_ELMO_WALLS = [...ST_ELMO_GROUND_WALLS, ...ST_ELMO_UPPER_WALLS] as const;

/**
 * SkyAndAtmosphere: Overcast Oregon Coast Daylight
 *
 * Believable daylight under high Pacific coastal overcast.
 * Soft ambient sky light, directional diffused sunlight, and marine haze fog.
 */
function SkyAndAtmosphere() {
  return (
    <group name="st-elmo-sky-and-atmosphere">
      {/* Seamless coastal sky background */}
      <color attach="background" args={["#82919e"]} />

      {/* Fog defining the coastal marine horizon and atmospheric depth */}
      <fog attach="fog" args={["#82919e", 35, 140]} />

      {/* Ambient cool overcast sky illumination */}
      <ambientLight color="#a8bdcf" intensity={0.78} />

      {/* Directional diffused daylight through coastal cloud cover */}
      <directionalLight
        position={[-18, 35, -14]}
        color="#ede8dc"
        intensity={1.45}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={0.5}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
      />

      {/* Secondary coastal ocean reflection fill light */}
      <directionalLight
        position={[14, 18, 22]}
        color="#8aa0b3"
        intensity={0.55}
      />
    </group>
  );
}

/**
 * StElmoEnvironment: Full Clean Rebuild
 *
 * Reconstructs the complete St. Elmo Lighthouse headland around the authoritative assets:
 * - Keeper's Quarters: /models/st-elmo-keeper-house-victorian-textured.glb
 * - Lighthouse Tower: /models/st-elmo-lighthouse.glb
 */
export default function StElmoEnvironment() {
  return (
    <group name="st-elmo-reconstructed-environment">
      <SkyAndAtmosphere />
      <SiteTerrain />
      <SitePaths />
      <KeeperHouse />
      <Lighthouse />
      <SiteVegetation />
      <InvestigationTargets />
    </group>
  );
}
