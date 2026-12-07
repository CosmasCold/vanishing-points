"use client";
import ArchiveBasement from "../ArchiveBasement";

export default function ArchiveBasementScene({ openDoors }: { openDoors: Set<string> }) {
  return (
    <group name="archive-basement-subscene" userData={{ archiveSubscene: "basement" }}>
      <group name="archive-basement-zone-root">
        <ArchiveBasement openDoors={openDoors} />
      </group>
    </group>
  );
}
