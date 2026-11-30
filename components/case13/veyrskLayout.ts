import * as THREE from "three";

/**
 * Veyrsk Spatial Master Plan & Layout Definitions
 *
 * Ground Reference: Y = 0.0 (Coastal tundra plateau)
 * Fjord water: Y = -1.2, Z > 140
 * Pier Deck: Y = 0.8, Z in [130, 172]
 * Town Boulevard: Z in [10, 115], X in [-8, 8]
 * Central Monument Square: Z in [45, 75], X in [-25, 25]
 * Cultural Palace: Z in [-30, 15], X in [-25, 25], Foyer Y = 1.5, Balcony Y = 5.2
 * Residential Blocks: X in [-80, -25], Z in [25, 95], Stilt Crawlspace Y in [0, 1.2], Floor 1 Y = 1.7, Floor 2 Y = 4.8
 * Sports Complex & Pool: X in [30, 80], Z in [10, 55], Floor Y = 0.8, Pool Basin Y in [-1.4, -0.4]
 * School & Hospital: X in [-85, -35], Z in [-30, 18], Floor Y = 0.8, Upper Floor Y = 4.4
 * Power & Heating Plant: X in [35, 95], Z in [-35, 5], Floor Y = 0.5, Catwalks Y = 4.5
 * Mountain Mine Surface: X in [-30, 45], Z in [-120, -45], Slope Y = 4.0 -> 32.0
 * Inclined Conveyor Gallery: Runs from Z = -65, Y = 6.0 up to Z = -115, Y = 32.0
 * Subterranean Mine: Y in [-16.0, -4.0], Z in [-140, -75]
 * Secret Archival Vault: X in [-10, 10], Z in [-135, -120], Floor Y = -8.0
 */

export const VEYRSK_SPAWN = {
  position: [-6.0, 2.45, 138.0] as [number, number, number],
  yaw: 0.0, // Looking North along the pier toward town and Mount Veyrsk
  pitch: 0.02,
};

export const VEYRSK_LAMP_POSITION: [number, number, number] = [-12.0, 0.0, 122.0];

