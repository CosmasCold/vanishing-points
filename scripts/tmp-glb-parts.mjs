import { readFileSync } from "node:fs";

const path = process.argv[2];
const buf = readFileSync(path);
const jsonLength = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLength).toString("utf8"));

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const nodeMatrix = (node) => {
  const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const t = node.translation ?? [0, 0, 0];
  const r = node.rotation ?? [0, 0, 0, 1];
  const s = node.scale ?? [1, 1, 1];
  const [x, y, z, w] = r;
  const rot = [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
  ];
  const out = m.slice();
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) out[row * 4 + col] = rot[row * 3 + col] * s[col];
    out[row * 4 + 3] = t[row];
  }
  return out;
};

const multiply = (a, b) => {
  const out = new Array(16).fill(0);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
};

const transformPoint = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];

const parts = [];

const visit = (nodeIndex, parent) => {
  const node = json.nodes[nodeIndex];
  const world = multiply(parent, nodeMatrix(node));
  if (node.mesh !== undefined) {
    for (const prim of json.meshes[node.mesh].primitives) {
      const pos = prim.attributes?.POSITION;
      if (pos === undefined) continue;
      const acc = json.accessors[pos];
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < 8; i += 1) {
        const corner = [
          i & 1 ? acc.max[0] : acc.min[0],
          i & 2 ? acc.max[1] : acc.min[1],
          i & 4 ? acc.max[2] : acc.min[2],
        ];
        const p = transformPoint(world, corner);
        for (let a = 0; a < 3; a += 1) {
          min[a] = Math.min(min[a], p[a]);
          max[a] = Math.max(max[a], p[a]);
        }
      }
      const tris = prim.indices === undefined ? acc.count / 3 : json.accessors[prim.indices].count / 3;
      parts.push({ name: `${node.name ?? ""} / ${json.meshes[node.mesh].name ?? ""}`, min, max, tris });
    }
  }
  for (const child of node.children ?? []) visit(child, world);
};

for (const root of json.scenes[json.scene ?? 0].nodes ?? []) visit(root, identity);

parts.sort((a, b) => b.tris - a.tris);
console.log(`${parts.length} parts`);
for (const part of parts.slice(0, 25)) {
  const size = part.max.map((v, i) => v - part.min[i]);
  console.log(
    `${part.name.slice(0, 44).padEnd(44)} tris=${String(part.tris).padStart(6)}` +
      `  x[${part.min[0].toFixed(2)}, ${part.max[0].toFixed(2)}]` +
      `  y[${part.min[1].toFixed(2)}, ${part.max[1].toFixed(2)}]` +
      `  z[${part.min[2].toFixed(2)}, ${part.max[2].toFixed(2)}]` +
      `  size ${size.map((v) => v.toFixed(2)).join("x")}`,
  );
}
