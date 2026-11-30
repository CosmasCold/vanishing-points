import * as THREE from "three";

/**
 * Falkenruh Sanatorium Spatial Master Plan & Layout Definitions
 * 
 * Case 02: The Quiet Ward
 * Real-world inspiration: Beelitz-Heilstätten, Brandenburg, Germany
 * 
 * Campus Coordinates:
 * - South Gatehouse & Arrival Avenue: Z in [55, 75], X in [-20, 20], Ground Y = 1.0
 * - Building A (Grand Main Sanatorium): X in [-50, 50], Z in [10, 48], Erdgeschoss Y = 1.2, 1.OG Y = 5.2, 2.OG Y = 9.2, Dach Y = 13.2, Basement Y = -3.5
 * - Building B (Surgical Pavilion): X in [70, 130], Z in [5, 45], Y = 1.2 to 14.0
 * - Building C (Hydrotherapy & Bathhouse): X in [-130, -70], Z in [5, 45], Y = 1.2 to 12.0
 * - Building D (Patient Pavilion - Women's Ward): X in [-120, -60], Z in [-55, -15], Y = 1.2 to 14.0
 * - Building E (Administration & Records Archive): X in [60, 115], Z in [-55, -15], Y = 1.2 to 12.0, Vault Y = -3.5
 * - Building F (Institutional Kitchen & Dining): X in [-50, 10], Z in [-60, -25], Y = 1.0 to 10.0
 * - Building G (Laundry & Disinfection Facility): X in [15, 55], Z in [-60, -25], Y = 1.0 to 9.0
 * - Building H (Powerhouse / Heizkraftwerk & Chimney): X in [-40, 40], Z in [-115, -75], Y = 1.0 to 16.0, Chimney Y = 38.0
 * - Subterranean Heating Network (Fernwärmetunnel): Y = -3.5, connecting H -> F/G -> A -> B -> C -> E
 */

export const FALKENRUH_SPAWN = {
  position: [0.0, 2.65, 118.0] as [number, number, number],
  yaw: 0.0, // Facing North along central gravel avenue towards Building A
  pitch: 0.02,
};

export const FALKENRUH_LAMP_POSITION: [number, number, number] = [8.0, 1.0, 62.0];

