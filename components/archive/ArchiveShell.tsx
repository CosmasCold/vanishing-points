"use client";

import { useEffect } from "react";
import EnvironmentalOverlay from "./EnvironmentalOverlay";
import InvestigationObjects from "./InvestigationObjects";
import Case01ArchiveInitiation from "./Case01ArchiveInitiation";

interface ArchiveShellProps {
  onReady?: () => void;
}

export default function ArchiveShell({ onReady }: ArchiveShellProps) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return (
    <main className="archive-shell-3d-first">
      <EnvironmentalOverlay />
      <InvestigationObjects />
      <Case01ArchiveInitiation />
    </main>
  );
}
