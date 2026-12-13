"use client";

/**
 * ArchiveTabletBridge — connects the Archive to the one shared survey
 * tablet (TabletOverlayHost + TabletPresenter, as in every case).
 *
 * Registers the Archive tablet data provider and preserves the legacy
 * ArchiveSurveyController's zone-reveal behavior (discovery only accrues
 * while the survey instrument is open — here, while the shared tablet is
 * open and the input context is SURVEY). It renders nothing and does not
 * own the survey key: the shared host handles open/close, pointer lock,
 * and input context in the Archive exactly as in case scenes.
 */
import { useEffect, useState } from "react";
import { inputManager } from "@/lib/input/InputManager";
import {
  ARCHIVE_SURVEY_DOORS,
  ARCHIVE_SURVEY_ZONES,
  archiveSurveyFloorAt,
  archiveSurveyZonesAt,
} from "@/lib/archive/archiveSurveyLayout";
import { registerTabletDataProvider } from "@/components/shared/survey/tablet/tabletData";
import { useArchiveSurveyPose } from "./useArchiveSurveyPose";
import { buildArchiveTabletData, doorIsOpen } from "./archiveTabletData";
import { useGameStore } from "@/stores/gameStore";

export function ArchiveTabletBridge() {
  const revealZones = useGameStore((state) => state.revealArchiveSurveyZones);
  const pose = useArchiveSurveyPose(true);
  const [openDoors, setOpenDoors] = useState<Set<string>>(() => new Set());

  useEffect(
    () => registerTabletDataProvider("archive", buildArchiveTabletData),
    [],
  );

  // Door state is published on window by the Archive door system; poll at
  // survey-overlay frequency as the legacy controller did.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setOpenDoors(new Set(window.__archiveOpenDoors ?? []));
    }, 150);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (inputManager.getContext() !== "SURVEY") return;
    const discovered = new Set<string>();
    if (pose) {
      archiveSurveyZonesAt([pose.x, pose.z], pose.feetY).forEach((zone) =>
        discovered.add(zone.id),
      );
      const currentFloor = archiveSurveyFloorAt(pose.feetY);
      if (currentFloor?.discovery.reveal === "reach-floor") {
        ARCHIVE_SURVEY_ZONES.filter(
          (zone) =>
            zone.floorId === currentFloor.id &&
            zone.discovery.reveal === "reach-floor",
        ).forEach((zone) => discovered.add(zone.id));
      }
    }
    ARCHIVE_SURVEY_DOORS.filter((door) => doorIsOpen(door, openDoors)).forEach(
      (door) => door.connects.forEach((id) => discovered.add(id)),
    );
    if (discovered.size) revealZones([...discovered]);
  }, [openDoors, pose, revealZones]);

  return null;
}

export default ArchiveTabletBridge;
