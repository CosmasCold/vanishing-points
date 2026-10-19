import * as THREE from "three";

export interface GroundFogOptions {
  baseY?: number;       // Ground elevation where fog is densest (default: -2.0)
  topY?: number;        // Maximum elevation where fog fades into clear air (default: 7.5)
  density?: number;     // Ground mist density coefficient (default: 0.042)
  color?: THREE.ColorRepresentation; // Fog color tint (default: 0x07111a cool coastal dark mist)
  driftSpeed?: number;  // Multiplier for wind drift speed (default: 1.0)
  noiseScale?: number;  // Spatial frequency of fog billows (default: 0.055)
}

export const sharedGroundFogUniforms = {
  uTime: { value: 0 },
  uGroundFogBaseY: { value: 0.0 },
  uGroundFogTopY: { value: 4.8 },
  uGroundFogDensity: { value: 0.075 },
  uGroundFogColor: { value: new THREE.Color(0x354754) },
};

const GROUND_FOG_MARKER = "ST_ELMO_GROUND_MIST_PATCH";

export function applyGroundMistToMaterial(
  material: THREE.Material & {
    onBeforeCompile?: (shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) => void;
    customProgramCacheKey?: () => string;
    userData: Record<string, unknown>;
  },
  options: GroundFogOptions = {}
): void {
  if (!material || !material.userData) return;
  if (
    material instanceof THREE.MeshDepthMaterial ||
    material instanceof THREE.MeshDistanceMaterial ||
    material instanceof THREE.MeshBasicMaterial
  ) {
    return;
  }
  if (material.userData.stElmoGroundMistApplied) return;
  material.userData.stElmoGroundMistApplied = true;

  // Configure options if provided
  if (options.baseY !== undefined) sharedGroundFogUniforms.uGroundFogBaseY.value = options.baseY;
  if (options.topY !== undefined) sharedGroundFogUniforms.uGroundFogTopY.value = options.topY;
  if (options.density !== undefined) sharedGroundFogUniforms.uGroundFogDensity.value = options.density;
  if (options.color !== undefined) sharedGroundFogUniforms.uGroundFogColor.value.set(options.color);

  const originalOnBeforeCompile = material.onBeforeCompile;
  const originalCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(material) : "";
    return `${prev}|${GROUND_FOG_MARKER}`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(material, shader, renderer);
    if (shader.fragmentShader.includes(GROUND_FOG_MARKER)) return;

    // 1. Share Uniform References (Zero-copy, synchronized across all materials)
    shader.uniforms.uTime = sharedGroundFogUniforms.uTime;
    shader.uniforms.uGroundFogBaseY = sharedGroundFogUniforms.uGroundFogBaseY;
    shader.uniforms.uGroundFogTopY = sharedGroundFogUniforms.uGroundFogTopY;
    shader.uniforms.uGroundFogDensity = sharedGroundFogUniforms.uGroundFogDensity;
    shader.uniforms.uGroundFogColor = sharedGroundFogUniforms.uGroundFogColor;

    // 2. Vertex Shader: Export world position varying
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vCustomWorldPosition;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 stElmoMistWorldPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  stElmoMistWorldPos = instanceMatrix * stElmoMistWorldPos;
#endif
stElmoMistWorldPos = modelMatrix * stElmoMistWorldPos;
vCustomWorldPosition = stElmoMistWorldPos.xyz;
`
    );

    // 3. Fragment Shader: Inject Noise Function in <fog_pars_fragment>
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_pars_fragment>",
      `#include <fog_pars_fragment>
// ${GROUND_FOG_MARKER}
varying vec3 vCustomWorldPosition;
uniform float uTime;
uniform float uGroundFogBaseY;
uniform float uGroundFogTopY;
uniform float uGroundFogDensity;
uniform vec3 uGroundFogColor;

float groundMistHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float groundMistNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = groundMistHash(i);
  float b = groundMistHash(i + vec2(1.0, 0.0));
  float c = groundMistHash(i + vec2(0.0, 1.0));
  float d = groundMistHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float groundMistFBM(vec2 p) {
  return groundMistNoise(p) * 0.65 + groundMistNoise(p * 2.05 + 1.7) * 0.35;
}
`
    );

    // 4. Fragment Shader: Height Attenuation + Noise + Early-Exit in <fog_fragment>
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
#ifdef USE_FOG
  #if defined( FOG_EXP2 )
    float baseFogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float baseFogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif

  // 4. EARLY-EXIT PERFORMANCE BOUND:
  // If fragment is above the fog ceiling, completely skip procedural noise calculations
  if (vCustomWorldPosition.y < uGroundFogTopY) {
    // 2. HEIGHT ATTENUATION:
    // Strictly bound to world Y. 1.0 at ground/cliff level, smooth decay to 0.0 at topY
    float fogHeightSpan = max(0.1, uGroundFogTopY - uGroundFogBaseY);
    float normY = clamp((vCustomWorldPosition.y - uGroundFogBaseY) / fogHeightSpan, 0.0, 1.0);
    float heightAttenuation = smoothstep(1.0, 0.0, normY);

    // 3. 2D PROCEDURAL DRIFT NOISE:
    // Rolling mist billows drifting slowly across the coastal terrain in the Pacific wind
    vec2 driftUv = vCustomWorldPosition.xz * 0.055 + vec2(uTime * 0.032, uTime * 0.015);
    float mistPuff = groundMistFBM(driftUv);

    // Combine height attenuation, distance depth, and rolling noise billows
    float groundMistDensity = heightAttenuation * (0.40 + 0.60 * mistPuff);
    float mistFactor = baseFogFactor * (0.30 + 0.70 * groundMistDensity);
    vec3 activeFogColor = mix(fogColor, uGroundFogColor, heightAttenuation * (0.75 + 0.25 * mistPuff));

    // Blend low coastal ground mist into final fragment color
    gl_FragColor.rgb = mix(gl_FragColor.rgb, activeFogColor, clamp(mistFactor, 0.0, 0.88));
  } else {
    // Above fog layer: clear upper air fading gently into ambient distance fog
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, baseFogFactor * 0.40);
  }
#endif
`
    );
  };
}
