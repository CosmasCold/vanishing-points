import * as THREE from "three";

/** A serrated elm blade, 12cm long, with a cupped midrib and separate petiole. */
export function createElmLeafGeometry() {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const rows=19, columns=5;
  for(let row=0;row<rows;row++){
    const t=0.035+row/(rows-1)*0.93;
    const tooth=row%2===0?1:0.90;
    const width=Math.pow(Math.sin(t*Math.PI),0.82)*0.034*(1.12-t*0.28)*tooth;
    for(let col=0;col<columns;col++){
      const across=col/(columns-1)*2-1;
      const asymmetric=across<0?1.04:0.96;
      positions.push(across*width*asymmetric,(t-0.5)*0.12,
        Math.sin(t*Math.PI)*0.003+across*across*0.006+Math.pow(t,4)*0.004);
      uv.push(col/(columns-1),t);
    }
  }
  for(let row=0;row<rows-1;row++)for(let col=0;col<columns-1;col++){
    const a=row*columns+col,b=a+1,c=a+columns,d=c+1;
    indices.push(a,b,c,b,d,c);
  }
  for(const [row,y,t] of [[0,-0.06,0],[rows-1,0.06,1]]){
    const tip=positions.length/3;
    positions.push(0,y,t===1?0.004:0);uv.push(0.5,t);
    for(let col=0;col<columns-1;col++){
      const a=row*columns+col;
      if(row===0)indices.push(tip,a+1,a);else indices.push(a,a+1,tip);
    }
  }
  const stem=positions.length/3;
  positions.push(-0.0008,-0.060,0,0.0008,-0.060,0,-0.00055,-0.074,-0.001,0.00055,-0.074,-0.001);
  uv.push(.48,0,.52,0,.49,0,.51,0);
  indices.push(stem,stem+2,stem+1,stem+1,stem+2,stem+3);
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
