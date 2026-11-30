"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

const OCEAN_POSITION: [number, number, number] = [0, -6.48, 225];
// TEST PASS 6: lower animated ocean mesh density while preserving the Test 5 sea footprint.
const OCEAN_SIZE: [number, number] = [660, 400];

function generateOceanNormalTexture(): THREE.DataTexture {
  const width = 256;
  const height = 256;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      const v = (y / height) * Math.PI * 2;

      // Restored crisp directional micro-facets for specular catching
      const nx = (Math.sin(u * 3.0) + Math.sin(u * 6.0 + v * 3.0) * 0.45) * 0.28;
      const ny = (Math.cos(v * 3.0) + Math.cos(v * 5.0 - u * 2.0) * 0.45) * 0.28;
      const nz = 1.0;

      const norm = new THREE.Vector3(nx, ny, nz).normalize();

      const idx = (y * width + x) * 4;
      data[idx + 0] = Math.floor((norm.x * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((norm.y * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.floor((norm.z * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export default function StElmoPacificGerstnerOcean() {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const { camera } = useThree();

  const normalTexture = useMemo(() => generateOceanNormalTexture(), []);

  const geometry = useMemo(() => {
    // About 21.5k vertices instead of 41k: fewer animated wave vertices per frame.
    const geo = new THREE.PlaneGeometry(OCEAN_SIZE[0], OCEAN_SIZE[1], 128, 72);
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();
    // Enclose the complete shader displacement, including horizontal chop.
    geo.boundingBox!.expandByScalar(4.2);
    geo.boundingSphere = geo.boundingBox!.getBoundingSphere(new THREE.Sphere());
    return geo;
  }, []);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uNormalMap: { value: normalTexture },
          uCameraPosition: { value: new THREE.Vector3() },
          uCameraDirection: { value: new THREE.Vector3() },
          uFlashlightPosition: { value: new THREE.Vector3() },
          uFlashlightOptics: { value: new THREE.Vector4(0, 1, 0, 65) },
          uDeepColor: { value: new THREE.Color("#02070c") },       // Deep Pacific blue-black
          uShallowColor: { value: new THREE.Color("#051622") },    // Translucent slate shelf water
          uSkyHorizon: { value: new THREE.Color("#162838") },      // Low nocturnal sky reflection
          uSkyZenith: { value: new THREE.Color("#020508") },       // Dark zenith
          uMoonColor: { value: new THREE.Color("#cce0f0") },       // Bright moon glint
          uMoonDir: { value: new THREE.Vector3(0.35, 0.72, -0.6).normalize() },
          uFlashlightColor: { value: new THREE.Color(0xffe6b8) },   // Matches FlashlightRig incandescent beam
        },
      ]),
      vertexShader: `
        #include <fog_pars_vertex>

        uniform float uTime;
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;
        varying vec3 vTangent;
        varying vec3 vBinormal;
        varying float vJacobian;

        struct Wave {
          vec2 dir;
          float steepness;
          float amp;
          float wavelength;
        };

        const int NUM_WAVES = 4;

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vec2 xz = worldPos.xz;

          Wave waves[NUM_WAVES];
          waves[0] = Wave(normalize(vec2(-0.25, -0.96)), 0.52, 1.95, 105.0);
          waves[1] = Wave(normalize(vec2(-0.65, -0.75)), 0.44, 1.20, 62.0);
          waves[2] = Wave(normalize(vec2(0.55, -0.83)), 0.35, 0.65, 34.0);
          waves[3] = Wave(normalize(vec2(-0.40, -0.90)), 0.28, 0.32, 16.0);

          vec3 displaced = vec3(0.0);
          vec3 b = vec3(1.0, 0.0, 0.0);
          vec3 t = vec3(0.0, 0.0, 1.0);
          float g = 9.81;

          float dxdx = 0.0;
          float dxdz = 0.0;
          float dzdx = 0.0;
          float dzdz = 0.0;

          for (int i = 0; i < NUM_WAVES; i++) {
            float k = 6.2831853 / waves[i].wavelength;
            float c = sqrt(g / k) * 0.82;
            vec2 d = waves[i].dir;
            float a = waves[i].amp;
            float q = waves[i].steepness / (k * a * float(NUM_WAVES));

            float theta = k * dot(d, xz) - (c * k) * uTime;
            float s = sin(theta);
            float c_theta = cos(theta);

            displaced.x += q * a * d.x * c_theta;
            displaced.z += q * a * d.y * c_theta;
            displaced.y += a * s;

            float wa = k * a;
            dxdx += q * d.x * d.x * wa * s;
            dxdz += q * d.x * d.y * wa * s;
            dzdx += q * d.y * d.x * wa * s;
            dzdz += q * d.y * d.y * wa * s;

            b.x -= q * d.x * d.x * wa * s;
            b.z -= q * d.x * d.y * wa * s;
            b.y += d.x * wa * c_theta;

            t.x -= q * d.x * d.y * wa * s;
            t.z -= q * d.y * d.y * wa * s;
            t.y += d.y * wa * c_theta;
          }

          vJacobian = (1.0 - dxdx) * (1.0 - dzdz) - (dxdz * dzdx);

          vec3 normal = normalize(cross(t, b));
          vec3 finalPos = position + displaced;
          vec4 finalWorld = modelMatrix * vec4(finalPos, 1.0);

          vWorldPosition = finalWorld.xyz;
          vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          vTangent = normalize((modelMatrix * vec4(b, 0.0)).xyz);
          vBinormal = normalize((modelMatrix * vec4(t, 0.0)).xyz);

          vec4 mvPosition = viewMatrix * finalWorld;
          gl_Position = projectionMatrix * mvPosition;

          #ifdef USE_FOG
            vFogDepth = -mvPosition.z;
          #endif
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>

        uniform sampler2D uNormalMap;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyZenith;
        uniform vec3 uMoonColor;
        uniform vec3 uMoonDir;
        uniform vec3 uFlashlightColor;
        uniform vec3 uCameraPosition;
        uniform vec3 uCameraDirection;
        uniform vec3 uFlashlightPosition;
        uniform vec4 uFlashlightOptics; // outer cosine, inner cosine, intensity, reach
        uniform float uTime;

        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;
        varying vec3 vTangent;
        varying vec3 vBinormal;
        varying float vJacobian;

        void main() {
          vec3 V = normalize(uCameraPosition - vWorldPosition);
          float dist = length(uCameraPosition - vWorldPosition);

          // 1. Dual-band High-Frequency Capillary Wave Perturbation
          // Retains a solid baseline strength even at distance to keep specular sparks alive
          float normalAttenuation = mix(1.0, 0.35, smoothstep(20.0, 220.0, dist));

          vec2 uv1 = vWorldPosition.xz * 0.06 + vec2(uTime * 0.018, uTime * 0.009);
          vec2 uv2 = vWorldPosition.xz * 0.14 - vec2(uTime * 0.028, -uTime * 0.018);

          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
          vec3 localNormal = normalize(vec3((n1.xy + n2.xy) * normalAttenuation * 0.65, 1.0));

          mat3 TBN = mat3(normalize(vTangent), normalize(vBinormal), normalize(vWorldNormal));
          vec3 N = normalize(TBN * localNormal);

          float NdotV = clamp(dot(N, V), 0.001, 1.0);

          // 2. Physical Water Fresnel (F0 = 0.02)
          float F0 = 0.02;
          float fresnel = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);

          // 3. Dynamic Curved Sky Dome Reflection
          vec3 R = reflect(-V, N);
          float horizonFade = smoothstep(-0.1, 0.45, R.y);
          vec3 reflectedSky = mix(uSkyHorizon, uSkyZenith, horizonFade);

          // 4. Dual-Lobe Moon Specular (Sharp mirror glint + broader atmospheric sheen)
          vec3 L = normalize(uMoonDir);
          vec3 H = normalize(V + L);
          float NdotH = max(dot(N, H), 0.0);
          float normalVariance = max(dot(dFdx(N), dFdx(N)), dot(dFdy(N), dFdy(N)));
          float waterRoughness = clamp(sqrt(0.12 * 0.12 + normalVariance * 0.25), 0.12, 0.65);
          float moonSharp = pow(NdotH, mix(160.0, 12.0, waterRoughness)) * 0.06;
          float moonBroad = pow(NdotH, 16.0) * 0.025;
          vec3 moonSpecular = uMoonColor * (moonSharp + moonBroad);

          // 5. Reactive Handheld Flashlight Specular
          vec3 toSurface = vWorldPosition - uFlashlightPosition;
          float lightDist = length(toSurface);
          vec3 dirToSurface = normalize(toSurface);

          // Conical spotlight alignment
          float beamAngleCos = dot(dirToSurface, uCameraDirection);
          float flashCone = smoothstep(uFlashlightOptics.x, uFlashlightOptics.y, beamAngleCos);
          float rangeAtten = pow(clamp(1.0 - pow(lightDist / max(uFlashlightOptics.w, 0.01), 4.0), 0.0, 1.0), 2.0);
          float flashPower = flashCone * rangeAtten * uFlashlightOptics.z / max(lightDist * lightDist, 0.25);

          vec3 flashH = normalize(V - dirToSurface);
          float flashNdotH = max(dot(N, flashH), 0.0);
          float nL = max(dot(N, -dirToSurface), 0.0);
          float alphaGGX = waterRoughness * waterRoughness;
          float alphaSq = alphaGGX * alphaGGX;
          float denom = flashNdotH * flashNdotH * (alphaSq - 1.0) + 1.0;
          float distribution = alphaSq / max(3.14159265 * denom * denom, 0.00001);
          float gv = nL * sqrt(NdotV * NdotV * (1.0 - alphaSq) + alphaSq);
          float gl = NdotV * sqrt(nL * nL * (1.0 - alphaSq) + alphaSq);
          float visibility = 0.5 / max(gv + gl, 0.00001);
          float flashFresnel = 0.02 + 0.98 * pow(1.0 - max(dot(V, flashH), 0.0), 5.0);
          float flashSpec = distribution * visibility * flashFresnel * nL * flashPower;
          vec3 flashlightSpecular = uFlashlightColor * flashSpec;

          // 6. Water Body Absorption and Subsurface Translucency
          float crestHeight = clamp((vWorldPosition.y + 6.48) / 8.24 + 0.5, 0.0, 1.0);
          vec3 waterBody = mix(uDeepColor, uShallowColor, crestHeight);

          // Translucent backlit swell glow (green-blue light trapped in peaks)
          float sssFactor = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * crestHeight;
          waterBody += vec3(0.02, 0.12, 0.16) * sssFactor * 0.8;

          // 7. Composite Surface
          vec3 surfaceColor = mix(waterBody, reflectedSky, fresnel);
          surfaceColor += moonSpecular + flashlightSpecular;

          // 8. Dynamic Breaking Crest Foam
          float compression = 1.0 - smoothstep(0.65, 0.96, vJacobian);
          float foamBreakup = smoothstep(0.32, 0.70, texture2D(uNormalMap, uv1 * 0.42 + uv2 * 0.18).r);
          float foamMask = compression * smoothstep(0.35, 0.72, crestHeight) * foamBreakup;
          vec3 foamColor = vec3(0.42, 0.49, 0.51) * (0.045 + flashPower * nL * 0.20);
          vec3 finalColor = mix(surfaceColor, foamColor, foamMask * 0.55);

          gl_FragColor = vec4(finalColor, 1.0);

          #include <fog_fragment>
        }
      `,
      side: THREE.FrontSide,
      fog: true,
      transparent: false,
    });
  }, [normalTexture]);

  const camDirection = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const mat = materialRef.current;
    if (mat) {
      mat.uniforms.uTime.value += delta;
      mat.uniforms.uCameraPosition.value.copy(state.camera.position);

      state.camera.getWorldDirection(camDirection);
      mat.uniforms.uCameraDirection.value.copy(camDirection);
      const light = state.scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
      if (light) {
        light.getWorldPosition(mat.uniforms.uFlashlightPosition.value);
        light.target.getWorldPosition(camDirection);
        mat.uniforms.uCameraDirection.value.subVectors(camDirection, mat.uniforms.uFlashlightPosition.value).normalize();
        mat.uniforms.uFlashlightColor.value.copy(light.color);
        mat.uniforms.uFlashlightOptics.value.set(Math.cos(light.angle), Math.cos(light.angle * (1.0-light.penumbra)), light.visible ? light.intensity : 0, light.distance);
      } else {
        mat.uniforms.uFlashlightOptics.value.z = 0;
      }
    }
  });

  useEffect(() => {
    materialRef.current = material;
    return () => {
      geometry.dispose();
      normalTexture.dispose();
      material.dispose();
    };
  }, [geometry, material, normalTexture]);

  return (
    <mesh
      ref={meshRef}
      name="st-elmo-pacific-gerstner-ocean"
      position={OCEAN_POSITION}
      geometry={geometry}
      material={material}
      receiveShadow
    />
  );
}
