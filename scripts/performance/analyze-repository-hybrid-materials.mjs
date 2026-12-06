import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const directory = resolve(process.argv[2] ?? 'artifacts/captures/archive-repository-hybrid/connected-v2');
const bytes = readFileSync(join(directory, 'source.glb')), length = bytes.readUInt32LE(12);
const json = JSON.parse(bytes.toString('utf8', 20, 20 + length)), binary = bytes.subarray(28 + length), proofs = new Map();
async function opaqueTexture(texture) {
  if (!texture) return true;
  const imageIndex = json.textures[texture.index].source;
  if (!proofs.has(imageIndex)) {
    const image = json.images[imageIndex], view = json.bufferViews[image.bufferView], start = view.byteOffset ?? 0;
    const encoded = binary.subarray(start, start + view.byteLength), stats = await sharp(encoded).stats();
    proofs.set(imageIndex, { imageIndex, encodedSha256: createHash('sha256').update(encoded).digest('hex'), alphaAlwaysOne: stats.isOpaque });
  }
  return proofs.get(imageIndex).alphaAlwaysOne;
}
const materials = [];
for (const [index, material] of json.materials.entries()) {
  const opaqueBlend = material.alphaMode === 'BLEND' && (material.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1) === 1 && await opaqueTexture(material.pbrMetallicRoughness?.baseColorTexture);
  const specular = material.extensions?.KHR_materials_specular?.specularTexture;
  const constantSpecularIntensityMap = Boolean(specular && await opaqueTexture(specular));
  if (opaqueBlend || constantSpecularIntensityMap) materials.push({ index, name: material.name, opaqueBlend, constantSpecularIntensityMap });
}
const report = { sourceSha256: createHash('sha256').update(bytes).digest('hex'), materials, textureProofs: [...proofs.values()] };
writeFileSync(join(directory, 'material-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ opaqueBlend: materials.filter(item => item.opaqueBlend).length, constantSpecularIntensityMaps: materials.filter(item => item.constantSpecularIntensityMap).length, materials }));
