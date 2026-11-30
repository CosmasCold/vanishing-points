/** Shared construction section. Photographic estimates, metres. Tests sample
 * the actual two-dimensional web, including wall-edge peaks that the old
 * centre-section-only test missed. */
export const UPPER_NAVE_VAULT={halfZ:4.50,spring:12.45,crown:15.85} as const;
export const CHANCEL_VAULT={halfX:1.7,halfZ:3.9,spring:10.25,crown:13.45} as const;
export const CHANCEL_ROOF_WEST=3.72;
export function sedlecGroinHeight(u:number,w:number,spring:number,crown:number){
  return spring+(crown-spring)*Math.sqrt(Math.max(0,1-Math.min(u*u,w*w)));
}
export function sedlecChancelVaultHeight(u:number,w:number){
  return sedlecGroinHeight(u,w,CHANCEL_VAULT.spring,CHANCEL_VAULT.crown);
}
export function sedlecChancelRoofHeight(z:number){return 15.7-(15.7-13.3)*Math.abs(z)/4.85;}
export function sedlecNaveVaultHeight(x:number,z:number){
  const taper=Math.max(0,Math.min(1,(x-2.85)/1.35));
  const crown=15.85-2.4*taper;
  return 12.45+(crown-12.45)*Math.sqrt(Math.max(0,1-(z/UPPER_NAVE_VAULT.halfZ)**2));
}
export function sedlecNaveRoofHeight(x:number,z:number){
  const flank=18.15-(18.15-13.98)*Math.abs(z)/5.55;
  const hip=18.15-(18.15-13.98)*Math.max(0,x-2.85)/1.5;
  return Math.min(flank,hip);
}
