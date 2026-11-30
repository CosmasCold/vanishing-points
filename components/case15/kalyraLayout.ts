import * as THREE from "three";

/**
 * Kalyra Spatial Master Plan & Layout Definitions
 * 
 * Case 15: The Empty Season
 * Real-world inspiration: Varosha, Famagusta, Cyprus
 * 
 * Coordinates:
 * Mediterranean Sea: Z > 115, Water level Y = -1.2
 * Sandy Beach: Z in [65, 115], Y slopes from 1.0 down to -0.8
 * Coastal Boulevard (Leoforos Poseidonos): Z in [45, 65], X in [-140, 140], Street level Y = 1.0
 * Grand Hotel Kalyra: X in [-45, 25], Z in [-10, 42], Lobby Y = 1.2, Roof Y = 28.5, Basement Y = -3.5
 * Hotel Esperia: X in [35, 85], Z in [5, 42], 10 Floors, Y = 1.0 to 32.0
 * Sandy Beach Hotel & Pool Terrace: X in [-115, -55], Z in [5, 45], 8 Floors, Drained Pool Y = 0.2
 * Marina Court Apartments: X in [95, 135], Z in [10, 38], 6 Floors
 * Residential District (Sunset Court, Villas): X in [-140, -50], Z in [-75, -5]
 * Commercial Center (Shopping Arcade, Cinema Rex, Bank): X in [-40, 55], Z in [-65, -15]
 * Civic District (Town Hall, Records Office, Clinic, Plaza): X in [55, 140], Z in [-75, 5]
 * Abandoned Construction District (Golden Sands Tower): X in [-135, -70], Z in [-135, -80]
 * Subterranean Utility Network (Storm Culvert & Vaults): Y in [-4.2, -2.5], Z in [-55, 90]
 */

export const KALYRA_SPAWN = {
  position: [-10.0, 2.65, 52.0] as [number, number, number],
  yaw: 0.0, // Looking North along Poseidonos avenue directly at Grand Hotel entrance
  pitch: 0.02,
};

export const KALYRA_LAMP_POSITION: [number, number, number] = [15.0, 1.0, 56.0];

