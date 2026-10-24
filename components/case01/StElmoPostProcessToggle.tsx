"use client";

import { useEffect } from "react";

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
  if (process.env.NODE_ENV === "production") return null;

  useEffect(() => {
    const apply = () => {
      const disable = (window as any).__disablePostProcessing === true;
      const toggle = (window as any).__stElmoTogglePostProcessing as
        | ((enabled?: boolean) => void)
        | undefined;

      if (typeof toggle !== "function") {
        // PostProcessStack mounts asynchronously (armed after first rAF).
        // Warn but do not error — the toggle will be available once the scene settles.
        console.warn(
          "[StElmoPostProcessToggle] window.__stElmoTogglePostProcessing is not yet available. " +
          "Dispatch the event again after the scene finishes loading."
        );
        return;
      }

      toggle(!disable);
    };

    apply();
    window.addEventListener("st-elmo:performanceToggle", apply);
    return () => {
      window.removeEventListener("st-elmo:performanceToggle", apply);
      // Restore post-processing on unmount.
      const toggle = (window as any).__stElmoTogglePostProcessing as
        | ((enabled?: boolean) => void)
        | undefined;
      if (typeof toggle === "function") toggle(true);
    };
  }, []);

  return null;
}
