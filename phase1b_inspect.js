// Phase 1B: Verify actual GLB assets, materials, UV layouts, and visibility
// Inspection-only - no modifications

const fs = require('fs');
const path = require('path');

// Read the GLB file header to understand its structure
const glbPath = 'public/objects/investigator/investigator-surveyor.glb';
const glbBuffer = fs.readFileSync(glbPath);

console.log('=== GLB File Header ===');
console.log('File size:', glbBuffer.length, 'bytes');

// GLB header: magic (4 bytes), version (4 bytes), length (4 bytes)
const magic = glbBuffer.slice(0, 4).toString();
const version = glbBuffer.readUInt32LE(4);
const length = glbBuffer.readUInt32LE(8);

console.log('Magic:', magic);
console.log('Version:', version);
console.log('Length:', length, '(should equal file size - 8 or file size)');

// Parse glTF JSON section
const jsonStart = 12;
const jsonText = glbBuffer.slice(jsonStart, jsonStart + length - 8).toString();
const gltf = JSON.parse(jsonText);

console.log('\n=== glTF Root ===');
console.log('Scenes:', gltf.scene !== undefined ? 'present' : 'none');
console.log('Nodes:', gltf.nodes ? gltf.nodes.length : 0);
console.log('Meshes:', gltf.meshes ? gltf.meshes.length : 0);
console.log('Materials:', gltf.materials ? gltf.materials.length : 0);
console.log('Textures:', gltf.textures ? gltf.textures.length : 0);
console.log('Images:', gltf.images ? gltf.images.length : 0);

// List all images
if (gltf.images) {
  console.log('\n=== Textures/Images ===');
  gltf.images.forEach((img, i) => {
    console.log(`Image ${i}:`);
    console.log('  uri:', img.uri || 'none (embedded)');
    console.log('  bufferView:', img.bufferView !== undefined ? img.bufferView : 'none');
    console.log('  mimeType:', img.mimeType || 'unknown');
    if (img.width && img.height) {
      console.log('  dimensions:', img.width, 'x', img.height);
    }
    if (img.component === 2) console.log('  type: GREY8 (normal map likely)');
    else if (img.component === 4) console.log('  type: RGBA');
    else console.log('  type: component', img.component);
  });
}

// List all materials
if (gltf.materials) {
  console.log('\n=== Materials ===');
  gltf.materials.forEach((mat, i) => {
    console.log(`Material ${i}: ${mat.name || 'unnamed'}`);
    console.log('  type:', mat.type || 'MeshStandardMaterial');
    const pbr = mat.pbrMetallicRoughness || {};
    console.log('  pbrMetallicRoughness:');
    console.log('    - baseColorFactor:', pbr.baseColorFactor);
    console.log('    - metallicFactor:', pbr.metallicFactor !== undefined ? pbr.metallicFactor : 'not set');
    console.log('    - roughnessFactor:', pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 'not set');
    if (pbr.baseColorTexture) {
      console.log('    - baseColorTexture:');
      const tex = pbr.baseColorTexture;
      console.log('      - index:', tex.index);
      console.log('      - texCoord:', tex.texCoord !== undefined ? tex.texCoord : '0');
      if (gltf.textures[tex.index]) {
        const t = gltf.textures[tex.index];
        console.log('      - texture image', t.index, ':', gltf.images[t.index].uri || 'embedded');
        if (gltf.images[t.index].width && gltf.images[t.index].height) {
          console.log('      - dimensions:', gltf.images[t.index].width, 'x', gltf.images[t.index].height);
        }
      }
    }
    if (pbr.roughnessTexture) {
      console.log('    - roughnessTexture:');
      const tex = pbr.roughnessTexture;
      console.log('      - index:', tex.index);
      if (gltf.textures[tex.index]) {
        const t = gltf.textures[tex.index];
        console.log('      - texture image', t.index, ':', gltf.images[t.index].uri || 'embedded');
        if (gltf.images[t.index].width && gltf.images[t.index].height) {
          console.log('      - dimensions:', gltf.images[t.index].width, 'x', gltf.images[t.index].height);
        }
      }
    }
    if (pbr.normalTexture) {
      console.log('    - normalTexture:');
      const tex = pbr.normalTexture;
      console.log('      - index:', tex.index);
      if (gltf.textures[tex.index]) {
        const t = gltf.textures[tex.index];
        console.log('      - texture image', t.index, ':', gltf.images[t.index].uri || 'embedded');
        if (gltf.images[t.index].width && gltf.images[t.index].height) {
          console.log('      - dimensions:', gltf.images[t.index].width, 'x', gltf.images[t.index].height);
        }
        if (tex.scale !== undefined) console.log('      - normal scale:', tex.scale);
        if (tex.type === 'NormalMap') console.log('      - type: NormalMap');
        else if (tex.type === 'HeightMap') console.log('      - type: HeightMap');
      }
    }
    if (mat.normalTexture) {
      console.log('    - normalTexture (direct):');
      const tex = mat.normalTexture;
      console.log('      - index:', tex.index);
      if (gltf.textures[tex.index]) {
        const t = gltf.textures[tex.index];
        console.log('      - texture image', t.index, ':', gltf.images[t.index].uri || 'embedded');
        if (gltf.images[t.index].width && gltf.images[t.index].height) {
          console.log('      - dimensions:', gltf.images[t.index].width, 'x', gltf.images[t.index].height);
        }
        if (tex.scale !== undefined) console.log('      - normal scale:', tex.scale);
      }
    }
    if (mat.emissiveTexture) {
      console.log('    - emissiveTexture:');
      const tex = mat.emissiveTexture;
      console.log('      - index:', tex.index);
    }
    console.log('    - alphaTest:', mat.alphaTest !== undefined ? mat.alphaTest : 'not set');
    console.log('    - doubleSide:', mat.side === 3 ? 'true' : mat.side === 2 ? 'false' : 'not set');
  });
}

// List all nodes with meshes
console.log('\n=== Node Mesh Analysis ===');
if (gltf.nodes) {
  gltf.nodes.forEach((node, i) => {
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh];
      console.log(`Node ${i}: "${node.name || 'unnamed'}" -> mesh ${node.mesh}`);
      if (mesh) {
        mesh.primitives.forEach((prim, pi) => {
          const material = mesh.materials ? mesh.materials[pi] : undefined;
          console.log(`  Primitive ${pi}:`);
          if (material) {
            console.log(`    material index: ${material}`);
            if (gltf.materials && gltf.materials[material]) {
              const m = gltf.materials[material];
              console.log(`    material name: ${m.name || 'unnamed'}`);
            }
          }
        });
      }
    }
  });
}

// List skin if present
if (gltf.skins) {
  console.log('\n=== Skin ===');
  gltf.skins.forEach((skin, i) => {
    console.log(`Skin ${i}: joint accessor`, skin.inverseBindMatrices ? 'present' : 'none');
    if (skin.skinMatrix) console.log('skinMatrix present');
  });
}

// List animations
if (gltf.animations) {
  console.log('\n=== Animations:', gltf.animations.length, '===');
}