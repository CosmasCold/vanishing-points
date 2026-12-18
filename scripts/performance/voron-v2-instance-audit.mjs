import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";
const client=new ChromeMcpClient(["--isolated","--headless","--viewport=1920x1080","--no-usage-statistics","--no-performance-crux"]);
function parse(result){const value=(result.content??[]).filter(x=>x.type==="text").map(x=>x.text).join("\n");if(result.isError)throw Error(value);const match=value.match(/```json\s*([\s\S]*?)\s*```/);return match?JSON.parse(match[1]):value;}
try{
  await client.init();parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  const result=parse(await client.evaluateScript(`async()=>{
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for(let i=0;i<600&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    const root=window.__voronScene.getObjectByName("voron-forest-vegetation");
    return root.children.map((group,index)=>{
      const chunks=group.children;
      const first=chunks[0]?.children[0];
      const instances=chunks.reduce((sum,chunk)=>sum+(chunk.children[0]?.count||0),0);
      const parts=first?chunks[0].children.length:0;
      const trianglesPerInstance=chunks[0]?.children.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count||mesh.geometry.attributes.position?.count||0)/3,0)||0;
      const materialNames=chunks[0]?.children.map(mesh=>Array.isArray(mesh.material)?mesh.material.map(m=>m.name):mesh.material.name)||[];
      const maxSphereRadius=Math.max(...chunks.flatMap(chunk=>chunk.children.map(mesh=>mesh.boundingSphere?.radius||0)));
      const minSphereRadius=Math.min(...chunks.flatMap(chunk=>chunk.children.map(mesh=>mesh.boundingSphere?.radius||0)));
      return {index,instances,chunks:chunks.length,parts,trianglesPerInstance,materialNames,maxSphereRadius,minSphereRadius};
    });
  }`,2));
  console.log(JSON.stringify(result));
  await fs.writeFile("docs/environments/case14/v2/final-source/instances.json",JSON.stringify(result,null,2));
}finally{client.close()}
