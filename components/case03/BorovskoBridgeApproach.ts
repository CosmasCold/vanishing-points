/** Shared world-space soil carry-over at the land/deck joint; no decal plane. */
export const BRIDGE_APPROACH_GLSL = `
uniform sampler2D uApproachSoil;
float bridgeApproachCoverage(vec2 p) {
  float variation = sin(p.x * 3.1 + sin(p.y * 1.7)) * 0.5 + 0.5;
  float distanceToJoint = abs(p.y - 50.0);
  return (1.0 - smoothstep(0.25, 1.8 + variation * 2.2, distanceToJoint))
    * (1.0 - smoothstep(10.6, 13.5, abs(p.x)));
}
vec3 bridgeApproachSoil(vec2 p) {
  return texture2D(uApproachSoil, p * 0.35).rgb * vec3(0.33, 0.30, 0.25);
}
`;
