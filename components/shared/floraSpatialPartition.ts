/** A sparse instance pool can still cover many cells; count alone is not a bound. */
export function floraInstancesOccupyOneCell(matrices: Float32Array, count: number, chunkSize: number): boolean {
  if (count < 1) return true;
  const firstX = Math.floor(matrices[12] / chunkSize);
  const firstZ = Math.floor(matrices[14] / chunkSize);
  for (let i = 1; i < count; i++) {
    if (Math.floor(matrices[i * 16 + 12] / chunkSize) !== firstX
      || Math.floor(matrices[i * 16 + 14] / chunkSize) !== firstZ) return false;
  }
  return true;
}

export interface FloraBucket {
  key: string;
  indices: number[];
  /** Index within the original fine cell, to keep the wind phase unchanged. */
  windIndices: number[];
}

/**
 * Coalesce only lightly populated neighbouring cells. Dense cells keep their
 * fine bounds; sparse cells avoid multiplying every source-model material draw.
 * Every source index occurs exactly once in the result.
 */
export function partitionFloraInstances(
  matrices: Float32Array,
  count: number,
  cellSize: number,
  sparseLimit: number,
  windCellSize = cellSize,
): FloraBucket[] {
  const fine = new Map<string, FloraBucket & { x: number; z: number }>();
  const windCounts = new Map<string, number>();
  for (let index = 0; index < count; index++) {
    const worldX = matrices[index * 16 + 12];
    const worldZ = matrices[index * 16 + 14];
    const x = Math.floor(worldX / cellSize);
    const z = Math.floor(worldZ / cellSize);
    const windKey = `${Math.floor(worldX / windCellSize)}_${Math.floor(worldZ / windCellSize)}`;
    const windIndex = windCounts.get(windKey) ?? 0;
    windCounts.set(windKey, windIndex + 1);
    const key = `${x}_${z}`;
    let cell = fine.get(key);
    if (!cell) {
      cell = { key, x, z, indices: [], windIndices: [] };
      fine.set(key, cell);
    }
    cell.windIndices.push(windIndex);
    cell.indices.push(index);
  }

  if (sparseLimit <= 0) return [...fine.values()];

  const parents = new Map<string, Array<FloraBucket & { x: number; z: number }>>();
  for (const cell of fine.values()) {
    const key = `${Math.floor(cell.x / 2)}_${Math.floor(cell.z / 2)}`;
    const siblings = parents.get(key) ?? [];
    siblings.push(cell);
    parents.set(key, siblings);
  }

  const result: FloraBucket[] = [];
  for (const [key, siblings] of parents) {
    const total = siblings.reduce((sum, cell) => sum + cell.indices.length, 0);
    if (siblings.length > 1 && total <= sparseLimit) {
      result.push({
        key: `sparse_${key}`,
        indices: siblings.flatMap((cell) => cell.indices),
        windIndices: siblings.flatMap((cell) => cell.windIndices),
      });
    } else {
      result.push(...siblings);
    }
  }
  return result;
}
