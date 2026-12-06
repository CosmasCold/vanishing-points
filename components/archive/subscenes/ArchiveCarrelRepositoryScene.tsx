"use client";

import { Suspense } from "react";
import ArchiveArchitecture from "../room/ArchiveArchitecture";
import ArchiveCarrelZone, { type ArchiveCarrelZoneProps } from "../room/ArchiveCarrelZone";
import ArchiveRepositoryZone, { type ArchiveRepositoryZoneProps } from "../room/ArchiveRepositoryZone";
import { CarrelIndirectLighting, RepositoryIndirectLighting } from "../room/ArchiveIndirectLighting";
import { ArchiveRadiator } from "../room/ArchiveRadiator";

export type ArchiveCarrelRepositorySceneProps = ArchiveCarrelZoneProps &
  ArchiveRepositoryZoneProps & { doorOpen: boolean };

/**
 * One authored loading region. The internal carrel door is an interaction and
 * visibility boundary, never a resource or activation boundary.
 *
 * Keep the existing zone names: portal culling, interaction discovery and local
 * shadows all refer to them. The identity parent introduces no world transform.
 * The manager owns preparation and resource release. Global ambient lighting,
 * environment reflections and gameplay state live above this disposable tree.
 */
export default function ArchiveCarrelRepositoryScene({
  doorOpen,
  corridorDoorOpen,
  westCorridorDoorOpen,
  deskLampOn,
  drawerOpen,
  caseRetrieved,
  isSeated,
  seatedChairId,
}: ArchiveCarrelRepositorySceneProps) {
  return (
    <group name="archive-carrel-repository-subscene" userData={{ archiveSubscene: "carrel-repository" }}>
      <group name="archive-architecture-root">
        <ArchiveArchitecture doorOpen={doorOpen} corridorDoorOpen={corridorDoorOpen} includeAmbient={false} />
      </group>
      <group name="archive-carrel-zone-root">
        <ArchiveCarrelZone deskLampOn={deskLampOn} drawerOpen={drawerOpen} caseRetrieved={caseRetrieved} />
      </group>
      <group name="archive-indirect-lighting">
        <CarrelIndirectLighting deskLampOn={deskLampOn} />
      </group>
      <group name="archive-radiator-carrel">
        <ArchiveRadiator position={[3.13, 0, 4.50]} rotationY={Math.PI / 2} />
      </group>
      <group name="archive-radiator-repository">
        <ArchiveRadiator position={[2.92, 0, 13.76]} />
      </group>
      <RepositoryIndirectLighting />
      <Suspense fallback={null}>
        <group name="archive-repository-zone-root">
          <ArchiveRepositoryZone
            isSeated={isSeated}
            seatedChairId={seatedChairId}
            corridorDoorOpen={corridorDoorOpen}
            westCorridorDoorOpen={westCorridorDoorOpen}
          />
        </group>
      </Suspense>
    </group>
  );
}
