/**
 * Sector visibility for the Vallencourt main house.
 *
 * Room-, wing- and floor-based gating: the shell always draws (it is three merged meshes), the
 * grounds only when above the water table, and each interior floor draws while the player is on
 * it, one floor above/below, or anywhere inside the central void stack where the stair hall,
 * entrance hall, banquet hall, library and winter garden look through several storeys at once.
 */

import { LEVELS, rectContains } from "./vallencourtPlan.ts";

export type SectorVisibility = {
  grounds: boolean;
  exteriorShell: boolean;
  groundInteriors: boolean;
  f2Interiors: boolean;
  f3Interiors: boolean;
  f4Interiors: boolean;
  atticAndTower: boolean;
  b1Interiors: boolean;
  b2Interiors: boolean;
};

const HOUSE_FOOTPRINT: [number, number, number, number] = [-58.2, -26, 58.2, 27];
const VOID_STACKS: [number, number, number, number][] = [
  [-13.6, -18, -2, 22], // grand stair tower + its well
  [24, 0, 36.8, 22], // banquet hall
  [-57.2, 0, -41, 22], // two-storey library
  [10, 6, 24, 22], // winter garden
];

export function computeVallencourtVisibility(x: number, feetY: number, z: number): SectorVisibility {
  const inside = rectContains(HOUSE_FOOTPRINT, x, z);
  const inVoidStack = VOID_STACKS.some((r) => rectContains(r, x, z));
  const nearHouse = Math.abs(x) < 100 && z > -80 && z < 100;

  const within = (level: "ground" | "f2" | "f3" | "f4" | "attic" | "b1" | "b2", span: number) =>
    Math.abs(feetY - LEVELS[level].floorY) < span;

  return {
    grounds: feetY > -2.5 || !inside,
    exteriorShell: true,
    groundInteriors: inside && (within("ground", 9) || inVoidStack),
    f2Interiors: inside && (within("f2", 7) || (inVoidStack && feetY > 1.0)),
    f3Interiors: inside && (within("f3", 7) || (inVoidStack && feetY > 4.0)),
    f4Interiors: inside && (within("f4", 7) || (inVoidStack && feetY > 9.0)),
    atticAndTower: inside && (within("attic", 8) || (inVoidStack && feetY > 13.0)),
    b1Interiors: feetY < 0.4 && nearHouse,
    b2Interiors: feetY < -2.5 && nearHouse,
  };
}
