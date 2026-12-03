/**
 * Screen-aligned DOM mapping for physical CRT displays.
 *
 * The terminal content lives in real DOM (crisp text, real text fields, real
 * scrolling) but must sit exactly inside the curved glass of a monitor in the
 * 3D scene. The four projected corners of the glass are mapped to the unit
 * square with a projective transform, which CSS can apply directly as
 * `matrix3d`. That keeps text sharp and avoids a second WebGL context or a
 * render target, which is what the Archive renderer is sensitive to.
 */

export type QuadPoint = readonly [x: number, y: number];

/** Corners ordered top-left, top-right, bottom-right, bottom-left. */
export type ScreenQuad = readonly [QuadPoint, QuadPoint, QuadPoint, QuadPoint];

export function quadArea(quad: ScreenQuad): number {
  let area = 0;
  for (let i = 0; i < quad.length; i++) {
    const [x0, y0] = quad[i];
    const [x1, y1] = quad[(i + 1) % quad.length];
    area += x0 * y1 - x1 * y0;
  }
  return Math.abs(area) / 2;
}

/** Axis-aligned bounds of the projected quad, in CSS pixels. */
export function quadBounds(quad: ScreenQuad) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of quad) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * CSS `transform` value that maps local coordinates (0,0)-(size) onto the quad.
 * Omit `size` to map the unit square instead.
 *
 * Returns null for a degenerate quad (behind the camera, collapsed, or folded),
 * which the caller treats as "do not draw the DOM layer this frame".
 */
export function quadTransform(quad: ScreenQuad, size?: { width: number; height: number }): string | null {
  const [tl, tr, br, bl] = quad;
  if (![...tl, ...tr, ...br, ...bl].every(Number.isFinite)) return null;
  if (quadArea(quad) < 64) return null;

  // Heckbert's unit-square-to-quad homography.
  const x0 = tl[0], y0 = tl[1];
  const x1 = tr[0], y1 = tr[1];
  const x2 = br[0], y2 = br[1];
  const x3 = bl[0], y3 = bl[1];

  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const denominator = dx1 * dy2 - dx2 * dy1;

  let a: number, b: number, c: number, d: number, e: number, f: number, g = 0, h = 0;

  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    // Affine case: the glass is parallel to the image plane.
    a = x1 - x0; b = x3 - x0; c = x0;
    d = y1 - y0; e = y3 - y0; f = y0;
  } else if (Math.abs(denominator) < 1e-9) {
    return null;
  } else {
    g = (dx3 * dy2 - dx2 * dy3) / denominator;
    h = (dx1 * dy3 - dx3 * dy1) / denominator;
    a = x1 - x0 + g * x1;
    b = x3 - x0 + h * x3;
    c = x0;
    d = y1 - y0 + g * y1;
    e = y3 - y0 + h * y3;
    f = y0;
  }

  if (size && size.width > 1 && size.height > 1) {
    // Map local pixels instead of the unit square: compose with diag(1/w, 1/h, 1).
    a /= size.width; d /= size.width; g /= size.width;
    b /= size.height; e /= size.height; h /= size.height;
  }

  const values = [
    // column-major matrix3d: columns of the homography, then the perspective row.
    a, d, 0, g,
    b, e, 0, h,
    0, 0, 1, 0,
    c, f, 0, 1,
  ];
  if (!values.every((value) => Number.isFinite(Math.abs(value) < 1e6 ? value : NaN))) return null;
  // Perspective terms are tiny once the homography is expressed in local
  // pixels (g ≈ 1e-5), so keep plenty of significant digits: coarse rounding
  // here is visible as the screen sliding off its own bezel.
  return `matrix3d(${values.map(roundCssNumber).join(",")})`;
}

function roundCssNumber(value: number): number {
  return Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(9));
}

/**
 * Perspective-correct projection of a world space corner to CSS pixels.
 * `projected` is normalised device coordinates from the active camera.
 */
export function projectCornerToCss(projected: QuadPoint, viewportWidth: number, viewportHeight: number): QuadPoint {
  return [
    (projected[0] * 0.5 + 0.5) * viewportWidth,
    (-projected[1] * 0.5 + 0.5) * viewportHeight,
  ];
}
