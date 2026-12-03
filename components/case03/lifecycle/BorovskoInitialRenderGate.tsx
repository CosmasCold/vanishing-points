"use client";

import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { borovskoLifecycle } from "./BorovskoLifecycleStore";

/**
 * Borovsko Initial Render Gate
 * 
 * Modeled on the Archive's proven render gate:
 * While the loading screen covers the viewport, prevent the main camera from
 * submitting uncompiled frames to the screen, which would synchronously stall
 * the main thread on shader linking and program uniform reflection.
 *
 * Background compiles, shadow cameras, offscreen render targets, and initialization
 * passes continue unhindered. Once borovskoLifecycle.isPlayableReady(), the gate
 * automatically removes itself.
 */
export default function BorovskoInitialRenderGate() {
  const { gl, scene, camera: mainCamera } = useThree();

  useLayoutEffect(() => {
    const originalRender = gl.render;

    const isPrepared = () => borovskoLifecycle.isPlayableReady();

    const gatedRender: typeof gl.render = function (object, camera) {
      // Allow shadow cameras, offscreen passes, or non-main cameras to render freely.
      // Gate only the primary scene draw to the screen before warmup completes.
      if (object === scene && camera === mainCamera && !isPrepared()) {
        return;
      }
      originalRender.call(gl, object, camera);
    };

    const restore = () => {
      if (gl.render === gatedRender) {
        gl.render = originalRender;
      }
    };

    gl.render = gatedRender;

    const releaseIfReady = () => {
      if (isPrepared()) {
        restore();
      }
    };
    const unsubscribe = borovskoLifecycle.subscribe(releaseIfReady);
    // Borovsko's lifecycle store is module-level: it may already be prepared
    // when this gate mounts during a transition, and no further notification
    // would arrive to release the main render.
    releaseIfReady();

    return () => {
      unsubscribe();
      restore();
    };
  }, [gl, scene, mainCamera]);

  return null;
}
