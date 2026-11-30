"use client";

import { useMemo, useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

const COUNT = 144;

/** Refractive air volumes: actual curvature, silhouette and depth. */
export default function BorovskoDrowningBubbles() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lensRef = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null>(null);
  const wasActive = useRef(false);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 16, 12);
    g.setAttribute("bubbleId", new THREE.InstancedBufferAttribute(Float32Array.from({length:COUNT}, (_,i)=>i), 1));
    return g;
  }, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,side:THREE.FrontSide,
    uniforms:{
      uAge:{value:0},uOrigin:{value:new THREE.Vector3()},uEye:{value:new THREE.Vector3()},
      uScene:{value:null},uDepth:{value:null},uInverseProjection:{value:new THREE.Matrix4()},
      uResolution:{value:new THREE.Vector2(1,1)},
      uLightPos:{value:new THREE.Vector3()},uLightDir:{value:new THREE.Vector3()},
      uLightColor:{value:new THREE.Color()},uLightStrength:{value:0},uCone:{value:0.97},
    },
    vertexShader:`
      attribute float bubbleId;
      uniform float uAge;
      uniform vec3 uOrigin;
      varying float vLife;
      varying vec3 vBubbleNormal, vBubblePosition;
      float bubbleHash(float p) { return fract(sin(p * 127.1 + 17.3) * 43758.5453); }
      void main() {
        float seed = bubbleId + 1.0;
        float burst = floor(bubbleId / 36.0);
        float release = burst < 0.5 ? 0.2 : burst < 1.5 ? 0.95 : burst < 2.5 ? 1.9 : 2.9;
        float age = uAge - release - bubbleHash(seed) * 0.18;
        float life = smoothstep(0.0,0.12,age) * (1.0-smoothstep(1.7,2.6,age));
        float size = bubbleHash(seed+7.0);
        float radius = (0.0025 + size*size*0.010) * mix(0.65,1.0,smoothstep(0.0,0.18,age));
        vec3 center = uOrigin + vec3((bubbleHash(seed+2.0)-0.5)*0.13,
          max(age,0.0)*(0.28+size*0.45), (bubbleHash(seed+9.0)-0.5)*0.13);
        float drift = max(age,0.0);
        center.xz += vec2(sin(age*5.0+seed),cos(age*4.0+seed))*drift*(0.015+size*0.025);
        float flatten = 1.0 - size*0.20 + sin(age*14.0+seed)*size*0.06;
        vec3 shape = vec3(1.0,flatten,1.0);
        vBubblePosition = center + position*radius*shape;
        vBubbleNormal = normalize(normal/shape);
        vLife = life * (1.0-smoothstep(-6.56,-6.50,center.y));
        gl_Position = projectionMatrix*viewMatrix*vec4(vBubblePosition,1.0);
      }`,
    fragmentShader:`
      uniform sampler2D uScene, uDepth;
      uniform mat4 uInverseProjection;
      uniform vec2 uResolution;
      uniform vec3 uEye, uLightPos, uLightDir, uLightColor;
      uniform float uLightStrength, uCone;
      varying float vLife;
      varying vec3 vBubbleNormal, vBubblePosition;
      vec3 waterScene(vec2 uv) {
        uv=clamp(uv,vec2(0.001),vec2(0.999));
        float depth=texture2D(uDepth,uv).r;
        vec4 v=uInverseProjection*vec4(uv*2.0-1.0,depth*2.0-1.0,1.0);
        float distanceInWater=min(length(v.xyz/max(v.w,0.00001)),80.0);
        vec3 transmission=exp(-vec3(0.34,0.15,0.19)*distanceInWater);
        return texture2D(uScene,uv).rgb*transmission+vec3(0.004,0.012,0.009)*(1.0-transmission);
      }
      void main(){
        if(vLife<0.001)discard;
        vec3 N=normalize(vBubbleNormal);
        vec3 toEye=uEye-vBubblePosition;
        float eyeDistance=max(length(toEye),0.001);
        vec3 V=toEye/eyeDistance;
        float facing=clamp(dot(N,V),0.0,1.0);
        vec3 transmitted=refract(-V,N,1.333);
        float tir=1.0-step(0.001,dot(transmitted,transmitted));
        float fresnel=mix(0.0204+0.9796*pow(1.0-facing,5.0),1.0,tir);
        vec2 uv=gl_FragCoord.xy/uResolution;
        vec3 viewNormal=mat3(viewMatrix)*N;
        vec2 offset=viewNormal.xy*0.008/max(eyeDistance,0.35);
        vec3 refracted=waterScene(uv-offset);
        vec3 reflected=waterScene(uv+offset*1.6);
        vec3 dl=uLightPos-vBubblePosition;
        float lightDistance=max(length(dl),0.02);
        vec3 L=dl/lightDistance;
        float cone=smoothstep(uCone,1.0,dot(-L,uLightDir));
        vec3 h=L+V;
        vec3 H=h/max(length(h),0.0001);
        float highlight=pow(max(dot(N,H),0.0),180.0);
        vec3 glint=uLightColor*highlight*cone*uLightStrength*2.0/(1.0+lightDistance*lightDistance);
        glint*=exp(-vec3(0.34,0.15,0.19)*(eyeDistance+lightDistance));
        vec3 color=mix(refracted,reflected,fresnel)+glint;
        gl_FragColor=vec4(color,vLife*0.94);
      }`,
  }), []);
  useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
  useFrame(({camera,scene,gl})=>{
    if(!mesh.current)return;
    const active=playerWaterState.drowning;
    mesh.current.visible=active;
    if(active&&!wasActive.current){
      camera.getWorldDirection(direction);
      material.uniforms.uOrigin.value.copy(camera.position).addScaledVector(direction,0.34).y-=0.12;
    }
    wasActive.current=active;
    if(!active)return;
    let lens=lensRef.current;
    if(!lens){
      const candidate=scene.getObjectByName("borovsko-underwater-lens");
      if(candidate instanceof THREE.Mesh && candidate.material instanceof THREE.ShaderMaterial){
        lens=candidate; lensRef.current=lens;
      }
    }
    if(!lens){mesh.current.visible=false;return;}
    material.uniforms.uScene.value=lens.material.uniforms.tRefraction.value;
    material.uniforms.uDepth.value=lens.material.uniforms.tDepth.value;
    material.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    material.uniforms.uEye.value.copy(camera.position);
    gl.getDrawingBufferSize(material.uniforms.uResolution.value);
    material.uniforms.uAge.value=playerWaterState.drowningElapsed;
    const light=scene.userData.investigatorFlashlight as THREE.SpotLight|undefined;
    material.uniforms.uLightStrength.value=light?.visible?light.intensity/650:0;
    if(light){light.getWorldPosition(material.uniforms.uLightPos.value);
      light.target.getWorldPosition(material.uniforms.uLightDir.value);
      material.uniforms.uLightDir.value.sub(material.uniforms.uLightPos.value).normalize();
      material.uniforms.uLightColor.value.copy(light.color);material.uniforms.uCone.value=Math.cos(light.angle);}
  });
  return <instancedMesh name="borovsko-drowning-bubbles" ref={mesh} args={[geometry,material,COUNT]}
    visible={false} frustumCulled={false} renderOrder={111} />;
}
