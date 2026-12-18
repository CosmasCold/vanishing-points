/**
 * Shared field-equipment registry.
 *
 * Keeps first-person equipment metadata declarative so the portable hydrophone
 * field kit and future instruments (UV lamp, laser prism, hydrostatic logger)
 * share one carry, placement, interaction, and cleanup pipeline.
 */

import type { NarrativeToolId } from "@/data/narrativeTypes";

export type EquipmentId = "hydrophone-kit" | "laser-prism-kit" | "uv-lamp" | "timing-calibrator";

export type EquipmentLifecycleStage = "stowed" | "carried" | "placed" | "deployed";

export interface FieldEquipmentDefinition {
  id: EquipmentId;
  name: string;
  shortLabel: string;
  /** Optional runtime GLB for the pause-menu inspector. Procedural instruments omit this. */
  modelUrl?: string;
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
  "uv-lamp": {
    id: "uv-lamp",
    name: "VP-T03 UV Examination Lamp",
    shortLabel: "VP-T03 / UV Lamp",
    modelUrl: "/objects/tools/uv_examination_lamp.glb",
    narrativeToolId: "uv-lamp",
    supportsSurfacePlacement: false,
    supportsWaterDeployment: false,
    maxCableReachM: 0,
    minWaterDepthM: 0,
  },
  "timing-calibrator": {
    id: "timing-calibrator",
    name: "VP-T07 Signal-Box Timing Calibrator",
    shortLabel: "VP-T07 / Timing Calibrator",
    modelUrl: "/objects/tools/timing_calibrator.glb",
    narrativeToolId: "timing-calibrator",
    supportsSurfacePlacement: false,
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