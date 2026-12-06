"use client";
import ArchiveCorridorNetwork from "../corridor/ArchiveCorridorNetwork";
import { ArchiveRadiator } from "../room/ArchiveRadiator";
import { REPOSITORY_WIDTH, REPOSITORY_CENTER_Z } from "../room/ArchiveRoomShared";

export default function ArchiveEastCorridorScene() {
  return <group name="archive-east-corridor-subscene" userData={{ archiveSubscene: "east-corridor" }}>
    <group name="archive-corridor-network-root" position={[REPOSITORY_WIDTH / 2 - 0.06, 0, REPOSITORY_CENTER_Z + 0.2]}>
      <ArchiveCorridorNetwork includeStairwell={false} preserveSharedCaches />
    </group>
    <group name="archive-radiator-corridor">
      <ArchiveRadiator position={[6.18, 0, 11.47]} />
      <ArchiveRadiator position={[11.24, 0, 11.47]} />
      <ArchiveRadiator position={[15.64, 0, 8.93]} rotationY={Math.PI} />
    </group>
    <group name="archive-radiator-tjunction">
      <ArchiveRadiator position={[20.62, 0, 3.05]} rotationY={Math.PI / 2} />
      <ArchiveRadiator position={[20.62, 0, 17.12]} rotationY={Math.PI / 2} />
    </group>
    <group name="archive-radiator-records">
      <ArchiveRadiator position={[18.22, 0, -5.45]} rotationY={Math.PI / 2} />
    </group>
  </group>;
}