export interface KalyraCollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export const KALYRA_COLLISION_BOXES: KalyraCollisionBox[] = [
  // --- BEACHFRONT PROMENADE & SEA WALLS ---
  // Seawall balustrade sections (leaving beach stairs gaps at X = -60, X = 0, X = 60)
  { minX: -140.0, maxX: -65.0, minZ: 64.0, maxZ: 65.5, minY: 0.0, maxY: 2.2 },
  { minX: -55.0, maxX: -5.0, minZ: 64.0, maxZ: 65.5, minY: 0.0, maxY: 2.2 },
  { minX: 5.0, maxX: 55.0, minZ: 64.0, maxZ: 65.5, minY: 0.0, maxY: 2.2 },
  { minX: 65.0, maxX: 140.0, minZ: 64.0, maxZ: 65.5, minY: 0.0, maxY: 2.2 },

  // --- GRAND HOTEL KALYRA (Flagship explorable) ---
  // North exterior wall
  { minX: -45.0, maxX: 25.0, minZ: -10.5, maxZ: -9.5, minY: 0.0, maxY: 35.0 },
  // West exterior wall
  { minX: -45.5, maxX: -44.5, minZ: -10.0, maxZ: 40.0, minY: 0.0, maxY: 35.0 },
  // East exterior wall
  { minX: 24.5, maxX: 25.5, minZ: -10.0, maxZ: 40.0, minY: 0.0, maxY: 35.0 },
  // South exterior wall with grand entrance opening between X = -17.0 and X = -3.0
  { minX: -45.0, maxX: -17.0, minZ: 39.5, maxZ: 40.5, minY: 0.0, maxY: 35.0 },
  { minX: -3.0, maxX: 25.0, minZ: 39.5, maxZ: 40.5, minY: 0.0, maxY: 35.0 },
  // Interior lobby division walls (Reception desk back wall)
  { minX: -18.0, maxX: -4.0, minZ: 14.5, maxZ: 15.5, minY: 1.0, maxY: 5.2 },
  // Elevator core exterior walls (opening for twin elevator doors at Z = 16)
  { minX: 8.0, maxX: 15.0, minZ: 17.5, maxZ: 24.5, minY: -4.0, maxY: 32.0 },
  // Northwest Stairwell tower core exterior walls (leaving door opening at X = -32, Z in [13, 15])
  { minX: -38.5, maxX: -37.5, minZ: 9.5, maxZ: 18.5, minY: -4.0, maxY: 32.0 },
  { minX: -38.0, maxX: -32.0, minZ: 9.5, maxZ: 10.5, minY: -4.0, maxY: 32.0 },
  { minX: -38.0, maxX: -32.0, minZ: 17.5, maxZ: 18.5, minY: -4.0, maxY: 32.0 },
  { minX: -32.5, maxX: -31.5, minZ: 9.5, maxZ: 13.0, minY: -4.0, maxY: 32.0 },
  { minX: -32.5, maxX: -31.5, minZ: 15.0, maxZ: 18.5, minY: -4.0, maxY: 32.0 },
  // Restaurant / Cocktail lounge divider
  { minX: -34.0, maxX: -20.0, minZ: 25.0, maxZ: 26.0, minY: 1.0, maxY: 5.2 },
  // Suite 204 Balcony Guardrail (Y = 8.5 to 10.0, Z = 42.2)
  { minX: -28.0, maxX: -8.0, minZ: 42.0, maxZ: 42.6, minY: 8.0, maxY: 10.2 },
  { minX: -28.5, maxX: -27.5, minZ: 39.5, maxZ: 42.5, minY: 8.0, maxY: 10.2 },
  { minX: -8.5, maxX: -7.5, minZ: 39.5, maxZ: 42.5, minY: 8.0, maxY: 10.2 },
  // Rooftop Observation Terrace Perimeter Safety Parapet (Y = 28.5 to 30.5)
  { minX: -44.5, maxX: 24.5, minZ: 38.5, maxZ: 39.5, minY: 28.0, maxY: 31.0 },
  { minX: -44.5, maxX: 24.5, minZ: -9.5, maxZ: -8.5, minY: 28.0, maxY: 31.0 },
  { minX: -44.5, maxX: -43.5, minZ: -9.0, maxZ: 39.0, minY: 28.0, maxY: 31.0 },
  { minX: 23.5, maxX: 24.5, minZ: -9.0, maxZ: 39.0, minY: 28.0, maxY: 31.0 },

  // --- HOTEL ESPERIA (Modernist 10-story high-rise) ---
  { minX: 35.0, maxX: 85.0, minZ: 5.0, maxZ: 6.0, minY: 0.0, maxY: 34.0 }, // North
  { minX: 35.0, maxX: 85.0, minZ: 39.0, maxZ: 40.0, minY: 0.0, maxY: 34.0 }, // South
  { minX: 34.0, maxX: 35.0, minZ: 5.0, maxZ: 40.0, minY: 0.0, maxY: 34.0 }, // West
  { minX: 85.0, maxX: 86.0, minZ: 5.0, maxZ: 40.0, minY: 0.0, maxY: 34.0 }, // East

  // --- SANDY BEACH HOTEL & POOL ---
  { minX: -115.0, maxX: -55.0, minZ: 5.0, maxZ: 6.0, minY: 0.0, maxY: 28.0 },
  { minX: -115.0, maxX: -55.0, minZ: 41.0, maxZ: 42.0, minY: 0.0, maxY: 28.0 },
  { minX: -115.5, maxX: -114.5, minZ: 5.0, maxZ: 42.0, minY: 0.0, maxY: 28.0 },
  { minX: -55.5, maxX: -54.5, minZ: 5.0, maxZ: 42.0, minY: 0.0, maxY: 28.0 },
  // Drained pool edges (avoid falling off edge unless stepping down stairs)
  { minX: -101.0, maxX: -74.0, minZ: 47.0, maxZ: 48.0, minY: 0.0, maxY: 1.2 },

  // --- MARINA COURT APARTMENTS ---
  { minX: 95.0, maxX: 135.0, minZ: 10.0, maxZ: 38.0, minY: 0.0, maxY: 22.0 },

  // --- RESIDENTIAL DISTRICT ---
  // Sunset Court Apartment Building (doorway at X = -85, Z = -15)
  { minX: -105.0, maxX: -88.0, minZ: -16.0, maxZ: -15.0, minY: 0.0, maxY: 16.0 },
  { minX: -82.0, maxX: -65.0, minZ: -16.0, maxZ: -15.0, minY: 0.0, maxY: 16.0 },
  { minX: -105.0, maxX: -65.0, minZ: -45.5, maxZ: -44.5, minY: 0.0, maxY: 16.0 },
  { minX: -105.5, maxX: -104.5, minZ: -45.0, maxZ: -15.0, minY: 0.0, maxY: 16.0 },
  { minX: -65.5, maxX: -64.5, minZ: -45.0, maxZ: -15.0, minY: 0.0, maxY: 16.0 },
  // Villa Jasmine
  { minX: -135.0, maxX: -110.0, minZ: -40.0, maxZ: -15.0, minY: 0.0, maxY: 8.5 },
  // Villa Levanda
  { minX: -135.0, maxX: -105.0, minZ: -75.0, maxZ: -50.0, minY: 0.0, maxY: 8.5 },

  // --- COMMERCIAL CENTER ---
  // Eleftherias Shopping Arcade (Central passage open at Z = -45 to -15, X in [-4, 4])
  { minX: -20.0, maxX: -4.0, minZ: -45.0, maxZ: -44.0, minY: 0.0, maxY: 8.5 },
  { minX: 4.0, maxX: 20.0, minZ: -45.0, maxZ: -44.0, minY: 0.0, maxY: 8.5 },
  { minX: -20.0, maxX: -4.0, minZ: -16.0, maxZ: -15.0, minY: 0.0, maxY: 8.5 },
  { minX: 4.0, maxX: 20.0, minZ: -16.0, maxZ: -15.0, minY: 0.0, maxY: 8.5 },
  { minX: -20.5, maxX: -19.5, minZ: -45.0, maxZ: -15.0, minY: 0.0, maxY: 8.5 },
  { minX: 19.5, maxX: 20.5, minZ: -45.0, maxZ: -15.0, minY: 0.0, maxY: 8.5 },
  // Cinema Rex (Entrance at X = 38, Z = -20)
  { minX: 22.0, maxX: 35.0, minZ: -21.0, maxZ: -20.0, minY: 0.0, maxY: 12.0 },
  { minX: 42.0, maxX: 55.0, minZ: -21.0, maxZ: -20.0, minY: 0.0, maxY: 12.0 },
  { minX: 22.0, maxX: 55.0, minZ: -50.5, maxZ: -49.5, minY: 0.0, maxY: 12.0 },
  { minX: 21.5, maxX: 22.5, minZ: -50.0, maxZ: -20.0, minY: 0.0, maxY: 12.0 },
  { minX: 54.5, maxX: 55.5, minZ: -50.0, maxZ: -20.0, minY: 0.0, maxY: 12.0 },
  // Bank of Kalyra
  { minX: -42.0, maxX: -22.0, minZ: -65.0, maxZ: -45.0, minY: 0.0, maxY: 10.0 },

  // --- CIVIC DISTRICT ---
  // Municipal Administrative Building & Town Hall (Entrance at X = 87, Z = -20)
  { minX: 65.0, maxX: 84.0, minZ: -21.0, maxZ: -20.0, minY: 0.0, maxY: 14.0 },
  { minX: 91.0, maxX: 110.0, minZ: -21.0, maxZ: -20.0, minY: 0.0, maxY: 14.0 },
  { minX: 65.0, maxX: 110.0, minZ: -55.5, maxZ: -54.5, minY: 0.0, maxY: 14.0 },
  { minX: 64.5, maxX: 65.5, minZ: -55.0, maxZ: -20.0, minY: 0.0, maxY: 14.0 },
  { minX: 109.5, maxX: 110.5, minZ: -55.0, maxZ: -20.0, minY: 0.0, maxY: 14.0 },
  // Municipal Health Clinic
  { minX: 115.0, maxX: 140.0, minZ: -50.0, maxZ: -20.0, minY: 0.0, maxY: 7.0 },
  // Central Plaza dry fountain center
  { minX: 84.0, maxX: 91.0, minZ: -9.0, maxZ: -2.0, minY: 0.0, maxY: 2.5 },

  // --- CONSTRUCTION DISTRICT (Golden Sands II) ---
  // Concrete perimeter columns (sample blocking points)
  { minX: -132.0, maxX: -128.0, minZ: -132.0, maxZ: -128.0, minY: 0.0, maxY: 38.0 },
  { minX: -74.0, maxX: -70.0, minZ: -84.0, maxZ: -80.0, minY: 0.0, maxY: 38.0 },
  { minX: -132.0, maxX: -128.0, minZ: -84.0, maxZ: -80.0, minY: 0.0, maxY: 38.0 },
  { minX: -74.0, maxX: -70.0, minZ: -132.0, maxZ: -128.0, minY: 0.0, maxY: 38.0 },
  // Contractor site office shack
  { minX: -85.0, maxX: -75.0, minZ: -78.0, maxZ: -72.0, minY: 0.0, maxY: 4.0 },
];

