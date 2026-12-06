import * as THREE from 'three';

/** GLTFExporter has no BatchedMesh plugin. Expand only the offline clone, using
 * public batch ranges; never export the combined capacity buffer as one mesh. */
export function expandPrototypeInstances(root: THREE.Object3D) {
  const instances: THREE.Mesh[] = [];
  root.traverse(node => {
    if ((node as THREE.BatchedMesh).isBatchedMesh || (node as THREE.InstancedMesh).isInstancedMesh) instances.push(node as THREE.Mesh);
  });
  for (const source of instances) {
    const group = new THREE.Group();
    group.name = source.name;
    group.matrix.copy(source.matrix); group.matrix.decompose(group.position, group.quaternion, group.scale);
    group.visible = source.visible;
    group.userData = { ...source.userData };
    const batch = source as THREE.BatchedMesh, instanced = source as THREE.InstancedMesh;
    const count = batch.isBatchedMesh ? batch.instanceCount : instanced.count;
    for (let i = 0; i < count; i++) {
      if (batch.isBatchedMesh && !batch.getVisibleAt(i)) continue;
      let geometry = source.geometry;
      if (batch.isBatchedMesh) {
        const range = batch.getGeometryRangeAt(batch.getGeometryIdAt(i));
        if (!range) throw new Error('Production batch geometry range missing');
        geometry = new THREE.BufferGeometry();
        for (const [name, attribute] of Object.entries(source.geometry.attributes)) {
          if ((attribute as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) throw new Error('Unexpected interleaved batch export');
          const a = attribute as THREE.BufferAttribute;
          geometry.setAttribute(name, new THREE.BufferAttribute(a.array.slice(range.vertexStart * a.itemSize, (range.vertexStart + range.vertexCount) * a.itemSize), a.itemSize, a.normalized));
        }
        const index = source.geometry.index;
        if (!index) throw new Error('Expected indexed production batch');
        geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(index.array.slice(range.indexStart, range.indexStart + range.indexCount), value => value - range.vertexStart), 1));
      }
      const mesh = new THREE.Mesh(geometry, source.material);
      source instanceof THREE.BatchedMesh ? source.getMatrixAt(i, mesh.matrix) : instanced.getMatrixAt(i, mesh.matrix);
      mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.name = `${source.name}:instance:${i}`;
      mesh.castShadow = source.castShadow; mesh.receiveShadow = source.receiveShadow;
      if (instanced.isInstancedMesh && instanced.instanceColor) {
        const color = new THREE.Color(); instanced.getColorAt(i, color);
        const tint = (material: THREE.Material) => {
          const copy = material.clone() as THREE.MeshStandardMaterial;
          if (copy.color) copy.color.multiply(color);
          return copy;
        };
        mesh.material = Array.isArray(source.material) ? source.material.map(tint) : tint(source.material);
      }
      group.add(mesh);
    }
    for (const child of [...source.children]) group.add(child);
    source.parent?.add(group); source.removeFromParent();
  }
}
