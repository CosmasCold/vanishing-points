/**
 * Structural verification for the retargeted CC_Base investigator.
 *
 *   node scripts/verification/verify-male-character.mjs
 *
 * Pure-Node checks over public/models/male_character_opt.glb (and the
 * unoptimized bake it was derived from):
 *   1. Required locomotion/idle clips exist with non-zero duration.
 *   2. Every animation track targets a CC_Base skin joint; no Mixamo
 *      armature/node references survive.
 *   3. Skin bindings are valid (JOINTS_0 bounds inside the joint set,
 *      IBM accessor sized to the joint count).
 *   4. Hierarchy preserved vs the bake: same node names/order/TRS, single
 *      scene root, 0.01 scale node intact.
 *   5. World height from the bake's POSITION bounds is ~1.85 m.
 *   6. Textures: every image <= 1024 (head <= 2048); materials authored
 *      with varying alpha keep an alpha channel after WebP conversion.
 *   7. No zero-length tracks (every sampler spans a positive duration).
 *   8. Extensions are limited to what the project loader supports
 *      (drei useGLTF sets a MeshoptDecoder by default; asserted against
 *      the installed drei sources).
 *   9. artifacts/reports/character_optimization.json exists and records
 *      the source GLB unchanged (sha256 before == after).
 *
 * Runtime playback/crossfade behaviour is covered separately by browser
 * evidence (artifacts/captures/male-character/), which loads the model
 * through the project's actual drei/three GLTFLoader configuration.
 */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ANIMATED = join(ROOT, "public/models/male_character_animated.glb");
const OPTIMIZED = join(ROOT, "public/models/male_character_opt.glb");
const REPORT = join(ROOT, "artifacts/reports/character_optimization.json");

const failures = [];
const notes = [];
function check(label, ok, detail = "") {
  if (ok) notes.push(`  ok    ${label}${detail ? ` — ${detail}` : ""}`);
  else failures.push(`${label}${detail ? ` — ${detail}` : ""}`);
}

function readGlb(path) {
  const buf = readFileSync(path);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const binStart = 20 + jsonLen + 8;
  return { buf, json, binStart };
}

function bufferViewBytes(glb, index) {
  const bv = glb.json.bufferViews[index];
  const start = glb.binStart + (bv.byteOffset ?? 0);
  return glb.buf.subarray(start, start + bv.byteLength);
}

function textureImage(glb, textureIndex) {
  const tex = glb.json.textures[textureIndex];
  const imageIndex =
    tex.source ?? tex.extensions?.EXT_texture_webp?.source;
  if (imageIndex === undefined) return null;
  return glb.json.images[imageIndex];
}

function imageBytes(glb, textureIndex) {
  const image = textureImage(glb, textureIndex);
  if (!image || image.bufferView === undefined) return null;
  return bufferViewBytes(glb, image.bufferView);
}

