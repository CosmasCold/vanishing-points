import type * as THREE from 'three';

/** One cube face per frame, paced by GPU completion rather than twelve arbitrary
 * frames. Zero timeout never waits for the GPU on the JavaScript thread. */
export class ArchiveProbePacer {
  private fence: WebGLSync | null = null;
  private readonly context: WebGL2RenderingContext;
  constructor(context: WebGL2RenderingContext | WebGLRenderingContext) {
    if (!('fenceSync' in context)) throw new Error('Archive reflections require the renderer WebGL2 context');
    this.context = context as WebGL2RenderingContext;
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
 * including failure. Composer frames can run between any two capture steps.
 *
 * Every face is cleared explicitly. `renderer.autoClear` is false for the whole
 * Archive session because the post-processing composer's auto-clear guard owns
 * it, so `CubeCamera.update()`-style implicit clearing never happens here. A
 * face drawn onto an uncleared attachment keeps the driver's initial attachment
 * contents: the shared colour attachment is never written where the depth test
 * rejects a fragment, and a freshly allocated depth renderbuffer starts at 0.0
 * (nearest), which rejects every fragment. That produced an empty or partly
 * stale environment cubemap and therefore a wrong PMREM environment — visible
 * as discoloured, morphing reflections across the whole room. */
export function renderArchiveProbeFace(renderer: THREE.WebGLRenderer, scene: THREE.Scene,
  camera: THREE.Camera, target: THREE.WebGLCubeRenderTarget, face: number, mip: number) {
  const previous = { target: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(),
    mip: renderer.getActiveMipmapLevel(), xr: renderer.xr.enabled,
    autoShadow: renderer.shadowMap.autoUpdate, shadowUpdate: renderer.shadowMap.needsUpdate };
  const mipmaps = target.texture.generateMipmaps;
  try {
    renderer.xr.enabled = false;
    // Match CubeCamera.update: generate mipmaps only once all six faces exist.
    target.texture.generateMipmaps = face === 5 && mipmaps;
    renderer.setRenderTarget(target, face, mip);
    // Colour + depth, independent of the renderer-wide autoClear flag.
    renderer.clear(true, true, false);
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
