/**
 * Universal equipment switching controller.
 *
 * Single authority for which instrument is active. Ownership is read from the
 * existing narrative tool grants (and equipment-tagged inventory items); the
 * active selection lives in useEquipmentStore.activeToolId. No new store.
 */

import { useGameStore } from "@/stores/gameStore";
import { useInventoryStore } from "@/stores/inventoryStore";
import {
  FIELD_EQUIPMENT_IDS,
  FIELD_EQUIPMENT_REGISTRY,
  type EquipmentId,
} from "./equipmentRegistry";
import { useEquipmentStore } from "./equipmentStore";
import { useLaserPrismStore } from "./laserPrismStore";
import { useUvLampStore } from "./uvLampStore";
import { useTimingCalibratorStore } from "./timingCalibratorStore";
import {
  equipmentInventoryInstanceId,
  findEquipmentInventoryItem,
} from "./equipmentCustody";

export interface EquipmentPresentation {
  id: EquipmentId;
  /** Short name shown in the wheel, HUD and notifications. */
  name: string;
  description: string;
  /** Default direct-selection action (Digit1..Digit4). */
  shortcutAction:
    | "equipmentSelect1"
    | "equipmentSelect2"
    | "equipmentSelect3"
    | "equipmentSelect4";
}

export const EQUIPMENT_PRESENTATION: Record<EquipmentId, EquipmentPresentation> = {
  "hydrophone-kit": {
    id: "hydrophone-kit",
    name: "Hydrophone",
    description: "H-28 submersible acoustic field kit with VP-FR4 recorder console.",
    shortcutAction: "equipmentSelect1",
  },
  "laser-prism-kit": {
    id: "laser-prism-kit",
    name: "Laser Prism",
    description: "T-02 sightline instrument and prism target for structural measurement.",
    shortcutAction: "equipmentSelect2",
  },
  "uv-lamp": {
    id: "uv-lamp",
    name: "UV Lamp",
    description: "VP-T03 examination lamp. Toggles UV-A 365 nm and white light.",
    shortcutAction: "equipmentSelect3",
  },
  "timing-calibrator": {
    id: "timing-calibrator",
    name: "Timing Calibrator",
    description: "VP-T07 relay-pulse timing instrument. Listen and Sync modes.",
    shortcutAction: "equipmentSelect4",
  },
};

export const EQUIPMENT_SHORTCUT_IDS: Record<
  "equipmentSelect1" | "equipmentSelect2" | "equipmentSelect3" | "equipmentSelect4",
  EquipmentId
> = {
  equipmentSelect1: "hydrophone-kit",
  equipmentSelect2: "laser-prism-kit",
  equipmentSelect3: "uv-lamp",
  equipmentSelect4: "timing-calibrator",
};

export interface SwitchResult {
  ok: boolean;
  reason: string;
  id?: EquipmentId;
}

export function currentWorldId(): string | null {
  const session = useGameStore.getState().session;
  if (session.phase === "case") return session.currentCaseId;
  if (session.phase === "archive") return "archive";
  return null;
}

/** Ownership from narrative tool grants plus equipment-tagged inventory items. */
export function ownedEquipmentIds(): EquipmentId[] {
  const narrativeTools = useGameStore.getState().narrativeTools ?? [];
  const items = useInventoryStore.getState().items ?? [];
  const ownedByInventory = new Set<string>();
  for (const item of items) {
    if (item.storage === "unavailable") continue;
    const eq = item.metadata?.equipmentId;
    if (typeof eq === "string") ownedByInventory.add(eq);
  }
  return FIELD_EQUIPMENT_IDS.filter((id) => {
    const def = FIELD_EQUIPMENT_REGISTRY[id];
    const grantedByNarrative = def.narrativeToolId
      ? narrativeTools.includes(def.narrativeToolId)
      : false;
    return grantedByNarrative || ownedByInventory.has(id);
  });
}

