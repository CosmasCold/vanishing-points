/**
 * Shared procedural refractive rain-droplet GLSL.
 *
 * One canonical droplet-generation and optical model for:
 *  - the first-person camera lens (defocused lens-element optics),
 *  - the Survey Tablet display glass (in-focus crisp glass optics),
 *  - the exposed physical Survey Tablet materials.
 *
 * Coordinates are aspect-corrected surface coordinates `p` (x spans the
 * surface aspect, y spans 1.0). Gravity is a unit direction in the same
 * coordinate space. Four physically scaled layers are evaluated:
 *   0: stationary fine rain beads pinned by surface tension,
 *   1: stationary medium resting beads,
 *   2: medium true-stiction runners (dead-stop pauses -> brief slip -> stop),
 *   3: primary true-stiction runners with drying refractive wake + tiny beads.
 *
 * Outside droplets the input frame passes through untouched: no blur, haze,
 * condensation film, or screen-wide tint.
 */

export const RD_DISPLAY_LIFT_GLSL = /* glsl */ `
// Self-lit display transfer shared by the screen material and the display
// droplet refraction, so refracted droplets carry the same illuminated UI.
vec3 rdDisplayLift(vec3 c) {
  float lum = dot(max(c, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
  // Keep deep OLED charcoal blacks near zero while selectively boosting UI text,
  // map lines, and accents as a genuine self-illuminated dark-mode display.
  float emitGain = mix(0.82, 2.35, smoothstep(0.012, 0.24, lum));
  vec3 lifted = max(c, vec3(0.0)) * vec3(emitGain, emitGain * 1.01, emitGain * 1.03);
  lifted = lifted / (1.0 + 0.44 * max(lifted - 0.68, 0.0));
  return clamp(lifted, 0.0, 1.0);
}
`;

