
"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

export interface RainSystemProps {
  /** Quantidade total de partículas de chuva */
  count?: number;
  /** Dimensões do volume centrado na câmara [largura, altura, profundidade] em metros */
  volumeSize?: [number, number, number];
  /** Vetor de velocidade e direção do vento */
  windTilt?: [number, number, number];
  /** Multiplicador base de comprimento do rastro */
  streakLength?: number;
  /** Opacidade base */
  opacity?: number;
  /** Distância mínima de fade da câmara para evitar cortes secos */
  nearFadeDistance?: number;
  /** Tonalidade da chuva */
  color?: string;
  /** Abertura do cone de iluminação da lanterna (cosseno do semi-ângulo, padrão: ~0.82) */
  flashlightSpotCutoff?: number;
}

export default function RainSystem({
  count = 14000,
  volumeSize = [36, 20, 36],
  windTilt = [3.2, -22.0, 2.5],
  streakLength = 0.95,
  opacity = 0.42,
  nearFadeDistance = 0.8,
  color = "#d6e6f5",
  flashlightSpotCutoff = 0.82,
}: RainSystemProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  // 1. Geometria instanciada com variação de escala, turbulência e velocidade
  const geometry = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry();

    // Quad base 2D alinhado na vertical [-0.5 .. 0.5]
    const positions = new Float32Array([
      -0.5, -0.5, 0,
       0.5, -0.5, 0,
       0.5,  0.5, 0,
      -0.5, -0.5, 0,
       0.5,  0.5, 0,
      -0.5,  0.5, 0,
    ]);

    const uvs = new Float32Array([
      0, 0,
      1, 0,
      1, 1,
      0, 0,
      1, 1,
      0, 1,
    ]);

    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));

    // Atributos por instância
    const aOffset = new Float32Array(count * 3);
    const aSpeed = new Float32Array(count);
    const aScale = new Float32Array(count);
    const aWander = new Float32Array(count * 2);

    // Fábrica de gerador pseudo-aleatório isolado para cumprir regras de imutabilidade do React
    const createPRNG = (initialSeed: number) => {
      let s = initialSeed;
      return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
      };
    };

    const rnd = createPRNG(19420314);

    const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t;

    for (let i = 0; i < count; i++) {
      aOffset[i * 3 + 0] = (rnd() - 0.5) * volumeSize[0];
      aOffset[i * 3 + 1] = (rnd() - 0.5) * volumeSize[1];
      aOffset[i * 3 + 2] = (rnd() - 0.5) * volumeSize[2];

      // Variação de velocidade de queda
      aSpeed[i] = 0.85 + rnd() * 0.45;

      // Escala variável: maior parte são finas, algumas são maiores em primeiro plano
      const sizeRoll = rnd();
      aScale[i] = sizeRoll > 0.92 ? 1.45 : mix(0.55, 1.0, sizeRoll);

      // Desvio turbulento individual do vento
      aWander[i * 2 + 0] = (rnd() - 0.5) * 1.6;
      aWander[i * 2 + 1] = (rnd() - 0.5) * 1.6;
    }

    geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(aOffset, 3));
    geo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(aSpeed, 1));
    geo.setAttribute("aScale", new THREE.InstancedBufferAttribute(aScale, 1));
    geo.setAttribute("aWander", new THREE.InstancedBufferAttribute(aWander, 2));

    return geo;
  }, [count, volumeSize]);

  // 2. Material Shader customizado
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: new THREE.Vector3() },
        uCameraDirection: { value: new THREE.Vector3() },
        uVolumeSize: { value: new THREE.Vector3(...volumeSize) },
        uWindTilt: { value: new THREE.Vector3(...windTilt) },
        uStreakLength: { value: streakLength },
        uNearFadeDist: { value: nearFadeDistance },
        uRainColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
        uSpotCutoff: { value: flashlightSpotCutoff },
      },
      vertexShader: `
        attribute vec3 aOffset;
        attribute float aSpeed;
        attribute float aScale;
        attribute vec2 aWander;

        uniform float uTime;
        uniform vec3 uCameraPosition;
        uniform vec3 uCameraDirection;
        uniform vec3 uVolumeSize;
        uniform vec3 uWindTilt;
        uniform float uStreakLength;
        uniform float uNearFadeDist;

        varying vec2 vUv;
        varying float vDistToCam;
        varying float vLightFactor;

        void main() {
          vUv = uv;

          // Velocidade com rajada individual de vento turbulento
          vec3 velocity = (uWindTilt + vec3(aWander.x, 0.0, aWander.y)) * aSpeed;

          // Posição no tempo com wrap toroidal contínuo à volta da câmara
          vec3 p = aOffset + velocity * uTime;
          p = uCameraPosition + mod(p - uCameraPosition + uVolumeSize * 0.5, uVolumeSize) - uVolumeSize * 0.5;

          // Orientação cilíndrica com billboard
          vec3 tangent = normalize(velocity);
          vec3 toCam = normalize(uCameraPosition - p);
          vec3 bitangent = normalize(cross(tangent, toCam));

          // Espessura fina e estiramento dependente da velocidade
          float width = 0.0075 * aScale;
          float lengthStretch = uStreakLength * aSpeed * aScale;

          vec3 worldVertexPos = p 
            + bitangent * (position.x * width) 
            + tangent * (position.y * lengthStretch);

          vDistToCam = length(uCameraPosition - worldVertexPos);

          // Cálculo do cone da lanterna no espaço de mundo
          vec3 dirToDrop = normalize(worldVertexPos - uCameraPosition);
          float cosAngle = dot(dirToDrop, uCameraDirection);
          
          // O centro do feixe de luz realça as gotas; a periferia desvanece
          vLightFactor = smoothstep(0.72, 0.94, cosAngle);

          gl_Position = projectionMatrix * viewMatrix * vec4(worldVertexPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uRainColor;
        uniform float uOpacity;
        uniform float uNearFadeDist;

        varying vec2 vUv;
        varying float vDistToCam;
        varying float vLightFactor;

        void main() {
          // Perfil transversal suave para evitar aspeto de fita poligonal
          float edgeAlpha = smoothstep(0.0, 0.5, 1.0 - abs(vUv.x - 0.5) * 2.0);

          // Perfil longitudinal: cabeça pontiaguda e cauda com atenuação de motion-blur
          float head = smoothstep(0.0, 0.08, vUv.y);
          float tail = smoothstep(1.0, 0.25, vUv.y);
          float streakProfile = head * tail;

          // Fade de proximidade suave contra a lente
          float nearFade = smoothstep(uNearFadeDist, uNearFadeDist + 1.2, vDistToCam);

          // A chuva só é visível com claridade no cone da lanterna
          float illumination = mix(0.04, 1.0, vLightFactor);

          // Brilho especular extra no núcleo dos pingos dentro do feixe de luz
          vec3 finalColor = uRainColor * (1.0 + vLightFactor * 1.5);

          float finalAlpha = edgeAlpha * streakProfile * nearFade * uOpacity * illumination;

          if (finalAlpha < 0.004) discard;

          gl_FragColor = vec4(finalColor, finalAlpha);
        }
      `,
    });
  }, [volumeSize, windTilt, streakLength, nearFadeDistance, color, opacity, flashlightSpotCutoff]);

  useEffect(() => {
    materialRef.current = material;
  }, [material]);

  const camDirection = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const mat = materialRef.current;
    if (mat) {
      mat.uniforms.uTime.value += delta;
      mat.uniforms.uCameraPosition.value.copy(state.camera.position);

      state.camera.getWorldDirection(camDirection);
      mat.uniforms.uCameraDirection.value.copy(camDirection);
    }
  });

  return (
    <mesh
      name="gpu-instanced-rain-system"
      geometry={geometry}
      material={material}
      frustumCulled={false}
    />
  );
}
