"use client";

import { useEffect } from "react";
import { stElmoPerformanceDiagnosticsEnabled } from "./StElmoPerformanceDiagnostics";

/**
 * Development‑only toggle to bypass the post-processing pipeline.
 *
 * The actual post-processing stack in this scene is PostProcessStack, mounted
 * inside StElmoEnvironment. It exposes a React-state toggle via
 * window.__stElmoTogglePostProcessing (set/unset by StElmoEnvironment).
 *
 * Usage:
 *   window.__disablePostProcessing = true;
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 *   // later
 *   window.__disablePostProcessing = false;
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 */
export function StElmoPostProcessToggle() {
  useEffect(() => {
    if (!stElmoPerformanceDiagnosticsEnabled()) return;

    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const readToggle = () =>
      (window as any).__stElmoTogglePostProcessing as
        | ((enabled?: boolean) => void)
        | undefined;

    const clearRetry = () => {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const scheduleRetry = () => {
      clearRetry();
      if (attempts >= 20) return;
      attempts += 1;
      retryTimer = setTimeout(apply, 250);
    };

    function apply() {
      const disable = (window as any).__disablePostProcessing === true;
      const toggle = readToggle();

      // StElmoEnvironment publishes the toggle from its own mount effect, which
      // can run after this component's. Poll quietly instead of warning on the
      // first paint; stop after a bounded window so nothing keeps running.
      if (typeof toggle !== "function") {
        scheduleRetry();
        return;
      }

      clearRetry();
      toggle(!disable);
    }

    apply();
    window.addEventListener("st-elmo:performanceToggle", apply);
    return () => {
      clearRetry();
      window.removeEventListener("st-elmo:performanceToggle", apply);
      // Restore post-processing on unmount.
      const toggle = readToggle();
      if (typeof toggle === "function") toggle(true);
    };
  }, []);

  return null;
}
