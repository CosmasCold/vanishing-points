import fs from "node:fs";
const buf = fs.readFileSync("reality_scan_3d_male_character.glb");
const j = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString("utf8").replace(/\0+$/, ""));
const binStart = 20 + buf.readUInt32LE(12) + 8;
const comp = { 5126: [Float32Array, 4], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5121: [Uint8Array, 1], 5122: [Int16Array, 2] };
function acc(i) { const a = j.accessors[i], bv = j.bufferViews[a.bufferView]; const [T, sz] = comp[a.componentType]; const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type]; const off = binStart + (bv.byteOffset || 0) + (a.byteOffset || 0); const out = new T(a.count * n); const stride = bv.byteStride || n * sz; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = off + k * stride + c * sz; out[k * n + c] = T === Float32Array ? buf.readFloatLE(o) : T === Uint16Array ? buf.readUInt16LE(o) : T === Uint32Array ? buf.readUInt32LE(o) : T === Uint8Array ? buf[o] : buf.readInt16LE(o); } return out; }
function mul(A, B) { const O = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) O[c * 4 + r] += A[q * 4 + r] * B[c * 4 + q]; return O; }
function trs(n) { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1]; const [x, y, z, w] = q; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; }
function inv(M) { // column-major 4x4 general inverse
  const a = M;
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
  let det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if(!det) return null; det=1/det;
  return [(a11*b11-a12*b10+a13*b09)*det,(a02*b10-a01*b11-a03*b09)*det,(a31*b05-a32*b04+a33*b03)*det,(a22*b04-a21*b05-a23*b03)*det,
  (a12*b08-a10*b11-a13*b07)*det,(a00*b11-a02*b08+a03*b07)*det,(a32*b02-a30*b05-a33*b01)*det,(a20*b05-a22*b02+a23*b01)*det,
  (a10*b10-a11*b08+a13*b06)*det,(a01*b08-a00*b10-a03*b06)*det,(a30*b04-a31*b02+a33*b00)*det,(a21*b02-a20*b04-a23*b00)*det,
  (a11*b07-a10*b09-a12*b06)*det,(a00*b09-a01*b07+a02*b06)*det,(a31*b01-a30*b03-a32*b00)*det,(a20*b03-a21*b01+a22*b00)*det];
}
const parent = {}; j.nodes.forEach((n, i) => (n.children || []).forEach(c => parent[c] = i));
function world(i) { const chain = []; let k = i; while (k != null) { chain.unshift(k); k = parent[k]; } let M = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; for (const q of chain) M = mul(M, trs(j.nodes[q])); return M; }
const ibm = acc(j.skins[0].inverseBindMatrices);
for (const nm of ["CC_Base_Hip_02", "CC_Base_Head_038", "CC_Base_L_Hand_055", "CC_Base_L_Foot_06"]) {
  const i = j.nodes.findIndex(n => n.name === nm); const si = j.skins[0].joints.indexOf(i);
  const W = world(i); const bind = inv(Array.from(ibm.slice(si * 16, si * 16 + 16)));
  console.log(nm, "nodeWorldT", [W[12],W[13],W[14]].map(v=>+v.toFixed(3)), "ibmInvT", bind ? [bind[12],bind[13],bind[14]].map(v=>+v.toFixed(3)) : null);
  const diff = W.map((v,k)=>+(v-bind[k]).toFixed(3)); console.log("  diff", diff.slice(0,12));
}
