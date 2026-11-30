import {SURVEY_BUILDINGS,inBuilding,type Point} from './hashimaSurvey';
/** Explicit space inventory for the retained six-building implementation.
 * Rectangles enumerate actual partition-defined spaces, not historical room IDs.
 * They deliberately do not claim that every irregular peripheral wing is complete. */
export interface LegacyRoom {id:string;buildingId:string;floor:number;y:number;kind:string;polygon:Point[]}
const templates:Record<string,{floors:number;rooms:readonly (readonly [number,number,number,number,string])[]}>={
  '30':{floors:7,rooms:[[-12.2,-6.4,114.8,119.4,'miner-dwelling'],[-6,-.5,114.8,119.4,'miner-dwelling'],[-13,-8,123,128.9,'miner-dwelling'],[-13,-8,129.5,134.9,'miner-dwelling'],[-6,-3,134.6,137.4,'miner-dwelling'],[-2.6,4,134.6,138.2,'miner-dwelling'],[1.2,5,124.8,130.7,'miner-dwelling'],[1.2,4.9,131.1,134.1,'miner-dwelling']]},
  'school-70':{floors:7,rooms:[[19.4,31.8,-165.5,-159.6,'classroom'],[32.2,43.8,-165.5,-159.6,'classroom'],[44.2,55.4,-165.5,-159.6,'classroom']]},
  '17':{floors:9,rooms:[[-30.6,-27.8,-72.8,-68.6,'miner-dwelling']]},
  '18':{floors:9,rooms:[[-37,-34.4,-57,-52.4,'miner-dwelling']]},
  'winder':{floors:1,rooms:[[3,18,151.8,165,'winding-hall']]},
};
export const LEGACY_ROOMS:readonly LegacyRoom[]=Object.entries(templates).flatMap(([id,t])=>{
  const b=SURVEY_BUILDINGS.find(b=>b.id===id)!;
  return Array.from({length:t.floors},(_,f)=>t.rooms.flatMap(([x0,x1,z0,z1,kind],i)=>{
    const polygon:Point[]=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    if(!polygon.every(p=>inBuilding(p[0],p[1],b)))return [];
    return [{id:`legacy-${id}-${f}-${i}`,buildingId:id,floor:f,y:b.base+f*3.15,kind:id==='school-70'&&f===5?'shared-library-music':kind,polygon}];
  })).flat();
});
