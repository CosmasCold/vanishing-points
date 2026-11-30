import * as THREE from "three";

/** Separate the existing enclosing globe from a fixture exported as one mesh.
 * Connectivity is welded for classification only. All original triangles,
 * winding, vertices, UVs and normals survive; only material groups are added.
 */
export function splitEnclosingFixtureShell(source: THREE.BufferGeometry, toFixture: THREE.Matrix4, emitter: THREE.Vector3) {
  const position = source.getAttribute("position");
  const welded = new Map<string, number>();
  const parents: number[] = [];
  const vertexIds: number[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const key = `${Math.round(point.x * 1e6)},${Math.round(point.y * 1e6)},${Math.round(point.z * 1e6)}`;
    let id = welded.get(key);
    if (id === undefined) { id = parents.length; parents.push(id); welded.set(key, id); }
    vertexIds.push(id);
  }
  const root = (id: number): number => {
    while (parents[id] !== id) { parents[id] = parents[parents[id]]; id = parents[id]; }
    return id;
  };
  const index = source.index;
  const count = index?.count ?? position.count;
  const at = (i: number) => index ? index.getX(i) : i;
  for (let i = 0; i < count; i += 3) {
    const parent = root(vertexIds[at(i)]);
    parents[root(vertexIds[at(i + 1)])] = parent;
    parents[root(vertexIds[at(i + 2)])] = parent;
  }
  const bounds = new Map<number, THREE.Box3>();
  for (let i = 0; i < position.count; i++) {
    const id = root(vertexIds[i]);
    if (!bounds.has(id)) bounds.set(id, new THREE.Box3());
    bounds.get(id)!.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(toFixture));
  }
  let shell: number | undefined;
  let area = 0;
  const size = new THREE.Vector3();
  for (const [id, box] of bounds) {
    if (!box.containsPoint(emitter)) continue;
    box.getSize(size);
    // The shade encloses the central bulb/stem: prefer the outer shell's
    // cross-section, rather than a narrow internal socket containing the point.
    if (size.x * size.z > area) { area = size.x * size.z; shell = id; }
  }
  if (shell === undefined) throw new Error("Ceiling fixture has no enclosing globe at its measured emitter");
  const frame: number[] = [], globe: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const target = root(vertexIds[at(i)]) === shell ? globe : frame;
    target.push(at(i), at(i + 1), at(i + 2));
  }
  const geometry = source.clone();
  geometry.setIndex([...frame, ...globe]);
  geometry.clearGroups();
  geometry.addGroup(0, frame.length, 0);
  geometry.addGroup(frame.length, globe.length, 1);
  return geometry;
}