export interface VeyrskCollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export const VEYRSK_COLLISION_BOXES: VeyrskCollisionBox[] = [
  // --- HARBOR STRUCTURES ---
  // Warehouse walls (leave doorway at X = -18, Z = 133)
  { minX: -36.0, maxX: -15.0, minZ: 124.0, maxZ: 125.0, minY: 0.0, maxY: 6.0 }, // North wall
  { minX: -36.0, maxX: -15.0, minZ: 141.0, maxZ: 142.0, minY: 0.0, maxY: 6.0 }, // South wall
  { minX: -36.0, maxX: -35.0, minZ: 124.0, maxZ: 142.0, minY: 0.0, maxY: 6.0 }, // West wall
  { minX: -16.0, maxX: -15.0, minZ: 124.0, maxZ: 131.0, minY: 0.0, maxY: 6.0 }, // East wall north of door
  { minX: -16.0, maxX: -15.0, minZ: 135.0, maxZ: 142.0, minY: 0.0, maxY: 6.0 }, // East wall south of door
  // Portal Crane legs & counterweight
  { minX: 6.5, maxX: 9.5, minZ: 149.0, maxZ: 155.0, minY: 0.0, maxY: 16.0 },
  // Coal transfer tower & hoppers
  { minX: -10.0, maxX: -6.0, minZ: 154.0, maxZ: 158.0, minY: 0.0, maxY: 12.0 },
  // Harbor fuel tanks
  { minX: 18.0, maxX: 28.0, minZ: 130.0, maxZ: 140.0, minY: 0.0, maxY: 8.0 },
  // Pier edges (drop into frozen fjord water)
  { minX: -40.0, maxX: -19.0, minZ: 143.0, maxZ: 190.0, minY: -5.0, maxY: 5.0 },
  { minX: 19.0, maxX: 45.0, minZ: 143.0, maxZ: 190.0, minY: -5.0, maxY: 5.0 },

  // --- CIVIC & BOULEVARD ---
  // Central Monument pedestal & statue
  { minX: -2.2, maxX: 2.2, minZ: 58.0, maxZ: 62.0, minY: 0.0, maxY: 8.0 },
  // Town Administration (Gorispolkom) exterior walls (doorway at X = -20, Z = 58)
  { minX: -46.0, maxX: -20.0, minZ: 44.0, maxZ: 45.0, minY: 0.0, maxY: 10.0 }, // North wall
  { minX: -46.0, maxX: -20.0, minZ: 71.0, maxZ: 72.0, minY: 0.0, maxY: 10.0 }, // South wall
  { minX: -46.0, maxX: -45.0, minZ: 44.0, maxZ: 72.0, minY: 0.0, maxY: 10.0 }, // West wall
  { minX: -21.0, maxX: -20.0, minZ: 44.0, maxZ: 55.5, minY: 0.0, maxY: 10.0 }, // East wall north of door
  { minX: -21.0, maxX: -20.0, minZ: 60.5, maxZ: 72.0, minY: 0.0, maxY: 10.0 }, // East wall south of door
  // Elevated district heating pipe stanchions
  { minX: 11.5, maxX: 13.0, minZ: 25.0, maxZ: 26.5, minY: 0.0, maxY: 5.0 },
  { minX: 11.5, maxX: 13.0, minZ: 55.0, maxZ: 56.5, minY: 0.0, maxY: 5.0 },
  { minX: 11.5, maxX: 13.0, minZ: 85.0, maxZ: 86.5, minY: 0.0, maxY: 5.0 },

  // --- RESIDENTIAL DISTRICT ---
  // Apartment Block 4 (doorway at X = -45.0, Z = 84.0, Y = 1.7)
  { minX: -76.0, maxX: -44.0, minZ: 74.0, maxZ: 75.0, minY: 0.0, maxY: 14.0 }, // North wall
  { minX: -76.0, maxX: -44.0, minZ: 94.0, maxZ: 95.0, minY: 0.0, maxY: 14.0 }, // South wall
  { minX: -76.0, maxX: -75.0, minZ: 74.0, maxZ: 95.0, minY: 0.0, maxY: 14.0 }, // West wall
  { minX: -45.0, maxX: -44.0, minZ: 74.0, maxZ: 82.0, minY: 0.0, maxY: 14.0 }, // East wall north of entrance
  { minX: -45.0, maxX: -44.0, minZ: 86.0, maxZ: 95.0, minY: 0.0, maxY: 14.0 }, // East wall south of entrance
  // Block 7 (Solid residential shell)
  { minX: -76.0, maxX: -44.0, minZ: 27.0, maxZ: 47.0, minY: 0.0, maxY: 16.0 },

  // --- CULTURAL PALACE ---
  // Exterior perimeter (grand entrance at Z = 14.5, X in [-4, 4], Y = 1.5)
  { minX: -26.0, maxX: 26.0, minZ: -31.0, maxZ: -30.0, minY: 0.0, maxY: 18.0 }, // North back wall
  { minX: -26.0, maxX: -25.0, minZ: -31.0, maxZ: 15.0, minY: 0.0, maxY: 18.0 }, // West flank
  { minX: 25.0, maxX: 26.0, minZ: -31.0, maxZ: 15.0, minY: 0.0, maxY: 18.0 },  // East flank
  { minX: -26.0, maxX: -4.5, minZ: 14.0, maxZ: 15.0, minY: 0.0, maxY: 18.0 },  // South front west of portal
  { minX: 4.5, maxX: 26.0, minZ: 14.0, maxZ: 15.0, minY: 0.0, maxY: 18.0 },   // South front east of portal
  { minX: -13.0, maxX: -4.5, minZ: 13.7, maxZ: 14.4, minY: 0.0, maxY: 18.0 }, // Infill wall west of entrance
  { minX: 4.5, maxX: 13.0, minZ: 13.7, maxZ: 14.4, minY: 0.0, maxY: 18.0 },   // Infill wall east of entrance
  // Auditorium stage back wall and proscenium
  { minX: -24.0, maxX: -5.0, minZ: -6.0, maxZ: -5.0, minY: 1.0, maxY: 16.0 },
  { minX: 5.0, maxX: 24.0, minZ: -6.0, maxZ: -5.0, minY: 1.0, maxY: 16.0 },

  // --- SPORTS COMPLEX & SWIMMING POOL ---
  // Exterior walls (doorway at X = 35.0, Z = 32.0, Y = 0.8)
  { minX: 34.0, maxX: 76.0, minZ: 14.0, maxZ: 15.0, minY: 0.0, maxY: 12.0 }, // North wall
  { minX: 34.0, maxX: 76.0, minZ: 51.0, maxZ: 52.0, minY: 0.0, maxY: 12.0 }, // South wall
  { minX: 75.0, maxX: 76.0, minZ: 14.0, maxZ: 52.0, minY: 0.0, maxY: 12.0 }, // East wall
  { minX: 34.0, maxX: 35.0, minZ: 14.0, maxZ: 30.0, minY: 0.0, maxY: 12.0 }, // West wall north of entrance
  { minX: 34.0, maxX: 35.0, minZ: 34.0, maxZ: 52.0, minY: 0.0, maxY: 12.0 }, // West wall south of entrance

  // --- SCHOOL & HOSPITAL ---
  // School building
  { minX: -86.0, maxX: -54.0, minZ: -11.0, maxZ: -10.0, minY: 0.0, maxY: 10.0 },
  { minX: -86.0, maxX: -54.0, minZ: 17.0, maxZ: 18.0, minY: 0.0, maxY: 10.0 },
  { minX: -86.0, maxX: -85.0, minZ: -11.0, maxZ: 18.0, minY: 0.0, maxY: 10.0 },
  { minX: -55.0, maxX: -54.0, minZ: -11.0, maxZ: 2.0, minY: 0.0, maxY: 10.0 },
  { minX: -55.0, maxX: -54.0, minZ: 6.0, maxZ: 18.0, minY: 0.0, maxY: 10.0 },
  // Hospital clinic
  { minX: -86.0, maxX: -54.0, minZ: -31.0, maxZ: -13.0, minY: 0.0, maxY: 7.0 },

  // --- POWER & HEATING PLANT ---
  // Boiler house walls (doorway at X = 35.0, Z = -15.0)
  { minX: 34.0, maxX: 88.0, minZ: -36.0, maxZ: -35.0, minY: 0.0, maxY: 16.0 }, // North wall
  { minX: 34.0, maxX: 88.0, minZ: 4.0, maxZ: 5.0, minY: 0.0, maxY: 16.0 },    // South wall
  { minX: 87.0, maxX: 88.0, minZ: -36.0, maxZ: 5.0, minY: 0.0, maxY: 16.0 },  // East wall
  { minX: 34.0, maxX: 35.0, minZ: -36.0, maxZ: -17.5, minY: 0.0, maxY: 16.0 },
  { minX: 34.0, maxX: 35.0, minZ: -12.5, maxZ: 5.0, minY: 0.0, maxY: 16.0 },
  // Twin 35m brick chimneys
  { minX: 83.0, maxX: 87.0, minZ: -17.0, maxZ: -13.0, minY: 0.0, maxY: 35.0 },
  { minX: 83.0, maxX: 87.0, minZ: -27.0, maxZ: -23.0, minY: 0.0, maxY: 35.0 },
  // Massive boilers
  { minX: 48.0, maxX: 56.0, minZ: -26.0, maxZ: -14.0, minY: 0.5, maxY: 8.5 },
  { minX: 62.0, maxX: 70.0, minZ: -26.0, maxZ: -14.0, minY: 0.5, maxY: 8.5 },

  // --- MOUNTAIN MINE SURFACE COMPLEX ---
  // Mine administration & lamp room (doorway at X = -12.0, Z = -48.0, Y = 2.5)
  { minX: -26.0, maxX: 1.0, minZ: -66.0, maxZ: -65.0, minY: 2.0, maxY: 8.0 },
  { minX: -26.0, maxX: -14.0, minZ: -49.0, maxZ: -48.0, minY: 2.0, maxY: 8.0 },
  { minX: -10.0, maxX: 1.0, minZ: -49.0, maxZ: -48.0, minY: 2.0, maxY: 8.0 },
  { minX: -26.0, maxX: -25.0, minZ: -66.0, maxZ: -48.0, minY: 2.0, maxY: 8.0 },
  { minX: 0.0, maxX: 1.0, minZ: -66.0, maxZ: -48.0, minY: 2.0, maxY: 8.0 },
  // Coal tipple & screening plant
  { minX: 6.0, maxX: 28.0, minZ: -71.0, maxZ: -51.0, minY: 3.0, maxY: 22.0 },
  // Inclined conveyor gallery flanks (allow walking inside X in [-2.0, 2.0])
  { minX: -4.0, maxX: -2.2, minZ: -115.0, maxZ: -65.0, minY: 4.0, maxY: 35.0 },
  { minX: 2.2, maxX: 4.0, minZ: -115.0, maxZ: -65.0, minY: 4.0, maxY: 35.0 },
  // Main Mine Portal flanking walls (portal opening at X in [-3, 3], Z = -75, Y in [5, 9])
  { minX: -15.0, maxX: -3.2, minZ: -76.0, maxZ: -74.0, minY: 3.0, maxY: 12.0 },
  { minX: 3.2, maxX: 15.0, minZ: -76.0, maxZ: -74.0, minY: 3.0, maxY: 12.0 },

  // --- SUBTERRANEAN MINE & ARCHIVAL COMPLEX ---
  // Main Haulage Drift outer rock boundaries (tunnel runs X in [-3.5, 3.5], Z in [-138, -75], Y in [-7.5, -4.0])
  { minX: -18.0, maxX: -3.8, minZ: -140.0, maxZ: -76.0, minY: -16.0, maxY: -3.0 },
  { minX: 3.8, maxX: 18.0, minZ: -140.0, maxZ: -76.0, minY: -16.0, maxY: -3.0 },
  { minX: -18.0, maxX: 18.0, minZ: -142.0, maxZ: -140.0, minY: -16.0, maxY: -3.0 }, // Deep dead end
  // Secret Archival Vault walls (doorway at X = 0.0, Z = -120.0, Y = -8.0)
  { minX: -11.0, maxX: 11.0, minZ: -136.0, maxZ: -135.0, minY: -10.0, maxY: -5.0 },
  { minX: -11.0, maxX: -10.0, minZ: -135.0, maxZ: -119.0, minY: -10.0, maxY: -5.0 },
  { minX: 10.0, maxX: 11.0, minZ: -135.0, maxZ: -119.0, minY: -10.0, maxY: -5.0 },
  { minX: -11.0, maxX: -1.6, minZ: -120.0, maxZ: -119.0, minY: -10.0, maxY: -5.0 },
  { minX: 1.6, maxX: 11.0, minZ: -120.0, maxZ: -119.0, minY: -10.0, maxY: -5.0 },
];

