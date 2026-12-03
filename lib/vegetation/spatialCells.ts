/** Stable world-space cells for vegetation instance batches. */
export function vegetationCell(x: number, z: number, size: number): readonly [number, number] {
  return [Math.floor(x / size), Math.floor(z / size)];
}

/** Retains placement order and references; batching must not alter authored distribution. */
export function groupVegetationCells<T extends { x: number; z: number }>(placements: readonly T[], size: number): Map<string, T[]> {
  const cells = new Map<string, T[]>();
  for (const placement of placements) {
    const [x, z] = vegetationCell(placement.x, placement.z, size);
    const key = `${x}_${z}`;
    let cell = cells.get(key);
    if (!cell) { cell = []; cells.set(key, cell); }
    cell.push(placement);
  }
  return cells;
}
