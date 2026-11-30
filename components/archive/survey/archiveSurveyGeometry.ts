import type { ArchiveSurveyGraphNode, ArchiveSurveyPoint, ArchiveSurveyZone } from "@/lib/archive/archiveSurveyLayout";

export function polygonPoints(points: readonly ArchiveSurveyPoint[]): string {
  return points.map(([x, z]) => `${x},${z}`).join(" ");
}

export function layoutBounds(zones: readonly ArchiveSurveyZone[]) {
  const points = zones.flatMap((zone) => zone.polygon);
  if (!points.length) return { minX: -10, maxX: 10, minZ: -10, maxZ: 10, width: 20, height: 20 };
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, width: Math.max(1, maxX - minX), height: Math.max(1, maxZ - minZ) };
}

export function routeSegments(nodeIds: readonly string[], floorId: string, nodes: readonly ArchiveSurveyGraphNode[]): string[] {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const segments: string[] = [];
  let current: string[] = [];
  for (const id of nodeIds) {
    const node = nodeById.get(id);
    if (!node || node.floorId !== floorId) {
      if (current.length > 1) segments.push(current.join(" "));
      current = [];
      continue;
    }
    current.push(`${node.position[0]},${node.position[1]}`);
  }
  if (current.length > 1) segments.push(current.join(" "));
  return segments;
}
