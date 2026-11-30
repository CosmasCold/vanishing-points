"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

const MIST_RADIUS = 160;

function seededUnit(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aSeed;
  attribute vec2 aDrift;
  attribute float aPhase;
  attribute float aDensity;

  uniform float uTime;
  uniform vec3 uCameraPosition;
  uniform float uRadius;
  uniform float uSquash;

  varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWorldPos;
  varying float vDistance;
  varying float vWrapFade;
  varying float vDensity;
  varying float vViewDepth;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vDensity = aDensity;

    // Atmospheric laminar drift across the reservoir
    // A world-anchored field: walking moves through the mist rather than
    // dragging every plume with the camera. Wrap only the distant edges.
    vec2 local = aOffset.xz + aDrift * (uTime * 0.16) - uCameraPosition.xz;

    float span = uRadius * 2.0;
    local.x = mod(local.x + uRadius, span) - uRadius;
    local.y = mod(local.y + uRadius, span) - uRadius;

    float edgeX = smoothstep(0.0, 28.0, uRadius - abs(local.x));
    float edgeZ = smoothstep(0.0, 28.0, uRadius - abs(local.y));
    vWrapFade = edgeX * edgeZ;

    vec3 worldCenter;
    worldCenter.x = uCameraPosition.x + local.x;
    worldCenter.z = uCameraPosition.z + local.y;
    worldCenter.y = aOffset.y + sin(uTime * 0.12 + aPhase) * 0.24;

    vec3 toCam = uCameraPosition - worldCenter;
    vDistance = length(toCam);

    // Cylindrical billboarding: billboards remain upright in world space
    // to preserve realistic ground & bridge stratification under pitch/yaw
    toCam.y = 0.0;
    vec3 billboardRight = length(toCam) > 0.001
      ? normalize(cross(vec3(0.0, 1.0, 0.0), toCam))
      : vec3(1.0, 0.0, 0.0);
    vec3 billboardUp = vec3(0.0, 1.0, 0.0);

    vec3 worldVertex = worldCenter
      + billboardRight * (position.x * aScale)
      + billboardUp * (position.y * aScale * uSquash);

    vWorldPos = worldVertex;
    vec4 mvPosition = viewMatrix * vec4(worldVertex, 1.0);
    vViewDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWorldPos;
  varying float vDistance;
  varying float vWrapFade;
  varying float vDensity;
  varying float vViewDepth;

  uniform float uTime;
  uniform vec3 uCameraPosition;
  uniform vec3 uFogColor;
  uniform vec3 uSunTint;
  uniform vec3 uSunDirection;
  uniform vec3 uFlashlightPos;
  uniform vec3 uFlashlightDir;
  uniform float uFlashlightAngleCos;
  uniform float uFlashlightInnerCos;
  uniform float uFlashlightIntensity;
  uniform float uFlashlightRange;
  uniform vec3 uFlashlightColor;
  uniform sampler2D uSceneDepth;
  uniform vec2 uResolution;
  uniform vec2 uCameraClip;
  uniform float uHasDepth;
  uniform float uAlpha;
  uniform float uRadius;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    v += 0.52 * noise(p); p = p * 2.03 + vec2(1.7, 9.2);
    v += 0.28 * noise(p); p = p * 2.01 + vec2(8.3, 2.8);
    v += 0.20 * noise(p);
    return v;
  }

  void main() {
    // Smooth atmospheric fade as mist approaches the reservoir water surface (water at -6.50)
    float waterFade = smoothstep(-6.50, -6.22, vWorldPos.y);
    if (waterFade <= 0.001) discard;

    float distanceFade = 1.0 - smoothstep(uRadius * 0.42, uRadius * 0.96, vDistance);
    float nearFade = smoothstep(1.8, 7.0, vDistance);
    float continuousFade = distanceFade * vWrapFade * nearFade;
    if (continuousFade <= 0.001) discard;

    vec2 centered = vUv - vec2(0.5);

    // 2-octave domain-warped turbulence
    vec2 warp = vec2(
      fbm(centered * 2.4 + vec2(uTime * 0.016, vSeed)),
      fbm(centered * 2.4 + vec2(vSeed * 6.5, uTime * 0.011))
    );
    vec2 distorted = centered + (warp - 0.5) * 0.42;

    // Smooth volumetric feathering
    float feather = smoothstep(0.68, 0.02, length(distorted));
    feather *= feather * feather;

    // Coherent world-space turbulence prevents each card looking like an
    // independent puff of smoke, while the envelope still hides its edges.
    vec2 plumeUv = vWorldPos.xz * 0.055 + vec2(uTime * 0.008, -uTime * 0.005);
    float vaporPockets = smoothstep(0.22, 0.82, fbm(plumeUv));

    // SOFT BRIDGE INTERSECTION: Fades the volume out smoothly as it touches the deck
    // Keep the low fog continuous around the player and bridge deck. Structural
    // geometry and depth testing provide the natural occlusion.
    float bridgePillarFade = 1.0;
    if (uHasDepth > 0.5) {
      float depth = texture2D(uSceneDepth, gl_FragCoord.xy / uResolution).r;
      float sceneDepth = (uCameraClip.x * uCameraClip.y) /
        max(uCameraClip.y - depth * (uCameraClip.y - uCameraClip.x), 0.001);
      bridgePillarFade = smoothstep(0.0, 1.8, sceneDepth - vViewDepth);
    }

    float heightDensity = exp(-max(0.0, vWorldPos.y + 5.5) * 0.19);
    float opticalDepth = feather * vaporPockets * uAlpha * vDensity * continuousFade
      * bridgePillarFade * waterFade * heightDensity;
    float alpha = 1.0 - exp(-opticalDepth);
    if (alpha <= 0.001) discard;

    // Sun forward Mie scattering
    vec3 viewDir = normalize(vWorldPos - uCameraPosition);
    float cosTheta = dot(viewDir, uSunDirection);
    float forwardScatter = pow(max(0.0, cosTheta * 0.5 + 0.5), 3.5);
    vec3 baseColor = mix(uFogColor, uSunTint, forwardScatter * 0.12);

    // Flashlight volumetric beam interaction
    vec3 toMist = vWorldPos - uFlashlightPos;
    float lightDist = length(toMist);
    vec3 dirToMist = lightDist > 0.001 ? toMist / lightDist : vec3(0.0);
    float cone = dot(dirToMist, uFlashlightDir);
    float inCone = smoothstep(uFlashlightAngleCos, uFlashlightInnerCos, cone);
    float lightAtten = 1.0 / (1.0 + lightDist * lightDist);
    float rangeFade = 1.0 - smoothstep(uFlashlightRange * 0.7, uFlashlightRange, lightDist);
    float flashScatter = inCone * lightAtten * rangeFade * uFlashlightIntensity;

    vec3 finalColor = baseColor + uFlashlightColor * flashScatter * 0.035;

    gl_FragColor = vec4(finalColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

class MistLayer {
  readonly mesh: THREE.InstancedMesh;
  readonly geometry: THREE.InstancedBufferGeometry;

  constructor(
    private readonly material: THREE.ShaderMaterial,
    count: number,
    private readonly options: {
      layer: number;
      minScale: number;
      maxScale: number;
      minHeight: number;
      maxHeight: number;
      squash: number;
      seedOffset: number;
    },
  ) {
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
        3,
      ),
    );
    this.geometry.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2),
    );

    const offsets = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count * 2);
    const phases = new Float32Array(count);
    const densities = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const base = i * 6 + this.options.seedOffset;
      const r1 = seededUnit(base + 1);
      const r2 = seededUnit(base + 2);
      const r3 = seededUnit(base + 3);
      const r4 = seededUnit(base + 4);
      const r5 = seededUnit(base + 5);

      const angle = r1 * Math.PI * 2;
      const radius = Math.sqrt(r2) * MIST_RADIUS;

      offsets[i * 3 + 0] = Math.cos(angle) * radius;
      offsets[i * 3 + 1] =
        this.options.minHeight + r3 * (this.options.maxHeight - this.options.minHeight);
      offsets[i * 3 + 2] = Math.sin(angle) * radius;

      scales[i] = this.options.minScale + r4 * (this.options.maxScale - this.options.minScale);
      seeds[i] = r1 * 100 + r3 * 17;
      drifts[i * 2 + 0] = 0.25 + r2 * 0.42;
      drifts[i * 2 + 1] = 0.08 + r4 * 0.25;
      phases[i] = r4 * Math.PI * 2;
      densities[i] = 0.75 + r5 * 0.55;
    }

    this.geometry.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    this.geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    this.geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    this.geometry.setAttribute("aDrift", new THREE.InstancedBufferAttribute(drifts, 2));
    this.geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
    this.geometry.setAttribute("aDensity", new THREE.InstancedBufferAttribute(densities, 1));

    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100000);
    this.geometry.boundingBox = new THREE.Box3(
      new THREE.Vector3(-1e5, -1e5, -1e5),
      new THREE.Vector3(1e5, 1e5, 1e5),
    );

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2 + this.options.layer;
    this.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, identity);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class BorovskoMistRuntime {
  readonly group = new THREE.Group();
  private readonly bridgeMaterial: THREE.ShaderMaterial;
  private readonly reservoirMaterial: THREE.ShaderMaterial;
  private readonly canopyMaterial: THREE.ShaderMaterial;
  private readonly layers: MistLayer[];
  private readonly sunDir = new THREE.Vector3(-0.4965, 0.0785, -0.8593).normalize();
  private readonly camPos = new THREE.Vector3();
  private readonly lightPos = new THREE.Vector3();
  private readonly lightDirection = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3();
  private readonly resolution = new THREE.Vector2();
  private mainCamera: THREE.Camera | null = null;
  private hasDepth = false;

  constructor() {
    const shared = {
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
    };

    // 1. Thick volumetric fog that directly encompasses the bridge deck, arches & player
    this.bridgeMaterial = new THREE.ShaderMaterial({
      ...shared,
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: new THREE.Vector3() },
        uSunDirection: { value: this.sunDir },
        uFogColor: { value: new THREE.Color("#34414b") },
        uSunTint: { value: new THREE.Color("#535751") },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngleCos: { value: Math.cos(Math.PI / 6) },
        uRadius: { value: MIST_RADIUS },
        uSquash: { value: 0.23 },
        uAlpha: { value: 0.12 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });

    // 2. Heavy water vapor bank rolling over the reservoir surface up to bridge underbelly
    this.reservoirMaterial = new THREE.ShaderMaterial({
      ...shared,
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: new THREE.Vector3() },
        uSunDirection: { value: this.sunDir },
        uFogColor: { value: new THREE.Color("#384650") },
        uSunTint: { value: new THREE.Color("#51564f") },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngleCos: { value: Math.cos(Math.PI / 6) },
        uRadius: { value: MIST_RADIUS },
        uSquash: { value: 0.13 },
        uAlpha: { value: 0.16 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });

    // 3. High atmospheric fog wisps enveloping bridge parapets, lamps, and forest tree crowns
    this.canopyMaterial = new THREE.ShaderMaterial({
      ...shared,
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: new THREE.Vector3() },
        uSunDirection: { value: this.sunDir },
        uFogColor: { value: new THREE.Color("#303c46") },
        uSunTint: { value: new THREE.Color("#494e4c") },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngleCos: { value: Math.cos(Math.PI / 6) },
        uRadius: { value: MIST_RADIUS },
        uSquash: { value: 0.35 },
        uAlpha: { value: 0.055 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });

    this.layers = [
      // Deck is at -4.69 m: keep the inversion layer around that height.
      new MistLayer(this.bridgeMaterial, 112, {
        layer: 1,
        minScale: 18,
        maxScale: 34,
        minHeight: -4.8,
        maxHeight: -2.0,
        squash: 0.65,
        seedOffset: 101,
      }),
      // Heavy reservoir vapor rising from water surface (water at y = -6.5)
      new MistLayer(this.reservoirMaterial, 176, {
        layer: 0,
        minScale: 24,
        maxScale: 48,
        minHeight: -6.1,
        maxHeight: -4.8,
        squash: 0.45,
        seedOffset: 509,
      }),
      // Higher canopy and superstructure wisps
      new MistLayer(this.canopyMaterial, 64, {
        layer: 2,
        minScale: 22,
        maxScale: 42,
        minHeight: -1.5,
        maxHeight: 5.0,
        squash: 0.75,
        seedOffset: 997,
      }),
    ];

    for (const material of [this.bridgeMaterial, this.reservoirMaterial, this.canopyMaterial]) {
      Object.assign(material.uniforms, {
        uFlashlightInnerCos: { value: 1 },
        uFlashlightIntensity: { value: 0 },
        uFlashlightRange: { value: 65 },
        uFlashlightColor: { value: new THREE.Color() },
        uSceneDepth: { value: null },
        uHasDepth: { value: 0 },
        uResolution: { value: this.resolution },
        uCameraClip: { value: new THREE.Vector2(0.1, 1000) },
      });
    }

    this.group.name = "borovsko-volumetric-mist";
    this.layers.forEach((layer) => {
      this.group.add(layer.mesh);
      layer.mesh.onBeforeRender = (_renderer, _scene, renderCamera) => {
        const material = layer.mesh.material as THREE.ShaderMaterial;
        renderCamera.getWorldPosition(material.uniforms.uCameraPosition.value);
        // The reflection camera needs its own billboard orientation. Its
        // oblique depth projection cannot use the main camera's depth texture.
        material.uniforms.uHasDepth.value = this.hasDepth && renderCamera === this.mainCamera ? 1 : 0;
        material.uniformsNeedUpdate = true;
      };
    });
  }

  update(time: number, camera: THREE.PerspectiveCamera, scene: THREE.Scene, gl: THREE.WebGLRenderer) {
    const camPos = camera.getWorldPosition(this.camPos);
    // Keep the air-side mist visible while straddling the surface. The water
    // depth buffer and lens occlude it for submerged rays, without a global pop.
    this.group.visible = true;
    const light = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
    const capture = scene.userData.borovskoWaterCapture as THREE.WebGLRenderTarget | undefined;
    this.mainCamera = camera;
    this.hasDepth = !!capture;
    gl.getDrawingBufferSize(this.resolution);
    if (light) {
      light.getWorldPosition(this.lightPos);
      light.target.getWorldPosition(this.targetPos);
      this.lightDirection.subVectors(this.targetPos, this.lightPos).normalize();
    }

    for (const material of [this.bridgeMaterial, this.reservoirMaterial, this.canopyMaterial]) {
      material.uniforms.uTime.value = time;
      material.uniforms.uCameraPosition.value.copy(camPos);
      material.uniforms.uFlashlightPos.value.copy(this.lightPos);
      material.uniforms.uFlashlightDir.value.copy(this.lightDirection);
      material.uniforms.uFlashlightIntensity.value = light?.visible ? light.intensity : 0;
      material.uniforms.uFlashlightAngleCos.value = Math.cos(light?.angle ?? 0.6);
      material.uniforms.uFlashlightInnerCos.value = Math.cos((light?.angle ?? 0.6) * (1 - (light?.penumbra ?? 0.95)));
      material.uniforms.uFlashlightRange.value = light?.distance || 65;
      if (light) material.uniforms.uFlashlightColor.value.copy(light.color);
      material.uniforms.uSceneDepth.value = capture?.depthTexture ?? null;
      material.uniforms.uHasDepth.value = capture ? 1 : 0;
      material.uniforms.uCameraClip.value.set(camera.near, camera.far);
    }
  }

  dispose() {
    for (const layer of this.layers) layer.geometry.dispose();
    this.bridgeMaterial.dispose();
    this.reservoirMaterial.dispose();
    this.canopyMaterial.dispose();
  }
}

export default function BorovskoVolumetricMist() {
  const runtime = useMemo(() => new BorovskoMistRuntime(), []);
  const { camera, scene, gl } = useThree();

  useEffect(() => () => runtime.dispose(), [runtime]);

  useFrame(({ clock }) => {
    runtime.update(clock.elapsedTime, camera as THREE.PerspectiveCamera, scene, gl);
  });

  return <primitive object={runtime.group} dispose={null} />;
}
