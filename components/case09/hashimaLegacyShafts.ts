/** World-space stair voids. Shared by slab construction and walkable surfaces. */
export const LEGACY_SHAFTS: Record<
  string,
  readonly (readonly [number, number, number, number])[]
> = {
  "30": [[1.7, 7.1, 115.2, 121.8]],
  "65": [
    [0.05, 3.75, -135.28, -130.72],
    [0.05, 3.75, -179.28, -174.72],
  ],
  "school-70": [[13.1, 18.5, -165.6, -160.3]],
  "18": [[-31.7, -26.7, -56.9, -52.5]],
  "17": [[-39.1, -33.7, -72.7, -68.7]],
};

export function insideLegacyShaft(
  id: string,
  x: number,
  z: number,
  floor: number,
) {
  if (floor <= 0) return false;
  const shafts =
    id === "65" && floor >= 9
      ? LEGACY_SHAFTS[id]?.slice(0, 1)
      : LEGACY_SHAFTS[id];
  return Boolean(
    shafts?.some(
      ([x0, x1, z0, z1]) =>
        x > x0 + 0.025 && x < x1 - 0.025 && z > z0 + 0.025 && z < z1 - 0.025,
    ),
  );
}
