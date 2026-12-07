"use client";
import ArchiveFloor1 from "../ArchiveFloor1";

export default function ArchiveFloor1Scene({ openDoors }: { openDoors: Set<string> }) {
  return (
    <group name="archive-floor1-subscene" userData={{ archiveSubscene: "floor1" }}>
      <group name="archive-floor1-zone-root">
        <ArchiveFloor1 openDoors={openDoors} />
      </group>
    </group>
  );
}
