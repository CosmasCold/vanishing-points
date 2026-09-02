"use client";

import EnvironmentalOverlay from "./EnvironmentalOverlay";
import InvestigationObjects from "./InvestigationObjects";
import ArchiveInterface from "./ArchiveInterface";
import styles from "./ArchiveShell.module.css";

type ArchiveShellProps = {
  onOpenArchive?: () => void;
};

export default function ArchiveShell({
  onOpenArchive,
}: ArchiveShellProps) {
  return (
    <main className={styles.shell}>
      <EnvironmentalOverlay />
      <InvestigationObjects />
      <ArchiveInterface
        onOpenArchive={onOpenArchive}
      />
    </main>
  );
}