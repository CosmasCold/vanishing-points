

"use client";



import { useRef, useMemo, useEffect } from "react";

import * as THREE from "three";

import { useFrame } from "@react-three/fiber";

import { BatteryFlickerEngine } from "@/lib/case01/flashlightFlickerEngine";



export interface FlashlightRigProps {

  /** Master toggle */

  enabled?: boolean;

  /** Primary beam color (default: cool-neutral ivory 0xdce8f5) */

  color?: number | string;

  /** Primary beam intensity (default: 720) */

  intensity?: number;

  /** Max illumination reach in meters (default: 85) */

  distance?: number;

  /** Beam cone angle in radians (default: 34 deg) */

  angle?: number;

  /** Soft penumbra edge (default: 0.85) */

  penumbra?: number;

  /** Quadratic falloff decay (default: 1.7) */

  decay?: number;

  /** Dynamic shadow map coverage distance in meters (default: 38) */

  shadowDistance?: number;

  /** Spring lag stiffness for camera pan inertia (\~40-50ms lag, default: 18.5) */

  springLagStiffness?: number;

  /** Indirect bounce fill light color (default: murky ocean tone "#14222d") */

  bounceColor?: string;

  /** Indirect bounce fill light intensity (default: 28) */

  bounceIntensity?: number;

  /** Indirect bounce fill light distance (default: 18) */

  bounceDistance?: number;

  /** Enable organic battery flicker & brownout simulation (default: true) */

  enableFlicker?: boolean;

  /** Show volumetric dust cone (default: true) */

  showVolumetricBeam?: boolean;

}



export const DEFAULT_FLASHLIGHT_CONFIG = {

  enabled: true,

  color: 0xffffcc,

  intensity: 650,

  distance: 65,

  angle: THREE.MathUtils.degToRad(35),

  penumbra: 0.95,

  decay: 2.0,

  shadowDistance: 28,

  springLagStiffness: 18.5, // Responsive hand inertia

  bounceColor: "#14222d",

  bounceIntensity: 3.2,

  bounceDistance: 2.5,

};



const FLASHLIGHT_BASE_OFFSET = new THREE.Vector3(0.25, -0.35, 0);

const FLASHLIGHT_BASE_TARGET_OFFSET = new THREE.Vector3(0, -0.45, -12);

const BOUNCE_LIGHT_OFFSET = new THREE.Vector3(0.1, -0.65, -0.85);



const desiredLightPosScratch = new THREE.Vector3();
const desiredTargetPosScratch = new THREE.Vector3();
const flashlightObstacleRay = new THREE.Raycaster();
const flashlightCamForward = new THREE.Vector3();



/**

 * Authentic vintage incandescent flashlight lens cookie.

 * - Smooth central hotspot without harsh plateau

 * - Gradual radial falloff with broad feathered edges

 * - Restrained, low-frequency irregularity (bulb filament asymmetry)

 * - Zero concentric rings or repeating synthetic wave artifacts

 */

