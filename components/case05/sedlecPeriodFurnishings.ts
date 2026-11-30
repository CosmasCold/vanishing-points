import * as T from 'three';
import {sedlecNaveVaultHeight} from './sedlecVaults';

export type PeriodFinish='oak'|'gilt'|'cloth'|'iron'|'upholstery'|'cord';
type Add=(geometry:T.BufferGeometry,finish:PeriodFinish,x?:number,y?:number,z?:number)=>void;
export const SEDLEC_PERIOD_CHAIRS=[-4.2,-2.9,-1.6].flatMap(x=>[-2.9,-2.3,-1.7,1.7,2.3,2.9].map(z=>({x,z})));

/** Husák's July 2012 photos 123005/123004 and August 2008 photo 66670.
 * Shapes and locations follow the photographs; chair count and metre dimensions
 * are estimates, not a period furniture census. No downloaded imagery or lights. */
export function buildSedlecPeriodFurnishings(add:Add){
  const box=(f:PeriodFinish,x:number,y:number,z:number,w:number,h:number,d:number)=>add(new T.BoxGeometry(w,h,d),f,x,y,z);
  const tube=(f:PeriodFinish,points:T.Vector3[],r:number)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,r,7,false),f);
  const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  const floor=5.65;
  // Black round-tube chairs with rounded burgundy upholstered backs, not pews.
  for(const {x,z} of SEDLEC_PERIOD_CHAIRS){
    const pad=new T.BoxGeometry(.46,.065,.46);add(pad,'upholstery',x,floor+.46,z);
    for(const side of [-1,1]){
      tube('iron',[V(x+.21,floor+.02,z+side*.22),V(x+.18,floor+.43,z+side*.22),V(x-.20,floor+.43,z+side*.22),V(x-.24,floor+.89,z+side*.22)],.013);
      tube('iron',[V(x-.24,floor+.02,z+side*.22),V(x-.20,floor+.43,z+side*.22)],.013);
    }
    const shape=new T.Shape();shape.moveTo(-.215,0);shape.lineTo(.215,0);shape.lineTo(.215,.29);
    shape.quadraticCurveTo(.215,.41,.10,.41);shape.lineTo(-.10,.41);shape.quadraticCurveTo(-.215,.41,-.215,.29);shape.closePath();
    const back=new T.ExtrudeGeometry(shape,{depth:.046,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2,curveSegments:10});
    back.rotateY(Math.PI/2);add(back,'upholstery',x-.245,floor+.53,z);
    tube('iron',[V(x-.24,floor+.55,z-.235),V(x-.24,floor+.92,z-.21),V(x-.24,floor+.97,z),V(x-.24,floor+.92,z+.21),V(x-.24,floor+.55,z+.235)],.012);
  }
  // North-side harmonium, with recessed louvres, keyboard, stops, hinged lid,
  // lower pedal opening and two treadles. No invented manufacturer or lettering.
  const x=2.65,z=-3.48;
  for(const side of [-1,1])box('oak',x,floor+.72,z+side*.60,.62,1.44,.105);
  box('oak',x+.27,floor+.73,z,.08,1.42,1.20);
  box('oak',x,floor+.08,z,.68,.16,1.35);
  box('oak',x,floor+1.46,z,.70,.08,1.40);
  box('iron',x-.27,floor+1.05,z,.018,.52,1.04);
  for(let i=0;i<14;i++)box('oak',x-.30,floor+1.05,z-.48+i*.074,.035,.49,.019);
  box('oak',x-.33,floor+.88,z,.11,.06,1.17);
  box('oak',x-.37,floor+.78,z,.23,.05,1.12);
  for(let i=0;i<28;i++){
    const zz=z-.51+i*.038;
    box('cloth',x-.43,floor+.812,zz,.22,.022,.035);
    if(![2,6].includes(i%7))box('iron',x-.37,floor+.833,zz+.017,.11,.022,.017);
  }
  for(const side of [-1,1]){
    box('oak',x-.25,floor+.18,z+side*.22,.35,.06,.30);
    box('iron',x-.28,floor+.17,z+side*.22,.29,.014,.24);
    add(new T.SphereGeometry(.026,8,6),'gilt',x-.33,floor+.91,z+side*.40);
  }
  // Rectangular suspended spotlight frame. Cable endpoints touch the actual
  // barrel surface; spot housings are passive geometry, not new dynamic lights.
  const y=10.40,west=-3.4,east=1.5,half=1.8;
  for(const side of [-1,1]){
    tube('iron',[V(west,y,side*half),V(east,y,side*half)],.019);
    tube('iron',[V(side<0?west:east,y,-half),V(side<0?west:east,y,half)],.019);
    for(const xx of [west,east]){
      tube('gilt',[V(xx,y,side*half),V(xx,sedlecNaveVaultHeight(xx,side*half)-.02,side*half)],.005);
      add(new T.CylinderGeometry(.036,.055,.045,10),'iron',xx,sedlecNaveVaultHeight(xx,side*half)-.025,side*half);
    }
    for(let i=0;i<6;i++){
      const xx=west+.3+i*.85;
      add(new T.CylinderGeometry(.035,.035,.10,10),'iron',xx,y-.055,side*half);
      add(new T.CylinderGeometry(.055,.046,.13,12),'iron',xx,y-.17,side*half);
      add(new T.CylinderGeometry(.043,.043,.007,12),'cloth',xx,y-.238,side*half);
    }
  }
  // 2012 removable red sanctuary cord, replacing an unsupported oak balustrade.
  for(const zz of [-2.4,2.4]){
    add(new T.LatheGeometry([[.13,0],[.14,.025],[.055,.08],[.023,.14],[.023,.82],[.05,.85]].map(([r,h])=>new T.Vector2(r,h)),12),'gilt',3.95,floor,zz);
    add(new T.SphereGeometry(.052,10,8),'gilt',3.95,floor+.88,zz);
  }
  tube('cord',[V(3.95,floor+.85,-2.4),V(3.95,floor+.61,0),V(3.95,floor+.85,2.4)],.012);
  // Pair of floor candle holders seen on either side of the arch in July 2012.
  for(const side of [-1,1]){
    const xx=3.65,zz=side*2.85;
    add(new T.LatheGeometry([[.10,0],[.055,.05],[.022,.13],[.022,.94],[.065,1.01]].map(([r,h])=>new T.Vector2(r,h)),12),'iron',xx,floor,zz);
    for(let j=0;j<3;j++){const a=j*Math.PI*2/3;tube('iron',[V(xx,floor+.18,zz),V(xx+Math.cos(a)*.16,floor+.02,zz+Math.sin(a)*.16)],.009);}
    add(new T.CylinderGeometry(.025,.025,.35,12),'cloth',xx,floor+1.185,zz);
  }
}