/**
 * Calculates current walkable floor height at (x, z) given current investigator elevation y.
 */
export function kalyraFloorHeight(x: number, z: number, currentEyeY?: number): number {
  const currentY = currentEyeY !== undefined ? currentEyeY - 1.62 : 1.0;

  // 1. Subterranean Utility Culvert (Tunnel Z: [-55, 90], X: [-15, 95])
  if (currentY < -1.5) {
    // Grand Hotel Basement
    if (x >= -44 && x <= 24 && z >= -9 && z <= 39) {
      return -3.5;
    }
    // Underground Drainage Culvert & Vaults
    if (
      (z >= -55 && z <= 90 && Math.abs(x - 5.0) <= 3.5) ||
      (x >= 65 && x <= 110 && z >= -55 && z <= -20 && currentY <= -2.0)
    ) {
      return -3.8;
    }
  }

  // 2. Grand Hotel Kalyra Multi-Level Floors (X: [-44, 24], Z: [-9, 42.5])
  if (x >= -44 && x <= 24 && z >= -9 && z <= 42.5) {
    // 2a. Porte-Cochere & Front Entrance Transition Ramp (Z in [39.0, 44.0], X in [-16, -4])
    if (x >= -16 && x <= -4 && z >= 39.0 && z <= 44.0 && currentY < 2.5) {
      const t = (44.0 - z) / 5.0;
      return 1.0 + THREE.MathUtils.clamp(t, 0, 1) * 0.2; // 1.0 at street -> 1.2 at lobby
    }

    // 2b. Monumental Grand Lobby Marble Staircase (X in [-18.0, -2.0], Z in [7.5, 26.0])
    // Lower central flight: X in [-14.0, -6.0], Z in [18.0, 26.0] (climbing Y = 1.2 -> 3.1)
    if (x >= -14.0 && x <= -6.0 && z >= 18.0 && z <= 26.0 && currentY >= 0.8 && currentY <= 4.2) {
      const t = (26.0 - z) / 8.0;
      return 1.2 + THREE.MathUtils.clamp(t, 0, 1) * 1.9; // 1.2 -> 3.1
    }
    // Intermediate landing: X in [-18.0, -2.0], Z in [13.0, 18.0] (resting at Y = 3.1)
    if (x >= -18.0 && x <= -2.0 && z >= 13.0 && z <= 18.0 && currentY >= 2.2 && currentY <= 4.5) {
      return 3.1;
    }
    // Twin upper flights: Z in [7.5, 13.0] (climbing Y = 3.1 -> 5.0)
    // West upper flight: X in [-17.5, -10.5]
    if (x >= -17.5 && x <= -10.5 && z >= 7.5 && z <= 13.0 && currentY >= 2.6 && currentY <= 6.2) {
      const t = (13.0 - z) / 5.5;
      return 3.1 + THREE.MathUtils.clamp(t, 0, 1) * 1.9; // 3.1 -> 5.0
    }
    // East upper flight: X in [-9.5, -2.5]
    if (x >= -9.5 && x <= -2.5 && z >= 7.5 && z <= 13.0 && currentY >= 2.6 && currentY <= 6.2) {
      const t = (13.0 - z) / 5.5;
      return 3.1 + THREE.MathUtils.clamp(t, 0, 1) * 1.9; // 3.1 -> 5.0
    }
    // Mezzanine Gallery Walkway & Admin overlook: Z in [-9.0, 8.0] at Y = 5.0
    if (x >= -44.0 && x <= 24.0 && z >= -9.0 && z <= 8.0 && currentY >= 4.0 && currentY < 7.5) {
      return 5.0;
    }

    // 2c. Continuous Northwest Stairwell Tower (X in [-38.0, -32.0], Z in [10.0, 18.0])
    // Connects Basement (Y = -3.5) through all floors up to Rooftop (Y = 28.5)
    if (x >= -38.0 && x <= -32.0 && z >= 10.0 && z <= 18.0) {
      const levels = [-3.5, 1.2, 5.0, 8.5, 11.8, 15.1, 18.4, 21.7, 25.0, 28.5];
      let baseLvl = -3.5;
      for (let i = 0; i < levels.length; i++) {
        if (currentY >= levels[i] - 0.8) {
          baseLvl = levels[i];
        }
      }
      const nextIdx = Math.min(levels.length - 1, levels.indexOf(baseLvl) + 1);
      const nextLvl = levels[nextIdx];
      const deltaH = nextLvl - baseLvl;
      if (deltaH <= 0.01) return baseLvl;

      const isEast = x > -35.0; // Climbing South (Z: 11.5 -> 16.5)
      if (isEast) {
        const prog = THREE.MathUtils.clamp((z - 11.5) / 5.0, 0, 1);
        return baseLvl + prog * (deltaH * 0.5);
      } else {
        const prog = THREE.MathUtils.clamp((16.5 - z) / 5.0, 0, 1);
        return baseLvl + (deltaH * 0.5) + prog * (deltaH * 0.5);
      }
    }

    // 2d. Suite 204 Private Oceanview Balcony (X in [-28, -8], Z in [39.0, 42.5])
    if (x >= -28 && x <= -8 && z >= 39.0 && z <= 42.5 && currentY > 6.7 && currentY < 10.5) {
      return 8.5;
    }

    // 2e. Discrete Floor Levels
    if (currentY > 26.5) return 28.5; // Rooftop observation terrace
    if (currentY > 23.2) return 25.0; // 7F Penthouse level
    if (currentY > 19.9) return 21.7; // 6F Guest Suites
    if (currentY > 16.6) return 18.4; // 5F Guest Suites
    if (currentY > 13.3) return 15.1; // 4F Guest Suites
    if (currentY > 10.0) return 11.8; // 3F Guest Suites
    if (currentY > 6.7) return 8.5;   // 2F Guest Suites & Suite 204
    if (currentY > 3.8) return 5.0;   // Mezzanine Gallery & Admin overlook
    if (currentY > -1.0) return 1.2;  // Ground Grand Reception Lobby
    return -3.5;                      // Basement Service Level & Vault
  }

  // 3. Sunset Court Multi-Level Floors (X: [-104, -66], Z: [-44, -16])
  if (x >= -104 && x <= -66 && z >= -44 && z <= -16) {
    if (currentY > 8.5) return 10.6; // Rooftop terrace
    if (currentY > 5.5) return 7.4;  // 3F (Apartment 3B)
    if (currentY > 2.5) return 4.2;  // 2F
    return 1.0;                      // Ground floor
  }

  // 4. Cinema Rex Auditorium slope (X: [23, 54], Z: [-49, -21])
  if (x >= 23 && x <= 54 && z >= -49 && z <= -21) {
    // Auditorium slopes down towards screen at Z = -45
    const t = THREE.MathUtils.clamp((z - (-45)) / 24, 0, 1);
    return 0.4 + t * 0.8;
  }

  // 5. Town Hall (X: [66, 109], Z: [-54, -21])
  if (x >= 66 && x <= 109 && z >= -54 && z <= -21) {
    if (currentY > 3.0) return 5.0; // 2F Municipal Archive
    return 1.2;                     // Ground Portico & Records Office
  }

  // 6. Sandy Beach Hotel Drained Pool Basin (X: [-100, -75], Z: [32, 48])
  if (x >= -100 && x <= -75 && z >= 32 && z <= 48 && currentY < 0.8) {
    return 0.2; // Drained pool floor
  }

  // 7. Coastal Promenade & Beach Slope (Z > 45)
  if (z >= 45 && z <= 65) {
    return 1.0; // Seafront promenade
  }
  if (z > 65) {
    // Sloping sandy beach down to Mediterranean surf
    const beachDist = THREE.MathUtils.clamp((z - 65) / 50, 0, 1);
    return 1.0 - beachDist * 1.8; // slopes from 1.0 down to -0.8
  }

  // 8. General City Datum (Boulevards, Streets, Plazas)
  return 1.0;
}