export interface FalkenruhCollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export const FALKENRUH_COLLISION_BOXES: FalkenruhCollisionBox[] = [
  // --- CAMPUS BOUNDARY WALLS & GATEHOUSE PIERS ---
  { minX: -50.0, maxX: -4.0, minZ: 71.0, maxZ: 72.5, minY: 0.0, maxY: 3.5 },
  { minX: 4.0, maxX: 50.0, minZ: 71.0, maxZ: 72.5, minY: 0.0, maxY: 3.5 },
  { minX: -4.5, maxX: -3.5, minZ: 69.5, maxZ: 73.0, minY: 0.0, maxY: 4.5 }, // West Gate Pier
  { minX: 3.5, maxX: 4.5, minZ: 69.5, maxZ: 73.0, minY: 0.0, maxY: 4.5 },  // East Gate Pier

  // --- BUILDING A: GRAND MAIN SANATORIUM ---
  // North exterior wall
  { minX: -50.0, maxX: 50.0, minZ: 9.5, maxZ: 10.8, minY: 0.0, maxY: 18.0 },
  // West exterior wall
  { minX: -50.8, maxX: -49.5, minZ: 10.0, maxZ: 48.0, minY: 0.0, maxY: 18.0 },
  // East exterior wall
  { minX: 49.5, maxX: 50.8, minZ: 10.0, maxZ: 48.0, minY: 0.0, maxY: 18.0 },
  // South exterior wall with central portal opening between X = -4.0 and X = 4.0
  { minX: -50.0, maxX: -4.0, minZ: 47.2, maxZ: 48.5, minY: 0.0, maxY: 18.0 },
  { minX: 4.0, maxX: 50.0, minZ: 47.2, maxZ: 48.5, minY: 0.0, maxY: 18.0 },

  // Building A: Central Hall & Vestibule Partition Walls
  { minX: -12.0, maxX: -4.5, minZ: 38.0, maxZ: 39.0, minY: 1.0, maxY: 9.0 },
  { minX: 4.5, maxX: 12.0, minZ: 38.0, maxZ: 39.0, minY: 1.0, maxY: 9.0 },
  // Longitudinal Corridor Spine Walls (Ground Floor & Upper Floors)
  // South corridor wall (leaving door openings for wards)
  { minX: -48.0, maxX: -12.0, minZ: 28.5, maxZ: 29.5, minY: 1.0, maxY: 13.0 },
  { minX: 12.0, maxX: 48.0, minZ: 28.5, maxZ: 29.5, minY: 1.0, maxY: 13.0 },
  // North corridor wall (leaving door openings for examination & doctor rooms)
  { minX: -48.0, maxX: -12.0, minZ: 23.5, maxZ: 24.5, minY: 1.0, maxY: 13.0 },
  { minX: 12.0, maxX: 48.0, minZ: 23.5, maxZ: 24.5, minY: 1.0, maxY: 13.0 },

  // Building A: Grand Staircase Well Balustrades & Side Parapets
  { minX: -4.2, maxX: -3.8, minZ: 25.0, maxZ: 37.0, minY: 1.0, maxY: 10.0 },
  { minX: 3.8, maxX: 4.2, minZ: 25.0, maxZ: 37.0, minY: 1.0, maxY: 10.0 },

  // Building A: Transverse Ward Partition Walls (West Wing)
  { minX: -36.5, maxX: -35.5, minZ: 29.0, maxZ: 47.5, minY: 1.0, maxY: 9.0 },
  { minX: -24.5, maxX: -23.5, minZ: 29.0, maxZ: 47.5, minY: 1.0, maxY: 9.0 },

  // Building A: Transverse Doctor / Examination Room Partitions (East Wing)
  { minX: 23.5, maxX: 24.5, minZ: 29.0, maxZ: 47.5, minY: 1.0, maxY: 9.0 },
  { minX: 36.5, maxX: 37.5, minZ: 29.0, maxZ: 47.5, minY: 1.0, maxY: 9.0 },

  // Building A: South Liegehalle Sun Balcony Railing (Y = 5.2 to 6.3)
  { minX: -48.0, maxX: -12.0, minZ: 49.2, maxZ: 49.8, minY: 5.0, maxY: 6.5 },
  { minX: 12.0, maxX: 48.0, minZ: 49.2, maxZ: 49.8, minY: 5.0, maxY: 6.5 },

  // --- BUILDING B: SURGICAL PAVILION ---
  { minX: 70.0, maxX: 130.0, minZ: 4.5, maxZ: 5.5, minY: 0.0, maxY: 14.0 }, // North
  { minX: 70.0, maxX: 94.0, minZ: 44.5, maxZ: 45.5, minY: 0.0, maxY: 14.0 }, // South West
  { minX: 106.0, maxX: 130.0, minZ: 44.5, maxZ: 45.5, minY: 0.0, maxY: 14.0 }, // South East
  { minX: 69.5, maxX: 70.5, minZ: 5.0, maxZ: 45.0, minY: 0.0, maxY: 14.0 }, // West
  { minX: 129.5, maxX: 130.5, minZ: 5.0, maxZ: 45.0, minY: 0.0, maxY: 14.0 }, // East
  // Operating Theater 1 Enclosure (X = 90 to 110, Z = 15 to 35)
  { minX: 89.5, maxX: 90.5, minZ: 15.0, maxZ: 35.0, minY: 1.0, maxY: 8.0 },
  { minX: 109.5, maxX: 110.5, minZ: 15.0, maxZ: 35.0, minY: 1.0, maxY: 8.0 },
  { minX: 90.0, maxX: 110.0, minZ: 14.5, maxZ: 15.5, minY: 1.0, maxY: 8.0 },

  // --- BUILDING C: HYDROTHERAPY & BATHHOUSE ---
  { minX: -130.0, maxX: -70.0, minZ: 4.5, maxZ: 5.5, minY: 0.0, maxY: 12.0 },
  { minX: -130.0, maxX: -106.0, minZ: 44.5, maxZ: 45.5, minY: 0.0, maxY: 12.0 },
  { minX: -94.0, maxX: -70.0, minZ: 44.5, maxZ: 45.5, minY: 0.0, maxY: 12.0 },
  { minX: -130.5, maxX: -129.5, minZ: 5.0, maxZ: 45.0, minY: 0.0, maxY: 12.0 },
  { minX: -70.5, maxX: -69.5, minZ: 5.0, maxZ: 45.0, minY: 0.0, maxY: 12.0 },

  // --- BUILDING D: PATIENT PAVILION (WOMEN'S WARD) ---
  { minX: -120.0, maxX: -60.0, minZ: -55.5, maxZ: -54.5, minY: 0.0, maxY: 14.0 },
  { minX: -120.0, maxX: -94.0, minZ: -15.5, maxZ: -14.5, minY: 0.0, maxY: 14.0 },
  { minX: -86.0, maxX: -60.0, minZ: -15.5, maxZ: -14.5, minY: 0.0, maxY: 14.0 },
  { minX: -120.5, maxX: -119.5, minZ: -55.0, maxZ: -15.0, minY: 0.0, maxY: 14.0 },
  { minX: -60.5, maxX: -59.5, minZ: -55.0, maxZ: -15.0, minY: 0.0, maxY: 14.0 },

  // --- BUILDING E: ADMINISTRATION & RECORDS ---
  { minX: 60.0, maxX: 115.0, minZ: -55.5, maxZ: -54.5, minY: 0.0, maxY: 12.0 },
  { minX: 60.0, maxX: 84.0, minZ: -15.5, maxZ: -14.5, minY: 0.0, maxY: 12.0 },
  { minX: 96.0, maxX: 115.0, minZ: -15.5, maxZ: -14.5, minY: 0.0, maxY: 12.0 },
  { minX: 59.5, maxX: 60.5, minZ: -55.0, maxZ: -15.0, minY: 0.0, maxY: 12.0 },
  { minX: 114.5, maxX: 115.5, minZ: -55.0, maxZ: -15.0, minY: 0.0, maxY: 12.0 },

  // --- BUILDINGS F & G: KITCHEN & LAUNDRY ---
  { minX: -50.0, maxX: 10.0, minZ: -60.5, maxZ: -59.5, minY: 0.0, maxY: 10.0 },
  { minX: -50.0, maxX: -24.0, minZ: -25.5, maxZ: -24.5, minY: 0.0, maxY: 10.0 },
  { minX: -16.0, maxX: 10.0, minZ: -25.5, maxZ: -24.5, minY: 0.0, maxY: 10.0 },
  { minX: 15.0, maxX: 55.0, minZ: -60.5, maxZ: -59.5, minY: 0.0, maxY: 9.0 },
  { minX: 15.0, maxX: 32.0, minZ: -25.5, maxZ: -24.5, minY: 0.0, maxY: 9.0 },
  { minX: 38.0, maxX: 55.0, minZ: -25.5, maxZ: -24.5, minY: 0.0, maxY: 9.0 },

  // --- BUILDING H: POWERHOUSE (HEIZKRAFTWERK) & CHIMNEY ---
  { minX: -40.0, maxX: 40.0, minZ: -115.5, maxZ: -114.5, minY: 0.0, maxY: 16.0 },
  { minX: -40.0, maxX: -5.0, minZ: -75.5, maxZ: -74.5, minY: 0.0, maxY: 16.0 },
  { minX: 5.0, maxX: 40.0, minZ: -75.5, maxZ: -74.5, minY: 0.0, maxY: 16.0 },
  { minX: -40.5, maxX: -39.5, minZ: -115.0, maxZ: -75.0, minY: 0.0, maxY: 16.0 },
  { minX: 39.5, maxX: 40.5, minZ: -115.0, maxZ: -75.0, minY: 0.0, maxY: 16.0 },
  // Octagonal Brick Smokestack base
  { minX: -3.5, maxX: 3.5, minZ: -112.5, maxZ: -107.5, minY: 0.0, maxY: 40.0 },

  // --- SUBTERRANEAN SERVICE NETWORK (FERNWÄRMETUNNEL) SIDEWALLS ---
  // North-South Main Heating Spine (X in [-2.0, 2.0], Z in [-80, 20], Floor Y = -3.5, Height = 2.8)
  { minX: -2.8, maxX: -1.6, minZ: -80.0, maxZ: 15.0, minY: -4.5, maxY: -0.5 },
  { minX: 1.6, maxX: 2.8, minZ: -80.0, maxZ: 15.0, minY: -4.5, maxY: -0.5 },
  // East-West Tunnel Branch to Surgical Pavilion (Z in [22.0, 26.0], X in [2.0, 75.0])
  { minX: 2.0, maxX: 75.0, minZ: 21.0, maxZ: 22.2, minY: -4.5, maxY: -0.5 },
  { minX: 2.0, maxX: 75.0, minZ: 25.8, maxZ: 27.0, minY: -4.5, maxY: -0.5 },
  // East-West Tunnel Branch to Hydrotherapy Bathhouse (Z in [22.0, 26.0], X in [-75.0, -2.0])
  { minX: -75.0, maxX: -2.0, minZ: 21.0, maxZ: 22.2, minY: -4.5, maxY: -0.5 },
  { minX: -75.0, maxX: -2.0, minZ: 25.8, maxZ: 27.0, minY: -4.5, maxY: -0.5 },
];

