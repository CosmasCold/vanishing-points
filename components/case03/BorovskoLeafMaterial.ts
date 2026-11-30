import * as THREE from "three";

export function createElmLeafMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.86, metalness: 0, side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vLeafUv;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvLeafUv = uv;');
    shader.fragmentShader = 'varying vec2 vLeafUv;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
      float midDistance = abs(vLeafUv.x - 0.5);
      float veinWidth = max(fwidth(vLeafUv.x), 0.006);
      float midrib = 1.0 - smoothstep(0.008, 0.008 + veinWidth, midDistance);
      float branchPhase = vLeafUv.y * 12.0 - midDistance * 3.5;
      float branchDistance = abs(fract(branchPhase + 0.5) - 0.5);
      float branchWidth = max(fwidth(branchPhase), 0.025);
      float veins = (1.0 - smoothstep(0.025, 0.025 + branchWidth, branchDistance)) * (1.0 - midrib);
      float mottling = sin(vLeafUv.y * 27.0 + sin(vLeafUv.x * 23.0)) * 0.035;
      diffuseColor.rgb *= 1.0 + mottling - midrib * 0.13 - veins * 0.07;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.72, 0.63),
        smoothstep(0.33, 0.50, midDistance) * 0.45);
      `);
  };
  mat.customProgramCacheKey = () => 'borovsko-elm-leaf-v1';
  return mat;
}
