import * as THREE from 'three';
import { Pass } from 'postprocessing';

function isFiniteMatrix(matrix: THREE.Matrix4): boolean {
  const elements = matrix.elements;
  for (let i = 0; i < 16; i++) if (!Number.isFinite(elements[i])) return false;
  return true;
}

const vertexShader = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;

export const TEMPORAL_EDGE_FRAGMENT = `
varying vec2 vUv;
uniform sampler2D currentColor, currentDepth, historyColor;
uniform mat4 inverseViewProjection, previousViewProjection, previousView, currentView;
uniform vec2 texel;
uniform float historyValid, frameValid;
// Values outside the half-float representable range (including NaN, which fails
// both comparisons) are dropped instead of being fed back into history.
vec3 sanitizeColor(vec3 c){
  return (c.r>=0.0&&c.r<=60000.0&&c.g>=0.0&&c.g<=60000.0&&c.b>=0.0&&c.b<=60000.0)?c:vec3(0.0);
}
void main(){
  vec3 center=sanitizeColor(texture2D(currentColor,vUv).rgb);
  float depth=texture2D(currentDepth,vUv).r;
  vec4 world=inverseViewProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);
  world/=world.w;
  float viewDepth=-(currentView*world).z;
  vec4 previousClip=previousViewProjection*world;
  vec2 historyUv=previousClip.xy/max(previousClip.w,0.00001)*0.5+0.5;
  vec4 history=texture2D(historyColor,clamp(historyUv,texel*0.5,1.0-texel*0.5));
  float expectedDepth=-(previousView*world).z;
  float valid=historyValid*frameValid;
  valid*=step(texel.x*0.5,historyUv.x)*step(historyUv.x,1.0-texel.x*0.5);
  valid*=step(texel.y*0.5,historyUv.y)*step(historyUv.y,1.0-texel.y*0.5);
  valid*=step(0.00001,previousClip.w)*step(depth,0.999999);
  // Reject disocclusions using metric depth, not quantized device depth near1.
  valid*=1.0-smoothstep(max(0.015,expectedDepth*0.003),max(0.04,expectedDepth*0.01),abs(history.a-expectedDepth));
  // The neighbourhood clip happens in linear HDR. Normalising the history by its
  // own maximum (compress/expand around a 0..1 range) made the resolve a
  // non-conservative feedback loop: mixing in the compressed domain and expanding
  // by a different maximum amplified the brightest structures every frame, which
  // is how a slightly stale frame could drift in brightness and hue instead of
  // settling. A convex blend of clipped linear values cannot gain energy.
  vec3 low=vec3(60000.0),high=vec3(0.0),mean=vec3(0.0),second=vec3(0.0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 c=sanitizeColor(texture2D(currentColor,clamp(vUv+vec2(float(x),float(y))*texel,texel*0.5,1.0-texel*0.5)).rgb);
    low=min(low,c);high=max(high,c);mean+=c;second+=c*c;
  }
  mean/=9.0;second/=9.0;
  vec3 sigma=sqrt(max(second-mean*mean,vec3(0.0)));
  vec3 lower=max(low,mean-1.25*sigma),upper=min(high,mean+1.25*sigma);
  vec3 old=sanitizeColor(history.rgb);
  // Clip along the color vector to avoid independently changing RGB hue.
  vec3 boxCenter=(lower+upper)*0.5,extent=max((upper-lower)*0.5,vec3(0.0001));
  vec3 offset=old-boxCenter;
  float outside=max(max(abs(offset.x/extent.x),abs(offset.y/extent.y)),abs(offset.z/extent.z));
  old=boxCenter+offset/max(1.0,outside);
  float motionPixels=length((historyUv-vUv)/texel);
  // Moving light/rain remains responsive; small head motion retains history.
  float reactive=smoothstep(0.08,0.35,clamp(length(center-old)/max(length(center)+length(old),0.0001),0.0,1.0));
  float currentWeight=mix(0.12,0.35,clamp(motionPixels/12.0+reactive,0.0,1.0));
  vec3 resolved=mix(center,mix(center,old,1.0-currentWeight),valid);
  gl_FragColor=vec4(sanitizeColor(resolved),min(max(viewDepth,0.0),65000.0));
}`;

/** Temporal shading stability for native camera motion. No camera jitter or
 * projection changes. History is HDR RGB plus metric view depth in alpha. */
export class TemporalEdgeResolvePass extends Pass {
  private read = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
  private write = this.read.clone();
  private resolve: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private valid = false; // Indicates if history is valid
  private idleFrameCount = 0; // Counts consecutive idle frames
  private previousPosition = new THREE.Vector3();
  private previousRotation = new THREE.Quaternion();
  private previousProjection = new THREE.Matrix4();
  private vp = new THREE.Matrix4();
  private position = new THREE.Vector3();
  private rotation = new THREE.Quaternion();
  private depth: THREE.Texture | null = null;

