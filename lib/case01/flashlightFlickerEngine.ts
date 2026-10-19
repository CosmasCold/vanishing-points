

import * as THREE from "three";



/**

 * SURVIVAL-HORROR BATTERY FLICKER & WEATHERED COOKIE ENGINE

 *

 * Provides:

 * 1. createWeatheredLensCookieTexture():

 *    Generates a high-contrast procedural light cookie simulating weathered,

 *    scratched torch glass with rain droplets, water streaks, dust rings,

 *    and vintage reflector rings for THREE.SpotLight.map projection.

 *

 * 2. BatteryFlickerEngine:

 *    A layered survival-horror voltage instability & brownout simulator.

 *    Combines slow battery sag, loose contact micro-stutters, dying filament

 *    thermal inertia, and synchronized dimming across SpotLight, bounce light,

 *    and volumetric cone elements.

 */



// ============================================================================

// 1. WEATHERED LENS COOKIE TEXTURE GENERATOR

// ============================================================================



export interface LensCookieOptions {

  size?: number;

  scratchCount?: number;

  dropletCount?: number;

  streakCount?: number;

  dustDensity?: number;

  contrast?: number;

}



export function createWeatheredLensCookieTexture(

  options: LensCookieOptions = {}

): THREE.CanvasTexture | null {

  if (typeof document === "undefined") return null;



  const size = options.size ?? 1024;

  const canvas = document.createElement("canvas");

  canvas.width = size;

  canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) return null;



  const center = size / 2;

  const maxRadius = size * 0.475;



  // 1. Base Slate Black

  ctx.fillStyle = "#000000";

  ctx.fillRect(0, 0, size, size);



  // 2. Photometric Parabolic Beam & Incandescent Filament Profile

  // Features a warm incandescent central hotspot, smooth halogen falloff, and subtle chromatic penumbra

  const radGrad = ctx.createRadialGradient(

    center + size * 0.012, // Filament placement asymmetry

    center - size * 0.008,

    0,

    center,

    center,

    maxRadius

  );

  radGrad.addColorStop(0.0, "#fffcee");  // Bright warm incandescent core

  radGrad.addColorStop(0.15, "#fff5d8"); // Warm golden hotspot

  radGrad.addColorStop(0.38, "#ede2c8"); // Clear filament beam

  radGrad.addColorStop(0.65, "#b5ba92"); // Vintage halogen greenish-amber penumbra transition

  radGrad.addColorStop(0.84, "#686c58"); // Faint amber-olive edge

  radGrad.addColorStop(0.94, "#2a363d"); // Cool deep chromatic edge before cutoff

  radGrad.addColorStop(1.0, "#000000");



  ctx.fillStyle = radGrad;

  ctx.beginPath();

  ctx.arc(center, center, maxRadius, 0, Math.PI * 2);

  ctx.fill();



  // 3. Faint Concentric Pressed-Glass Tooling Ridges (Subtle chromatic ring pairs)

  ctx.save();

  for (let r = 28; r < maxRadius * 0.94; r += 20) {

    const norm = r / maxRadius;

    const alpha = Math.sin(norm * Math.PI) * 0.045;

    // Warm inner ridge

    ctx.strokeStyle = `rgba(255, 240, 200, ${alpha.toFixed(4)})`;

    ctx.lineWidth = 3.5;

    ctx.beginPath();

    ctx.arc(center, center, r, 0, Math.PI * 2);

    ctx.stroke();



    // Subtle cool shadow ridge

    ctx.strokeStyle = `rgba(30, 45, 55, ${(alpha * 0.85).toFixed(4)})`;

    ctx.lineWidth = 2.0;

    ctx.beginPath();

    ctx.arc(center, center, r + 2.5, 0, Math.PI * 2);

    ctx.stroke();

  }

  ctx.restore();



  // 4. Soft Foggy Condensation Haze & Water Vapor Mottling

  // Multi-frequency soft radial clouds simulating breath/mist on cold Oregon storm glass

  const tempCanvas = document.createElement("canvas");

  tempCanvas.width = 128;

  tempCanvas.height = 128;

  const tCtx = tempCanvas.getContext("2d");

  if (tCtx) {

    const tImg = tCtx.createImageData(128, 128);

    const td = tImg.data;

    for (let y = 0; y < 128; y++) {

      for (let x = 0; x < 128; x++) {

        const i = (y * 128 + x) * 4;

        const nx = x / 128;

        const ny = y / 128;

        const n =

          Math.sin(nx * 14.0 + ny * 9.0) * 0.35 +

          Math.sin(nx * 31.0 - ny * 22.0) * 0.25 +

          Math.cos(nx * 58.0 + ny * 47.0) * 0.15;

        const val = Math.round((n * 0.5 + 0.5) * 255);

        td[i] = td[i + 1] = td[i + 2] = val;

        td[i + 3] = 255;

      }

    }

    tCtx.putImageData(tImg, 0, 0);



    ctx.save();

    ctx.globalCompositeOperation = "soft-light";

    ctx.globalAlpha = 0.14;

    ctx.drawImage(tempCanvas, 0, 0, size, size);

    ctx.restore();

  }



  // 5. Delicate Micro-Droplets & Soft Water Trails (Feathered, realistic caustics)

  ctx.save();

  const dropletCount = options.dropletCount ?? 45;

  for (let i = 0; i < dropletCount; i++) {

    const dropR = 2.5 + Math.random() * 9.0;

    const dist = Math.pow(Math.random(), 0.65) * maxRadius * 0.90;

    const dropAngle = Math.random() * Math.PI * 2;

    const dx = center + Math.cos(dropAngle) * dist;

    const dy = center + Math.sin(dropAngle) * dist;



    // Faint soft meniscus shadow

    const grad = ctx.createRadialGradient(dx, dy, dropR * 0.2, dx, dy, dropR);

    grad.addColorStop(0.0, "rgba(255, 245, 220, 0.08)");

    grad.addColorStop(0.65, "rgba(180, 200, 210, 0.04)");

    grad.addColorStop(0.92, "rgba(0, 0, 0, 0.12)");

    grad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");



    ctx.fillStyle = grad;

    ctx.beginPath();

    ctx.arc(dx, dy, dropR, 0, Math.PI * 2);

    ctx.fill();



    // Subtle micro-highlight (gentle glint)

    ctx.fillStyle = "rgba(255, 250, 235, 0.18)";

    ctx.beginPath();

    ctx.arc(dx - dropR * 0.22, dy - dropR * 0.22, dropR * 0.28, 0, Math.PI * 2);

    ctx.fill();

  }



  // 6. Delicate Water Drip Runoff Trails (Feathered, soft caustics)

  const streakCount = options.streakCount ?? 8;

  for (let i = 0; i < streakCount; i++) {

    const startX = center + (Math.random() - 0.5) * maxRadius * 1.3;

    const startY = center - maxRadius * (0.2 + Math.random() * 0.5);

    const length = 60 + Math.random() * 180;

    const endX = startX + (Math.random() - 0.5) * 14;

    const endY = startY + length;



    ctx.strokeStyle = "rgba(0, 0, 0, 0.08)";

    ctx.lineWidth = 2.0;

    ctx.beginPath();

    ctx.moveTo(startX, startY);

    ctx.lineTo(endX, endY);

    ctx.stroke();



    ctx.strokeStyle = "rgba(255, 245, 225, 0.09)";

    ctx.lineWidth = 1.0;

    ctx.beginPath();

    ctx.moveTo(startX + 0.8, startY);

    ctx.lineTo(endX + 0.8, endY);

    ctx.stroke();

  }



  // 7. Microscopic Optical Scratches & Fine Hairlines

  const scratchCount = options.scratchCount ?? 28;

  for (let i = 0; i < scratchCount; i++) {

    const sx = center + (Math.random() - 0.5) * maxRadius * 1.4;

    const sy = center + (Math.random() - 0.5) * maxRadius * 1.4;

    const len = 15 + Math.random() * 55;

    const a = Math.random() * Math.PI * 2;



    ctx.strokeStyle = Math.random() > 0.5 ? "rgba(255, 248, 230, 0.08)" : "rgba(0, 0, 0, 0.07)";

    ctx.lineWidth = 0.75;

    ctx.beginPath();

    ctx.moveTo(sx, sy);

    ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);

    ctx.stroke();

  }

  ctx.restore();



  // 8. Pixel Polish: Preserves Color Temperature Gradient, Irregular Peripheral Bezel, and Micro-Dust Specks

  const imgData = ctx.getImageData(0, 0, size, size);

  const data = imgData.data;



  for (let y = 0; y < size; y++) {

    for (let x = 0; x < size; x++) {

      const idx = (y * size + x) * 4;

      const dx = (x - center) / maxRadius;

      const dy = (y - center) / maxRadius;

      const dist = Math.sqrt(dx * dx + dy * dy);

      const angle = Math.atan2(dy, dx);



      // Irregular physical aperture boundary (reflector stamping notches & bezel scallop)

      const irregularLimit = 1.0 + Math.sin(angle * 7.0) * 0.016 + Math.cos(angle * 13.0) * 0.009;



      if (dist >= irregularLimit) {

        data[idx] = data[idx + 1] = data[idx + 2] = 0;

        data[idx + 3] = 255;

        continue;

      }



      // Smooth cosine aperture rim falloff

      const normDist = dist / irregularLimit;

      const rimFade = Math.cos(normDist * Math.PI * 0.5);

      const apertureMask = Math.pow(Math.max(0, rimFade), 1.25);



      let r = data[idx] * apertureMask;

      let g = data[idx + 1] * apertureMask;

      let b = data[idx + 2] * apertureMask;



      // Microscopic dust specks on the lens glass

      const dustNoise = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

      if (Math.abs(dustNoise) > 0.988) {

        r *= 0.60;

        g *= 0.60;

        b *= 0.60;

      }



      data[idx] = Math.round(Math.max(0, Math.min(255, r)));

      data[idx + 1] = Math.round(Math.max(0, Math.min(255, g)));

      data[idx + 2] = Math.round(Math.max(0, Math.min(255, b)));

      data[idx + 3] = 255;

    }

  }



  ctx.putImageData(imgData, 0, 0);



  const texture = new THREE.CanvasTexture(canvas);

  texture.generateMipmaps = true;

  texture.minFilter = THREE.LinearMipmapLinearFilter;

  texture.magFilter = THREE.LinearFilter;

  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;

  texture.colorSpace = THREE.LinearSRGBColorSpace;

  texture.needsUpdate = true;



  return texture;

}





