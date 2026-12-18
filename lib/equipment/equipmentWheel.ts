/**
 * Pure selection logic for the equipment quick-select wheel.
 * Kept separate from React so selection and cancellation are deterministic.
 */

import type { EquipmentId } from "./equipmentRegistry";

export interface WheelSession {
  open: boolean;
  items: EquipmentId[];
  selectedId: EquipmentId | null;
}

export function openWheelSession(items: EquipmentId[], activeId: EquipmentId | null): WheelSession {
  if (!items.length) return { open: false, items: [], selectedId: null };
  const selectedId = activeId && items.includes(activeId) ? activeId : items[0];
  return { open: true, items: [...items], selectedId };
}

export function moveWheelSelection(session: WheelSession, delta: number): WheelSession {
  if (!session.open || !session.items.length) return session;
  const current = session.selectedId ? session.items.indexOf(session.selectedId) : -1;
  const count = session.items.length;
  const next = (((current + delta) % count) + count) % count;
  return { ...session, selectedId: session.items[next] ?? null };
}

export function selectWheelItem(session: WheelSession, id: EquipmentId): WheelSession {
  if (!session.open || !session.items.includes(id)) return session;
  return { ...session, selectedId: id };
}

/** Release confirms the highlighted item; closed sessions confirm nothing. */
export function confirmWheelSession(session: WheelSession): EquipmentId | null {
  if (!session.open || !session.selectedId) return null;
  return session.items.includes(session.selectedId) ? session.selectedId : null;
}

/** Cancel, focus loss or context loss always closes without switching. */
export function cancelWheelSession(): WheelSession {
  return { open: false, items: [], selectedId: null };
}
