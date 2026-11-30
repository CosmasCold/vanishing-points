import * as THREE from 'three';

const installed=new WeakSet<THREE.Material>();
export const ARCHIVE_SPECULAR_FOOTPRINT = `
// Projected half-vector NDF footprint, bounded at grazing angles. Unlike a
// normal-only filter this also handles moving highlights on flat surfaces.
// Tokuyoshi/Kaplanyan, JCGT10(2),2021, projected-space approximation.
// Numerically stable Duff et al. 2017 basis eliminates singularity flips at grazing/normal angles.
float archiveFootprintAlpha(vec3 n,vec3 h,float alpha){
  float signZ=n.z>=0.0?1.0:-1.0;
  float a=-1.0/(signZ+n.z);
  float b_val=n.x*n.y*a;
  vec3 t=vec3(1.0+signZ*n.x*n.x*a,signZ*b_val,-signZ*n.x);
  vec3 b=vec3(b_val,signZ+n.y*n.y*a,-n.y);
  vec2 projected=vec2(dot(h,t),dot(h,b));
  vec2 dx=dFdx(projected),dy=dFdy(projected);
  vec3 dndx=dFdx(n),dndy=dFdy(n);
  float normalVariance=dot(dndx,dndx)+dot(dndy,dndy);
  float halfKernel=0.318309886*(dot(dx,dx)+dot(dy,dy));
  float kernel=min(halfKernel+0.25*normalVariance,0.18);
  return sqrt(min(1.0,alpha*alpha+kernel));
}
`;

export function applyArchiveSpecularFootprint(material:THREE.Material){
  if(!(material as THREE.MeshStandardMaterial).isMeshStandardMaterial||installed.has(material))return;
  installed.add(material);
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    if(shader.fragmentShader.includes('float archiveFootprintAlpha('))return;
    const physical=THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      /(vec3 BRDF_GGX(?:_Clearcoat)?\s*\([\s\S]*?vec3 halfDir = normalize\( lightDir \+ viewDir \);)/g,
      '$1\n alpha=archiveFootprintAlpha(normal,halfDir,alpha);',
    );
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',ARCHIVE_SPECULAR_FOOTPRINT+physical);
    shader.fragmentShader=shader.fragmentShader.replace(
      'float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );',
      `float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
vec3 dNdx = dFdx( normal );
vec3 dNdy = dFdy( normal );
geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );`
    );
  };
  material.customProgramCacheKey=()=>`${key()}|archive-projected-specular-v2`;
  material.needsUpdate=true;
}
