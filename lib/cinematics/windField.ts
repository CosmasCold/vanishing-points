/** A traveling low-frequency gust field shared across species. Existing
 * species-specific bend/flutter and scene wind direction remain in control. */
export const COHERENT_WIND_GLSL = /* glsl */ `
  float photographicWindGust(vec2 worldPosition, float time) {
    float front = dot(worldPosition, vec2(0.018, 0.013)) - time * 0.43;
    float eddy = dot(worldPosition, vec2(-0.011, 0.021)) - time * 0.27;
    return 0.9 + 0.065 * sin(front) + 0.035 * sin(eddy + 1.7);
  }
`;
