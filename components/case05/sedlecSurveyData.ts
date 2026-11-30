import survey from '../../public/data/sedlec/site-survey.json';

export const SEDLEC_SITE = survey;
type Grid = {size:number;span:number;heights:readonly number[]};
export function sampleSedlecGrid(grid:Grid,x:number,z:number) {
  const u=Math.max(0,Math.min(grid.size-1,(x/grid.span+.5)*(grid.size-1)));
  const v=Math.max(0,Math.min(grid.size-1,(z/grid.span+.5)*(grid.size-1)));
  const i=Math.min(grid.size-2,Math.floor(u)),j=Math.min(grid.size-2,Math.floor(v));
  const a=u-i,b=v-j,n=grid.size,h=grid.heights;
  return (h[j*n+i]*(1-a)+h[j*n+i+1]*a)*(1-b)+(h[(j+1)*n+i]*(1-a)+h[(j+1)*n+i+1]*a)*b;
}
/** Same metre-based height field for rendering and movement. */
export function sedlecSiteHeight(x:number,z:number) {
  const d=Math.max(Math.abs(x),Math.abs(z));
  if(d<=140)return sampleSedlecGrid(survey.near,x,z);
  if(d>=150)return sampleSedlecGrid(survey.far,x,z);
  const t=(d-140)/10;
  return sampleSedlecGrid(survey.near,x,z)*(1-t)+sampleSedlecGrid(survey.far,x,z)*t;
}
export function sedlecContains(x:number,z:number,polygon:readonly (readonly number[])[]) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
export function sedlecSiteBuildingBlocked(x:number,z:number) {
  return survey.buildings.some(b=>sedlecContains(x,z,b.points));
}
/** Coordinates registered to the georeferenced 2013 orthophoto, not a scene seed. */
export function sedlecFromLatLon(lat:number,lon:number):[number,number] {
  const f=survey.frame,k=Math.cos(f.lat*Math.PI/180);
  const east=(lon-f.lon)*111320*k,north=(lat-f.lat)*111320;
  return[east*f.east[0]+north*f.east[1],east*f.south[0]+north*f.south[1]];
}
