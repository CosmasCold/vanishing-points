/** Preserve every instance while grouping centers into cullable XZ cells. */
export function partitionVoronInstances<T>(
  items: readonly T[],
  position: (item: T) => readonly [number, number, number],
  cellSize = 48,
): { key: string; items: T[] }[] {
  if (!(cellSize > 0)) throw new RangeError("cellSize must be positive");
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const p = position(item);
    const key = `${Math.floor(p[0] / cellSize)}:${Math.floor(p[2] / cellSize)}`;
    const cell = cells.get(key);
    if (cell) cell.push(item);
    else cells.set(key, [item]);
  }
  return Array.from(cells, ([key, entries]) => ({ key, items: entries }));
}
