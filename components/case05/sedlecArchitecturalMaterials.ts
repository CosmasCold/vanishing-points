import * as T from 'three';

export type SedlecFinish = 'render'|'limestone'|'ashlar'|'slate'|'iron'|'gilt'|'wood'|'glass'|'floor'|'darkStone';

/** Metre-space finishes shared by the batched architecture. No texture downloads
 * or per-stone meshes. Pattern scale is physical, not dependent on wall UVs. */
export function createSedlecArchitecturalMaterials():Record<SedlecFinish,T.MeshStandardMaterial> {
  const glassMat=new T.MeshPhysicalMaterial({
    color:'#b9c4ba',
    roughness:.18,
    metalness:.04,
    ior:1.52,
    reflectivity:.74,
    clearcoat:.42,
    clearcoatRoughness:.16,
    transparent:true,
    opacity:.34,
    depthWrite:false,
    side:T.DoubleSide,
  });
  glassMat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vGlassWorld;\nvarying vec3 vGlassNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGlassWorld=(modelMatrix*vec4(transformed,1.)).xyz;\nvGlassNormal=normalize(mat3(modelMatrix)*objectNormal);');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vGlassWorld;
        varying vec3 vGlassNormal;
        float glassHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // Physical historical Bohemian potash crown-glass leaded quarries (0.19m x 0.24m)
        vec3 gn=abs(vGlassNormal);
        vec2 gUV=gn.x>gn.z?vec2(vGlassWorld.z,vGlassWorld.y):vec2(vGlassWorld.x,vGlassWorld.y);
        // Subtle diamond-quarry rotation on upper Gothic & lower oval glazing
        vec2 qCoord=vec2(gUV.x/.19,gUV.y/.24);
        vec2 qCell=floor(qCoord),qLocal=fract(qCoord);
        vec2 qEdge=min(qLocal,1.-qLocal);
        float leadFW=max(.024,length(fwidth(qCoord))*1.15);
        float leadLine=1.-smoothstep(.022,.022+leadFW,min(qEdge.x,qEdge.y));
        // Per-pane antique potash hue & mineral clouding variation + corner dust vignette
        float paneVar=glassHash(qCell);
        float paneDust=1.-smoothstep(.04,.38,min(qEdge.x,qEdge.y));
        float wave=sin(gUV.x*26.+paneVar*6.28)*sin(gUV.y*22.-paneVar*4.1);
        vec3 potashTint=mix(vec3(.92,.98,.93),vec3(1.03,.99,.90),paneVar);
        diffuseColor.rgb*=potashTint*(.96+.05*wave-paneDust*.14);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.16),leadLine*.88);
        // Grazing Fresnel sky/ambient sheen + slightly higher opacity on lead cames & dusty corners
        vec3 viewDirW=normalize(cameraPosition-vGlassWorld);
        float fresnel=pow(1.-abs(dot(normalize(vGlassNormal),viewDirW)),3.2);
        diffuseColor.rgb+=vec3(.18,.21,.22)*fresnel*(1.-leadLine);
        diffuseColor.a=clamp(diffuseColor.a+fresnel*.36+paneDust*.12+leadLine*.56,.22,.92);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        vec3 gnR=abs(vGlassNormal);
        vec2 gUVR=gnR.x>gnR.z?vec2(vGlassWorld.z,vGlassWorld.y):vec2(vGlassWorld.x,vGlassWorld.y);
        vec2 qLR=fract(vec2(gUVR.x/.19,gUVR.y/.24));
        vec2 qER=min(qLR,1.-qLR);
        float leadR=1.-smoothstep(.022,.048,min(qER.x,qER.y));
        float dustR=1.-smoothstep(.04,.35,min(qER.x,qER.y));
        roughnessFactor=mix(clamp(roughnessFactor+dustR*.24,.12,.52),.86,leadR);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        // Hand-blown cylinder glass subtle surface ripple perturbation
        float gRip=sin(vGlassWorld.x*19.+vGlassWorld.y*15.)*cos(vGlassWorld.z*19.-vGlassWorld.y*13.)*.0014;
        vec3 gSx=dFdx(-vViewPosition),gSy=dFdy(-vViewPosition);
        vec3 gR1=cross(gSy,normal),gR2=cross(normal,gSx);
        float gDet=dot(gSx,gR1);
        normal=normalize(max(abs(gDet),1e-6)*normal-sign(gDet)*(dFdx(gRip)*gR1+dFdy(gRip)*gR2));`);
  };
  glassMat.customProgramCacheKey=()=>'sedlec-bohemian-crown-glass-v1';

  const materials={
    render:new T.MeshStandardMaterial({color:'#d8d1be',roughness:.94,side:T.DoubleSide}),
    limestone:new T.MeshStandardMaterial({color:'#b2a890',roughness:.89,side:T.DoubleSide}),
    ashlar:new T.MeshStandardMaterial({color:'#b9ae96',roughness:.87,side:T.DoubleSide}),
    slate:new T.MeshStandardMaterial({color:'#586368',roughness:.76,metalness:.14,side:T.DoubleSide}),
    iron:new T.MeshStandardMaterial({color:'#323834',roughness:.66,metalness:.58}),
    gilt:new T.MeshStandardMaterial({color:'#bc9f56',roughness:.44,metalness:.72}),
    wood:new T.MeshStandardMaterial({color:'#543a2b',roughness:.82}),
    glass:glassMat as unknown as T.MeshStandardMaterial,
    floor:new T.MeshStandardMaterial({color:'#847660',roughness:.88}),
    darkStone:new T.MeshStandardMaterial({color:'#726f63',roughness:.92}),
  };
  for(const finish of ['render','limestone','ashlar','darkStone','slate','floor'] as const){
    const m=materials[finish];
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSedlecStone;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvSedlecStone=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vSedlecStone;
        float sedlecHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
        float sedlecNoise(vec3 p){
          vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(sedlecHash(i),sedlecHash(i+vec3(1,0,0)),f.x),
            mix(sedlecHash(i+vec3(0,1,0)),sedlecHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(sedlecHash(i+vec3(0,0,1)),sedlecHash(i+vec3(1,0,1)),f.x),
            mix(sedlecHash(i+vec3(0,1,1)),sedlecHash(i+vec3(1,1,1)),f.x),f.y),f.z);
        }`);
      const pattern=finish==='floor'?`
        vec2 cell=p.xz/.46,tile=fract(cell)-.5;
        float diagonal=abs(tile.x)+abs(tile.y);
        float joint=max(smoothstep(.476,.496,max(abs(tile.x),abs(tile.y))),1.-smoothstep(.012,.028,abs(diagonal-.73)));
        float inset=step(.73,diagonal);
        float tone=sedlecHash(vec3(floor(cell),0.));
        if(p.y>5.){
          vec2 brick=vec2(p.x/.42,p.z/.23+mod(floor(p.x/.42),2.)*.5);
          vec2 edge=min(fract(brick),1.-fract(brick));
          joint=1.-smoothstep(.012,.034,min(edge.x,edge.y));
          float wear=exp(-p.z*p.z*.18)*.08;
          diffuseColor.rgb*=vec3(.92,.71,.55)*(.80+tone*.22+wear);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.24,.19),joint*.60);
        }else{
          float aisleWear=exp(-p.z*p.z*.16)*.09;
          diffuseColor.rgb*=mix(.76+tone*.26+aisleWear,.42+aisleWear*.4,inset)*(1.-joint*.26);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,.95,.85),tone*.30);
        }
        sedlecRelief=.0028*(1.-joint)+.0004*sedlecNoise(p*58.);
      `:finish==='slate'?`
        float row=p.y*5.2,shift=mod(floor(row),2.)*.5;
        float shingleEdge=fract(row);
        float sideEdge=fract((p.x+p.z)*3.4+shift);
        float joint=max(1.-smoothstep(.02,.06,shingleEdge),1.-smoothstep(.015,.045,min(sideEdge,1.-sideEdge)));
        float tileVar=sedlecHash(vec3(floor((p.x+p.z)*3.4+shift),floor(row),0.));
        float bevel=smoothstep(0.,.18,shingleEdge)*.08;
        diffuseColor.rgb*=.86+tileVar*.18+sedlecNoise(p*4.5)*.08+bevel-joint*.24;
        sedlecRelief=.0024*(1.-joint)+.0012*shingleEdge;
      `:finish==='render'?`
        float lowExterior=step(10.4,max(abs(p.x),abs(p.z))),grade=mix(0.,2.89,lowExterior);
        float damp=(1.-smoothstep(grade,grade+1.25,p.y))*sedlecNoise(p*2.);
        float runoff=pow(max(0.,sin(p.x*2.7+p.z*1.3+sedlecNoise(p*.3))),11.)*exp(-abs(p.y-5.5)*.7)*lowExterior;
        diffuseColor.rgb*=.92+sedlecNoise(p*.65)*.11-damp*.12-runoff*.08;
        sedlecRelief=.0012*sedlecNoise(p*48.)+.0005*sedlecNoise(p*105.);
      `:`
        vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))+vec3(1e-6)));
        // Stable horizontal projection: X/Z normal components are both near
        // zero on landings; comparing them caused grazing-angle striping.
        float u=face.x>.75?p.z:p.x;
        float row=(face.y>.75?p.z:p.y)/.34;
        vec2 cell=vec2(u/.68+mod(floor(row),2.)*.5,row);
        vec2 edge=min(fract(cell),1.-fract(cell));
        float fw=max(.016,length(fwidth(cell))*1.15);
        float joint=1.-smoothstep(.008,.008+fw,min(edge.x,edge.y));
        float block=sedlecHash(vec3(floor(cell),0.));
        float runoff=pow(max(0.,sin(u*2.6+sedlecNoise(p*.4))),9.);
        diffuseColor.rgb*=.87+block*.16+sedlecNoise(p*4.)*.06-joint*.14-runoff*.04;
        sedlecRelief=.0028*(1.-joint)+.0009*sedlecNoise(p*38.);
      `;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=vSedlecStone;
        float sedlecRelief=0.;
        ${pattern}`);
      // Height-field normal perturbation in view space with epsilon guard against
      // degenerate grazing triangles.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 sigmaX=dFdx(-vViewPosition),sigmaY=dFdy(-vViewPosition);
        vec3 r1=cross(sigmaY,normal),r2=cross(normal,sigmaX);
        float det=dot(sigmaX,r1);
        vec3 reliefGradient=dFdx(sedlecRelief)*r1+dFdy(sedlecRelief)*r2;
        float safeDet=max(abs(det),1e-6);
        normal=normalize(safeDet*normal-sign(det)*reliefGradient);`);
    };
    m.customProgramCacheKey=()=>`sedlec-physical-${finish}-v5`;
  }
  return materials;
}