export function isEquipmentOwned(id: EquipmentId): boolean {
  return ownedEquipmentIds().includes(id);
}

/**
 * Archive storage state for an owned instrument. A missing record means the
 * instrument was granted before equipment custody existed; it stays available.
 */
export function equipmentStorageState(id: EquipmentId): "carried" | "archive" | "unavailable" | null {
  const item = findEquipmentInventoryItem(id);
  if (!item) return null;
  return item.storage;
}

/** Owned instruments the investigator can select in the field right now. */
export function fieldAvailableEquipmentIds(): EquipmentId[] {
  return ownedEquipmentIds().filter((id) => {
    const storage = equipmentStorageState(id);
    // "archive" = stored at the Archive, not in the field pack.
    return storage === null || storage === "carried";
  });
}

/** Move an owned instrument between the field pack and Archive storage. */
export function setEquipmentStorage(id: EquipmentId, storage: "carried" | "archive"): SwitchResult {
  if (!isEquipmentOwned(id)) {
    const name = EQUIPMENT_PRESENTATION[id]?.name ?? id;
    const reason = `${name} not acquired`;
    notice(reason, "warn");
    return { ok: false, reason };
  }
  const name = EQUIPMENT_PRESENTATION[id].name;
  if (storage === "archive") {
    const activeId = useEquipmentStore.getState().activeToolId;
    if (activeId === id && isEquipmentCarried(id)) {
      const reason = `Stow ${name} before returning it to Archive storage`;
      notice(reason, "warn");
      return { ok: false, reason };
    }
  }
  const items = useInventoryStore.getState();
  const item = findEquipmentInventoryItem(id);
  if (item) {
    items.setStorage(item.instanceId, storage);
  } else {
    const def = FIELD_EQUIPMENT_REGISTRY[id];
    items.addItem({
      instanceId: equipmentInventoryInstanceId(id),
      itemId: `equipment:${id}`,
      category: "equipment",
      name: def.name,
      description: `${def.shortLabel} — acquired field instrument.`,
      caseId: null,
      storage,
      metadata: {
        kind: "equipment",
        equipmentId: id,
        narrativeToolId: def.narrativeToolId,
      },
    });
  }
  const message =
    storage === "carried"
      ? `${name} taken into the field pack`
      : `${name} returned to Archive storage`;
  notice(message, "info");
  return { ok: true, reason: message, id };
}

/** Switching is blocked while an operation could lose data. */
export function equipmentSwitchBlockReason(): string | null {
  const eq = useEquipmentStore.getState();
  if (eq.monitorOpen) return "Close the VP-FR4 console before switching instruments";
  if (eq.recording) return "Stop recording before switching instruments";
  if (eq.deployProgress > 0 && eq.deployProgress < 1) {
    return "Sensor deployment in progress";
  }
  return null;
}

/** Synchronize every equipment store with the active scene. */
export function syncEquipmentWorld(worldId: string | null): void {
  useEquipmentStore.getState().syncWorld(worldId);
  useLaserPrismStore.getState().syncWorld(worldId);
  useUvLampStore.getState().syncWorld(worldId);
  useTimingCalibratorStore.getState().syncWorld(worldId);
}

function notice(message: string, tone: "info" | "ok" | "warn" = "info"): void {
  useEquipmentStore.getState().setSwitchNotice(message, tone);
}

function stowEquipmentId(id: EquipmentId): void {
  switch (id) {
    case "hydrophone-kit":
      useEquipmentStore.getState().stowCarryForSwitching();
      break;
    case "laser-prism-kit":
      useLaserPrismStore.getState().stowCarryForSwitching();
      break;
    case "uv-lamp":
      useUvLampStore.getState().stowCarryForSwitching();
      break;
    case "timing-calibrator":
      useTimingCalibratorStore.getState().stowCarryForSwitching();
      break;
  }
}