/**
 * Resolves floor height at given coordinate with staircase and multi-level verticality.
 */
export function falkenruhFloorHeight(x: number, z: number, currentY = 1.0): number {
  // 1. SUBTERRANEAN HEATING TUNNELS & BASEMENTS
  if (currentY < -0.8) {
    // Basement & Tunnel Network floor
    return -3.5;
  }

  // 2. BUILDING A: GRAND MAIN SANATORIUM
  if (x >= -49.5 && x <= 49.5 && z >= 10.5 && z <= 47.5) {
    // Grand Staircase Well (X in [-3.5, 3.5], Z in [26.0, 37.0])
    if (x >= -3.5 && x <= 3.5 && z >= 26.0 && z <= 37.0) {
      if (currentY >= 4.0) {
        // Upper floor landing (1.OG)
        return 5.2;
      }
      // Lower flight climbing from Z = 37.0 (Y = 1.2) to Z = 27.0 (Intermediate Landing Y = 3.2)
      if (z >= 27.0 && z <= 37.0) {
        const t = (37.0 - z) / 10.0;
        return 1.2 + t * 2.0;
      }
      // Intermediate landing
      return 3.2;
    }

    // Upper Floors selection based on current vertical position
    if (currentY >= 8.0) {
      return 9.2; // 2. Obergeschoss (3F)
    }
    if (currentY >= 4.0) {
      return 5.2; // 1. Obergeschoss (2F)
    }
    // Erdgeschoss (Ground Floor)
    return 1.2;
  }

  // 3. BUILDING B: SURGICAL PAVILION
  if (x >= 70.5 && x <= 129.5 && z >= 5.5 && z <= 44.5) {
    if (currentY >= 3.8) return 4.8;
    return 1.2;
  }

  // 4. BUILDING C: HYDROTHERAPY & BATHHOUSE
  if (x >= -129.5 && x <= -70.5 && z >= 5.5 && z <= 44.5) {
    // Sunken Hydrotherapy Pool Basin (X in [-105, -95], Z in [20, 30])
    if (x >= -105.0 && x <= -95.0 && z >= 20.0 && z <= 30.0) {
      return -0.4;
    }
    return 1.2;
  }

  // 5. BUILDING D: PATIENT PAVILION (WOMEN'S WARD)
  if (x >= -119.5 && x <= -60.5 && z >= -54.5 && z <= -15.5) {
    if (currentY >= 4.0) return 5.2;
    return 1.2;
  }

  // 6. BUILDING E: ADMINISTRATION & RECORDS
  if (x >= 60.5 && x <= 114.5 && z >= -54.5 && z <= -15.5) {
    if (currentY >= 4.0) return 5.2;
    return 1.2;
  }

  // 7. BUILDINGS F & G: KITCHEN & LAUNDRY
  if ((x >= -49.5 && x <= 9.5 && z >= -59.5 && z <= -25.5) ||
      (x >= 15.5 && x <= 54.5 && z >= -59.5 && z <= -25.5)) {
    return 1.0;
  }

  // 8. BUILDING H: POWERHOUSE (HEIZKRAFTWERK)
  if (x >= -39.5 && x <= 39.5 && z >= -114.5 && z <= -75.5) {
    if (currentY >= 3.5 && x >= 15.0) return 4.5; // Turbine gallery catwalk
    return 1.0;
  }

  // 9. OUTDOOR CAMPUS FOREST & GRAVEL AVENUES
  // Natural subtle rolling forest soil
  const bump = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.15;
  return 1.0 + bump;
}

