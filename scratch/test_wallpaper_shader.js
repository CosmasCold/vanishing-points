const THREE = require('three');

const mat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.94,
  metalness: 0.0,
});

mat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    'void main() {',
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;
    void main() {
    `
  );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    `
    #include <begin_vertex>
    vWallpaperWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vWallpaperWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    `
  );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <uv_vertex>',
    `
    #include <uv_vertex>
    {
      vec3 _wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vec3 _wn = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
      float _S = 1.25;
      float _u = abs(_wn.z) > 0.5 ? _wp.x / _S : _wp.z / _S;
      float _v = (_wp.y - 0.60) / _S;
      vec2 _worldUv = vec2(_u, _v);
      #ifdef USE_MAP
      vMapUv = _worldUv;
      #endif
      #ifdef USE_NORMALMAP
      vNormalMapUv = _worldUv;
      #endif
      #ifdef USE_ROUGHNESSMAP
      vRoughnessMapUv = _worldUv;
      #endif
      #ifdef USE_AOMAP
      vAoMapUv = _worldUv;
      #endif
    }
    `
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    'void main() {',
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;

    float wpHash3(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }

    float wpNoise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = wpHash3(i + vec3(0.0, 0.0, 0.0));
      float n100 = wpHash3(i + vec3(1.0, 0.0, 0.0));
      float n010 = wpHash3(i + vec3(0.0, 1.0, 0.0));
      float n110 = wpHash3(i + vec3(1.0, 1.0, 0.0));
      float n001 = wpHash3(i + vec3(0.0, 0.0, 1.0));
      float n101 = wpHash3(i + vec3(1.0, 0.0, 1.0));
      float n011 = wpHash3(i + vec3(0.0, 1.0, 1.0));
      float n111 = wpHash3(i + vec3(1.0, 1.0, 1.0));
      return mix(
        mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
        mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
        f.z
      );
    }

    float wpFbm3(vec3 p) {
      float v = 0.0;
      v += 0.500 * wpNoise3(p);
      v += 0.250 * wpNoise3(p * 2.03 + vec3(1.2, 3.4, 5.6));
      v += 0.125 * wpNoise3(p * 4.07 + vec3(7.8, 9.1, 2.3));
      v += 0.0625 * wpNoise3(p * 8.15 + vec3(4.5, 6.7, 8.9));
      return v / 0.9375;
    }

    void main() {
    `
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `
    #include <map_fragment>
    vec3 wPos = vWallpaperWorldPos;
    float heightAboveFloor = clamp((wPos.y - 0.60) / 3.05, 0.0, 1.0);
    float dampGradient = 1.0 - smoothstep(0.0, 0.38, heightAboveFloor);
    float dampNoise = wpFbm3(vec3(wPos.x * 2.5, wPos.y * 0.8, wPos.z * 2.5) + vec3(12.3, 4.5, 6.7));
    float dampness = clamp(dampGradient * (0.5 + 0.8 * dampNoise), 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62 + vec3(0.02, 0.02, 0.015), dampness * 0.75);

    float broadMottle = wpFbm3(wPos * 0.35 + vec3(33.1, 19.4, 52.8));
    diffuseColor.rgb *= (0.85 + 0.28 * broadMottle);

    float runNoise = wpFbm3(vec3(wPos.x * 1.5, wPos.y * 0.35, wPos.z * 1.5) + vec3(7.1, 41.2, 13.9));
    float waterStain = smoothstep(0.55, 0.68, runNoise);
    float waterStainEdge = max(0.0, smoothstep(0.66, 0.69, runNoise) - smoothstep(0.69, 0.72, runNoise));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.68, 0.58), waterStain * 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.19, 0.15), waterStainEdge * 0.4);

    float peelBase = wpFbm3(wPos * 0.75 + vec3(81.3, 12.7, 45.2));
    float tearNoise = wpNoise3(wPos * 6.5);
    float peelMetric = peelBase + (tearNoise - 0.5) * 0.18;
    float peelThreshold = 0.36 + 0.15 * dampness;
    float isPeeled = smoothstep(peelThreshold, peelThreshold - 0.04, peelMetric);
    float peelEdge = smoothstep(peelThreshold + 0.03, peelThreshold, peelMetric) * smoothstep(peelThreshold - 0.04, peelThreshold, peelMetric);

    vec3 plasterColor = vec3(0.48, 0.45, 0.39) + (wpNoise3(wPos * 12.0) - 0.5) * 0.05;
    diffuseColor.rgb = mix(diffuseColor.rgb, plasterColor, isPeeled);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.10, 0.08), peelEdge * 0.75);
    `
  );
};

// Simulate Three.js compilation test
const dummyShader = {
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms),
};

mat.onBeforeCompile(dummyShader);
console.log('Shader modifications applied successfully!');
console.log('Vertex shader contains vWallpaperWorldPos:', dummyShader.vertexShader.includes('vWallpaperWorldPos'));
console.log('Fragment shader contains wpFbm3:', dummyShader.fragmentShader.includes('wpFbm3'));
