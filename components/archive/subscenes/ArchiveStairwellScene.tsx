"use client";
import ArchiveStairwellSubscene from "../corridor/ArchiveStairwellSubscene";
import { TJUNCTION_CENTER_X, TJUNCTION_WIDTH } from "../corridor/ArchiveCorridorNetwork";
import { ArchiveRadiator } from "../room/ArchiveRadiator";
import { REPOSITORY_WIDTH, REPOSITORY_CENTER_Z } from "../room/ArchiveRoomShared";

export default function ArchiveStairwellScene() {
  return (
    <group name="archive-stairwell-subscene" userData={{ archiveSubscene: "stairwell" }}>
      <group name="stairwell-subscene-group" position={[REPOSITORY_WIDTH / 2 - 0.06, 0, REPOSITORY_CENTER_Z + 0.2]}>
        <ArchiveStairwellSubscene position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2]} />
      </group>
      <group name="archive-radiator-stairwell">
        <ArchiveRadiator position={[22.52, 0, 22.9]} rotationY={Math.PI / 2} excludeCoolAmbient />
      </group>
    </group>
  );
}
