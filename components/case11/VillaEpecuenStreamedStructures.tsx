"use client";

import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  VILLA_STRUCTURE_SECTIONS,
  structureSectionId,
  type VillaStructureSectionData,
} from "./VillaEpecuenStreamingSections";
import { VillaStructureMeshes } from "./VillaEpecuenBuildings";

function StructureSection({ world, name }: { world: WorldManager; name: string }) {
  const content = useStreamingContent<VillaStructureSectionData>(
    world,
    structureSectionId(name),
  );
  if (!content) return null;
  return (
    <group name={`villa-section-${name}`}>
      <VillaStructureMeshes data={content.data} />
    </group>
  );
}

export default function VillaEpecuenStreamedStructures({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <group name="villa-static-structures">
      {VILLA_STRUCTURE_SECTIONS.map((sec) => (
        <StructureSection key={sec.key} world={world} name={sec.key} />
      ))}
    </group>
  );
}
