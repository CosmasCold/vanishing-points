"use client";

import { useCallback, useEffect, useState } from "react";
import { inputManager } from "@/lib/input/InputManager";
import { ARCHIVE_SURVEY_DOORS, archiveSurveyZonesAt } from "@/lib/archive/archiveSurveyLayout";
import { ArchiveSurvey } from "./ArchiveSurvey";
import type { ArchiveSurveyControllerProps } from "./archiveSurveyTypes";
import { useArchiveSurveyPose } from "./useArchiveSurveyPose";
import { useGameStore } from "@/stores/gameStore";

declare global { interface Window { __archiveOpenDoors?: Set<string> } }

const doorIsOpen = (door: (typeof ARCHIVE_SURVEY_DOORS)[number], keys: ReadonlySet<string>) =>
  keys.has(door.id) || keys.has(door.label) || keys.has(door.label.toUpperCase());

export function ArchiveSurveyController({ initiallyOpen = false, className }: ArchiveSurveyControllerProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const [openDoors, setOpenDoors] = useState<Set<string>>(() => new Set());
  const revealedZoneIds = useGameStore((state) => state.archiveSurveyRevealed);
  const revealZones = useGameStore((state) => state.revealArchiveSurveyZones);
  const pose = useArchiveSurveyPose(open);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const surveyKey = inputManager.settings.bindings.survey.includes(event.code);
      if (!surveyKey && !(open && event.code === "Escape")) return;
      if (surveyKey && !open && !["EXPLORATION", "AWAITING_POINTER_LOCK"].includes(inputManager.getContext())) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      setOpen((value) => surveyKey ? !value : false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      const keys = new Set(window.__archiveOpenDoors ?? []);
      setOpenDoors(keys);
    }, 150);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const discovered = new Set<string>();
    if (pose) archiveSurveyZonesAt([pose.x, pose.z], pose.feetY).forEach((zone) => discovered.add(zone.id));
    ARCHIVE_SURVEY_DOORS.filter((door) => doorIsOpen(door, openDoors)).forEach((door) => door.connects.forEach((id) => discovered.add(id)));
    if (discovered.size) revealZones([...discovered]);
  }, [open, openDoors, pose, revealZones]);

  return <div data-testid="archive-survey-controller" data-open={open || undefined}>
    {open && <ArchiveSurvey playerPose={pose} revealedZoneIds={new Set(revealedZoneIds)} openDoorKeys={openDoors} onClose={close} className={className} />}
  </div>;
}

export default ArchiveSurveyController;
