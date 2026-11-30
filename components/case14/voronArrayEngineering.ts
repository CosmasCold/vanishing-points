import type { ArraySpec } from "./voronLayout";

export type Point = readonly [number, number, number];
export type MemberRole = "leg" | "ring" | "brace" | "truss" | "arm" | "mount" | "rail";
export interface StructuralNode { id: string; p: Point; parent: string; foundation?: boolean }
export interface StructuralMember { id: string; a: string; b: string; role: MemberRole; width: number; parent: string }
export interface LinePart { id: string; a: Point; b: Point; radius: number; parent: string }
export interface BoxPart { id: string; p: Point; size: Point; parent: string }
export interface CagePair { id: string; mount: string; feed: Point; left: Point; right: Point }
export interface ArrayEngineering {
  specId: string;
  nodes: Map<string, StructuralNode>;
  members: StructuralMember[];
  foundations: BoxPart[];
  plates: BoxPart[];
  gussets: BoxPart[];
  platforms: BoxPart[];
  conductors: LinePart[];
  reflectors: LinePart[];
  feeds: LinePart[];
  insulators: BoxPart[];
  bolts: LinePart[];
  cages: CagePair[];
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const keyY = (v: number) => v.toFixed(2);

/** All antenna geometry is authored from one reusable mast-span bay. */
export function buildArrayEngineering(spec: ArraySpec): ArrayEngineering {
  const out: ArrayEngineering = { specId: spec.id, nodes: new Map(), members: [], foundations: [],
    plates: [], gussets: [], platforms: [], conductors: [], reflectors: [], feeds: [],
    insulators: [], bolts: [], cages: [] };
  const node = (id: string, p: Point, parent: string, foundation = false) => {
    if (out.nodes.has(id)) throw new Error(`Duplicate radar node ${id}`);
    out.nodes.set(id, { id, p, parent, foundation });
    return id;
  };
  const member = (a: string, b: string, role: MemberRole, width: number, parent: string) => {
    if (a === b) throw new Error(`Zero-length radar member ${a}`);
    out.members.push({ id: `${parent}:${role}:${out.members.length}`, a, b, role, width, parent });
  };
  const line = (target: LinePart[], id: string, a: Point, b: Point, radius: number, parent: string) =>
    target.push({ id, a, b, radius, parent });
  const box = (target: BoxPart[], id: string, p: Point, size: Point, parent: string) =>
    target.push({ id, p, size, parent });

  const rows: number[] = [];
  for (let y = spec.rowSpacing; y < spec.height - 5; y += spec.rowSpacing) rows.push(y);
  const levels = [...new Set([.9, spec.height, ...rows.flatMap(y => [y - .65, y, y + .65]),
    ...Array.from({ length: Math.ceil(spec.height / 8) - 1 }, (_, i) => (i + 1) * 8)])]
    .filter(y => y > 0 && y <= spec.height).sort((a, b) => a - b);
  const half = (y: number) => mix(spec.id === "array-low" ? 3.9 : 3.25,
    spec.id === "array-low" ? 1.7 : 1.45, y / spec.height);
  const cornerId = (mast: number, sx: number, sz: number, y: number) =>
    `${spec.id}:mast${mast}:${sx}:${sz}:${keyY(y)}`;
  const frontId = (mast: number, y: number) => `${spec.id}:mast${mast}:front:${keyY(y)}`;
  const face = (mast: number, sx: number, sz: number, y: number): Point =>
    [spec.mastXs[mast] + sx * half(y), y, spec.z + sz * half(y)];

  for (let mast = 0; mast < spec.mastXs.length; mast++) {
    const mx = spec.mastXs[mast], parent = `${spec.id}:mast${mast}`;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const foot: Point = [mx + sx * half(.9), .9, spec.z + sz * half(.9)];
      box(out.foundations, `${parent}:footing:${sx}:${sz}`, [foot[0], .38, foot[2]],
        [2.15, .76, 2.15], parent);
      box(out.plates, `${parent}:baseplate:${sx}:${sz}`, [foot[0], .83, foot[2]],
        [1.15, .15, 1.15], parent);
      for (const ox of [-.41, .41]) for (const oz of [-.41, .41])
        line(out.bolts, `${parent}:bolt:${sx}:${sz}:${ox}:${oz}`,
          [foot[0] + ox, .83, foot[2] + oz], [foot[0] + ox, 1.17, foot[2] + oz], .055, parent);
      for (const y of levels) node(cornerId(mast, sx, sz, y), face(mast, sx, sz, y), parent, y === .9);
      for (let i = 1; i < levels.length; i++)
        member(cornerId(mast, sx, sz, levels[i - 1]), cornerId(mast, sx, sz, levels[i]),
          "leg", spec.id === "array-low" ? .47 : .39, parent);
    }
    for (const y of levels) {
      node(frontId(mast, y), [mx, y, spec.z + half(y)], parent);
      member(cornerId(mast, -1, 1, y), frontId(mast, y), "ring", .26, parent);
      member(frontId(mast, y), cornerId(mast, 1, 1, y), "ring", .26, parent);
      member(cornerId(mast, -1, -1, y), cornerId(mast, 1, -1, y), "ring", .26, parent);
      for (const sx of [-1, 1])
        member(cornerId(mast, sx, -1, y), cornerId(mast, sx, 1, y), "ring", .24, parent);
      if (y === .9 || rows.some(row => Math.abs(row - y) < .01) || y === spec.height) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1])
          box(out.gussets, `${parent}:gusset:${sx}:${sz}:${keyY(y)}`,
            face(mast, sx, sz, y), [.68, .68, .12], parent);
      }
    }
    for (let i = 1; i < levels.length; i++) {
      const lo = levels[i - 1], hi = levels[i];
      if (hi - lo < .35) continue;
      for (const sz of [-1, 1]) {
        member(cornerId(mast, -1, sz, lo), cornerId(mast, 1, sz, hi), "brace", .17, parent);
        member(cornerId(mast, 1, sz, lo), cornerId(mast, -1, sz, hi), "brace", .17, parent);
      }
      for (const sx of [-1, 1]) {
        member(cornerId(mast, sx, -1, lo), cornerId(mast, sx, 1, hi), "brace", .16, parent);
        member(cornerId(mast, sx, 1, lo), cornerId(mast, sx, -1, hi), "brace", .16, parent);
      }
    }
    // A ladder terminates at the supported 12 m service landing; upper sections
    // are inspection hardware and are not player collision surfaces.
    const landingY = rows[0];
    const landingZ = spec.z + half(landingY) + .7;
    box(out.platforms, `${parent}:landing`, [mx, landingY + .08, landingZ],
      [2.55, .16, 2.05], parent);
    for (const sx of [-1, 1])
      member(cornerId(mast, sx, 1, landingY - .65), frontId(mast, landingY),
        "brace", .16, parent);
    for (let y = 1.35; y < landingY; y += .36)
      line(out.bolts, `${parent}:ladder-rung:${keyY(y)}`,
        [mx - .4, y, spec.z + half(y) + .42],
        [mx + .4, y, spec.z + half(y) + .42], .043, parent);
    for (const sx of [-1, 1])
      line(out.bolts, `${parent}:ladder-rail:${sx}`,
        [mx + sx * .4, .9, spec.z + half(.9) + .42],
        [mx + sx * .4, landingY, landingZ], .065, parent);
  }

  // The same bay generator is repeated between each pair of existing masts.
  for (const y of rows) {
    const zf = spec.z + half(y);
    for (let span = 0; span < spec.mastXs.length - 1; span++) {
      const a = spec.mastXs[span], b = spec.mastXs[span + 1];
      const panels = Math.max(2, Math.round((b - a) / spec.bayWidth));
      const width = (b - a) / panels;
      const parent = `${spec.id}:bay${span}:row${keyY(y)}`;
      const ids: { low: string; high: string; mid: string }[] = [];
      for (let i = 0; i <= panels; i++) {
        const x = a + width * i;
        const endpoint = i === 0 ? span : i === panels ? span + 1 : -1;
        const low = endpoint >= 0 ? frontId(endpoint, y - .65) :
          node(`${parent}:p${i}:low`, [x, y - .65, zf], parent);
        const high = endpoint >= 0 ? frontId(endpoint, y + .65) :
          node(`${parent}:p${i}:high`, [x, y + .65, zf], parent);
        const mid = endpoint >= 0 ? frontId(endpoint, y) :
          node(`${parent}:p${i}:mid`, [x, y, zf], parent);
        ids.push({ low, high, mid });
        member(low, high, "truss", .18, parent);
        if (i > 0) {
          member(ids[i - 1].low, low, "truss", .27, parent);
          member(ids[i - 1].high, high, "truss", .27, parent);
          member(ids[i - 1].low, high, "brace", .14, parent);
          member(ids[i - 1].high, low, "brace", .14, parent);
        }
      }
      for (let i = 0; i < panels; i++) {
        const x = a + width * (i + .5);
        const mount = node(`${parent}:mount${i}`, [x, y, spec.z + spec.standoff - .52], parent);
        const root = node(`${parent}:root${i}`, [x, y, zf], parent);
        member(ids[i].mid, root, "truss", .16, parent);
        member(root, ids[i + 1].mid, "truss", .16, parent);
        member(root, mount, "arm", .22, parent);
        member(ids[i].low, mount, "arm", .14, parent);
        member(ids[i + 1].low, mount, "arm", .14, parent);
        box(out.insulators, `${parent}:isolation${i}`, [x, y, spec.z + spec.standoff - .22],
          [.36, .36, .55], parent);
        const feed: Point = [x, y, spec.z + spec.standoff + .11];
        const halfCage = Math.min(width * .43, spec.id === "array-low" ? 2.55 : 1.8);
        const gap = .21;
        const left: Point = [x - gap, y, feed[2]];
        const right: Point = [x + gap, y, feed[2]];
        out.cages.push({ id: `${parent}:cage${i}`, mount, feed, left, right });
        const radius = spec.id === "array-low" ? .52 : .39;
        for (const side of [-1, 1]) {
          const fromX = x + side * gap, toX = x + side * halfCage;
          const ringXs = [fromX, mix(fromX, toX, .52), toX];
          for (let ring = 0; ring < ringXs.length; ring++) {
            for (let k = 0; k < 8; k++) {
              const angle0 = 2 * Math.PI * k / 8, angle1 = 2 * Math.PI * (k + 1) / 8;
              line(out.conductors, `${parent}:cage${i}:${side}:ring${ring}:${k}`,
                [ringXs[ring], y + radius * Math.sin(angle0), feed[2] + radius * Math.cos(angle0)],
                [ringXs[ring], y + radius * Math.sin(angle1), feed[2] + radius * Math.cos(angle1)],
                .027, parent);
            }
          }
          for (let k = 0; k < 8; k++) {
            const angle = 2 * Math.PI * k / 8;
            line(out.conductors, `${parent}:cage${i}:${side}:long${k}`,
              [fromX, y + radius * Math.sin(angle), feed[2] + radius * Math.cos(angle)],
              [toX, y + radius * Math.sin(angle), feed[2] + radius * Math.cos(angle)],
              .025, parent);
          }
          line(out.feeds, `${parent}:feed${i}:${side}`, feed,
            [fromX, y, feed[2]], .046, parent);
        }
        // Separate center feed and insulated vertical descent to a supported trough.
        line(out.feeds, `${parent}:feed-drop${i}`, feed,
          [x, 1.15, feed[2]], .038, parent);
        line(out.feeds, `${parent}:feed-branch${i}`,
          [x, 1.15, feed[2]], [x, 1.15, spec.z + spec.standoff + 1.4], .038, parent);
      }
    }
  }

  const screenZ = spec.z + 1.4;
  const bottom = 4.6, top = spec.height - 3.4;
  for (const y of [bottom, top]) {
    line(out.reflectors, `${spec.id}:screen:rail${y}`,
      [spec.x0, y, screenZ], [spec.x1, y, screenZ], .11, spec.id);
    for (let mast = 0; mast < spec.mastXs.length; mast++) {
      const mx = spec.mastXs[mast], nearby = levels.reduce((best, v) =>
        Math.abs(v - y) < Math.abs(best - y) ? v : best);
      const screenNode = node(`${spec.id}:screen:mount${mast}:${y}`,
        [mx, y, screenZ], spec.id);
      member(frontId(mast, nearby), screenNode, "mount", .19, spec.id);
    }
  }
  const wireCount = Math.ceil((spec.x1 - spec.x0) / (spec.id === "array-low" ? .87 : .72));
  for (let i = 0; i <= wireCount; i++) {
    const x = mix(spec.x0, spec.x1, i / wireCount);
    line(out.reflectors, `${spec.id}:screen:wire${i}`,
      [x, bottom, screenZ], [x, top, screenZ], .013, spec.id);
  }
  const trayZ = spec.z + spec.standoff + 1.4;
  box(out.platforms, `${spec.id}:feed-trough`, [(spec.x0 + spec.x1) / 2, .75, trayZ],
    [spec.x1 - spec.x0 + 1.5, .28, .72], spec.id);
  for (let x = spec.x0; x <= spec.x1; x += 7)
    box(out.plates, `${spec.id}:trough-post:${x}`, [x, .43, trayZ], [.15, .86, .15], spec.id);
  line(out.feeds, `${spec.id}:main-feeder`, [spec.x0, 1.15, trayZ],
    [spec.x1, 1.15, trayZ], .09, spec.id);
  const exitX = spec.id === "array-low" ? 2 : spec.x0;
  const exitZ = spec.id === "array-low" ? -134.86 : -129;
  line(out.feeds, `${spec.id}:exit`, [exitX, 1.15, trayZ],
    [exitX, 1.15, exitZ], .095, spec.id);
  if (spec.id === "array-high") {
    // The high-band line descends into a sealed pedestal. Its 106 m cross-site
    // run is buried, with access covers, rather than suspended through C-1.
    box(out.platforms, `${spec.id}:termination-pedestal`, [exitX, .64, exitZ], [1.15, 1.28, 1.05], spec.id);
    line(out.feeds, `${spec.id}:pedestal-drop`, [exitX, 1.15, exitZ],
      [exitX, .3, exitZ], .065, spec.id);
    for (const z of [-140, -135, -130])
      box(out.plates, `${spec.id}:exit-support:${z}`, [exitX, .61, z], [.12, 1.22, .12], spec.id);
  }
  return out;
}