/**
 * Multi-tier continuous floor height solver.
 * Seamlessly resolves walking height across:
 * - Subterranean mine drifts & archival vault (Y = -8.0 to -5.5)
 * - Inclined portal entrance ramp (Y = -5.5 -> 5.0)
 * - Mountain mine surface works (Y = 4.0 to 32.0)
 * - Inclined conveyor gallery ramp (Y = 6.0 -> 32.0)
 * - Tundra terrain, roads, and coastal pier (Y = 0.0 to 1.5)
 * - Residential apartment floors (Y = 1.7, 4.8)
 * - Cultural Palace floors (Y = 1.5, 5.2)
 * - Swimming pool basin (Y = -1.4) and deck (Y = 0.8)
 */
export function veyrskFloorHeight(x: number, z: number, currentY: number = 0.0): number {
  // 1. Secret Archival Vault
  if (x >= -10.5 && x <= 10.5 && z >= -135.5 && z <= -119.5 && currentY < -3.0) {
    return -8.0;
  }

  // 2. Subterranean Main Mine Haulage Drift
  if (x >= -4.0 && x <= 4.0 && z >= -140.0 && z <= -76.0 && currentY < -1.0) {
    // Ramp connecting portal (Z = -76, Y = 4.8) down to deep drift (Z = -92, Y = -6.0)
    if (z > -92.0) {
      const t = (z - (-92.0)) / (-76.0 - (-92.0)); // 0 at -92, 1 at -76
      return THREE.MathUtils.lerp(-6.0, 4.8, t);
    }
    return -6.0;
  }

  // 3. Inclined Conveyor Gallery (Slope up the mountain)
  if (x >= -2.5 && x <= 2.5 && z <= -65.0 && z >= -115.0 && currentY > 3.0) {
    const t = (z - (-65.0)) / (-115.0 - (-65.0)); // 0 at -65, 1 at -115
    return THREE.MathUtils.lerp(6.0, 32.0, t);
  }

  // 4. Mountain Mine Surface Plateau & Administration
  if (z <= -45.0 && z >= -76.0) {
    if (x >= -26.0 && x <= 2.0 && z <= -48.0 && z >= -66.0) {
      // Mine admin building
      return 2.5;
    }
    // Graded mountain access terrace
    const t = (z - (-45.0)) / (-76.0 - (-45.0));
    return THREE.MathUtils.lerp(1.2, 5.2, t);
  }

  // 5. Cultural Palace (Dom Kultury)
  if (x >= -25.5 && x <= 25.5 && z >= -30.5 && z <= 15.5) {
    // Upper floor / Balcony / Library / Music room
    if (currentY > 3.5) {
      return 5.2;
    }
    // Grand Auditorium sloped floor
    if (x >= -18.0 && x <= 18.0 && z >= -28.0 && z <= -6.0) {
      if (z <= -20.0) return 1.6; // Stage deck
      const t = (z - (-20.0)) / (-6.0 - (-20.0));
      return THREE.MathUtils.lerp(0.9, 1.5, t);
    }
    // Main entrance steps ramp up
    if (z >= 14.0 && z <= 22.0 && x >= -8.0 && x <= 8.0) {
      const t = (z - 14.0) / (22.0 - 14.0);
      return THREE.MathUtils.lerp(1.5, 0.4, t);
    }
    return 1.5;
  }

  // 6. Residential Apartment Block 4
  if (x >= -75.5 && x <= -44.5 && z >= 74.5 && z <= 94.5) {
    if (currentY > 3.8) return 4.8; // Second floor
    return 1.7; // First floor
  }

  // 7. Sports Complex & Natatorium Pool
  if (x >= 34.5 && x <= 75.5 && z >= 14.5 && z <= 51.5) {
    // Pool basin
    if (x >= 42.0 && x <= 68.0 && z >= 20.0 && z <= 45.0) {
      const t = (z - 20.0) / (45.0 - 20.0);
      return THREE.MathUtils.lerp(-1.4, -0.4, t); // Deep to shallow
    }
    // Bleachers gallery
    if (z <= 17.5 && currentY > 2.2) return 3.2;
    return 0.8;
  }

  // 8. Town Administration (Gorispolkom)
  if (x >= -45.5 && x <= -20.5 && z >= 44.5 && z <= 71.5) {
    return 1.0;
  }

  // 9. District Heating & Power Plant
  if (x >= 34.5 && x <= 87.5 && z >= -35.5 && z <= 4.5) {
    if (currentY > 2.5) return 4.5; // Catwalk
    return 0.5;
  }

  // 10. Harbor Pier & Warehouse
  if (z >= 120.0) {
    if (x >= -35.5 && x <= -15.5 && z >= 124.0 && z <= 142.0) {
      // Warehouse interior
      return 0.8;
    }
    if (x >= -18.5 && x <= 18.5 && z >= 128.0 && z <= 172.0) {
      // Main pier deck
      return 0.8;
    }
    // Frozen fjord water
    if (z > 142.0) return -1.2;
    return 0.0;
  }

  // 11. Central Boulevard and Tundra Plain
  // Gentle slope from Harbor (Z = 120, Y = 0.2) to Cultural Palace (Z = 20, Y = 0.6)
  const boulevardSlope = THREE.MathUtils.lerp(0.6, 0.1, (z - 20.0) / (120.0 - 20.0));
  return Math.max(0.0, boulevardSlope);
}