// ============================================================================

// 2. SURVIVAL-HORROR BATTERY FLICKER ENGINE

// ============================================================================



export interface BatteryFlickerConfig {

  baseIntensity: number;         // Primary spotlight lumens (default: 1250)

  minHazeBrightness: number;     // Minimum brightness during deep brownout (default: 0.08)

  flickerFrequency: number;      // Master speed scale (default: 1.0)

  brownoutInterval: number;      // Seconds between brownout cycles (default: 16.0)

  brownoutDuration: number;      // Duration of a brownout episode (default: 2.2s)

  microStutterRate: number;      // Random contact stutters per second (default: 0.12)

  panicBurstChance: number;      // Sudden multi-flicker blackout burst chance (default: 0.05)

  thermalInertia: number;        // Incandescent tungsten filament cooling/heating lag (default: 24.0)

}



export const DEFAULT_FLICKER_CONFIG: BatteryFlickerConfig = {

  baseIntensity: 1250,

  minHazeBrightness: 0.42,

  flickerFrequency: 0.42,

  brownoutInterval: 30.0,

  brownoutDuration: 1.5,

  microStutterRate: 0.035,

  panicBurstChance: 0.012,

  thermalInertia: 24.0,

};



export interface FlickerState {

  normalized: number;       // 0.0 to 1.0 (power percentage)