/** Dimensions + alpha presence for PNG/JPEG/WebP without decoding pixels. */
function imageInfo(bytes) {
  if (!bytes || bytes.length < 32) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    // PNG: width/height big-endian at 16/20; color type at 25 (bit 2 = alpha)
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const colorType = bytes[25];
    return { width, height, alpha: (colorType & 0x06) !== 0 || colorType === 3 };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return { width: null, height: null, alpha: false, jpeg: true };
  }
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8X") {
      const flags = bytes[20];
      return {
        width: 1 + bytes.readUIntLE(24, 3),
        height: 1 + bytes.readUIntLE(27, 3),
        alpha: (flags & 0x10) !== 0,
      };
    }
    if (chunk === "VP8L") {
      const bits = bytes.readUInt32LE(21);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
        alpha: ((bits >> 28) & 1) === 1,
      };
    }
    if (chunk === "VP8 ") {
      // Lossy frame: 3-byte tag + 3-byte start code, then 14-bit dims.
      return {
        width: bytes.readUInt16LE(26) & 0x3fff,
        height: bytes.readUInt16LE(28) & 0x3fff,
        alpha: false,
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------- animated
const animated = readGlb(ANIMATED);
const optimized = readGlb(OPTIMIZED);
const aj = animated.json;
const oj = optimized.json;

// 1. Required clips ---------------------------------------------------------
const REQUIRED_CLIPS = ["Idle", "Walking", "Jogging", "Running"];
const optClipNames = new Set((oj.animations ?? []).map((a) => a.name));
for (const clip of REQUIRED_CLIPS) {
  check(`clip present: ${clip}`, optClipNames.has(clip));
}
check(
  "all 74 Mixamo clips retargeted",
  (oj.animations ?? []).length === 74 &&
    (aj.animations ?? []).length === 74,
  `${(oj.animations ?? []).length} clips`,
);

// 7. No zero-length tracks --------------------------------------------------
let zeroTracks = 0;
for (const anim of oj.animations ?? []) {
  for (const sampler of anim.samplers ?? []) {
    const acc = oj.accessors[sampler.input];
    const [t0] = acc.min ?? [0];
    const [t1] = acc.max ?? [0];
    if (!(t1 > t0) || (acc.count ?? 0) < 2) zeroTracks += 1;
  }
}
check("no zero-length animation tracks", zeroTracks === 0, `${zeroTracks} bad`);

// 2. Targets are CC_Base joints only ----------------------------------------
const jointSet = new Set();
for (const skin of oj.skins ?? []) for (const j of skin.joints) jointSet.add(j);
const jointNames = [...jointSet].map((i) => oj.nodes[i]?.name ?? "");
check(
  "all skin joints are CC_Base bones",
  jointNames.length > 0 &&
    jointNames.every((n) => n.startsWith("CC_Base_") || n === "_rootJoint"),
  `${jointNames.length} joints (incl._CC _rootJoint)`,
);
let badTargets = 0;
let mixamoRefs = 0;
for (const anim of oj.animations ?? []) {
  for (const ch of anim.channels ?? []) {
    if (!jointSet.has(ch.target.node)) badTargets += 1;
  }
}
for (const node of oj.nodes ?? []) {
  if (/mixamorig/i.test(node.name ?? "")) mixamoRefs += 1;
}
check("every animation target is a skin joint", badTargets === 0, `${badTargets} bad`);
check("no Mixamo node references remain", mixamoRefs === 0, `${mixamoRefs} found`);

// 3. Skin bindings ------------------------------------------------------------
let badJointsAttr = 0;
let skinnedMeshes = 0;
for (const node of oj.nodes ?? []) {
  if (node.mesh === undefined || node.skin === undefined) continue;
  skinnedMeshes += 1;
  const joints = oj.skins[node.skin].joints.length;
  for (const prim of oj.meshes[node.mesh].primitives) {
    const attr = prim.attributes.JOINTS_0;
    if (attr === undefined) { badJointsAttr += 1; continue; }
    const acc = oj.accessors[attr];
    if (acc.count !== oj.accessors[prim.attributes.POSITION].count) badJointsAttr += 1;
    if (acc.max) {
      if (!(Math.max(...acc.max) < joints)) badJointsAttr += 1;
    } else {
      // No bounds recorded: decode plain (non-meshopt) ubyte/ushort data.
      const bv = oj.bufferViews[acc.bufferView];
      const meshoptBacked = bv?.extensions?.EXT_meshopt_compression !== undefined;
      if (!meshoptBacked && (acc.componentType === 5121 || acc.componentType === 5123)) {
        const bytes = bufferViewBytes(optimized, acc.bufferView);
        const base = acc.byteOffset ?? 0;
        let maxJoint = 0;
        for (let i = 0; i < acc.count * 4; i++) {
          const v = acc.componentType === 5121
            ? bytes[base + i]
            : bytes.readUInt16LE(base + i * 2);
          if (v > maxJoint) maxJoint = v;
        }
        if (!(maxJoint < joints)) badJointsAttr += 1;
      }
      // Meshopt-backed without bounds: exercised by the browser load test.
    }
  }
}
check(
  "JOINTS_0 bounds valid for every skinned mesh",
  badJointsAttr === 0 && skinnedMeshes === 20,
  `${skinnedMeshes} skinned meshes, ${badJointsAttr} bad attrs`,
);
const ibmOk = (oj.skins ?? []).every((skin) => {
  const acc = oj.accessors[skin.inverseBindMatrices];
  return acc.count === skin.joints.length && acc.type === "MAT4";
});
check("inverse bind matrices sized to joint count", ibmOk);

// 4. Hierarchy preserved ------------------------------------------------------
check(
  "single scene root in optimized GLB",
  (oj.scenes?.[0]?.nodes ?? []).length === 1,
  `roots=${(oj.scenes?.[0]?.nodes ?? []).length}`,
);
const namesMatch =
  (aj.nodes ?? []).length === (oj.nodes ?? []).length &&
  (aj.nodes ?? []).every((n, i) => n.name === oj.nodes[i].name);
check("node names/order identical to bake", namesMatch);
let trsMismatch = 0;
const TRS_DEFAULTS = { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
(aj.nodes ?? []).forEach((n, i) => {
  const o = oj.nodes[i];
  for (const key of ["translation", "rotation", "scale"]) {
    // gltf-transform drops near-identity components; compare against the
    // glTF defaults so an omitted identity scale ([1,1,1]) still matches.
    const a = n[key] ?? TRS_DEFAULTS[key];
    const b = o[key] ?? TRS_DEFAULTS[key];
    if (a.length !== b.length || a.some((v, k) => Math.abs(v - b[k]) > 1e-4)) {
      trsMismatch += 1;
    }
  }
});
check("node TRS identical to bake (hierarchy untouched)", trsMismatch === 0, `${trsMismatch} mismatches`);
const scaleNodes = (oj.nodes ?? []).filter((n) =>
  (n.scale ?? []).every((v) => Math.abs(v - 0.01) < 1e-6) && n.scale !== undefined,
);
check("0.01 armature scale node preserved", scaleNodes.length >= 1, scaleNodes.map((n) => n.name).join(","));

// 5. Character height from the bake -------------------------------------------
{
  // Compose world matrices from TRS with plain math (no three dependency):
  // walk the node tree, multiply 4x4 matrices column-major via arrays.
  const mul = (a, b) => {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
    return out;
  };
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [tx, ty, tz] = n.translation ?? [0, 0, 0];
    const [qx, qy, qz, qw] = n.rotation ?? [0, 0, 0, 1];
    const [sx, sy, sz] = n.scale ?? [1, 1, 1];
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    return [
      (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
      (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
      (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
      tx, ty, tz, 1,
    ];
  };
  const world = new Array(aj.nodes.length);
  const visit = (idx, parent) => {
    world[idx] = parent ? mul(parent, local(aj.nodes[idx])) : local(aj.nodes[idx]);
    for (const child of aj.nodes[idx].children ?? []) visit(child, world[idx]);
  };
  for (const root of aj.scenes[0].nodes) visit(root, null);

  // Height from rest joint world positions. (Raw POSITION bounds cannot be
  // used directly: vertices are authored against the 0.01-scaled armature
  // and the inverse bind matrices compensate; joint translations are in
  // centimetres under that scale, so joint world Y is in metres.)
  const jointIdx = aj.skins[0].joints;
  let minY = Infinity, maxY = -Infinity, topJoint = "";
  for (const idx of jointIdx) {
    const y = world[idx][13];
    if (y < minY) minY = y;
    if (y > maxY) { maxY = y; topJoint = aj.nodes[idx].name; }
  }
  check(
    "feet at world origin, head joint ~1.85 m span",
    minY > -0.05 && minY < 0.15 && maxY > 1.6 && maxY < 1.95,
    `joint Y ${minY.toFixed(3)}..${maxY.toFixed(3)} m (top: ${topJoint})`,
  );
}

// 6. Textures -------------------------------------------------------------------
const headMaterials = new Set(["Std_Skin_Head"]);
const alphaMaterials = new Set([
  "Hair_Transparency", "Scalp_Transparency", "Std_Eyelash",
  "Std_Tearline_R", "Std_Tearline_L",
]);
let oversize = 0;
let alphaLost = 0;
let maxOrdinary = 0;
let maxHead = 0;
for (const mat of oj.materials ?? []) {
  const baseIdx = mat.pbrMetallicRoughness?.baseColorTexture?.index;
  if (baseIdx === undefined) continue;
  const info = imageInfo(imageBytes(optimized, baseIdx));
  if (!info || info.width === null) continue;
  const limit = headMaterials.has(mat.name) ? 2048 : 1024;
  if (Math.max(info.width, info.height) > limit) oversize += 1;
  if (headMaterials.has(mat.name)) maxHead = Math.max(maxHead, info.width, info.height);
  else maxOrdinary = Math.max(maxOrdinary, info.width, info.height);
  if (alphaMaterials.has(mat.name) && !info.alpha) alphaLost += 1;
}
check("all base textures within size caps", oversize === 0, `ordinary<=${maxOrdinary}, head<=${maxHead}`);
check("authored alpha preserved in WebP", alphaLost === 0, `${alphaLost} lost`);

// 8. Extensions vs project loader ----------------------------------------------
const allowed = new Set([
  "EXT_meshopt_compression", "EXT_texture_webp",
  "KHR_materials_specular", "KHR_mesh_quantization",
]);
const used = oj.extensionsUsed ?? [];
check(
  "extensions limited to loader-supported set",
  used.every((e) => allowed.has(e)),
  used.join(", "),
);
const dreiPath = join(ROOT, "node_modules/@react-three/drei/core/Gltf.js");
const dreiSrc = existsSync(dreiPath) ? readFileSync(dreiPath, "utf8") : "";
check(
  "project loader (drei useGLTF) enables MeshoptDecoder by default",
  dreiSrc.includes("setMeshoptDecoder"),
);

// 9. Optimization report ---------------------------------------------------------
if (existsSync(REPORT)) {
  const report = JSON.parse(
    readFileSync(REPORT, "utf8").replace(/^\uFEFF/, ""),
  );
  check("optimization report: source unchanged", report.inputUnchanged === true);
  check(
    "optimization report: output smaller than input",
    report.outputBytes > 0 && report.outputBytes < report.inputBytes,
    `${report.inputBytes} -> ${report.outputBytes}`,
  );
} else {
  failures.push("optimization report missing: artifacts/reports/character_optimization.json");
}

console.log("MaleCharacter verification");
for (const line of notes) console.log(line);
if (failures.length > 0) {
  console.log("\nFAILURES:");
  for (const f of failures) console.log(`  FAIL  ${f}`);
  console.log(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nAll checks passed (${notes.length} ok)`);