export function veyrskBlocked(x: number, z: number, radius = 0.32, y = 0): boolean {
  for (let i = 0; i < VEYRSK_COLLISION_BOXES.length; i++) {
    const box = VEYRSK_COLLISION_BOXES[i];
    if (box.minY !== undefined && y < box.minY) continue;
    if (box.maxY !== undefined && y > box.maxY) continue;
    if (
      x + radius > box.minX &&
      x - radius < box.maxX &&
      z + radius > box.minZ &&
      z - radius < box.maxZ
    ) {
      return true;
    }
  }
  return false;
}

export function resolveVeyrskCollision(
  pos: THREE.Vector3,
  radius: number = 0.32,
  feetY: number = 0.0,
): THREE.Vector3 {
  // World bounds clamp
  pos.x = THREE.MathUtils.clamp(pos.x, -95.0, 95.0);
  pos.z = THREE.MathUtils.clamp(pos.z, -145.0, 185.0);

  // Axis-separated resolution against 3D collision boxes
  for (const box of VEYRSK_COLLISION_BOXES) {
    if (box.minY !== undefined && feetY < box.minY) continue;
    if (box.maxY !== undefined && feetY > box.maxY) continue;

    if (
      pos.x + radius > box.minX &&
      pos.x - radius < box.maxX &&
      pos.z + radius > box.minZ &&
      pos.z - radius < box.maxZ
    ) {
      const overlapLeft = pos.x + radius - box.minX;
      const overlapRight = box.maxX - (pos.x - radius);
      const overlapNear = pos.z + radius - box.minZ;
      const overlapFar = box.maxZ - (pos.z - radius);

      const minOverlap = Math.min(overlapLeft, overlapRight, overlapNear, overlapFar);
      if (minOverlap === overlapLeft) pos.x = box.minX - radius;
      else if (minOverlap === overlapRight) pos.x = box.maxX + radius;
      else if (minOverlap === overlapNear) pos.z = box.minZ - radius;
      else if (minOverlap === overlapFar) pos.z = box.maxZ + radius;
    }
  }

  return pos;
}
