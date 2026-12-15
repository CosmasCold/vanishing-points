"use client";

import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  structureSectionId,
  type GoliStructureSectionData,
} from "./GoliOtokStreamingSections";
import { GoliStructureMeshes } from "./GoliOtokBlockout";

function StructureSection({ world, name }: { world: WorldManager; name: string }) {
  const content = useStreamingContent<GoliStructureSectionData>(
    world,
    structureSectionId(name),
  );
  if (!content) return null;
  return <GoliStructureMeshes geometries={content.data} />;
}

export default function GoliOtokStreamedStructures({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <group name="goli-static-structures">
      <StructureSection world={world} name="harbour" />
      <StructureSection world={world} name="boulders" />
      <StructureSection world={world} name="p3-harbour-works" />
      <StructureSection world={world} name="p3-old-wire-camp" />
      <StructureSection world={world} name="p3-prison-compound" />
      <StructureSection world={world} name="p3-quarry-works" />
    </group>
  );
}
