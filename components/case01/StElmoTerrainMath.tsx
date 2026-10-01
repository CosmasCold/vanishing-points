"use client";

/** Shared deterministic terrain height function used by both rendering and player movement. */
function THREE_SMOOTHSTEP(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function stElmoTerrainHeight(x: number, z: number): number {
  // Broad side hills. The center remains comparatively open for the future station clearing.
  const leftHill = 7.5 * Math.exp(
    -(((x + 82) ** 2) / (2 * 28 ** 2) + ((z + 52) ** 2) / (2 * 34 ** 2)),
  );
  const rightHill = 7.0 * Math.exp(
    -(((x - 84) ** 2) / (2 * 29 ** 2) + ((z + 50) ** 2) / (2 * 33 ** 2)),
  );
  const leftRearHill = 5.2 * Math.exp(
    -(((x + 126) ** 2) / (2 * 30 ** 2) + ((z + 94) ** 2) / (2 * 36 ** 2)),
  );
  const rightRearHill = 5.0 * Math.exp(
    -(((x - 128) ** 2) / (2 * 31 ** 2) + ((z + 92) ** 2) / (2 * 35 ** 2)),
  );

  // Smaller ridges make the ground irregular without turning it into a mountain range.
  const leftRidge = 2.2 * Math.exp(
    -(((x + 55) ** 2) / (2 * 18 ** 2) + ((z + 102) ** 2) / (2 * 27 ** 2)),
  );
  const rightRidge = 2.4 * Math.exp(
    -(((x - 58) ** 2) / (2 * 19 ** 2) + ((z + 106) ** 2) / (2 * 28 ** 2)),
  );

  // Low-frequency rolling terrain, deliberately subtle compared with the hills.
  const rolling =
    0.42 * Math.sin(x * 0.075 + z * 0.031) +
    0.30 * Math.cos(x * 0.041 - z * 0.068) +
    0.16 * Math.sin(x * 0.17 - z * 0.11);

  // Keep the future building clearing and arrival corridor relatively level.
  const clearingMask = 1 - 0.82 * Math.exp(
    -((x * x) / (2 * 25 ** 2) + ((z + 1) ** 2) / (2 * 34 ** 2)),
  );
  const arrivalMask = 1 - 0.60 * Math.exp(
    -((x * x) / (2 * 11 ** 2) + ((z + 43) ** 2) / (2 * 17 ** 2)),
  );

  // The central bluff top stays level so the existing cliff remains clean and readable.
  const centralCliffFade = THREE_SMOOTHSTEP((16 - z) / 8);

  const shaped =
    (leftHill + rightHill + leftRearHill + rightRearHill + leftRidge + rightRidge) *
    clearingMask *
    arrivalMask +
    rolling * 0.72;

  // Visual-only world-edge rises.
  const westEdge = THREE_SMOOTHSTEP(Math.max(0, (-150 - x) / 38));
  const eastEdge = THREE_SMOOTHSTEP(Math.max(0, (x - 150) / 38));
  const southEdge = THREE_SMOOTHSTEP(Math.max(0, (-108 - z) / 48));

  const perimeterRise =
    westEdge * 3.8 +
    eastEdge * 4.0 +
    southEdge * 3.2;

  const base = shaped * centralCliffFade + perimeterRise * (1 - centralCliffFade);

  // Lateral mask: kicks in for |x| > 42, full by |x| = 80 (concentrated on East and West hills)
  const absX = Math.abs(x);
  const lateralWeight = THREE_SMOOTHSTEP((absX - 42) / 38);

  // Broad coastal shoulder transition:
  // - Inland hill crest (z <= -25): zero deformation, 100% original elevation preserved
  // - Middle hillside (z: -20 to 0): begins gradually curving downward
  // - Lower hillside (z: 0 to 15): bends progressively toward the coastal shelf
  // - Coastal connection (z: 15 to 20): smoothly meets the coastal terrain with zero vertical wall
  const coastalT = Math.max(0, Math.min(1, (z - (-25)) / 45));
  const shoulderRoll = coastalT * coastalT * (3 - 2 * coastalT);

  // Boundary curtain rise:
  // Full strength on the south (z < -100) to conceal the world edge.
  // On the east and west flanks, fades smoothly with the shoulder roll approaching the ocean.
  const southDistance = Math.max(0, -138 - z);
  const eastWestDistance = Math.max(0, absX - 62);
  const coastalCurtainFade = 1.0 - lateralWeight * shoulderRoll;
  const edgeDistance = Math.max(eastWestDistance * coastalCurtainFade, southDistance);
  const curtainRise = Math.min(10.5, edgeDistance * 0.30);

  const currentHeight = base + curtainRise;

  // Downward deformation toward coastal connection
  const deformation = currentHeight * shoulderRoll * lateralWeight;
  return currentHeight - deformation;
}
