"use client";

import { useEffect } from "react";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";

const WORLD_ID = "case-03";

export default function BorovskoHydrophoneKit() {
  const syncWorld = useEquipmentStore((s) => s.syncWorld);

  useEffect(() => {
    syncWorld(WORLD_ID);
  }, [syncWorld]);

  useEffect(() => {
    const api = {
      getState: () => {
        const s = useEquipmentStore.getState();
        return {
          stage: s.stage,
          lastStatus: s.lastStatus,
          recordings: s.recordings.length,
          monitoring: s.monitoring,
          recording: s.recording,
          placedTransform: s.placedTransform,
          sensorTarget: s.sensorTarget,
          aimPlacement: s.aimPlacement,
          aimWater: s.aimWater,
          deployProgress: s.deployProgress,
        };
      },
      equip: () => useEquipmentStore.getState().toggleEquipment(WORLD_ID),
      place: () => {
        const s = useEquipmentStore.getState();
        if (!s.aimPlacement) return { ok: false, reason: "no aim placement" };
        return s.placeKit(s.aimPlacement, WORLD_ID);
      },
      deploy: () => {
        const s = useEquipmentStore.getState();
        if (!s.aimWater) return { ok: false, reason: "no aim water" };
        return s.deploySensor(s.aimWater, WORLD_ID);
      },
      retrieve: () => useEquipmentStore.getState().retrieveSensor(),
      pack: () => useEquipmentStore.getState().packKit(),
      monitor: (on: boolean) => {
        const s = useEquipmentStore.getState();
        if (s.monitoring !== on) s.toggleMonitoring();
        return useEquipmentStore.getState().monitoring;
      },
      startRecording: () => useEquipmentStore.getState().startRecording(),
      stopRecording: () => useEquipmentStore.getState().stopRecording(),
    };
    (window as unknown as { __borovskoHydrophone?: typeof api }).__borovskoHydrophone = api;
    return () => {
      delete (window as unknown as { __borovskoHydrophone?: typeof api }).__borovskoHydrophone;
    };
  }, []);

  return null;
}
