import * as T from 'three';

/** Earcut can emit zero-area cap diagonals through collinear stair corners.
 * Called only on the newly constructed, case-owned stair extrusion. */
export function removeSedlecDegenerateTriangles(g:T.BufferGeometry){
  const p=g.attributes.position,index=g.index,kept:number[]=[];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();let removed=0;
  for(let i=0;i<(index?.count??p.count);i+=3){
    const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);
    a.fromBufferAttribute(p,ids[0]);b.fromBufferAttribute(p,ids[1]);c.fromBufferAttribute(p,ids[2]);
    if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-16)removed++;
    else kept.push(...ids);
  }
  g.setIndex(kept);return removed;
}

/** Opt-in static triangle audit, never part of the render loop. Exact duplicates
 * are candidates, not proof of visible z-fighting: buried solid faces can touch. */
export function auditSedlecGeometry(scene:T.Scene){
  const roots=['sedlec-rebuilt-architecture','sedlec-documented-liturgical-furnishings','sedlec-registered-cemetery-enclosure','sedlec-photograph-matched-cemetery'];
  const rows:{mesh:string;triangles:number;degenerate:number;nonFinite:number;coincident:number;samples:number[][]}[]=[];
  const seen=new Map<string,string>();
  scene.updateMatrixWorld(true);
  for(const name of roots)scene.getObjectByName(name)?.traverse(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return;
    const p=o.geometry.attributes.position,idx=o.geometry.index;
    const row={mesh:o.name||`${name}/${o.id}`,triangles:(idx?.count??p.count)/3,degenerate:0,nonFinite:0,coincident:0,samples:[] as number[][]};
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
    for(let i=0;i<row.triangles*3;i+=3){
      [a,b,c].forEach((v,j)=>v.fromBufferAttribute(p,idx?idx.getX(i+j):i+j).applyMatrix4(o.matrixWorld));
      if([...a.toArray(),...b.toArray(),...c.toArray()].some(n=>!Number.isFinite(n))){row.nonFinite++;continue;}
      if(ab.subVectors(b,a).cross(ac.subVectors(c,a)).lengthSq()<1e-16){row.degenerate++;continue;}
      const key=[a,b,c].map(v=>v.toArray().map(n=>Math.round(n*100000)).join(',')).sort().join('|');
      if(seen.has(key)){row.coincident++;if(row.samples.length<12)row.samples.push(a.clone().add(b).add(c).divideScalar(3).toArray());}
      else seen.set(key,row.mesh);
    }
    rows.push(row);
  });
  return {rows,note:'Identical triangles to 10 micrometres, including buried opposing solid faces. Partial coplanar overlaps still require moving-camera inspection.'};
}