function createRefinedLensCookie(size = 512): THREE.CanvasTexture {

  const canvas = document.createElement("canvas");

  canvas.width = size;

  canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) return new THREE.CanvasTexture(canvas);



  const cx = size / 2;

  const cy = size / 2;

  const radius = size * 0.47;



  // Clear to black

  ctx.fillStyle = "#000000";

  ctx.fillRect(0, 0, size, size);



  // 1. Primary parabolic beam gradient (smooth Gaussian-like radial falloff, no plateau)

  const beamGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);

  beamGrad.addColorStop(0.00, "rgba(239, 246, 255, 0.92)");

  beamGrad.addColorStop(0.12, "rgba(230, 240, 252, 0.84)");

  beamGrad.addColorStop(0.30, "rgba(210, 226, 245, 0.65)");

  beamGrad.addColorStop(0.52, "rgba(160, 184, 213, 0.38)");

  beamGrad.addColorStop(0.75, "rgba(105, 128, 157, 0.15)");

  beamGrad.addColorStop(0.78, "rgba(133, 180, 212, 0.22)");

  beamGrad.addColorStop(0.90, "rgba(48, 61, 80, 0.03)");

  beamGrad.addColorStop(1.00, "rgba(0, 0, 0, 0.0)");



  ctx.fillStyle = beamGrad;

  ctx.beginPath();

  ctx.arc(cx, cy, radius, 0, Math.PI * 2);

  ctx.fill();



  // 2. Low-frequency asymmetry: subtle vintage reflector & bulb filament offset

  const lobeGrad = ctx.createRadialGradient(cx + 8, cy - 10, 0, cx, cy, radius * 0.80);

  lobeGrad.addColorStop(0.00, "rgba(232, 242, 255, 0.08)");

  lobeGrad.addColorStop(0.50, "rgba(170, 192, 220, 0.04)");

  lobeGrad.addColorStop(1.00, "rgba(0, 0, 0, 0.0)");

  ctx.fillStyle = lobeGrad;

  ctx.beginPath();

  ctx.arc(cx, cy, radius, 0, Math.PI * 2);

  ctx.fill();



  // 3. Restrained micro-mottling (gentle organic lens transmission variation, NO rings)

  let seed = 4129;

  const rand = () => {

    seed = (seed * 1664525 + 1013904223) >>> 0;

    return seed / 4294967296;

  };



  for (let i = 0; i < 35; i++) {

    const angle = rand() * Math.PI * 2;

    const dist = rand() * radius * 0.78;

    const dx = cx + Math.cos(angle) * dist;

    const dy = cy + Math.sin(angle) * dist;

    const dotR = 2.0 + rand() * 6.0;



    const dotAlpha = 0.015 + rand() * 0.025;

    ctx.fillStyle = `rgba(18, 25, 34, ${dotAlpha})`;

    ctx.beginPath();

    ctx.arc(dx, dy, dotR, 0, Math.PI * 2);

    ctx.fill();

  }



  // 4. Smooth outer vignette mask to ensure completely seamless perimeter

  const vignette = ctx.createRadialGradient(cx, cy, radius * 0.70, cx, cy, radius);

  vignette.addColorStop(0.0, "rgba(0, 0, 0, 0.0)");

  vignette.addColorStop(1.0, "rgba(0, 0, 0, 1.0)");

  ctx.fillStyle = vignette;

  ctx.beginPath();

  ctx.arc(cx, cy, radius, 0, Math.PI * 2);

  ctx.fill();



  const texture = new THREE.CanvasTexture(canvas);

  texture.wrapS = THREE.ClampToEdgeWrapping;

  texture.wrapT = THREE.ClampToEdgeWrapping;

  texture.minFilter = THREE.LinearFilter;

  texture.magFilter = THREE.LinearFilter;

  texture.generateMipmaps = false;

  return texture;

}



