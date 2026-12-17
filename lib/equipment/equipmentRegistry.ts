/**
 * Shared field-equipment registry.
 *
 * Keeps first-person equipment metadata declarative so the portable hydrophone
 * field kit and future instruments (UV lamp, laser prism, hydrostatic logger)
 * share one carry, placement, interaction, and cleanup pipeline.
 */

import type { NarrativeToolId } from "@/data/narrativeTypes";

export type EquipmentId = "hydrophone-kit" | "laser-prism-kit";

export type EquipmentLifecycleStage = "stowed" | "carried" | "placed" | "deployed";

export interface FieldEquipmentDefinition {
  id: EquipmentId;
  name: string;
  shortLabel: string;
  modelUrl: string;
  /** Optional companion asset for multi-part equipment such as the prism target. */
  targetModelUrl?: string;
  /** Optional narrative tool link; omitted when standard expedition kit. */
  narrativeToolId?: NarrativeToolId;
  supportsSurfacePlacement: boolean;
  supportsWaterDeployment: boolean;
  maxCableReachM: number;
  minWaterDepthM: number;
}

export const FIELD_EQUIPMENT_REGISTRY: Record<EquipmentId, FieldEquipmentDefinition> = {
  "hydrophone-kit": {
    id: "hydrophone-kit",
    name: "H-28 Hydrophone Field Kit",
    shortLabel: "VP-FR4 / H-28 Hydrophone",
    modelUrl: "/objects/tools/hydrophone_field_kit.glb",
    narrativeToolId: "waders",
    supportsSurfacePlacement: true,
    supportsWaterDeployment: true,
    maxCableReachM: 12.0,
    minWaterDepthM: 0.25,
  },
  "laser-prism-kit": {
    id: "laser-prism-kit",
    name: "T-02 Laser Prism Field Instrument",
    shortLabel: "VP-T02 / Laser Prism",
    modelUrl: "/objects/tools/laser_prism_instrument.glb",
    targetModelUrl: "/objects/tools/laser_prism_target.glb",
    narrativeToolId: "laser-prism",
    supportsSurfacePlacement: true,
    supportsWaterDeployment: false,
    maxCableReachM: 0,
    minWaterDepthM: 0,
  },
};

export const FIELD_EQUIPMENT_IDS: readonly EquipmentId[] = Object.keys(
  FIELD_EQUIPMENT_REGISTRY,
) as EquipmentId[];

export function getFieldEquipmentDefinition(id: EquipmentId): FieldEquipmentDefinition {
  return FIELD_EQUIPMENT_REGISTRY[id];
}
