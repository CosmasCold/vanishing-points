"use client";

import { Suspense, useEffect } from "react";
import { archiveAudio } from "@/lib/archive/audio/archiveAudio";
import EnvironmentalOverlay from "./EnvironmentalOverlay";
import InvestigationObjects from "./InvestigationObjects";
import Case01ArchiveInitiation from "./Case01ArchiveInitiation";
import ErrorBoundary from "@/components/shell/ErrorBoundary";

interface ArchiveShellProps {
  onReady?: () => void;
}

export default function ArchiveShell({ onReady }: ArchiveShellProps) {
  useEffect(() => {
    onReady?.();
    return () => {
      archiveAudio.stop();
    };
  }, [onReady]);

  return (
    <ErrorBoundary fallbackTitle="Archive Carrel 7-B">
      <main
        className="archive-shell-3d-first"
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "#070707",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <Suspense
          fallback={
            <div
              style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "#070707",
                zIndex: 1,
              }}
            />
          }
        >
          <EnvironmentalOverlay />
          <InvestigationObjects />
          <Case01ArchiveInitiation />
        </Suspense>
      </main>
    </ErrorBoundary>
  );
}