export function FlashlightRig({

  enabled = true,

  color = DEFAULT_FLASHLIGHT_CONFIG.color,

  intensity = DEFAULT_FLASHLIGHT_CONFIG.intensity,

  distance = DEFAULT_FLASHLIGHT_CONFIG.distance,

  angle = DEFAULT_FLASHLIGHT_CONFIG.angle,

  penumbra = DEFAULT_FLASHLIGHT_CONFIG.penumbra,

  decay = DEFAULT_FLASHLIGHT_CONFIG.decay,

  shadowDistance = DEFAULT_FLASHLIGHT_CONFIG.shadowDistance,

  springLagStiffness = DEFAULT_FLASHLIGHT_CONFIG.springLagStiffness,

  bounceColor = DEFAULT_FLASHLIGHT_CONFIG.bounceColor,

  bounceIntensity = DEFAULT_FLASHLIGHT_CONFIG.bounceIntensity,

  bounceDistance = DEFAULT_FLASHLIGHT_CONFIG.bounceDistance,

  enableFlicker = true,

  showVolumetricBeam = true,

}: FlashlightRigProps) {

  const lightRef = useRef<THREE.SpotLight>(null);

  const bounceLightRef = useRef<THREE.PointLight>(null);

  const targetRef = useRef<THREE.Object3D>(null);

  const coneRef = useRef<THREE.Mesh>(null);



  // Velocity tracking

  const lastCamPosRef = useRef(new THREE.Vector3());

  const smoothSpeedRef = useRef(0);

  const motionTimerRef = useRef(0);



  // Snappy spring lag state

  const currentLightPosRef = useRef(new THREE.Vector3());

  const currentTargetPosRef = useRef(new THREE.Vector3());

  const hasInitializedLagRef = useRef(false);
  const pullbackRef = useRef(0);
  const obstacleCollidersRef = useRef<THREE.Object3D[]>([]);
  const lastObstacleScanRef = useRef(0);



  // Math scratchpads

  const tempVec = useMemo(() => new THREE.Vector3(), []);

  const tempTargetVec = useMemo(() => new THREE.Vector3(), []);



  // Battery voltage flicker engine

  const flickerEngineRef = useRef<BatteryFlickerEngine>(

    new BatteryFlickerEngine({

      baseIntensity: intensity,

      minHazeBrightness: 0.42,

      flickerFrequency: 0.42,

      brownoutInterval: 30.0,

      brownoutDuration: 1.5,

      microStutterRate: 0.035,

      panicBurstChance: 0.012,

    })

  );



  // Refined 512x512 lens cookie

  const cookieTexture = useMemo(() => createRefinedLensCookie(512), []);



  useEffect(() => {

    return () => {

      cookieTexture.dispose();

    };

  }, [cookieTexture]);



  // Volumetric beam cone geometry

  const coneGeo = useMemo(() => {

    const radius = distance * Math.tan(angle);

    const geo = new THREE.CylinderGeometry(0.035, radius, distance, 32, 1, true);

    geo.translate(0, -distance / 2, 0);

    geo.rotateX(-Math.PI / 2);

    return geo;

  }, [distance, angle]);



  const beamUniforms = useMemo(

    () => ({

      uColor: { value: new THREE.Color(color) },

      uDistance: { value: distance },

      uAngle: { value: angle },

    }),

    [color, distance, angle]

  );



  useEffect(() => {

    if (lightRef.current && targetRef.current) {

      lightRef.current.target = targetRef.current;

    }

  }, []);



  useFrame((state, delta) => {

    if (!lightRef.current || !targetRef.current) return;



    const cam = state.camera;

    const frameDelta = Math.min(delta, 0.05);



    // 1. Compute player movement speed

    const camDeltaDist = cam.position.distanceTo(lastCamPosRef.current);

    const instantaneousSpeed =

      camDeltaDist > 3.0 ? 0 : camDeltaDist / Math.max(0.0001, frameDelta);

    lastCamPosRef.current.copy(cam.position);



    smoothSpeedRef.current = THREE.MathUtils.lerp(

      smoothSpeedRef.current,

      instantaneousSpeed,

      1 - Math.exp(-12 * frameDelta)

    );



    // Crouch check

    const isCrouched =

      (window as unknown as { __stElmoCameraControls?: { isCrouched?: () => boolean } })

        .__stElmoCameraControls?.isCrouched?.() ?? false;

    const crouchFactor = isCrouched ? 0.45 : 1.0;



    // 2. Biomechanical breathing & walking sway

    // When standing still, we anchor resting sway on the light position/target to prevent

    // sub-texel shadow camera movement from crawling and swimming across static surfaces (stove, walls, floor).

    // During active locomotion, full walking bob & sway dynamics kick in.

    motionTimerRef.current += frameDelta;

    const t = motionTimerRef.current;



    const moveWeight = THREE.MathUtils.clamp(smoothSpeedRef.current / 0.8, 0, 1);



    // Subtle breathing drift scaled by movement; when completely static, keep the shadow camera firmly locked

    // to camera orientation while allowing subtle hand motion during locomotion.

    const restX = (Math.sin(t * 1.1) * 0.003 + Math.cos(t * 2.2) * 0.0015) * crouchFactor * moveWeight;

    const restY = (Math.cos(t * 0.8) * 0.0025 + Math.sin(t * 1.7) * 0.0012) * crouchFactor * moveWeight;



    const walkBobX = Math.sin(t * 6.2) * 0.032 * crouchFactor;

    const walkBobY = -Math.abs(Math.sin(t * 6.2)) * 0.038 * crouchFactor;



    const swayX = THREE.MathUtils.lerp(restX, walkBobX, moveWeight);

    const swayY = THREE.MathUtils.lerp(restY, walkBobY, moveWeight);



    const restTargetX = (Math.sin(t * 0.9) * 0.008 + Math.cos(t * 1.8) * 0.004) * crouchFactor * moveWeight;

    const restTargetY = (Math.cos(t * 0.7) * 0.006 + Math.sin(t * 1.4) * 0.003) * crouchFactor * moveWeight;

    const walkTargetX = Math.sin(t * 6.2) * 0.14 * crouchFactor;

    const walkTargetY = -Math.sin(t * 12.4) * 0.09 * crouchFactor;



    const targetSwayX = THREE.MathUtils.lerp(restTargetX, walkTargetX, moveWeight);

    const targetSwayY = THREE.MathUtils.lerp(restTargetY, walkTargetY, moveWeight);



    // Obstacle pull-back check: raycast strictly against lightweight structural architectural colliders
    const nowTime = state.clock.getElapsedTime();
    if (nowTime - lastObstacleScanRef.current > 2.0 || obstacleCollidersRef.current.length === 0) {
      lastObstacleScanRef.current = nowTime;
      const targets: THREE.Object3D[] = [];
      const collidersRoot = state.scene.getObjectByName("st-elmo-gameplay-colliders");
      if (collidersRoot) {
        collidersRoot.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.userData?.stElmoCollider === true &&
            !obj.userData?.stElmoTreeCollider &&
            !obj.userData?.stElmoBoulderCollider
          ) {
            targets.push(obj);
          }
        });
      }
      const archNames = [
        "st-elmo-keeper-house",
        "st-elmo-keeper-house-exterior",
        "st-elmo-keeper-house-interior",
        "st-elmo-keeper-house-cellar",
        "st-elmo-lighthouse",
        "st-elmo-lighthouse-tower",
        "st-elmo-lighthouse-interior",
        "st-elmo-maintenance-shed",
        "st-elmo-shed-interior",
      ];
      for (const name of archNames) {
        const archObj = state.scene.getObjectByName(name);
        if (archObj) targets.push(archObj);
      }
      obstacleCollidersRef.current = targets;
    }

    cam.getWorldDirection(flashlightCamForward);
    flashlightObstacleRay.set(cam.position, flashlightCamForward);
    flashlightObstacleRay.far = 0.85;
    const obstacleHits = obstacleCollidersRef.current.length > 0
      ? flashlightObstacleRay.intersectObjects(obstacleCollidersRef.current, true)
      : [];
    let forwardDist = 999.0;
    for (let i = 0; i < obstacleHits.length; i++) {
      const obj = obstacleHits[i].object;
      if (
        obj instanceof THREE.Mesh &&
        !obj.name.includes("beam") &&
        !obj.name.includes("Droplet") &&
        !obj.name.includes("mist") &&
        !obj.name.includes("veg")
      ) {
        forwardDist = obstacleHits[i].distance;
        break;
      }
    }
    const targetPullback = forwardDist < 0.65 ? THREE.MathUtils.clamp((0.65 - forwardDist) / 0.65, 0.0, 1.0) : 0.0;
    pullbackRef.current = THREE.MathUtils.damp(pullbackRef.current, targetPullback, 14.0, frameDelta);
    const pullZ = -0.12 * pullbackRef.current;
    const pullPitch = THREE.MathUtils.degToRad(8) * pullbackRef.current;

    // Compute target coordinates with obstacle pull-back and spring-damper offsets
    tempVec
      .set(
        FLASHLIGHT_BASE_OFFSET.x + swayX,
        FLASHLIGHT_BASE_OFFSET.y + swayY,
        FLASHLIGHT_BASE_OFFSET.z + pullZ
      )
      .applyQuaternion(cam.quaternion);

    tempTargetVec
      .set(
        FLASHLIGHT_BASE_TARGET_OFFSET.x + targetSwayX,
        FLASHLIGHT_BASE_TARGET_OFFSET.y + targetSwayY + Math.tan(pullPitch) * 12.0,
        FLASHLIGHT_BASE_TARGET_OFFSET.z
      )
      .applyQuaternion(cam.quaternion);

    const desiredLightPos = desiredLightPosScratch.copy(cam.position).add(tempVec);
    const desiredTargetPos = desiredTargetPosScratch.copy(cam.position).add(tempTargetVec);



    // 3. Decreased Lag: Snappy, natural hand responsiveness (\~40-50ms)

    const distToDesired = currentLightPosRef.current.distanceTo(desiredLightPos);

    if (!hasInitializedLagRef.current || distToDesired > 2.0) {

      currentLightPosRef.current.copy(desiredLightPos);

      currentTargetPosRef.current.copy(desiredTargetPos);

      hasInitializedLagRef.current = true;

    } else {

      // Fast, damped chase for the torch base

      currentLightPosRef.current.x = THREE.MathUtils.damp(

        currentLightPosRef.current.x,

        desiredLightPos.x,

        springLagStiffness * 1.8,

        frameDelta

      );

      currentLightPosRef.current.y = THREE.MathUtils.damp(

        currentLightPosRef.current.y,

        desiredLightPos.y,

        springLagStiffness * 1.8,

        frameDelta

      );

      currentLightPosRef.current.z = THREE.MathUtils.damp(

        currentLightPosRef.current.z,

        desiredLightPos.z,

        springLagStiffness * 1.8,

        frameDelta

      );



      // Tight, responsive aim direction

      currentTargetPosRef.current.x = THREE.MathUtils.damp(

        currentTargetPosRef.current.x,

        desiredTargetPos.x,

        springLagStiffness * 1.35,

        frameDelta

      );

      currentTargetPosRef.current.y = THREE.MathUtils.damp(

        currentTargetPosRef.current.y,

        desiredTargetPos.y,

        springLagStiffness * 1.35,

        frameDelta

      );

      currentTargetPosRef.current.z = THREE.MathUtils.damp(

        currentTargetPosRef.current.z,

        desiredTargetPos.z,

        springLagStiffness * 1.35,

        frameDelta

      );

    }



    lightRef.current.position.copy(currentLightPosRef.current);

    targetRef.current.position.copy(currentTargetPosRef.current);



    if (lightRef.current.target !== targetRef.current) {

      lightRef.current.target = targetRef.current;

    }



    // 4. Battery brownout / micro-stutter

    let effectiveIntensity = intensity;

    let volumetricFactor = 1.0;

    if (enableFlicker) {
      const flicker = flickerEngineRef.current.update(frameDelta);
      effectiveIntensity = flicker.intensity;
      volumetricFactor = flicker.volumetricFactor;

      // Momentarily boost exposure slightly when the flashlight flickers off or dips
      const targetExp = effectiveIntensity < intensity * 0.72 ? 0.95 : 0.85;
      state.gl.toneMappingExposure = THREE.MathUtils.damp(state.gl.toneMappingExposure, targetExp, 3.2, frameDelta);
    }

    lightRef.current.intensity = effectiveIntensity;



    // 5. Projected surface bounce fill light
    if (bounceLightRef.current) {
      const lightPos = currentLightPosRef.current;
      const targetPos = currentTargetPosRef.current;
      tempVec.subVectors(targetPos, lightPos).normalize();

      // Project bounce fill along the beam toward illuminated surface (ground or wall ~3-7m ahead)
      let bounceDist = 5.2;
      if (tempVec.y < -0.05) {
        // Intercept with ground plane
        const groundInterceptDist = Math.max(0.0, -lightPos.y / tempVec.y);
        bounceDist = THREE.MathUtils.clamp(groundInterceptDist, 2.2, 8.5);
      }

      // Position the bounce light slightly offset from the primary illuminated surface pool
      tempVec.copy(lightPos).addScaledVector(tempVec, bounceDist * 0.85);
      tempVec.y = Math.max(tempVec.y, 0.35);

      bounceLightRef.current.position.copy(tempVec);

      const flickerRatio = effectiveIntensity / Math.max(1, intensity);
      bounceLightRef.current.intensity = bounceIntensity * flickerRatio;
    }

    if (typeof window !== "undefined") {
      (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn = enabled;
    }



    beamUniforms.uColor.value.set(color).multiplyScalar(volumetricFactor);



    lightRef.current.updateMatrixWorld();

    targetRef.current.updateMatrixWorld();



    if (coneRef.current) {

      coneRef.current.position.copy(lightRef.current.position);

      coneRef.current.lookAt(targetRef.current.position);

      coneRef.current.updateMatrixWorld();

    }

  });



  if (!enabled) return null;



  return (

    <>

      {/* 1. Primary Directional Flashlight Spotlight */}

      <spotLight

        ref={lightRef}

        color={color}

        intensity={intensity}

        distance={distance}

        angle={angle}

        penumbra={penumbra}

        decay={decay}

        map={cookieTexture}

        castShadow

        shadow-camera-near={0.15}

        shadow-camera-far={shadowDistance}

        shadow-camera-fov={64}

        shadow-mapSize={[1024, 1024]}

        shadow-bias={-0.00004}

        shadow-normalBias={0.028}

      />



      <object3D ref={targetRef} />



      {/* 2. Indirect Diffuse Bounce Light */}

      <pointLight

        ref={bounceLightRef}

        color={bounceColor}

        intensity={bounceIntensity}

        distance={bounceDistance}

        decay={2}

        castShadow={false}

      />



      {/* 3. Refined Volumetric Dust Cone */}

      {showVolumetricBeam && (

        <mesh ref={coneRef} geometry={coneGeo}>

          <shaderMaterial

            transparent

            depthWrite={false}

            side={THREE.DoubleSide}

            blending={THREE.AdditiveBlending}

            uniforms={beamUniforms}

            vertexShader={`

              varying vec3 vLocalPosition;

              varying vec3 vWorldPosition;



              void main() {

                vLocalPosition = position;

                vec4 worldPos = modelMatrix * vec4(position, 1.0);

                vWorldPosition = worldPos.xyz;

                gl_Position = projectionMatrix * viewMatrix * worldPos;

              }

            `}

            fragmentShader={`

              varying vec3 vLocalPosition;

              varying vec3 vWorldPosition;



              uniform vec3 uColor;

              uniform float uDistance;

              uniform float uAngle;



              float hash(vec3 p) {

                p = fract(p * vec3(443.897, 441.423, 437.195));

                p += dot(p, p.yxz + 19.19);

                return fract((p.x + p.y) * p.z);

              }



              float noise(vec3 x) {

                vec3 p = floor(x);

                vec3 f = fract(x);

                f = f * f * (3.0 - 2.0 * f);

                return mix(

                  mix(

                    mix(hash(p + vec3(0.0, 0.0, 0.0)), hash(p + vec3(1.0, 0.0, 0.0)), f.x),

                    mix(hash(p + vec3(0.0, 1.0, 0.0)), hash(p + vec3(1.0, 1.0, 0.0)), f.x),

                    f.y

                  ),

                  mix(

                    mix(hash(p + vec3(0.0, 0.0, 1.0)), hash(p + vec3(1.0, 0.0, 1.0)), f.x),

                    mix(hash(p + vec3(0.0, 1.0, 1.0)), hash(p + vec3(1.0, 1.0, 1.0)), f.x),

                    f.y

                  ),

                  f.z

                );

              }



              void main() {

                float distZ = -vLocalPosition.z;

                if (distZ <= 0.05 || distZ >= uDistance) {

                  discard;

                }



                float maxR = distZ * tan(uAngle);

                float currentR = length(vLocalPosition.xy);

                float normR = clamp(currentR / maxR, 0.0, 1.0);



                // Optical aperture rings and soft beam edges

                float radialAlpha = pow(clamp(1.0 - normR, 0.0, 1.0), 1.9);

                float depthAlpha = pow(max(0.0, 1.0 - (distZ / uDistance)), 1.8);



                // Subtle airborne aerosol mist mottling

                float mistNoise = 0.82 + 0.18 * noise(vWorldPosition * 1.4);



                // Soft near-emitter cutoff to avoid geometric clipping at torch rim

                float nearFade = smoothstep(0.05, 0.65, distZ);



                float finalAlpha = radialAlpha * depthAlpha * mistNoise * nearFade * 0.52;

                vec3 finalColor = uColor;

                if (normR > 0.72) {

                  float fringe = smoothstep(0.72, 0.98, normR);

                  // Chromatic penumbra fringe (#85b4d4 = vec3(0.522, 0.706, 0.831))
                  finalColor = mix(finalColor, vec3(0.522, 0.706, 0.831), fringe * 0.45);

                }

                gl_FragColor = vec4(finalColor, finalAlpha);

              }

            `}

          />

        </mesh>

      )}

    </>

  );

}



export const InvestigatorFlashlight = FlashlightRig;

export default FlashlightRig;


