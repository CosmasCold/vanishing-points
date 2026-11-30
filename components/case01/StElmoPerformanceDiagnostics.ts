/**
 * Profiling gates are opt-in in production, so ordinary players always receive
 * the original St. Elmo visuals. Used only by local performance test scripts.
 * Add ?stElmoPerf=1 to the production localhost URL to enable these controls.
 */
export function stElmoPerformanceDiagnosticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return process.env.NODE_ENV !== "production" ||
    new URLSearchParams(window.location.search).get("stElmoPerf") === "1";
}