function equipEquipmentId(id: EquipmentId, worldId: string | null): void {
  switch (id) {
    case "hydrophone-kit":
      useEquipmentStore.getState().equipForSwitching(worldId);
      break;
    case "laser-prism-kit":
      useLaserPrismStore.getState().equipForSwitching(worldId);
      break;
    case "uv-lamp":
      useUvLampStore.getState().equipForSwitching(worldId);
      break;
    case "timing-calibrator":
      useTimingCalibratorStore.getState().equipForSwitching(worldId);
      break;
  }
}

/** True when any field instrument currently occupies the handheld position. */
export function isAnyEquipmentCarried(): boolean {
  return FIELD_EQUIPMENT_IDS.some((id) => isEquipmentCarried(id));
}

/** True when the instrument currently occupies the handheld position. */
export function isEquipmentCarried(id: EquipmentId): boolean {
  switch (id) {
    case "hydrophone-kit":
      return useEquipmentStore.getState().stage === "carried";
    case "laser-prism-kit":
      return useLaserPrismStore.getState().stage === "carried";
    case "uv-lamp":
      return useUvLampStore.getState().stage === "carried";
    case "timing-calibrator":
      return useTimingCalibratorStore.getState().stage === "carried";
  }
}

/**
 * Atomic switch: stow the current handheld tool, then equip the requested one.
 * Deployments, recordings, modes and measurements are never reset.
 */
export function switchToEquipment(id: EquipmentId): SwitchResult {
  if (!isEquipmentOwned(id)) {
    const name = EQUIPMENT_PRESENTATION[id]?.name ?? id;
    const reason = `${name} not acquired`;
    notice(reason, "warn");
    return { ok: false, reason };
  }
  if (equipmentStorageState(id) === "archive") {
    const name = EQUIPMENT_PRESENTATION[id].name;
    const reason = `${name} is in Archive storage — take it into the field first`;
    notice(reason, "warn");
    return { ok: false, reason };
  }
  const blocked = equipmentSwitchBlockReason();
  if (blocked) {
    notice(blocked, "warn");
    return { ok: false, reason: blocked };
  }
  const worldId = currentWorldId();
  const store = useEquipmentStore.getState();
  if (store.worldId !== worldId) {
    syncEquipmentWorld(worldId);
  }
  const activeId = useEquipmentStore.getState().activeToolId;
  if (activeId && activeId !== id) {
    stowEquipmentId(activeId);
  }
  equipEquipmentId(id, worldId);
  // Single active-selection write after both instrument states are consistent.
  useEquipmentStore.setState({ activeToolId: id, lastEquippedId: id });
  const name = EQUIPMENT_PRESENTATION[id].name;
  notice(`Equipped ${name}`, "ok");
  return { ok: true, reason: `Equipped ${name}`, id };
}

/** Stow whichever instrument is currently active, keeping deployments intact. */
export function stowActiveEquipment(): SwitchResult {
  const blocked = equipmentSwitchBlockReason();
  if (blocked) {
    notice(blocked, "warn");
    return { ok: false, reason: blocked };
  }
  const activeId = useEquipmentStore.getState().activeToolId;
  if (!activeId) return { ok: false, reason: "No active instrument" };
  stowEquipmentId(activeId);
  useEquipmentStore.getState().setActiveEquipment(null);
  const name = EQUIPMENT_PRESENTATION[activeId].name;
  notice(`${name} stowed`, "info");
  return { ok: true, reason: `${name} stowed`, id: activeId };
}

/** Cycle through acquired instruments, skipping unowned entries. */
export function cycleEquipment(direction: 1 | -1): SwitchResult {
  const owned = fieldAvailableEquipmentIds();
  if (!owned.length) {
    const reason = "No field equipment acquired";
    notice(reason, "warn");
    return { ok: false, reason };
  }
  const activeId = useEquipmentStore.getState().activeToolId;
  const currentIndex = activeId ? owned.indexOf(activeId) : -1;
  const count = owned.length;
  // Try each entry once so an unusable target cannot trap cycling.
  for (let step = 1; step <= count; step++) {
    const nextIndex = (((currentIndex + direction * step) % count) + count) % count;
    const candidate = owned[nextIndex];
    if (!candidate) continue;
    if (candidate === activeId) continue;
    const blocked = equipmentSwitchBlockReason();
    if (blocked) {
      notice(blocked, "warn");
      return { ok: false, reason: blocked };
    }
    return switchToEquipment(candidate);
  }
  return { ok: false, reason: "No other instrument available" };
}

