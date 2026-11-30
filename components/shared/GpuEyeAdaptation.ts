import * as THREE from "three";

/** Center-weighted log luminance metering; only two persistent 1px GPU targets. */
export class GpuEyeAdaptation {
  private targets = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  }));
  private index = 0;
  private ready = false;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private geometry = new THREE.PlaneGeometry(2, 2);
  private material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      frame: new THREE.Uniform<THREE.Texture | null>(null),
      history: new THREE.Uniform<THREE.Texture | null>(null),
      dt: new THREE.Uniform(0), ready: new THREE.Uniform(false),
    },
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D frame;
      uniform sampler2D history;
      uniform float dt;
      uniform bool ready;
      void main() {
        float sum = 0.0;
        float weights = 0.0;
        // Area-smoothed 5x5 layout: 4 bilinear sub-taps per cell prevent
        // single-pixel specular sparks from spiking the logarithmic sum.
        for (int y = -2; y <= 2; y++) {
          for (int x = -2; x <= 2; x++) {
            vec2 p = vec2(float(x), float(y));
            float w = exp(-dot(p, p) * 0.55);
            vec2 center = vec2(0.5) + p * 0.18;
            vec3 c0 = texture2D(frame, center + vec2(-0.012, -0.012)).rgb;
            vec3 c1 = texture2D(frame, center + vec2( 0.012, -0.012)).rgb;
            vec3 c2 = texture2D(frame, center + vec2(-0.012,  0.012)).rgb;
            vec3 c3 = texture2D(frame, center + vec2( 0.012,  0.012)).rgb;
            vec3 c = (c0 + c1 + c2 + c3) * 0.25;
            float l = dot(max(c, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
            // A malformed source pixel must not poison the persistent history.
            // Comparisons reject NaN as well as infinities on WebGL2 drivers.
            if (!(l >= 0.0 && l <= 65504.0)) continue;
            // Winsorized log metering: tiny bright practicals and black sky
            // pixels cannot dominate adaptation or flatten a deliberately dark room.
            sum += log(clamp(l, 0.004, 1.8)) * w;
            weights += w;
          }
        }
        float target = weights > 0.0001 ? clamp(0.18 / exp(sum / weights), 0.75, 1.8) : 1.0;
        float previous = ready ? texture2D(history, vec2(0.5)).r : 1.0;
        if (!(previous >= 0.75 && previous <= 1.8)) previous = 1.0;
        float rate = target < previous ? 2.0 : 0.65;
        float exposure = mix(previous, target, 1.0 - exp(-rate * dt));
        gl_FragColor = vec4(exposure, 0.0, 0.0, 1.0);
      }
    `,
  });

  constructor() {
    const quad = new THREE.Mesh(this.geometry, this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  reset() { this.ready = false; }

  update(renderer: THREE.WebGLRenderer, input: THREE.Texture, delta: number) {
    const previousTarget = renderer.getRenderTarget();
    const previousXr = renderer.xr.enabled;
    const uniforms = this.material.uniforms;
    uniforms.frame.value = input;
    uniforms.history.value = this.targets[1 - this.index].texture;
    uniforms.dt.value = Math.min(Math.max(delta, 0), 0.1);
    uniforms.ready.value = this.ready;
    const target = this.targets[this.index];
    try {
      renderer.xr.enabled = false;
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.xr.enabled = previousXr;
    }
    this.index = 1 - this.index;
    this.ready = true;
    return target.texture;
  }

  dispose() {
    this.targets.forEach((target) => target.dispose());
    this.geometry.dispose();
    this.material.dispose();
  }
}
