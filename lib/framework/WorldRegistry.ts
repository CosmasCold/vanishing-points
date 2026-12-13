/**
 * WorldRegistry — the one place that knows which worlds and sections exist.
 *
 * A "world" is one mounted environment (the Archive, or one case). A
 * "section" is a spatial slice of that world whose content can be built and
 * released independently. Worlds register their section definitions here;
 * WorldManager activates a world; WorldStreamingManager decides when each
 * active-world section loads.
 *
 * Existing environments that cannot yet be sliced keep working: they simply
 * register no sections (their whole scene is mounted by the shell as today).
 */

import type { WorldSectionDef } from "./WorldStreamingManager";
import type { WorldDefinition } from "@/lib/world/WorldDefinition";

export interface WorldDef {
  /** Matches the serialized route/scene keys already in use (e.g. `case-04`). */
  id: string;
  /** Human-readable name for diagnostics. */
  label: string;
  /** Critical sections are loaded before the player can reach them. */
  sectionIds: readonly string[];
}

const worlds = new Map<string, WorldDef>();
const sectionWorld = new Map<string, string>();
const definitions = new Map<string, WorldDefinition>();

export function registerWorld(world: WorldDef): void {
  const existing = worlds.get(world.id);
  if (existing) {
    for (const id of existing.sectionIds) sectionWorld.delete(id);
  }
  worlds.set(world.id, world);
  for (const id of world.sectionIds) sectionWorld.set(id, world.id);
}

export function unregisterWorld(worldId: string): void {
  const existing = worlds.get(worldId);
  if (!existing) return;
  for (const id of existing.sectionIds) sectionWorld.delete(id);
  worlds.delete(worldId);
}

/**
 * Attach the structured world description to the world registry. Definitions
 * are metadata: registering one never mounts, loads or draws anything.
 */
export function registerWorldDefinition(definition: WorldDefinition): void {
  definitions.set(definition.identity.id, definition);
}

export function unregisterWorldDefinition(worldId: string): boolean {
  return definitions.delete(worldId);
}

export function getWorldDefinition(worldId: string | null | undefined): WorldDefinition | null {
  if (!worldId) return null;
  return definitions.get(worldId) ?? null;
}

export function listWorldDefinitions(): WorldDefinition[] {
  return [...definitions.values()];
}

export function getWorld(worldId: string | null | undefined): WorldDef | null {
  if (!worldId) return null;
  return worlds.get(worldId) ?? null;
}

export function getWorldForSection(sectionId: string): string | null {
  return sectionWorld.get(sectionId) ?? null;
}

export function listWorlds(): WorldDef[] {
  return [...worlds.values()];
}

/** Section ids can never collide across worlds: every id carries its world prefix. */
export function sectionId(worldId: string, name: string): string {
  return `${worldId}:${name}`;
}

export type { WorldSectionDef };