/**
 * Toggle behaviour for the equipment action: stows a carried tool, otherwise
 * equips the last used (or first owned) instrument. Deployed hydrophone opens
 * or closes its console through the existing lifecycle.
 */
export function toggleActiveEquipment(): SwitchResult {
  const eq = useEquipmentStore.getState();
  const activeId = eq.activeToolId;
  if (activeId === "hydrophone-kit" && eq.stage !== "carried") {
    const worldId = currentWorldId();
    if (eq.worldId !== worldId) syncEquipmentWorld(worldId);
    const fb = useEquipmentStore.getState().toggleEquipment(worldId);
    if (!fb.ok) notice(fb.reason, "warn");
    return { ok: fb.ok, reason: fb.reason, id: "hydrophone-kit" };
  }
  if (activeId && isEquipmentCarried(activeId)) {
    return stowActiveEquipment();
  }
  if (activeId) {
    // Active but deployed: toggle does not destroy the deployment.
    return stowActiveEquipment();
  }
  const owned = fieldAvailableEquipmentIds();
  if (!owned.length) {
    const reason = "No field equipment acquired";
    notice(reason, "warn");
    return { ok: false, reason };
  }
  const preferred =
    eq.lastEquippedId && owned.includes(eq.lastEquippedId) ? eq.lastEquippedId : owned[0];
  return switchToEquipment(preferred);
}

/**
 * Cycle the active instrument's mode through the existing modal binding.
 * UV: UV-A / White. Timing calibrator: Listen / Sync.
 */
export function toggleActiveEquipmentMode(): { ok: boolean; reason: string } {
  const activeId = useEquipmentStore.getState().activeToolId;
  if (activeId === "uv-lamp") {
    useUvLampStore.getState().toggleMode();
    return { ok: true, reason: `UV lamp: ${useUvLampStore.getState().mode === "uv" ? "UV-A" : "White"}` };
  }
  if (activeId === "timing-calibrator") {
    useTimingCalibratorStore.getState().toggleMode();
    return {
      ok: true,
      reason: `Timing calibrator: ${useTimingCalibratorStore.getState().mode === "listen" ? "Listen" : "Sync"}`,
    };
  }
  return { ok: false, reason: "Active instrument has no alternate mode" };
}

/** Human-readable status for the HUD, supported by real store state only. */
export function activeEquipmentStatus(id: EquipmentId): { mode: string | null; status: string } {
  switch (id) {
    case "hydrophone-kit": {
      const eq = useEquipmentStore.getState();
      if (eq.stage === "deployed") {
        return { mode: null, status: eq.recording ? "Recording" : eq.monitoring ? "Monitoring" : "Deployed" };
      }
      if (eq.stage === "placed") return { mode: null, status: "Station Placed" };
      return { mode: null, status: "Ready" };
    }
    case "laser-prism-kit": {
      const st = useLaserPrismStore.getState().stage;
      return { mode: null, status: st === "carried" ? "Ready" : "Deployed" };
    }
    case "uv-lamp": {
      const st = useUvLampStore.getState();
      return { mode: st.mode === "uv" ? "UV-A" : "White", status: st.stage === "carried" ? "Ready" : "Stowed" };
    }
    case "timing-calibrator": {
      const st = useTimingCalibratorStore.getState();
      return { mode: st.mode === "listen" ? "Listen" : "Sync", status: st.stage === "carried" ? "Ready" : "Stowed" };
    }
  }
}