/**
 * Resolves horizontal collision against all building envelopes, walls, and obstacles.
 */
export function resolveKalyraCollision(
  targetPos: THREE.Vector3,
  radius = 0.38,
  feetY?: number,
): void {
  const fy = feetY !== undefined ? feetY : targetPos.y - 1.62;

  for (const box of KALYRA_COLLISION_BOXES) {
    if (box.minY !== undefined && fy + 1.6 < box.minY) continue;
    if (box.maxY !== undefined && fy > box.maxY) continue;

    const nearX = Math.max(box.minX, Math.min(targetPos.x, box.maxX));
    const nearZ = Math.max(box.minZ, Math.min(targetPos.z, box.maxZ));

    const dx = targetPos.x - nearX;
    const dz = targetPos.z - nearZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = radius - dist;
        targetPos.x += (dx / dist) * overlap;
        targetPos.z += (dz / dist) * overlap;
      } else {
        // Center collision push out along shortest axis
        const pushX = Math.min(Math.abs(targetPos.x - box.minX), Math.abs(targetPos.x - box.maxX));
        const pushZ = Math.min(Math.abs(targetPos.z - box.minZ), Math.abs(targetPos.z - box.maxZ));
        if (pushX < pushZ) {
          targetPos.x = targetPos.x < (box.minX + box.maxX) / 2 ? box.minX - radius : box.maxX + radius;
        } else {
          targetPos.z = targetPos.z < (box.minZ + box.maxZ) / 2 ? box.minZ - radius : box.maxZ + radius;
        }
      }
    }
  }

  // Prevent walking beyond perimeter boundaries
  targetPos.x = THREE.MathUtils.clamp(targetPos.x, -145.0, 145.0);
  targetPos.z = THREE.MathUtils.clamp(targetPos.z, -145.0, 135.0);
}
