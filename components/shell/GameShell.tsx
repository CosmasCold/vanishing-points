"use client";

import { useCallback, useEffect } from "react";

import dynamic from "next/dynamic";
import BootSequence from "@/components/boot/BootSequence";
import SceneTransition from "@/components/shell/SceneTransition";
import { useGameStore } from "@/stores/gameStore";

const ArchiveShell = dynamic(() => import("@/components/archive/ArchiveShell"), {
  ssr: false,
});

const StElmoShell = dynamic(() => import("@/components/case01/StElmoShell"), {
  ssr: false,
});

export default function GameShell() {
  const phase = useGameStore((state) => state.session.phase);
  const currentSceneId = useGameStore((state) => state.session.currentSceneId);
  const setPhase = useGameStore((state) => state.setPhase);

  const handleBootComplete = useCallback(() => {
    setPhase("archive");
  }, [setPhase]);

  useEffect(() => {
    (window as unknown as { __gameStore: typeof useGameStore }).__gameStore = useGameStore;
  }, []);

  if (phase === "boot") {
    return <BootSequence onComplete={handleBootComplete} />;
  }

  // Authoritative active scene identifier
  const activeSceneKey =
    phase === "archive" ? "archive" : (currentSceneId ?? "case-01-arrival");

  return (
    <SceneTransition activeSceneKey={activeSceneKey}>
      {(sceneKey, onReady) => {
        if (sceneKey === "archive") {
          return <ArchiveShell onReady={onReady} />;
        }
        if (sceneKey === "case-01-arrival" || phase === "case") {
          return <StElmoShell onReady={onReady} />;
        }
        return null;
      }}
    </SceneTransition>
  );
}
