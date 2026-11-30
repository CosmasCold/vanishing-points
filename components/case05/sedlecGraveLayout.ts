/** First row is traced in metres from the registered 2013 ČÚZK aerial.
 * The secondary east/south rows below are estimated from the 2010–2013
 * oblique views and aerial density; they are NOT grave-by-grave surveys.
 * Do not add guessed names, dates or portraits.
 */
export type SedlecGrave = {
  id:string;x:number;z:number;width:number;length:number;yaw:number;
  form:'cross'|'tablet'|'shouldered';stone:'black'|'grey';covered:boolean;
  confidence?:'photo-estimate';
};
export const SEDLEC_GRAVES:readonly SedlecGrave[]=[
  // Additional visible north/west clusters, placed individually from the aerial
  // and cemetery photographs. Marker identities and inscriptions are unknown.
  {id:'north-01',x:-9.2,z:-16.3,width:1.5,length:2.5,yaw:0,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'north-02',x:-5.6,z:-16.5,width:1.7,length:2.65,yaw:0,form:'tablet',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'north-03',x:-2.0,z:-16.6,width:1.6,length:2.5,yaw:0,form:'shouldered',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'north-04',x:1.6,z:-16.7,width:1.65,length:2.6,yaw:0,form:'cross',stone:'black',covered:false,confidence:'photo-estimate'},
  {id:'north-05',x:5.2,z:-16.8,width:1.7,length:2.5,yaw:0,form:'tablet',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'north-06',x:8.8,z:-16.9,width:1.6,length:2.65,yaw:0,form:'shouldered',stone:'black',covered:false,confidence:'photo-estimate'},
  {id:'west-01',x:-24.5,z:-11.7,width:1.55,length:2.5,yaw:Math.PI/2,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'west-02',x:-24.3,z:-8.1,width:1.7,length:2.65,yaw:Math.PI/2,form:'tablet',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'west-03',x:-24.1,z:-4.5,width:1.6,length:2.5,yaw:Math.PI/2,form:'shouldered',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'west-04',x:-24.1,z:9.5,width:1.65,length:2.6,yaw:Math.PI/2,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'west-05',x:-24.0,z:13.2,width:1.7,length:2.5,yaw:Math.PI/2,form:'tablet',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'east-01',x:19.5,z:-12.4,width:1.55,length:2.65,yaw:Math.PI/2,form:'tablet',stone:'black',covered:false},
  {id:'east-02',x:19.9,z:-8.7,width:1.6,length:2.6,yaw:Math.PI/2,form:'shouldered',stone:'grey',covered:true},
  {id:'east-03',x:20.3,z:-5.2,width:1.7,length:2.6,yaw:Math.PI/2,form:'cross',stone:'grey',covered:false},
  {id:'east-04',x:20.5,z:-1.5,width:2.1,length:2.65,yaw:Math.PI/2,form:'tablet',stone:'black',covered:true},
  {id:'east-05',x:20.6,z:2.4,width:1.65,length:2.6,yaw:Math.PI/2,form:'tablet',stone:'grey',covered:true},
  {id:'east-06',x:20.8,z:6.2,width:1.55,length:2.65,yaw:Math.PI/2,form:'cross',stone:'black',covered:false},
  {id:'east-07',x:21,z:9.4,width:1.6,length:2.6,yaw:Math.PI/2,form:'shouldered',stone:'grey',covered:true},
  {id:'south-01',x:-3.4,z:17.2,width:1.65,length:2.6,yaw:0,form:'tablet',stone:'grey',covered:true},
  {id:'south-02',x:.2,z:17.6,width:1.7,length:2.65,yaw:0,form:'cross',stone:'black',covered:false},
  {id:'south-03',x:3.8,z:18,width:1.75,length:2.65,yaw:0,form:'tablet',stone:'black',covered:true},
  {id:'south-04',x:7.5,z:18.4,width:1.6,length:2.6,yaw:0,form:'shouldered',stone:'grey',covered:true},
  {id:'south-05',x:11.1,z:18.6,width:1.7,length:2.65,yaw:0,form:'cross',stone:'grey',covered:false},
  {id:'east-b-01',x:26.1,z:-13.6,width:1.48,length:2.48,yaw:Math.PI/2,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'east-b-02',x:26.3,z:-9.8,width:1.7,length:2.6,yaw:Math.PI/2,form:'tablet',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'east-b-03',x:26.4,z:-6.0,width:1.6,length:2.55,yaw:Math.PI/2,form:'shouldered',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'east-b-04',x:26.5,z:-2.2,width:1.85,length:2.7,yaw:Math.PI/2,form:'tablet',stone:'black',covered:false,confidence:'photo-estimate'},
  {id:'east-b-05',x:26.7,z:1.6,width:1.5,length:2.5,yaw:Math.PI/2,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'east-b-06',x:26.8,z:5.5,width:1.62,length:2.6,yaw:Math.PI/2,form:'tablet',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'east-b-07',x:27.0,z:9.2,width:1.7,length:2.56,yaw:Math.PI/2,form:'shouldered',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'south-b-01',x:-6.9,z:23.2,width:1.55,length:2.5,yaw:.06,form:'shouldered',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'south-b-02',x:-3.3,z:23.5,width:1.65,length:2.55,yaw:-.04,form:'tablet',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'south-b-03',x:.4,z:23.8,width:1.48,length:2.46,yaw:.08,form:'cross',stone:'grey',covered:false,confidence:'photo-estimate'},
  {id:'south-b-04',x:4.3,z:24.1,width:1.76,length:2.7,yaw:0,form:'tablet',stone:'grey',covered:true,confidence:'photo-estimate'},
  {id:'south-b-05',x:8.3,z:24.3,width:1.62,length:2.58,yaw:-.07,form:'shouldered',stone:'black',covered:true,confidence:'photo-estimate'},
  {id:'south-b-06',x:12.3,z:24.5,width:1.72,length:2.62,yaw:.04,form:'cross',stone:'black',covered:false,confidence:'photo-estimate'},
];
export function sedlecGraveBlocked(x:number,z:number) {
  return SEDLEC_GRAVES.some(g=>{
    const dx=x-g.x,dz=z-g.z,c=Math.cos(g.yaw),s=Math.sin(g.yaw);
    return Math.abs(c*dx-s*dz)<g.width/2+.12&&Math.abs(s*dx+c*dz)<g.length/2+.12;
  });
}
