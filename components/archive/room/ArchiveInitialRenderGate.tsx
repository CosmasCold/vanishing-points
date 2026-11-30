"use client";

import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { archiveLifecycle } from "./ArchiveLifecycleStore";

/** The opaque loading screen covers these draws. Let compileAsync finish before
 * a main-scene draw asks the driver for uniforms and synchronously waits on linking.
 * Fullscreen effects and initialization callbacks continue; the gate removes itself.
 */
export default function ArchiveInitialRenderGate() {
  const { gl, scene, camera: mainCamera } = useThree();
  useLayoutEffect(() => {
    const originalRender = gl.render;
    const isPrepared = () => archiveLifecycle.isWarmupComplete() &&
      archiveLifecycle.getSnapshot().readyComponents["environment-probe"] === true;
    const gatedRender: typeof gl.render = function (object, camera) {
      // Cube faces must render while the main view is still being prepared.
      // Otherwise the capture/readiness dependency would deadlock.
      if (object === scene && camera === mainCamera && !isPrepared()) return;
      originalRender.call(gl, object, camera);
    };
    const restore = () => { if (gl.render === gatedRender) gl.render = originalRender; };
    gl.render = gatedRender;
    const unsubscribe = archiveLifecycle.subscribe(() => {
      if (isPrepared()) restore();
    });
    return () => { unsubscribe(); restore(); };
  }, [gl, scene, mainCamera]);
  return null;
}
