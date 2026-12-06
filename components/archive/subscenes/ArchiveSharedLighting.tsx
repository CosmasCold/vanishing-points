"use client";
import { ARCHIVE_COOL_AMBIENT_COLOR, ARCHIVE_COOL_AMBIENT_INTENSITY } from "../corridor/ArchiveCorridorMaterials";

/** Exact native global contributions, independent of subscene residency. */
export default function ArchiveSharedLighting() {
  return <>
    <fog attach="fog" args={["#090b0e", 7.0, 22.0]} />
    <hemisphereLight name="archive-ambient-sky-fill" args={["#e3d3ae", "#4b3e2d", 0.18]} />
    <ambientLight name="archive-low-level-ambient-fill" color="#e1cd9f" intensity={0.062} />
    <ambientLight name="archive-cool-readability-ambient" color={ARCHIVE_COOL_AMBIENT_COLOR} intensity={ARCHIVE_COOL_AMBIENT_INTENSITY} />
    <ambientLight name="archive-global-warm-bounce" intensity={0.035} color="#4a4030" />
  </>;
}
