"use client";

import { useCallback, useState } from "react";

import BootSequence from "@/components/boot/BootSequence";
import ArchiveShell from "@/components/archive/ArchiveShell";

type ShellPhase = "boot" | "archive";

export default function GameShell() {
  const [phase, setPhase] =
    useState<ShellPhase>("boot");

  const handleBootComplete = useCallback(() => {
    setPhase("archive");
  }, []);

  if (phase === "boot") {
    return (
      <BootSequence
        onComplete={handleBootComplete}
      />
    );
  }

  return <ArchiveShell />;
}