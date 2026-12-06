import * as THREE from 'three';

const installed=new WeakSet<THREE.Material>();
export type ArchiveAgeSurface='plaster'|'wood'|'textile'|'object'|'none';

export function archiveAgeSurface(material:THREE.Material):ArchiveAgeSurface{
  const m=material as THREE.MeshStandardMaterial;
  if(!m.isMeshStandardMaterial||m.transparent||m.userData.archiveGlass||m.emissive?.getHex()>0)return 'none';
  if(m.userData.archiveTextile)return 'textile';
  const path=(m.map?.image as {src?:string}|undefined)?.src??'';
  const identity=`${m.name} ${path}`.toLowerCase();
  if(/atlas|dossier|paper|painting|screen|nmbers/.test(identity))return 'none';
  if(/plaster|wallpaper|concrete|ceiling/.test(identity))return 'plaster';
  if(/wood|wainscot|floor|tableleg|undertabletrim|^table |^drawers /.test(identity))return 'wood';
  return 'object';
}

export const ARCHIVE_AGE_GLSL = `
varying vec3 vArchiveAgePosition;
float archiveAgeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float archiveAgeNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  float n=mix(mix(archiveAgeHash(i),archiveAgeHash(i+vec2(1.0,0.0)),f.x),
    mix(archiveAgeHash(i+vec2(0.0,1.0)),archiveAgeHash(i+1.0),f.x),f.y);
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  return mix(n,0.5,smoothstep(0.4,1.5,footprint));
}
// Integrated coverage of a millimeter line; far-away cracks cannot become
// opaque half-pixel lines or introduce another source of sparkle.
float archiveAgeLine(float distance,float halfWidth){
  float pixel=max(fwidth(distance),0.00001);
  return clamp((min(distance+pixel*0.5,halfWidth)-max(distance-pixel*0.5,-halfWidth))/pixel,0.0,1.0);
}
`;

export function applyArchiveMaterialAging(material:THREE.Material, authoredSurface = archiveAgeSurface(material)){
  // The corridor scan already contains its age, stains and worn pile.
  if(material.userData.archiveScannedWear)return;
  if(installed.has(material))return;
  const surface=authoredSurface;
  if(surface==='none')return;
  installed.add(material);
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
  const plaster=surface==='plaster',wood=surface==='wood',textile=surface==='textile';
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    if(shader.fragmentShader.includes('float archiveAgeHash('))return;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vArchiveAgePosition;')
      .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 agePosition=vec4(transformed,1.0);
        #ifdef USE_BATCHING
          agePosition=batchingMatrix*agePosition;
        #endif
        #ifdef USE_INSTANCING
          agePosition=instanceMatrix*agePosition;
        #endif
        vArchiveAgePosition=(modelMatrix*agePosition).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+ARCHIVE_AGE_GLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {
      vec3 ageNormal=abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix));
      vec2 ageUv=ageNormal.y>0.65?vArchiveAgePosition.xz:
        (ageNormal.x>ageNormal.z?vArchiveAgePosition.zy:vArchiveAgePosition.xy);
      float agePatch=archiveAgeNoise(ageUv*1.8+vec2(4.1,17.3));
      float ageFine=archiveAgeNoise(ageUv*13.0+vec2(31.7,2.4));
      float ageUp=max(0.0,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y);
      float ageDust=smoothstep(0.62,0.96,ageUp)*smoothstep(0.30,0.78,agePatch)*${textile?'0.06':'0.20'};
      float ageCrevice=0.0;
      #ifdef USE_AOMAP
        ageCrevice=1.0-texture2D(aoMap,vAoMapUv).r;
      #endif
      float ageGrime=ageCrevice*${textile?'0.08':'0.38'}+smoothstep(0.68,0.9,agePatch)*0.09;
      ${plaster?`ageGrime+=(1.0-smoothstep(0.12,0.72,vArchiveAgePosition.y))*mix(0.06,0.24,agePatch);
      vec2 crackCell=floor(ageUv/2.6),crackLocal=mod(ageUv,2.6);
      float crackSeed=archiveAgeHash(crackCell+21.7);
      float crackPath=1.3+0.10*sin(crackLocal.y*7.0+crackSeed*12.0)+0.035*sin(crackLocal.y*21.0);
      float crackLength=smoothstep(0.25,0.40,crackLocal.y)*(1.0-smoothstep(1.5,1.9,crackLocal.y));
      float crack=archiveAgeLine(crackLocal.x-crackPath,0.0013)*crackLength*step(0.72,crackSeed);
      float branch=archiveAgeLine(crackLocal.x-crackPath+(crackLocal.y-0.85)*0.48,0.0007)*
        smoothstep(0.75,0.85,crackLocal.y)*(1.0-smoothstep(1.15,1.3,crackLocal.y))*step(0.72,crackSeed);
      diffuseColor.rgb*=1.0-max(crack,branch)*0.58;
      roughnessFactor=max(roughnessFactor,0.68);`:''}
      diffuseColor.rgb*=mix(vec3(1.0),vec3(0.64,0.59,0.50),clamp(ageGrime,0.0,0.55));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.19,0.17,0.13),ageDust*mix(0.7,1.0,ageFine));
      ${wood?`float ageScuff=archiveAgeLine(sin(ageUv.x*35.0+agePatch*4.0),0.018)*smoothstep(0.64,0.84,ageFine)*0.08;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.08,1.03),ageScuff);`:''}
      roughnessFactor=mix(roughnessFactor,max(roughnessFactor,0.9),clamp(ageDust+ageGrime*0.25,0.0,0.6));
      }
    `);
  };
  material.customProgramCacheKey=()=>`${key()}|archive-age-${surface}-v2`;
  material.needsUpdate=true;
}
