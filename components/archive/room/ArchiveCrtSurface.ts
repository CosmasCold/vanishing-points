import * as THREE from 'three';

/** Copy the shipped CRT glass triangles, preserving the original mesh/atlas.
 * Measurements are in the existing bottom-aligned, 0.48 m fitted terminal. */
export function createArchiveCrtSurface(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  const parentInverse = root.parent ? root.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const bounds = new THREE.Box3().setFromObject(root).applyMatrix4(parentInverse);
  const scale = bounds.getSize(new THREE.Vector3()).y / .48;
  const vertices: number[] = [], a = new THREE.Vector3(), b = a.clone(), c = a.clone(), normal = a.clone(), edge = a.clone();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry.index) return;
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const matrix = new THREE.Matrix4().multiplyMatrices(parentInverse, mesh.matrixWorld);
    for (let i=0;i<index.count;i+=3) {
      a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(matrix);
      b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(matrix);
      c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(matrix);
      normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
      if (normal.z < .94 || ![a,b,c].every(p=>p.x/scale>-.279 && p.x/scale<.085 && p.y/scale>.162 && p.y/scale<.408 && p.z/scale>0 && p.z/scale<.026)) continue;
      for (const p of [a,b,c]) vertices.push(p.x,p.y,p.z+.0007*scale);
    }
  });
  if (!vertices.length) throw new Error('Archive CRT: the shipped curved glass surface was not found');
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.computeVertexNormals();
  const size=geometry.boundingBox!.getSize(new THREE.Vector3()),center=geometry.boundingBox!.getCenter(new THREE.Vector3());
  const uv:number[]=[];
  for(let i=0;i<vertices.length;i+=3)uv.push(THREE.MathUtils.clamp((vertices[i]-geometry.boundingBox!.min.x)/size.x,0,1),
    THREE.MathUtils.clamp((vertices[i+1]-geometry.boundingBox!.min.y)/size.y,0,1));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return {geometry,center,width:size.x,height:size.y};
}
