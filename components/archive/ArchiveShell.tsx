"use client";

import { Suspense, useCallback, useLayoutEffect } from "react";
import { archiveAudio } from "@/lib/archive/audio/archiveAudio";
import EnvironmentalOverlay from "./EnvironmentalOverlay";
import InvestigationObjects from "./InvestigationObjects";
import Case01ArchiveInitiation from "./Case01ArchiveInitiation";
import ErrorBoundary from "@/components/shell/ErrorBoundary";
import ArchiveLoadingOverlay from "./ArchiveLoadingOverlay";
import { archiveLifecycle } from "./room/ArchiveLifecycleStore";
import ExpeditionRegister from "./ExpeditionRegister";
import { ArchiveTabletBridge } from "./survey/ArchiveTabletBridge";

interface ArchiveShellProps {
  onReady?: () => void;
}

export default function ArchiveShell({ onReady }: ArchiveShellProps) {
  // Reset in a layout effect: it must run before the child preparation effect,
  // otherwise a previous entry's readiness (and the environment probe signal)
  // would be wiped out from under the warmup that is already running.
  useLayoutEffect(() => {
    archiveLifecycle.reset();
    return () => {
      archiveAudio.stop();
    };
  }, []);

  const handleLoadingComplete = useCallback(() => {
    onReady?.();
  }, [onReady]);

  return (
    <ErrorBoundary fallbackTitle="Archive Carrel 7-B">
      <div
        className="archive-shell-3d-first"
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "#070707",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/* DOM Loading Screen Overlay */}
        <ArchiveLoadingOverlay onTransitionComplete={handleLoadingComplete} />
        <ExpeditionRegister />
        <ArchiveTabletBridge />

        {/* InvestigationObjects contains ArchiveRoomBlockout which owns its own R3F Canvas */}
        <Suspense fallback={null}>
          <EnvironmentalOverlay />
          <InvestigationObjects />
          <Case01ArchiveInitiation />
        </Suspense>
      </div>
    </ErrorBoundary>
  );
}
