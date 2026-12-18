/**
 * Equipment custody bridge between narrative progression and the Archive
 * inventory.
 *
 * Ownership is granted only by narrative tool unlocks (case conclusions and
 * story beats). When a tool is granted, it becomes a real inventory record
 * classified as "equipment" so the Archive loadout can distinguish:
 *   - owned vs not acquired (narrativeTools / inventory metadata)
 *   - stored at the Archive vs carried in the field pack (inventory storage)
 * The equipment stores keep the separate "equipped" and "deployed" states.
 */

import { useGameStore } from "@/stores/gameStore";
import { useInventoryStore } from "@/stores/inventoryStore";
import {
  FIELD_EQUIPMENT_IDS,
  FIELD_EQUIPMENT_REGISTRY,
  type EquipmentId,
} from "./equipmentRegistry";

export const EQUIPMENT_INVENTORY_CATEGORY = "equipment" as const;

export function equipmentInventoryInstanceId(id: EquipmentId): string {
  return `equipment-${id}`;
}

/** Inventory record currently representing this equipment, if any. */
export function findEquipmentInventoryItem(id: EquipmentId) {
  return useInventoryStore
    .getState()
    .items.find((item) => item.metadata?.equipmentId === id);
}

/**
 * Create missing inventory records for equipment the narrative has granted.
 * Never grants new tools and never overwrites an existing storage choice.
 */
export function syncEquipmentInventory(): EquipmentId[] {
  const created: EquipmentId[] = [];
  const tools = useGameStore.getState().narrativeTools ?? [];
  for (const id of FIELD_EQUIPMENT_IDS) {
    const def = FIELD_EQUIPMENT_REGISTRY[id];
    if (!def.narrativeToolId) continue;
    if (!tools.includes(def.narrativeToolId)) continue;
    const state = useInventoryStore.getState();
    const already = state.items.some((item) => item.metadata?.equipmentId === id);
    if (already) continue;
    state.addItem({
      instanceId: equipmentInventoryInstanceId(id),
      itemId: `equipment:${id}`,
      category: EQUIPMENT_INVENTORY_CATEGORY,
      name: def.name,
      description: `${def.shortLabel} — acquired field instrument.`,
      caseId: null,
      storage: "carried",
      metadata: {
        kind: "equipment",
        equipmentId: id,
        narrativeToolId: def.narrativeToolId,
      },
    });
    created.push(id);
  }
  return created;
}