  constructor(private viewCamera: THREE.Camera) {
    super('TemporalEdgeResolvePass');
    this.needsDepthTexture=true;
    this.read.texture.name='Archive.TemporalHistory';
    this.write.texture.name='Archive.TemporalResolve';
    this.resolve=new THREE.ShaderMaterial({vertexShader,fragmentShader:TEMPORAL_EDGE_FRAGMENT,
      depthTest:false,depthWrite:false,toneMapped:false,uniforms:{
        currentColor:{value:null},currentDepth:{value:null},historyColor:{value:null},
        inverseViewProjection:{value:new THREE.Matrix4()},previousViewProjection:{value:new THREE.Matrix4()},
        previousView:{value:new THREE.Matrix4()},currentView:{value:new THREE.Matrix4()},
        texel:{value:new THREE.Vector2(1,1)},historyValid:{value:0},frameValid:{value:0},
      }});
    this.copy=new THREE.ShaderMaterial({vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{resolved:{value:null}},fragmentShader:'varying vec2 vUv;uniform sampler2D resolved;void main(){gl_FragColor=vec4(texture2D(resolved,vUv).rgb,1.0);}'});
    this.fullscreenMaterial=this.resolve;
  }

  setDepthTexture(texture: THREE.Texture | null) { this.depth=texture; this.valid=false; }
  getDepthTexture() { return this.depth!; }
  setSize(width:number,height:number) {
    if(this.read.width===width&&this.read.height===height)return;
    this.read.setSize(width,height);this.write.setSize(width,height);
    this.resolve.uniforms.texel.value.set(1/width,1/height);this.valid=false;
  }
  reset(){this.valid=false;}

  render(renderer:THREE.WebGLRenderer,input:THREE.WebGLRenderTarget,output:THREE.WebGLRenderTarget,deltaTime=0) {
    const camera=this.viewCamera,u=this.resolve.uniforms;
    camera.updateMatrixWorld();
    // Reprojecting through a non-finite matrix writes NaNs into history, which
    // then persists and smears every following frame. Refuse the history sample
    // for such a frame instead of poisoning it.
    const frameValid=isFiniteMatrix(camera.matrixWorld)&&isFiniteMatrix(camera.projectionMatrix);
    if(!frameValid)this.valid=false;
    this.position.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldQuaternion(this.rotation);
    // Reset on teleport/camera cuts and large projection changes, not breathing.
    // Determine if camera is essentially idle (no movement, no projection change).
    const isIdle = deltaTime <= 0.25 &&
                    this.position.distanceToSquared(this.previousPosition) <= 0.0001 &&
                    Math.abs(this.rotation.dot(this.previousRotation)) >= 0.9999 &&
                    Math.abs(camera.projectionMatrix.elements[5] - this.previousProjection.elements[5]) <= 0.001 &&
                    Math.abs(camera.projectionMatrix.elements[8] - this.previousProjection.elements[8]) <= 0.001 &&
                    Math.abs(camera.projectionMatrix.elements[9] - this.previousProjection.elements[9]) <= 0.001;

    // If idle for many frames, consider history invalid to prevent drift.
    if (isIdle) {
      this.idleFrameCount++;
      if (this.idleFrameCount > 300) {
        this.valid = false;
      }
    } else {
      this.idleFrameCount = 0;
      // Reset history on significant camera motion or projection change.
      if (deltaTime > 0.25 ||
          this.position.distanceToSquared(this.previousPosition) > 1 ||
          Math.abs(this.rotation.dot(this.previousRotation)) < 0.98 ||
          Math.abs(camera.projectionMatrix.elements[5] - this.previousProjection.elements[5]) > 0.1 ||
          Math.abs(camera.projectionMatrix.elements[8] - this.previousProjection.elements[8]) > 0.1 ||
          Math.abs(camera.projectionMatrix.elements[9] - this.previousProjection.elements[9]) > 0.1) {
        this.valid = false;
      }
    }


    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    u.currentColor.value=input.texture;u.currentDepth.value=this.depth;
    u.historyColor.value=this.read.texture;u.historyValid.value=this.valid&&this.depth?1:0;
    u.frameValid.value=frameValid?1:0;
    u.currentView.value.copy(camera.matrixWorldInverse);
    u.inverseViewProjection.value.copy(this.vp).invert();
    this.fullscreenMaterial=this.resolve;
    renderer.setRenderTarget(this.write);renderer.render(this.scene,this.camera);
    this.copy.uniforms.resolved.value=this.write.texture;
    this.fullscreenMaterial=this.copy;
    renderer.setRenderTarget(this.renderToScreen?null:output);renderer.render(this.scene,this.camera);
    [this.read,this.write]=[this.write,this.read];
    u.previousViewProjection.value.copy(this.vp);u.previousView.value.copy(camera.matrixWorldInverse);
    this.previousPosition.copy(this.position);this.previousRotation.copy(this.rotation);
    this.previousProjection.copy(camera.projectionMatrix);this.valid=!!this.depth&&frameValid;
  }

  dispose(){
    this.read.dispose();this.write.dispose();this.resolve.dispose();this.copy.dispose();
    // Keep the shared fullscreen mesh intact: React effect replay may reuse
    // this pass. Three reallocates disposed targets/materials on the next draw.
    this.valid=false;
  }
}
