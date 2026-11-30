import fs from 'fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const buf = fs.readFileSync(process.argv[2]);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new FBXLoader();
const fbx = loader.parse(ab, '');
let meshes = 0, skinned = 0, bones = 0, tris = 0, morphs = new Set(), mats = new Set(), uv = 0;
const texRefs = new Set();
fbx.traverse(o => {
  if (o.isBone) bones++;
  if (o.isMesh) {
    meshes++;
    const g = o.geometry;
    if (o.isSkinnedMesh) skinned++;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (g.attributes.uv) uv++;
    for (const n of Object.keys(o.morphTargetDictionary || {})) morphs.add(n);
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (!m) continue;
      mats.add(m.name || '(unnamed)');
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
        if (m[k]?.image?.src) texRefs.add(`${k}: ${m[k].image.src.slice(0, 90)}`);
      }
    }
  }
});
const box = new THREE.Box3().setFromObject(fbx);
const size = new THREE.Vector3(); box.getSize(size);
console.log('meshes', meshes, 'skinned', skinned, 'bones', bones, 'tris', Math.round(tris), 'uvSets', uv);
console.log('materials', [...mats]);
console.log('morphs', morphs.size, [...morphs].slice(0, 12));
console.log('animations', fbx.animations.map(a => `${a.name}(${a.duration.toFixed(2)}s, ${a.tracks.length} tracks)`));
console.log('bbox size', size.toArray().map(v => v.toFixed(2)), 'min', box.min.toArray().map(v=>v.toFixed(2)));
console.log('texrefs', texRefs.size, [...texRefs].slice(0,8));
console.log('skins', (()=>{let s=[];fbx.traverse(o=>{if(o.isSkinnedMesh) s.push(o.skeleton.bones.length)});return s})());
