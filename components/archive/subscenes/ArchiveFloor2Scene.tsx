"use client";
import ArchiveFloor2 from "../ArchiveFloor2";

export default function ArchiveFloor2Scene({ openDoors }: { openDoors: Set<string> }) {
  return (
    <group name="archive-floor2-subscene" userData={{ archiveSubscene: "floor2" }}>
      <group name="archive-floor2-zone-root">
        <ArchiveFloor2 openDoors={openDoors} />
      </group>
    </group>
  );
}