  intensity: number;        // baseIntensity * normalized

  volumetricFactor: number; // Synchronized multiplier for volumetric cone fog

  bounceFactor: number;     // Synchronized multiplier for room bounce/ambient

  isBrownout: boolean;      // True during severe brownout (useful for sound triggers)

}



export class BatteryFlickerEngine {

  public config: BatteryFlickerConfig;



  // Runtime state

  private timer: number = 0;

  private currentIntensity: number;

  private targetIntensity: number;

  private inBrownout: boolean = false;

  private brownoutTimer: number = 0;

  private nextBrownoutTime: number;

  private microStutterTimeRemaining: number = 0;

  private microStutterTarget: number = 1.0;

  private panicBurstRemaining: number = 0;



  constructor(customConfig: Partial<BatteryFlickerConfig> = {}) {

    this.config = { ...DEFAULT_FLICKER_CONFIG, ...customConfig };

    this.currentIntensity = this.config.baseIntensity;

    this.targetIntensity = this.config.baseIntensity;

    this.nextBrownoutTime = this.config.brownoutInterval * (0.7 + Math.random() * 0.6);

  }



  /**

   * Updates the flicker engine by delta time (seconds).

   * Call inside requestAnimationFrame or useFrame.

   */

  public update(delta: number): FlickerState {

    const dt = Math.min(delta, 0.06); // Clamp delta to avoid huge spikes on tab switch

    this.timer += dt * this.config.flickerFrequency;



    const base = this.config.baseIntensity;

    const minHaze = this.config.minHazeBrightness * base;



    // 1. LAYER 1: Subtle Organic Filament Thermal Drift (Continuous breathing)

    const t = this.timer;

    const thermalDrift =

      Math.sin(t * 1.7) * 0.035 +

      Math.sin(t * 4.3 + 1.2) * 0.025 +

      Math.cos(t * 0.8 + 2.7) * 0.040;



    let targetNorm = 1.0 + thermalDrift;



    // 2. LAYER 2: Periodic Low-Voltage Brownout Episodes

    this.brownoutTimer += dt;

    if (!this.inBrownout && this.brownoutTimer >= this.nextBrownoutTime) {

      this.inBrownout = true;

      this.brownoutTimer = 0;

    }



    if (this.inBrownout) {

      const p = this.brownoutTimer / this.config.brownoutDuration;

      if (p >= 1.0) {

        this.inBrownout = false;

        this.brownoutTimer = 0;

        this.nextBrownoutTime = this.config.brownoutInterval * (0.7 + Math.random() * 0.6);

      } else {

        // Bell-curve voltage dip with high-frequency arc buzz

        const dipCurve = Math.sin(p * Math.PI);

        const arcJitter = Math.sin(t * 48.0) * 0.18 + (Math.random() - 0.5) * 0.28;

        const brownoutFactor = Math.max(0.42, 1.0 - dipCurve * 0.48 + arcJitter * dipCurve * 0.55);

        targetNorm *= brownoutFactor;

      }

    }



    // 3. LAYER 3: Random Loose Battery Contact Micro-Stutters

    if (this.microStutterTimeRemaining > 0) {

      this.microStutterTimeRemaining -= dt;

      targetNorm *= this.microStutterTarget;

    } else if (Math.random() < this.config.microStutterRate * dt) {

      // Trigger sudden 40-90ms contact dip

      this.microStutterTimeRemaining = 0.04 + Math.random() * 0.06;

      this.microStutterTarget = 0.58 + Math.random() * 0.22;

    }



    // 4. LAYER 4: Occasional Panic Burst (Multi-stutter near-blackout glitch)

    if (this.panicBurstRemaining > 0) {

      this.panicBurstRemaining -= dt;

      // Strobe-like chaotic blackout

      const burstFlicker = Math.random() > 0.45 ? 0.48 : 0.88;

      targetNorm = burstFlicker;

    } else if (!this.inBrownout && Math.random() < this.config.panicBurstChance * dt) {

      this.panicBurstRemaining = 0.25 + Math.random() * 0.20;

    }



    // Clamp target within allowed range [minHaze, base * 1.08]

    const clampedTarget = Math.max(minHaze, Math.min(base * 1.08, targetNorm * base));

    this.targetIntensity = clampedTarget;



    // 5. Incandescent Tungsten Filament Thermal Inertia

    // Smooth analog response prevents harsh digital square-wave clipping

    const lerpSpeed = 1.0 - Math.exp(-this.config.thermalInertia * dt);

    this.currentIntensity += (this.targetIntensity - this.currentIntensity) * lerpSpeed;



    const normalized = Math.max(0.0, this.currentIntensity / base);



    // Volumetric elements react to non-linear Rayleigh haze perceived luminance (gamma 1.4)

    const volumetricFactor = Math.pow(normalized, 1.4);

    // Bounced room light decays quickly when the primary beam drops

    const bounceFactor = Math.pow(normalized, 1.8);



    return {

      normalized,

      intensity: this.currentIntensity,

      volumetricFactor,

      bounceFactor,

      isBrownout: this.inBrownout || this.panicBurstRemaining > 0,

    };

  }