export const PROCEDURAL_DROPLET_GLSL = /* glsl */ `
float rdHash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float rdHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 rdHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

vec4 rdHash42(vec2 p) {
  return vec4(
    rdHash12(p),
    rdHash12(p + vec2(17.3, 5.7)),
    rdHash12(p + vec2(41.1, 23.9)),
    rdHash12(p + vec2(73.7, 11.3))
  );
}

// Glass-fixed horizontal path for a runner column. Depends ONLY on glass
// coordinate along (never time), so drops follow fixed surface imperfections
// and wake trails stay locked to the exact track the drop crossed.
float rdPathAcross(float along, float laneBase, float amp, float freq, float phase) {
  return laneBase + amp * (
    0.68 * sin(along * freq + phase) +
    0.32 * sin(along * freq * 1.87 + phase * 2.13)
  );
}

// Subtle 2nd + 3rd harmonic edge irregularity (trig-free) so water droplets
// read as organic adhered liquid rather than geometric soap bubbles.
float rdOrganicContour(vec2 dir, float a2, float a3, float p2, float p3) {
  float c2 = dir.x * dir.x - dir.y * dir.y;
  float s2 = 2.0 * dir.x * dir.y;
  float c3 = dir.x * (dir.x * dir.x - 3.0 * dir.y * dir.y);
  float s3 = dir.y * (3.0 * dir.x * dir.x - dir.y * dir.y);
  return 1.0
    + a2 * (c2 * cos(p2) + s2 * sin(p2))
    + a3 * (c3 * cos(p3) + s3 * sin(p3));
}

// Stationary droplets pinned completely dead-still by surface tension.
void rdStaticBeadLayer(
  float across,
  float along,
  vec2 g,
  vec2 side,
  float time,
  float intensity,
  float cell,
  vec2 off,
  float seed,
  float baseDensity,
  float rMin,
  float rMax,
  float lifeRateMin,
  float lifeRateMax,
  float opticWeight,
  float edgeFeather,
  out float height,
  out vec2 grad,
  out float cover
) {
  height = 0.0;
  grad = vec2(0.0);
  cover = 0.0;

  vec2 q = vec2(across, along) / cell + off;
  vec2 baseId = floor(q);
  float density = clamp(baseDensity * clamp(intensity, 0.0, 1.15), 0.0, 0.72);

  for (int ix = -1; ix <= 1; ix++) {
    for (int iy = -1; iy <= 1; iy++) {
      vec2 id = baseId + vec2(float(ix), float(iy));
      vec4 rnd = rdHash42(id + seed);
      if (rnd.z > density) continue;

      vec4 rnd2 = rdHash42(id + seed + 29.3);
      float life = fract(time * mix(lifeRateMin, lifeRateMax, rnd2.x) + rnd.x * 5.71 + rnd.y * 2.39);
      // Fast raindrop impact arrival, long static dwell, gradual evaporation.
      float fade = smoothstep(0.0, 0.035, life) * (1.0 - smoothstep(0.76, 1.0, life));
      if (fade <= 0.002) continue;

      float ac = (id.x - off.x + 0.5 + (rnd.x - 0.5) * 0.68) * cell;
      float al = (id.y - off.y + 0.5 + (rnd.y - 0.5) * 0.68) * cell;
      float radius = cell * mix(rMin, rMax, rnd2.z) * mix(0.86, 1.0, smoothstep(0.0, 0.08, life));

      vec2 d = vec2(across - ac, along - al);
      if (abs(d.x) > radius * 1.24 || abs(d.y) > radius * 1.28) continue;

      float elong = mix(0.96, 1.12, rnd2.w);
      vec2 dn = vec2(d.x / max(radius, 1e-5), d.y / max(radius * elong, 1e-5));
      float rlen = length(dn);
      if (rlen > 1.16) continue;

      vec2 dir = rlen > 1e-4 ? dn / rlen : vec2(0.0);
      float contour = rdOrganicContour(dir, 0.075, 0.055, rnd2.y * 6.2831853, rnd.w * 6.2831853);
      float rr = rlen / max(contour, 0.72);
      if (rr >= 1.0) continue;

      float mask = (1.0 - smoothstep(1.0 - edgeFeather, 1.0, rr)) * fade * clamp(intensity, 0.0, 1.15);
      float dome = sqrt(max(1.0 - rr * rr, 0.0));
      float slope = 1.0 / sqrt(max(1.0 - 0.84 * rr * rr, 0.16));
      vec2 gl = dn * slope * opticWeight;
      float h = dome * mask * opticWeight;

      if (h > height) {
        height = h;
        grad = (side * gl.x + g * gl.y) * mask;
      }
      cover = max(cover, mask);
    }
  }
}

// True-stiction gravity runners: C1-smooth monotonic step motion where drops
// cling dead-still (~70-82% of the cycle), break surface tension for a decisive
// gravity slide, leave a subtle drying wet channel + sparse stationary micro-beads,
// and stop dead again—never reversing and never drifting like falling bubbles.
void rdRunnerLayer(
  float across,
  float along,
  vec2 g,
  vec2 side,
  float time,
  float intensity,
  vec2 cellSize,
  vec2 off,
  float seed,
  float baseDensity,
  float speedMin,
  float speedMax,
  float rMin,
  float rMax,
  float opticWeight,
  float edgeFeather,
  out float height,
  out vec2 grad,
  out float cover,
  out float trail
) {
  height = 0.0;
  grad = vec2(0.0);
  cover = 0.0;
  trail = 0.0;

  float cellW = cellSize.x;
  float cellH = cellSize.y;
  float density = clamp(baseDensity * clamp(intensity, 0.0, 1.15), 0.0, 0.55);
  float baseCol = floor(across / cellW + off.x);

  for (int ix = -1; ix <= 1; ix++) {
    float colId = baseCol + float(ix);
    vec4 colRnd = rdHash42(vec2(colId, seed));

    float colSpeed = mix(speedMin, speedMax, colRnd.x) * mix(0.85, 1.15, clamp(intensity, 0.0, 1.0));
    float colPhase = colRnd.y * 17.3;
    float baseRow = floor((along - time * colSpeed * cellH + colPhase * cellH) / cellH + off.y);

    float wFreq = 16.0 + 11.0 * colRnd.z;
    float wPhase = colRnd.w * 6.2831853;
    float wAmp = cellW * 0.14;

    for (int iy = -1; iy <= 2; iy++) {
      float rowId = baseRow + float(iy);
      vec2 cellId = vec2(colId, rowId);
      vec4 rnd = rdHash42(cellId + seed + 13.1);
      if (rnd.z > density) continue;

      vec4 rnd2 = rdHash42(cellId + seed + 47.9);

      // C1-smooth monotonic true-stiction step:
      // u advances linearly; slipSteps holds flat for [0, holdFrac], then glides
      // smoothly +1.0 across [holdFrac, 0.97], then stops dead again.
      float rowPhase = rnd.x;
      float holdFrac = mix(0.68, 0.82, rnd.w);
      float u = time * colSpeed + rowPhase;
      float f = fract(u);
      float slipFrac = smoothstep(holdFrac, 0.97, f);
      float slipSteps = floor(u) + slipFrac;
      float dropAlong = (rowId - off.y + slipSteps - rowPhase) * cellH - colPhase * cellH;

      // Instantaneous slip velocity (0 when pinned still, peaks at 1.5 mid-slide).
      float tSlip = clamp((f - holdFrac) / max(0.97 - holdFrac, 0.01), 0.0, 1.0);
      float slipVel = 6.0 * tSlip * (1.0 - tSlip);
      // Wet track is fresh during a slip and dries away while the drop rests.
      float streakFresh = f >= holdFrac ? 1.0 : (1.0 - smoothstep(0.0, holdFrac * 0.55, f));

      float laneBase = (colId - off.x + 0.5 + (rnd.y - 0.5) * 0.42) * cellW;
      float dropAcross = rdPathAcross(dropAlong, laneBase, wAmp, wFreq, wPhase);

      float radius = mix(rMin, rMax, rnd2.x);
      // Resting drops sit slightly squatter; moving drops elongate modestly with velocity.
      float elong = mix(1.04, 1.18, rnd2.y) + 0.18 * slipVel;

      float pixelPathAcross = rdPathAcross(along, laneBase, wAmp, wFreq, wPhase);
      if (abs(across - dropAcross) > radius * 2.1 && abs(across - pixelPathAcross) > radius * 1.4) {
        continue;
      }

      // 1. Main droplet: organic flattened-edge silhouette, bottom slightly heavier when moving.
      vec2 d = vec2(across - dropAcross, along - dropAlong);
      if (abs(d.x) < radius * 1.28 && abs(d.y) < radius * elong * 1.28) {
        float yNorm = clamp(d.y / max(radius * elong, 1e-5), -1.0, 1.0);
        float sag = 1.0 + (0.04 + 0.06 * slipVel) * yNorm;
        vec2 dn = vec2(d.x / max(radius * sag, 1e-5), d.y / max(radius * elong, 1e-5));
        float rlen = length(dn);

        if (rlen < 1.16) {
          vec2 dir = rlen > 1e-4 ? dn / rlen : vec2(0.0);
          float contour = rdOrganicContour(dir, 0.065, 0.048, rnd2.w * 6.2831853, rnd2.z * 6.2831853);
          float rr = rlen / max(contour, 0.72);

          if (rr < 1.0) {
            float mask = (1.0 - smoothstep(1.0 - edgeFeather, 1.0, rr)) * clamp(intensity, 0.0, 1.15);
            float dome = sqrt(max(1.0 - rr * rr, 0.0));
            float slope = 1.0 / sqrt(max(1.0 - 0.86 * rr * rr, 0.14));
            vec2 gl = dn * slope * opticWeight;
            float h = dome * mask * opticWeight;

            if (h > height) {
              height = h;
              grad = (side * gl.x + g * gl.y) * mask;
            }
            cover = max(cover, mask);
          }
        }
      }

      // 2. Subtle drying refractive wake + cleanly detached stationary wake micro-beads.
      float behind = dropAlong - along;
      float trailLen = cellH * mix(0.38, 0.64, rnd2.z);
      if (behind > radius * 1.15 && behind < trailLen) {
        // Faint, purely refractive wet film left immediately behind a fresh slip.
        if (streakFresh > 0.02) {
          float wakeLen = trailLen * 0.72;
          if (behind < wakeLen) {
            float wakeFade = smoothstep(radius * 1.15, radius * 2.1, behind)
                           * (1.0 - smoothstep(wakeLen * 0.25, wakeLen, behind))
                           * streakFresh;
            float wakeHalfW = radius * mix(0.32, 0.14, clamp(behind / max(wakeLen, 1e-5), 0.0, 1.0));
            float wx = (across - pixelPathAcross) / max(wakeHalfW, 1e-4);
            if (abs(wx) < 1.0) {
              float wDome = sqrt(max(1.0 - wx * wx, 0.0));
              float wMask = wDome * wakeFade * clamp(intensity, 0.0, 1.15);
              float wh = wMask * opticWeight * 0.16;
              trail = max(trail, wMask * 0.45);
              cover = max(cover, wMask * 0.36);
              if (wh > height) {
                height = wh;
                grad = side * (wx * 0.45 * opticWeight * wMask);
              }
            }
          }
        }

        // Detached stationary micro-beads pinned to glass along.
        float beadStep = max(radius * 3.0, 0.0085);
        float bSlot = floor(along / beadStep);
        float bH1 = rdHash12(vec2(bSlot, colId * 13.7 + rowId * 3.1 + seed));
        if (bH1 > 0.48) {
          float bH2 = rdHash12(vec2(bSlot + 19.3, colId * 5.3 + rowId * 11.7 + seed));
          float beadAlong = (bSlot + 0.5 + (bH2 - 0.5) * 0.42) * beadStep;
          float beadBehind = dropAlong - beadAlong;

          if (beadBehind > radius * 1.45 && beadBehind < trailLen) {
            float beadAcross = rdPathAcross(beadAlong, laneBase, wAmp, wFreq, wPhase)
                             + (bH1 - 0.74) * radius * 0.24;
            float decay = smoothstep(radius * 1.45, radius * 2.35, beadBehind)
                        * (1.0 - smoothstep(trailLen * 0.32, trailLen, beadBehind));
            float beadR = radius * mix(0.17, 0.29, bH2) * mix(0.55, 1.0, decay);

            vec2 bd = vec2(across - beadAcross, along - beadAlong);
            vec2 bdn = bd / max(beadR, 1e-5);
            float br = length(bdn);
            if (br < 1.0) {
              float bMask = (1.0 - smoothstep(1.0 - min(edgeFeather * 1.2, 0.45), 1.0, br))
                          * decay * clamp(intensity, 0.0, 1.15);
              float bDome = sqrt(max(1.0 - br * br, 0.0));
              float bSlope = 1.0 / sqrt(max(1.0 - 0.80 * br * br, 0.20));
              float bh = bDome * bMask * opticWeight * 0.54;

              trail = max(trail, bMask);
              cover = max(cover, bMask * 0.92);
              if (bh > height) {
                height = bh;
                grad = (side * bdn.x + g * bdn.y) * bSlope * opticWeight * 0.54 * bMask;
              }
            }
          }
        }
      }
    }
  }
}

// Configurable-feather evaluator (soft edges for out-of-focus camera lens,
// tight crisp edges for in-focus handheld tablet glass).
void rdEvaluateEx(
  vec2 p,
  float time,
  vec2 gravity,
  float intensity,
  float edgeFeather,
  out float height,
  out vec2 grad,
  out float trailMask,
  out vec3 layerMask
) {
  height = 0.0;
  grad = vec2(0.0);
  trailMask = 0.0;
  layerMask = vec3(0.0);
  if (intensity <= 0.001) return;

  float gl = length(gravity);
  vec2 g = gl > 1e-4 ? gravity / gl : vec2(0.0, -1.0);
  vec2 side = vec2(-g.y, g.x);
  float across = dot(p, side);
  float along = dot(p, g);

  // Layer 0: fine stationary rain beads (radius ~0.0018..0.0040 of height).
  float h0 = 0.0;
  float c0 = 0.0;
  vec2 gr0 = vec2(0.0);
  rdStaticBeadLayer(
    across, along, g, side, time, intensity,
    0.024, vec2(13.7, 4.3), 5.1, 0.44, 0.075, 0.165, 0.014, 0.036, 0.48, edgeFeather,
    h0, gr0, c0
  );

  // Layer 1: medium stationary resting drops (radius ~0.0042..0.0088 of height).
  float h1 = 0.0;
  float c1 = 0.0;
  vec2 gr1 = vec2(0.0);
  rdStaticBeadLayer(
    across, along, g, side, time, intensity,
    0.056, vec2(7.3, 19.1), 23.7, 0.26, 0.075, 0.155, 0.008, 0.022, 0.72, edgeFeather,
    h1, gr1, c1
  );

  // Layer 2: medium true-stiction runners (radius ~0.0048..0.0082).
  float h2 = 0.0;
  float c2 = 0.0;
  float t2 = 0.0;
  vec2 gr2 = vec2(0.0);
  rdRunnerLayer(
    across, along, g, side, time, intensity,
    vec2(0.052, 0.24), vec2(3.1, 17.3), 41.0, 0.24, 0.19, 0.34, 0.0048, 0.0082, 0.86, edgeFeather,
    h2, gr2, c2, t2
  );

  // Layer 3: primary true-stiction runners (radius ~0.0072..0.0118).
  float h3 = 0.0;
  float c3 = 0.0;
  float t3 = 0.0;
  vec2 gr3 = vec2(0.0);
  rdRunnerLayer(
    across, along, g, side, time, intensity,
    vec2(0.092, 0.34), vec2(9.7, 5.9), 83.0, 0.17, 0.14, 0.26, 0.0072, 0.0118, 1.0, edgeFeather,
    h3, gr3, c3, t3
  );

  // Foreground (larger) droplets cleanly occlude smaller drops underneath.
  height = h0;
  grad = gr0;
  if (h1 > height) { height = h1; grad = gr1; }
  if (h2 > height) { height = h2; grad = gr2; }
  if (h3 > height) { height = h3; grad = gr3; }

  trailMask = max(t2, t3);
  layerMask = vec3(max(c0, c1 * 0.7), max(c1 * 0.6, c2), c3);
}

// Default sharp-edge evaluator (in-focus surfaces such as the Survey Tablet).
void rdEvaluate(
  vec2 p,
  float time,
  vec2 gravity,
  float intensity,
  out float height,
  out vec2 grad,
  out float trailMask,
  out vec3 layerMask
) {
  rdEvaluateEx(p, time, gravity, intensity, 0.09, height, grad, trailMask, layerMask);
}

// Shared optical parameters derived from the droplet height field. No screen-wide
// haze or tint: everything is strictly local to the droplets.
void rdOpticalParams(
  vec2 grad,
  float height,
  float trailMask,
  vec3 layerMask,
  float aspect,
  float intensity,
  float refraction,
  float sceneLuma,
  out vec2 duv,
  out float chroma,
  out float coverage,
  out float glint,
  out float rim
) {
  float gradLen = length(grad);
  float layerMax = max(layerMask.x, max(layerMask.y, layerMask.z));
  coverage = clamp(max(layerMax, max(height * 1.45, trailMask * 0.90)), 0.0, 1.0);

  // Convex-lens refraction displacement scaled naturally by droplet curvature.
  vec2 d = grad * (0.0195 * refraction);
  float dl = length(d);
  if (dl > 0.042) d *= 0.042 / max(dl, 1e-5);
  duv = vec2(d.x / max(aspect, 0.1), d.y);

  // Fractional dispersion along the curved droplet rim (zero in the flat center,
  // peaking at grazing meniscus edges where prism separation occurs).
  float edge = smoothstep(0.30, 1.45, gradLen);
  float sizeBias = 0.45 + 0.55 * max(layerMask.y, layerMask.z);
  chroma = edge * sizeBias * 0.095 * clamp(refraction, 0.0, 1.5);

  // Restrained specular response modulated strictly by actual scene luminance
  // (no bright bubble highlights over pitch-black regions).
  vec3 N = normalize(vec3(grad * 1.0, 1.0));
  vec3 keyDir = normalize(vec3(-0.32, 0.62, 0.72));
  float specPin = pow(max(dot(N, keyDir), 0.0), 96.0);
  float lightPresence = smoothstep(0.025, 0.28, sceneLuma);
  float bodyWeight = smoothstep(0.04, 0.36, height);
  glint = specPin * 0.45 * lightPresence * bodyWeight * clamp(refraction, 0.0, 1.5);

  // Subtle contact meniscus factor (used sparingly on physical casing materials).
  rim = smoothstep(0.85, 1.90, gradLen) * 0.03 * lightPresence * clamp(intensity, 0.0, 1.0);
}
`;