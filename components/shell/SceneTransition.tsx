"use client";

import { useEffect, useRef, useState, useCallback } from "react";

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
    setIsDestinationReady(true);
  }, []);

  // Step 1: Detect activeSceneKey change -> start fade-out.
  useEffect(() => {
    if (activeSceneKey === prevSceneKeyRef.current) return;
    prevSceneKeyRef.current = activeSceneKey;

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

    return () => clearTimeout(fadeOutTimer);
  }, [activeSceneKey, fadeDurationMs]);

  // Step 3: While black, give the old Canvas time to finish WebGL disposal
  // before creating the next Canvas. This is visually hidden by the black overlay.
  useEffect(() => {
    if (transitionStage !== "black") return;

    const mountTimer = setTimeout(() => {
      setDisplayedSceneKey(prevSceneKeyRef.current);
      setTransitionStage("mounting");
    }, 220);

    return () => clearTimeout(mountTimer);
  }, [transitionStage]);

  // Step 4: When mounting, either destination signals ready or fallback timer triggers fade-in.
  useEffect(() => {
    if (transitionStage !== "mounting") return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isDestinationReady) {
      requestAnimationFrame(() => {
        setTransitionStage("fade-in");
        setOverlayOpacity(0);
      });
    } else {
      timer = setTimeout(() => {
        setTransitionStage("fade-in");
        setOverlayOpacity(0);
      }, 500);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [transitionStage, isDestinationReady]);

  // Step 5: After fade-in completes, return to idle.
  useEffect(() => {
    if (transitionStage !== "fade-in") return;

    const idleTimer = setTimeout(() => {
      setTransitionStage("idle");
      setIsDestinationReady(false);
    }, fadeDurationMs);

    return () => clearTimeout(idleTimer);
  }, [transitionStage, fadeDurationMs]);

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {displayedSceneKey && children(displayedSceneKey, handleReady)}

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