/**
 * High-performance AABB collision solver with sliding physics
 */
export function resolveFalkenruhCollision(
  targetX: number,
  targetZ: number,
  radius = 0.35,
  currentY = 1.0
): [number, number] {
  let resolvedX = targetX;
  let resolvedZ = targetZ;

  for (const box of FALKENRUH_COLLISION_BOXES) {
    if (box.minY !== undefined && currentY < box.minY) continue;
    if (box.maxY !== undefined && currentY > box.maxY) continue;

    const closestX = Math.max(box.minX, Math.min(resolvedX, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(resolvedZ, box.maxZ));

    const distX = resolvedX - closestX;
    const distZ = resolvedZ - closestZ;
    const distSq = distX * distX + distZ * distZ;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-4) {
        const overlap = radius - dist;
        resolvedX += (distX / dist) * overlap;
        resolvedZ += (distZ / dist) * overlap;
      } else {
        // Fallback ejection along shallowest axis
        const penX = Math.min(Math.abs(resolvedX - box.minX), Math.abs(box.maxX - resolvedX));
        const penZ = Math.min(Math.abs(resolvedZ - box.minZ), Math.abs(box.maxZ - resolvedZ));
        if (penX < penZ) {
          resolvedX = resolvedX < (box.minX + box.maxX) / 2 ? box.minX - radius : box.maxX + radius;
        } else {
          resolvedZ = resolvedZ < (box.minZ + box.maxZ) / 2 ? box.minZ - radius : box.maxZ + radius;
        }
      }
    }
  }

  return [resolvedX, resolvedZ];
}
