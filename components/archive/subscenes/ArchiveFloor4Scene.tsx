"use client";
import ArchiveFloor4 from "../ArchiveFloor4";

export default function ArchiveFloor4Scene({ openDoors }: { openDoors: Set<string> }) {
  return (
    <group name="archive-floor4-subscene" userData={{ archiveSubscene: "floor4" }}>
      <group name="archive-floor4-zone-root">
        <ArchiveFloor4 openDoors={openDoors} />
      </group>
    </group>
  );
}
