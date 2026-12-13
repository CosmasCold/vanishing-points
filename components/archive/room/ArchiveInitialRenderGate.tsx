"use client";

import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { archiveRendererInstrumentation } from "../diagnostics/ArchiveRendererInstrumentation";

/** The opaque loading screen covers these draws. Let compileAsync finish before
 * a main-scene draw asks the driver for uniforms and synchronously waits on linking.
 * Fullscreen effects and initialization callbacks continue; the gate removes itself.
 */
export default function ArchiveInitialRenderGate() {
  const { gl, scene, camera: mainCamera } = useThree();
  useLayoutEffect(() => {
    // Release on signals that this build actually produces. A composer-active
    // event is still honoured when present, but it is not required: nothing set
    // that flag in the current pipeline, so requiring it left the main scene
    // blocked forever while the loading overlay faded out (black screen).
    const isPrepared = () =>
      archiveLifecycle.isWarmupComplete() &&
      archiveLifecycle.getSnapshot().readyComponents["environment-probe"] === true;
    if (isPrepared()) return;
    const broker = archiveRendererInstrumentation(gl);
    let releaseGate: (() => void) | null = broker.gate((object, camera) => {
      // Cube faces must render while the main view is still being prepared.
      // Otherwise the capture/readiness dependency would deadlock.
      if (object === scene && camera === mainCamera && !isPrepared()) return false;
      return true;
    });
    const tryRelease = () => {
      if (isPrepared() && releaseGate) {
        releaseGate();
        releaseGate = null;
        unsubscribe();
      }
    };
    const unsubscribe = archiveLifecycle.subscribe(tryRelease);
    window.addEventListener("archive:composer-active", tryRelease);
    // The store may already be prepared when this gate mounts (a transition
    // remount); a subscription alone would never be notified and the main
    // scene render would stay suppressed.
    tryRelease();
    return () => {
      unsubscribe();
      window.removeEventListener("archive:composer-active", tryRelease);
      if (releaseGate) {
        releaseGate();
        releaseGate = null;
      }
    };
  }, [gl, scene, mainCamera]);
  return null;
}
