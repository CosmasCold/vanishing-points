import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function parseGlbSummary(filePath) {
  const buf = fs.readFileSync(filePath);
  const magic = buf.toString("ascii", 0, 4);
  if (magic !== "glTF") return null;
  const jsonLen = buf.readUInt32LE(12);
  const jsonText = buf.toString("utf8", 20, 20 + jsonLen);
  const gltf = JSON.parse(jsonText);

  let triangles = 0;
  let primitives = 0;
  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      primitives++;
      if (prim.indices !== undefined && gltf.accessors?.[prim.indices]) {
        triangles += Math.floor(gltf.accessors[prim.indices].count / 3);
      } else if (prim.attributes?.POSITION !== undefined && gltf.accessors?.[prim.attributes.POSITION]) {
        triangles += Math.floor(gltf.accessors[prim.attributes.POSITION].count / 3);
      }
    }
  }

  const images = (gltf.images || []).map((img, i) => ({
    name: img.name || `embedded-${i}`,
    mimeType: img.mimeType || "unknown",
    byteLength: img.bufferView !== undefined ? gltf.bufferViews?.[img.bufferView]?.byteLength ?? 0 : 0,
  }));

  return {
    meshCount: (gltf.meshes || []).length,
    primitiveCount: primitives,
    triangles,
    materialCount: (gltf.materials || []).length,
    textureCount: (gltf.textures || []).length,
    images,
  };
}

function getImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png" && buf.length >= 24) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), format: "PNG" };
  }
  if ((ext === ".jpg" || ext === ".jpeg") && buf.length >= 4) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      const len = buf.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5), format: "JPEG" };
      }
      offset += 2 + len;
    }
  }
  if (ext === ".webp" && buf.length >= 30) {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h, format: "WebP" };
    }
    if (chunk === "VP8 ") {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, format: "WebP" };
    }
    if (chunk === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, format: "WebP" };
    }
  }
  return { width: 0, height: 0, format: ext.replace(".", "").toUpperCase() };
}

function scanTextures(dir, sector, owner) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...scanTextures(full, sector, owner));
    } else if (/\.(jpg|jpeg|png|webp)$/i.test(entry.name)) {
      const stat = fs.statSync(full);
      const dims = getImageDimensions(full);
      const decodedBytes = dims.width && dims.height ? Math.round(dims.width * dims.height * 4 * 1.33) : 0;
      out.push({
        path: "/" + path.relative(path.join(ROOT, "public"), full).replace(/\\/g, "/"),
        type: "texture",
        fileBytes: stat.size,
        dimensions: dims.width ? `${dims.width}x${dims.height}` : "unknown",
        format: dims.format,
        estimatedDecodedMB: +(decodedBytes / (1024 * 1024)).toFixed(2),
        sector,
        owner,
      });
    }
  }
  return out;
}

const VORON_GLBS = [
  "objects/case03/realistic_hd_norway_spruce_343.glb",
  "objects/case03/lod/spruce_norway_medium.glb",
  "objects/case03/lod/spruce_norway_far.glb",
  "objects/case03/realistic_hd_black_spruce_238.glb",
  "objects/case03/lod/spruce_black_medium.glb",
  "objects/case03/lod/spruce_black_far.glb",
  "objects/case03/lod/tree_small_02_clean.glb",
  "objects/case03/lod/tree_small_02_medium.glb",
  "objects/case03/lod/tree_small_02_far.glb",
  "objects/case03/bush-01.glb",
  "objects/case03/lod/bush_medium.glb",
  "objects/case03/lod/bush_far.glb",
  "objects/case03/fur_grass.glb",
  "objects/case03/lod/fur_grass_medium.glb",
  "objects/case03/lod/fur_grass_far.glb",
];

const glbs = VORON_GLBS.map((rel) => {
  const full = path.join(ROOT, "public", rel);
  const stat = fs.statSync(full);
  const summary = parseGlbSummary(full);
  return {
    path: "/" + rel,
    type: "glb",
    fileBytes: stat.size,
    fileMB: +(stat.size / (1024 * 1024)).toFixed(2),
    ...summary,
    sector: "outer-forest",
    owner: "FloraInstancedSystem (shared with Case 03)",
  };
});

const textures = [
  ...scanTextures(path.join(ROOT, "public/textures/voron/asphalt-02"), "roads-global", "VoronTerrain"),
  ...scanTextures(path.join(ROOT, "public/textures/voron/forest-floor-bl"), "outer-forest", "VoronTerrain"),
  ...scanTextures(path.join(ROOT, "public/textures/voron/metal"), "radar-array-a / radar-array-b", "voronMaterials"),
];

const report = {
  generatedAt: new Date().toISOString(),
  glbCount: glbs.length,
  textureCount: textures.length,
  totalGlbDiskMB: +glbs.reduce((a, b) => a + b.fileMB, 0).toFixed(2),
  totalTextureDiskMB: +(textures.reduce((a, b) => a + b.fileBytes, 0) / (1024 * 1024)).toFixed(2),
  totalEstimatedTextureGpuMB: +textures.reduce((a, b) => a + b.estimatedDecodedMB, 0).toFixed(2),
  glbs,
  textures,
};

fs.mkdirSync(path.join(ROOT, "docs/environments/case14"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs/environments/case14/asset-inventory.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  glbCount: report.glbCount,
  textureCount: report.textureCount,
  totalGlbDiskMB: report.totalGlbDiskMB,
  totalTextureDiskMB: report.totalTextureDiskMB,
  totalEstimatedTextureGpuMB: report.totalEstimatedTextureGpuMB,
}, null, 2));