  /**

   * Applies the current flicker state to Three.js elements in perfect synchronization.

   */

  public applyToTargets(

    targets: {

      spotLight?: THREE.SpotLight | null;

      volumetricUniforms?: { [key: string]: { value: unknown } } | null;

      volumetricMesh?: THREE.Mesh | null;

      bounceLight?: THREE.Light | null;

      bounceBaseIntensity?: number;

    },

    state: FlickerState

  ): void {

    // 1. Direct SpotLight intensity modulation

    if (targets.spotLight) {

      targets.spotLight.intensity = state.intensity;

    }



    // 2. Synchronized Volumetric Beam Cone Modulation

    if (targets.volumetricUniforms) {

      // Modulate uIntensity if present

      if (targets.volumetricUniforms.uIntensity) {

        targets.volumetricUniforms.uIntensity.value = state.volumetricFactor;

      }

      // Modulate uColor luminance if shader uses RGB tint

      if (targets.volumetricUniforms.uColorScale) {

        targets.volumetricUniforms.uColorScale.value = state.volumetricFactor;

      }

    }



    // 3. Volumetric Mesh Material Opacity

    if (targets.volumetricMesh && targets.volumetricMesh.material) {

      const mat = targets.volumetricMesh.material as THREE.Material & { opacity?: number };

      if (typeof mat.opacity === "number") {

        mat.opacity = 0.52 * state.volumetricFactor;

      }

    }



    // 4. Synchronized Bounced Room / Ambient Light

    if (targets.bounceLight) {

      const base = targets.bounceBaseIntensity ?? 0.5;

      targets.bounceLight.intensity = base * state.bounceFactor;

    }

  }



  /**

   * Forces an immediate sudden brownout event (e.g., scripted horror jump-scare or battery low warning).

   */

  public triggerBrownout(durationSeconds = 3.0): void {

    this.inBrownout = true;

    this.brownoutTimer = 0;

    this.config.brownoutDuration = durationSeconds;

  }

}




