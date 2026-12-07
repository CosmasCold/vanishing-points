"use client";
import ArchiveCorridorNetwork from "../corridor/ArchiveCorridorNetwork";
import { ArchiveRadiator } from "../room/ArchiveRadiator";
import { REPOSITORY_WIDTH, REPOSITORY_CENTER_Z } from "../room/ArchiveRoomShared";

export default function ArchiveWestCorridorScene() {
  return (
    <group name="archive-west-corridor-subscene" userData={{ archiveSubscene: "west-corridor" }}>
      <group
        name="archive-west-corridor-network-root"
        position={[-REPOSITORY_WIDTH / 2 + 0.06, 0, REPOSITORY_CENTER_Z - 0.2]}
        rotation={[0, Math.PI, 0]}
      >
        <ArchiveCorridorNetwork wing="west" preserveSharedCaches />
      </group>
      <group name="archive-radiator-west-corridor">
        <ArchiveRadiator position={[-6.18, 0, 8.53]} rotationY={Math.PI} />
        <ArchiveRadiator position={[-11.24, 0, 8.53]} rotationY={Math.PI} />
        <ArchiveRadiator position={[-15.64, 0, 11.07]} />
      </group>
      <group name="archive-radiator-west-tjunction">
        <ArchiveRadiator position={[-20.62, 0, 16.95]} rotationY={-Math.PI / 2} />
        <ArchiveRadiator position={[-20.62, 0, 2.88]} rotationY={-Math.PI / 2} />
      </group>
    </group>
  );
}
