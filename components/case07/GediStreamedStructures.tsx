"use client";

/**
 * Gedi structures, streamed: wall circuit quarters, reserved pads and the
 * modern entrance render only while their streaming section is loaded.
 * Geometries are the exact merged builders used by the legacy all-at-once
 * GediBlockout.
 */

import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  wallSectionId,
  type GediStructureSectionData,
} from "./GediStreamingSections";
import { StructureMeshes } from "./GediBlockout";

function StructureSection({ world, name }: { world: WorldManager; name: string }) {
  const content = useStreamingContent<GediStructureSectionData>(
    world,
    wallSectionId(name),
  );
  if (!content) return null;
  return <StructureMeshes geometries={content.data} />;
}

const SECTION_NAMES = [
  "walls-outer:q0",
  "walls-outer:q1",
  "walls-outer:q2",
  "walls-outer:q3",
  "walls-inner:q0",
  "walls-inner:q1",
  "walls-inner:q2",
  "walls-inner:q3",
  "structures-pads",
  "structures-entrance",
  "structures-palace",
  "structures-great-mosque",
  "structures-p4-west-houses",
  "structures-p4-central-east",
  "structures-p4-south-mosques",
  "structures-p4-east-band",
  "structures-p5-first-great-mosque",
  "structures-p5a-subterranean",
] as const;

export default function GediStreamedStructures({ world }: { world: WorldManager }) {
  return (
    <group name="gedi-static-structures">
      {SECTION_NAMES.map((name) => (
        <StructureSection key={name} world={world} name={name} />
      ))}
    </group>
  );
}
