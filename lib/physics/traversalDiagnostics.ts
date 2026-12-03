/**
 * Bounded development log of traversal decisions.
 *
 * Only the debug overlay writes here, and only while it is enabled. The ring
 * buffer is fixed-size so an inspection session never grows memory, and it is
 * never read by gameplay code.
 */

import type { TraversalActionId, TraversalRejectionCode } from "./traversalStandard";

export interface TraversalLogEntry {
  action: TraversalActionId;
  code: TraversalRejectionCode;
  value?: number;
  limit?: number;
  surface?: string;
  at: number;
}

const CAPACITY = 64;
const entries: TraversalLogEntry[] = [];

/** Record a rejection, collapsing repeats of the same reason at the same spot. */
export function recordTraversalDecision(
  entry: Omit<TraversalLogEntry, "at">,
  now: number = Date.now(),
): void {
  const last = entries[entries.length - 1];
  if (last && last.action === entry.action && last.code === entry.code && last.surface === entry.surface) {
    last.at = now;
    return;
  }
  entries.push({ ...entry, at: now });
  if (entries.length > CAPACITY) entries.shift();
}

export function peekTraversalLog(): readonly TraversalLogEntry[] {
  return entries;
}

export function drainTraversalLog(): TraversalLogEntry[] {
  return entries.splice(0, entries.length);
}

export function resetTraversalDiagnostics(): void {
  entries.length = 0;
}
