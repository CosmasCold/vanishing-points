"use client";

import type { InvestigationEvent } from "@/types/investigation";
import { useGameStore } from "@/stores/gameStore";

export function recordPhysicalInteraction(
  targetId: string,
  caseId: string | null = null,
) {
  const store = useGameStore.getState();
  const resolvedCaseId = caseId ?? store.session.currentCaseId ?? "archive";
  const event: InvestigationEvent = {
    id: crypto.randomUUID(),
    type: "PHYSICAL_INTERACTION",
    caseId: resolvedCaseId,
    targetId,
    createdAt: new Date().toISOString(),
  };
  store.recordEvent(event);
  window.dispatchEvent(
    new CustomEvent("vp:investigation-event", { detail: event }),
  );
  return event;
}
