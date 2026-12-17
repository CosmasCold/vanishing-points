import type {
  TerrainCollider,
  TerrainWalkerConfig,
} from "../shared/terrainCollision";
import {SEDLEC_SITE,sedlecSiteHeight,sedlecSiteBuildingBlocked} from './sedlecSurveyData';
import {SEDLEC_GRAVES,sedlecGraveBlocked} from './sedlecGraveLayout';
import {SEDLEC_CANON as C} from './sedlecCanonicalPlan';
import {SEDLEC_TREES} from './sedlecVegetationData';
import {SEDLEC_PERIOD_CHAIRS} from './sedlecPeriodFurnishings';
/** Metres. Lower chapel datum 0; east +X, north -Z. Estimates are documented. */
export const SEDLEC = {
  half: 10.45,
  bay: 6.95,
  spring: C.lowerSpring,
  apex: C.lowerApex,
  ground: C.cemeteryGround,
  stairStart: C.descent.west,
  stairEnd: C.descent.east,
  steps: C.descent.steps,
  tread: C.descent.tread,
  riser: C.descent.rise,
} as const;
export const PYRAMIDS = [
  { id: "nw", x: -6.95, z: -6.95 },
  { id: "ne", x: 6.95, z: -6.95 },
  { id: "sw", x: -6.95, z: 6.95 },
  { id: "se", x: 6.95, z: 6.95 },
] as const;
export const PIERS = [
  [-3.48, -3.48],
  [-3.48, 3.48],
  [3.48, -3.48],
  [3.48, 3.48],
] as const;
export const RETURN_LAMP: [number, number, number] = [-24.2, 2.89, 5.0];
export const CREST = { x: -3.4, y: 1.38, z: -10.05, yaw: 0 };
export const SEDLEC_COLLIDERS: TerrainCollider[] = [
  ...SEDLEC_PERIOD_CHAIRS.map(({x,z})=>({minX:x-.27,maxX:x+.25,minZ:z-.25,maxZ:z+.25,minY:5.65,maxY:6.64})),
  {minX:2.2,maxX:3.0,minZ:-4.14,maxZ:-2.82,minY:5.65,maxY:7.15},
  {minX:-.5,maxX:.5,minZ:-10.35,maxZ:-9.77,minY:.9,maxY:1.5},
  ...[-1,1].map(s=>{const x=s<0?-31.9:-32.15,z=s*1.8,y=sedlecSiteHeight(x,z);return {minX:x-1.66,maxX:x,minZ:z-.025,maxZ:z+.025,minY:y,maxY:y+1.6};}),
  // Upper west door (1.58m wide) and chancel arch are true openings, not traversable stone.
  ...[-1,1].map(s=>({minX:-7.72,maxX:-7.12,minZ:s<0?-5.05:0.79,maxZ:s<0?-0.79:5.05,minY:5.65,maxY:13.98})),
  ...[-1,1].map(s=>({minX:4.25,maxX:4.6,minZ:s<0?-4.5:2.05,maxZ:s<0?-2.05:4.5,minY:5.65,maxY:13.9})),
  ...[-1,1].flatMap(s=>[[-7.15,-1.93],[-0.77,4.35]].map(([minX,maxX])=>({minX,maxX,minZ:s<0?-5.05:4.5,maxZ:s<0?-4.5:5.05,minY:5.65,maxY:13.98}))),
  ...[-1,1].map(s=>({minX:4.6,maxX:11.35,minZ:s<0?-4.42:3.9,maxZ:s<0?-3.9:4.42,minY:5.65,maxY:13.35})),
  {minX:-13.3,maxX:-13.0,minZ:-3.65,maxZ:3.65,minY:5.65,maxY:8.2},
  {minX:9.0,maxX:11.1,minZ:-1.8,maxZ:1.8,minY:5.65,maxY:10.5},
  ...[-1,1].map(s=>({minX:4.75,maxX:5.25,minZ:s*1.52-.24,maxZ:s*1.52+.24,minY:5.65,maxY:6.9})),
  ...[-1,1].map(s=>({minX:-1.85,maxX:1.85,minZ:s*1.85-.03,maxZ:s*1.85+.03,minY:0,maxY:.8})),
  ...SEDLEC_GRAVES.flatMap(g=>{
    const c=Math.cos(g.yaw),s=Math.sin(g.yaw),ac=Math.abs(c),as=Math.abs(s);
    const corners=[[-g.width/2,-g.length/2],[g.width/2,-g.length/2],[-g.width/2,g.length/2],[g.width/2,g.length/2]];
    const ground=Math.max(...corners.map(([u,v])=>sedlecSiteHeight(g.x+c*u+s*v,g.z-s*u+c*v)));
    const halfX=(ac*(g.width+.12)+as*(g.length+.12))/2;
    const halfZ=(as*(g.width+.12)+ac*(g.length+.12))/2;
    const back=-g.length/2+.24,hx=g.x+s*back,hz=g.z+c*back;
    const headX=(ac*g.width*.8+as*.42)/2,headZ=(as*g.width*.8+ac*.42)/2;
    return [
      {minX:g.x-halfX,maxX:g.x+halfX,minZ:g.z-halfZ,maxZ:g.z+halfZ,minY:ground-.3,maxY:ground+.25},
      {minX:hx-headX,maxX:hx+headX,minZ:hz-headZ,maxZ:hz+headZ,minY:ground+.25,maxY:ground+2.2},
    ];
  }),
  ...PIERS.map(([x, z]) => ({
    minX: x - 0.5,
    maxX: x + 0.5,
    minZ: z - 0.5,
    maxZ: z + 0.5,
    minY: 0,
    maxY: 3.2,
  })),
  ...PYRAMIDS.map((p) => ({
    minX: p.x - 1.83,
    maxX: p.x + 1.83,
    minZ: p.z - 1.83,
    maxZ: p.z + 1.83,
    minY: 0,
    maxY: 4.4,
  })),
  ...[-1.25, 1.25].flatMap((x) =>
    [-1.25, 1.25].map((z) => ({
      minX: x - 0.43,
      maxX: x + 0.43,
      minZ: z - 0.43,
      maxZ: z + 0.43,
      minY: 0,
      maxY: 2.9,
    })),
  ),
  { minX: 8.2, maxX: 10.4, minZ: -2.0, maxZ: 2.0, minY: 0, maxY: 4.1 },
  ...[-1, 1].map((s) => ({
    minX: 9.15,
    maxX: 10.02,
    minZ: s * 2.48 - 0.42,
    maxZ: s * 2.48 + 0.42,
    minY: 0,
    maxY: 2.5,
  })),
  ...[-1, 1].map((s) => ({
    minX: -19.4,
    maxX: -10.6,
    minZ: s < 0 ? -1.58 : 1.33,
    maxZ: s < 0 ? -1.33 : 1.58,
    minY: 0,
    maxY: 5.2,
  })),
  ...[-1, 1].map((s) => ({
    minX: -11.0,
    maxX: 11.0,
    minZ: s < 0 ? -11.12 : 10.47,
    maxZ: s < 0 ? -10.47 : 11.12,
    minY: 0,
    maxY: 18,
  })),
];
// Boundary union separates the cemetery, historic stair corridor and lower rooms.
export function sedlecHeight(x: number, z: number, previousHeight = 0) {
  const upperStair=x>=C.upperStair.west&&x<=C.upperStair.east&&Math.abs(z)>3.10&&Math.abs(z)<5.2;
  if(upperStair && previousHeight>2.2)
    return Math.min(C.upperFloor,C.upperStair.base+Math.max(0,Math.floor((x-C.upperStair.west)/C.upperStair.tread)+1)*C.upperStair.rise);
  if(previousHeight>5.1&&x>C.upperStair.east&&x<-7.1&&Math.abs(z)<5.2)return C.upperFloor;
  if(previousHeight>5.1&&x>=-11.8&&x<=11.5&&Math.abs(z)>4.45&&Math.abs(z)<11.2)return C.upperFloor;
  if(previousHeight>5.1&&x>=8.15&&x<9.0&&Math.abs(z)<1.85)return C.upperFloor+.10;
  if(previousHeight>5.1&&x>=-7.2&&x<=11.2&&Math.abs(z)<(x>4.35?4.3:5.1))return C.upperFloor;
  if (x >= SEDLEC.stairStart && x <= SEDLEC.stairEnd && Math.abs(z) < 1.3)
    return Math.max(
      0,
      SEDLEC.ground -
        (Math.floor((x - SEDLEC.stairStart) / SEDLEC.tread) + 1) * SEDLEC.riser,
    );
  if (x < C.outer.west || z < C.outer.north || z > C.outer.south || x > C.outer.east)
    return sedlecSiteHeight(x,z);
  return 0;
}
export function canOccupySedlec(x: number, z: number, feetY = 0) {
  const cemetery = feetY<5.05&&(x < C.outer.west-0.1 || x > C.outer.east+0.1 || z < C.outer.north-0.1 || z > C.outer.south+0.1)
    && !(x > -19.8 && x < -12.0 && Math.abs(z) < 3.5);
  const vestibule = feetY<5.05&&x >= -20.3 && x <= -10.4 && Math.abs(z) < 1.3;
  const lower = feetY<5.05&&x >= -10.9 && x <= 10.2 && Math.abs(z) < 10.1;
  const upperStair=x>=C.upperStair.west&&x<=C.upperStair.east&&Math.abs(z)>3.8&&Math.abs(z)<5.2&&feetY>2.2;
  const upperLanding=x>C.upperStair.east&&x<-7.1&&Math.abs(z)<5.2&&feetY>5.05;
  const upper=x>=-7.72&&x<=11.2&&Math.abs(z)<(x>4.35?3.9:4.5)&&feetY>5.05;
  const terrace=feetY>5.05&&x>=-11.8&&x<=11.5&&Math.abs(z)>4.45&&Math.abs(z)<11.2;
  const boundary=SEDLEC_SITE.walls[0].points;
  const boundaryBlocked=boundary.some((a,i)=>{
    if(i===boundary.length-1)return false;
    const b=boundary[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    const px=a[0]+t*dx,pz=a[1]+t*dz;
    if(px< -30.7&&px> -33.4&&Math.abs(pz)<1.7)return false;
    return Math.hypot(x-px,z-pz)<0.52;
  });
  const treeBlocked=SEDLEC_TREES.some(t=>Math.hypot(x-t.x,z-t.z)<.48);
  return !boundaryBlocked&&!treeBlocked&&!sedlecSiteBuildingBlocked(x,z)&&!sedlecGraveBlocked(x,z)&&(cemetery || vestibule || lower || upperStair || upperLanding || upper || terrace);
}
export const SEDLEC_WALKER: TerrainWalkerConfig = {
  caseId: "case-05",
  height: sedlecHeight,
  colliders: SEDLEC_COLLIDERS,
  bounds: { minX: -145, maxX: 145, minZ: -145, maxZ: 145 },
  spawn: { x: -25, z: 0, yaw: -Math.PI / 2, pitch: 0 },
  maxStep: 0.38,
  maxDrop: 0.23,
  standingEyeHeight: 1.70,
  crouchingEyeHeight: 1.08,
  canOccupy: canOccupySedlec,
};
export const SEDLEC_VIEWPOINTS = {
  arrival: [-25, 0, -Math.PI / 2, 0.2],
  exterior: [-28, -19, -2.05, 0.25],
  descent: [-15.5, 0, -Math.PI / 2, 0.08],
  chapel: [-9, 0, -Math.PI / 2, 0.18],
  chandelier: [0, 0, 0, 1.0],
  pyramid: [-3.6, 6.95, Math.PI / 2, 0.2],
  crest: [-3.4, -7.4, Math.PI / 2, 0.13],
  altar: [6.1, 0, -Math.PI / 2, 0.08],
} as const;
