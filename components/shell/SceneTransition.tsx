"use client";

import { useEffect, useRef, useState, useCallback, useLayoutEffect } from "react";
import ArchiveLoadingOverlay from "@/components/archive/ArchiveLoadingOverlay";
import { archiveLifecycle } from "@/components/archive/room/ArchiveLifecycleStore";
import {
  beginEnvironmentTransition,
  endEnvironmentTransition,
} from "@/lib/engine/engineLifecycle";
import { flushDeferredSharedTextureReleases } from "@/lib/sharedTextureCache";
import { flushDeferredGltfClears } from "@/lib/sceneDisposer";
export type TransitionStage = "idle" | "fade-out" | "black" | "mounting" | "fade-in";

interface SceneTransitionProps {
  activeSceneKey: string;
  children: (sceneKey: string, onReady: () => void) => React.ReactNode;
  fadeDurationMs?: number;
}

export default function SceneTransition({
  activeSceneKey,
  children,
  fadeDurationMs = 350,
}: SceneTransitionProps) {
  const [displayedSceneKey, setDisplayedSceneKey] = useState<string | null>(activeSceneKey);
  const [transitionStage, setTransitionStage] = useState<TransitionStage>("idle");
  const [overlayOpacity, setOverlayOpacity] = useState(0);
  const [isDestinationReady, setIsDestinationReady] = useState(false);

  const prevSceneKeyRef = useRef(activeSceneKey);
  const requestedKey = useRef(activeSceneKey);
  requestedKey.current = activeSceneKey;
  const generation = useRef(0);
  const [mountedGeneration, setMountedGeneration] = useState(0);
  const transitionActiveRef = useRef(false);

  const acquireActiveTransition = useCallback(() => {
    if (transitionActiveRef.current) return;
    transitionActiveRef.current = true;
    beginEnvironmentTransition();
  }, []);

  const releaseActiveTransition = useCallback(() => {
    if (!transitionActiveRef.current) return;
    transitionActiveRef.current = false;
    endEnvironmentTransition();
    flushDeferredSharedTextureReleases();
    flushDeferredGltfClears();
  }, []);

  useLayoutEffect(() => {
    if (activeSceneKey !== prevSceneKeyRef.current) generation.current++;
  }, [activeSceneKey]);

  const isBlocking = transitionStage !== "idle";

  // Prevent input and release pointer lock during any active transition phase.
  useEffect(() => {
    if (!isBlocking) return;

    if (typeof document !== "undefined" && document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    const blockEvent = (e: Event) => {
      e.stopPropagation();
    };

    window.addEventListener("keydown", blockEvent, true);
    window.addEventListener("mousedown", blockEvent, true);
    window.addEventListener("mouseup", blockEvent, true);
    window.addEventListener("pointerdown", blockEvent, true);
    window.addEventListener("wheel", blockEvent, { capture: true, passive: false });

    return () => {
      window.removeEventListener("keydown", blockEvent, true);
      window.removeEventListener("mousedown", blockEvent, true);
      window.removeEventListener("mouseup", blockEvent, true);
      window.removeEventListener("pointerdown", blockEvent, true);
      window.removeEventListener("wheel", blockEvent, true);
    };
  }, [isBlocking]);

  // Destination reports readiness via a normal state setter.
  const handleReady = useCallback(() => {
    if (displayedSceneKey !== requestedKey.current || mountedGeneration !== generation.current) return;
    setIsDestinationReady(true);
  }, [displayedSceneKey, mountedGeneration]);

  // A cold boot may already display its destination, with no fade transition.
  useEffect(() => {
    if (transitionStage !== "idle" || !isDestinationReady || displayedSceneKey !== activeSceneKey) return;
    setIsDestinationReady(false);
    window.dispatchEvent(new CustomEvent("vp:scene-ready", { detail: { sceneKey: displayedSceneKey } }));
  }, [transitionStage, isDestinationReady, displayedSceneKey, activeSceneKey]);

  // Step 1: Detect activeSceneKey change -> start fade-out.
  useEffect(() => {
    if (activeSceneKey === prevSceneKeyRef.current) return;

    const prevKey = prevSceneKeyRef.current;
    prevSceneKeyRef.current = activeSceneKey;

    const isReturningToArchive = activeSceneKey === "archive" && prevKey !== "archive";
    const isLeavingArchive = activeSceneKey !== "archive" && prevKey === "archive";

    if (isReturningToArchive) {
      archiveLifecycle.reset();
      archiveLifecycle.setStage("loading-assets", "Returning to Archive...", 0.1);
      archiveLifecycle.setTransitionOverlayActive(true);
    } else if (isLeavingArchive) {
      archiveLifecycle.setTransitionOverlayActive(false);
    }

    // Both environments stay mounted until the incoming one reports ready, so
    // shared resources must survive the whole transition window.
    acquireActiveTransition();

    setTransitionStage("fade-out");
    setOverlayOpacity(1);
    setIsDestinationReady(false);

    if (typeof document !== "undefined" && document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    const fadeOutTimer = setTimeout(() => {
      // Step 2: Screen is solid black -> unmount current scene.
      // Unmounting lets the outgoing Canvas run its own renderer cleanup first.
      setTransitionStage("black");
      setDisplayedSceneKey(null);
    }, fadeDurationMs);

    return () => {
      clearTimeout(fadeOutTimer);
      archiveLifecycle.setTransitionOverlayActive(false);
    };
  }, [activeSceneKey, fadeDurationMs]);

  // Step 3: While black, give the old Canvas time to finish WebGL disposal
  // before creating the next Canvas. This is visually hidden by the black overlay.
  useEffect(() => {
    if (transitionStage !== "black") return;

    const mountTimer = setTimeout(() => {
      setDisplayedSceneKey(prevSceneKeyRef.current);
      setMountedGeneration(generation.current);
      setTransitionStage("mounting");
    }, 450);

    return () => clearTimeout(mountTimer);
  }, [transitionStage]);

  // Step 4: When mounting, either destination signals ready or fallback timer triggers fade-in.
  useEffect(() => {
    if (transitionStage !== "mounting") return;

    // For return-to-Archive transitions, reveal the Archive loading overlay immediately
    // by making the black overlay transparent (it fades out via CSS transition).
    if (activeSceneKey === "archive" && archiveLifecycle.getTransitionOverlayActive()) {
      setOverlayOpacity(0);
    }

    if (isDestinationReady) {
      const frame = requestAnimationFrame(() => {
        setTransitionStage("fade-in");
        setOverlayOpacity(0);
      });
      return () => cancelAnimationFrame(frame);
    }

    return () => {
      archiveLifecycle.setTransitionOverlayActive(false);
    };
  }, [transitionStage, isDestinationReady, activeSceneKey]);

  // Clear the transition overlay flag when leaving the Archive.
  useEffect(() => {
    if (activeSceneKey !== "archive") {
      archiveLifecycle.setTransitionOverlayActive(false);
    }
  }, [activeSceneKey]);

  // The transition window closes once the new environment has faded in, which
  // completes releases that were deferred while both environments were alive.
  useEffect(() => {
    if (transitionStage !== "idle") return;
    releaseActiveTransition();
  }, [transitionStage, releaseActiveTransition]);

  // An unmount mid-transition must not leave the window open forever.
  useEffect(() => {
    return () => {
      releaseActiveTransition();
    };
  }, [releaseActiveTransition]);

  // Step 5: After fade-in completes, return to idle.
  useEffect(() => {
    if (transitionStage !== "fade-in") return;

    const idleTimer = setTimeout(() => {
      setTransitionStage("idle");
      setIsDestinationReady(false);
      archiveLifecycle.setTransitionOverlayActive(false);
      window.dispatchEvent(new CustomEvent("vp:scene-ready", { detail: { sceneKey: displayedSceneKey } }));
    }, fadeDurationMs);

    return () => clearTimeout(idleTimer);
  }, [transitionStage, fadeDurationMs, displayedSceneKey]);

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {displayedSceneKey && (
        <div key={`${displayedSceneKey}:${mountedGeneration}`} style={{ position: "absolute", inset: 0 }}>
          {children(displayedSceneKey, handleReady)}
        </div>
      )}

      {activeSceneKey === "archive" && transitionStage !== "idle" && transitionStage !== "fade-out" && (
        <ArchiveLoadingOverlay onTransitionComplete={handleReady} />
      )}

      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "#000000",
          zIndex: 99999,
          pointerEvents: isBlocking ? "all" : "none",
          opacity: overlayOpacity,
          transition: `opacity ${fadeDurationMs}ms cubic-bezier(0.4, 0, 0.2, 1)`,
          willChange: "opacity",
        }}
      />
    </div>
  );
}
