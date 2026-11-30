import type * as THREE from 'three';

/** One cube face per frame, paced by GPU completion rather than twelve arbitrary
 * frames. Zero timeout never waits for the GPU on the JavaScript thread. */
export class ArchiveProbePacer {
  private fence: WebGLSync | null = null;
  private readonly context: WebGL2RenderingContext;
  constructor(context: WebGL2RenderingContext | WebGLRenderingContext) {
    if (!('fenceSync' in context)) throw new Error('Archive reflections require the renderer WebGL2 context');
    this.context = context;
  }

  ready() {
    if (!this.fence) return true;
    const result = this.context.clientWaitSync(this.fence, 0, 0);
    if (result === this.context.TIMEOUT_EXPIRED) return false;
    this.dispose();
    if (result === this.context.WAIT_FAILED) throw new Error('Archive reflection GPU fence failed');
    return true;
  }

  submitted() {
    this.dispose();
    this.fence = this.context.fenceSync(this.context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!this.fence) throw new Error('Archive reflection GPU fence could not be created');
    this.context.flush();
  }

  dispose() {
    if (this.fence) this.context.deleteSync(this.fence);
    this.fence = null;
  }
}

/** A progressive capture must relinquish renderer ownership after EVERY face,
 * including failure. Composer frames can run between any two capture steps. */
export function renderArchiveProbeFace(renderer: THREE.WebGLRenderer, scene: THREE.Scene,
  camera: THREE.Camera, target: THREE.WebGLCubeRenderTarget, face: number, mip: number,
  reversedDepth: boolean) {
  const previous = { target: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(),
    mip: renderer.getActiveMipmapLevel(), xr: renderer.xr.enabled,
    autoShadow: renderer.shadowMap.autoUpdate, shadowUpdate: renderer.shadowMap.needsUpdate };
  const mipmaps = target.texture.generateMipmaps;
  try {
    renderer.xr.enabled = false;
    // Match CubeCamera.update: generate mipmaps only once all six faces exist.
    target.texture.generateMipmaps = face === 5 && mipmaps;
    renderer.setRenderTarget(target, face, mip);
    if (reversedDepth && !renderer.autoClear) renderer.clearDepth();
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = face === 0;
    renderer.render(scene, camera);
  } finally {
    target.texture.generateMipmaps = mipmaps;
    renderer.shadowMap.autoUpdate = previous.autoShadow;
    renderer.shadowMap.needsUpdate ||= previous.shadowUpdate;
    renderer.setRenderTarget(previous.target, previous.face, previous.mip);
    renderer.xr.enabled = previous.xr;
  }
}