export function validateArrayEngineering(model: ArrayEngineering): string[] {
  const issues: string[] = [];
  const connected = new Set<string>();
  const adjacency = new Map<string, string[]>();
  for (const id of model.nodes.keys()) adjacency.set(id, []);
  for (const m of model.members) {
    const a = model.nodes.get(m.a), b = model.nodes.get(m.b);
    if (!a || !b) { issues.push(`${m.id}: missing attachment node`); continue; }
    if (dist(a.p, b.p) < .02) issues.push(`${m.id}: degenerate member`);
    adjacency.get(a.id)!.push(b.id); adjacency.get(b.id)!.push(a.id);
  }
  const queue = [...model.nodes.values()].filter(n => n.foundation).map(n => n.id);
  for (const id of queue) connected.add(id);
  for (let i = 0; i < queue.length; i++)
    for (const id of adjacency.get(queue[i]) ?? []) if (!connected.has(id)) {
      connected.add(id); queue.push(id);
    }
  for (const n of model.nodes.values()) if (!connected.has(n.id))
    issues.push(`${n.id}: no load path to foundation`);
  for (const cage of model.cages) {
    if (!model.nodes.has(cage.mount)) issues.push(`${cage.id}: missing antenna mount`);
    if (!model.insulators.some(i => i.id === cage.id.replace(":cage", ":isolation"))) {
      // Cage IDs and isolation IDs share bay and element index, but not RF continuity.
      const prefix = cage.id.slice(0, cage.id.lastIndexOf(":cage"));
      const index = cage.id.slice(cage.id.lastIndexOf("cage") + 4);
      if (!model.insulators.some(i => i.id === `${prefix}:isolation${index}`))
        issues.push(`${cage.id}: missing insulated mount`);
    }
    if (!model.feeds.some(f => f.id.startsWith(`${cage.id.replace(":cage", ":feed")}`)))
      issues.push(`${cage.id}: missing center feed`);
  }
  if (!model.foundations.length)
    issues.push(`${model.specId}: no foundations`);
  return issues;
}
