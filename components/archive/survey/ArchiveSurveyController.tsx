"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { inputManager } from "@/lib/input/InputManager";
import {
  ARCHIVE_SURVEY_DOORS,
  ARCHIVE_SURVEY_ZONES,
  archiveSurveyFloorAt,
  archiveSurveyZonesAt,
} from "@/lib/archive/archiveSurveyLayout";
import { ArchiveSurvey } from "./ArchiveSurvey";
import type { ArchiveSurveyControllerProps } from "./archiveSurveyTypes";
import { useArchiveSurveyPose } from "./useArchiveSurveyPose";
import { useGameStore } from "@/stores/gameStore";

declare global { interface Window { __archiveOpenDoors?: Set<string> } }

const CLOSE_SEQUENCE_MS = 340;

const doorIsOpen = (door: (typeof ARCHIVE_SURVEY_DOORS)[number], keys: ReadonlySet<string>) =>
  keys.has(door.id) || keys.has(door.label) || keys.has(door.label.toUpperCase());

export function ArchiveSurveyController({ initiallyOpen = false, className }: ArchiveSurveyControllerProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const [closing, setClosing] = useState(false);
  const [openDoors, setOpenDoors] = useState<Set<string>>(() => new Set());
  const revealedZoneIds = useGameStore((state) => state.archiveSurveyRevealed);
  const revealZones = useGameStore((state) => state.revealArchiveSurveyZones);
  const pose = useArchiveSurveyPose(open);
  const closeTimer = useRef<number | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setClosing(false);
  }, []);

  const openInstrument = useCallback(() => {
    cancelClose();
    setOpen(true);
  }, [cancelClose]);

  const close = useCallback(() => {
    if (closeTimer.current !== null) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setClosing(false);
      setOpen(false);
    }, CLOSE_SEQUENCE_MS);
  }, []);

  useEffect(() => () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const surveyKey = inputManager.settings.bindings.survey.includes(event.code);
      if (!surveyKey && !(open && event.code === "Escape")) return;
      if (surveyKey && !open && !["EXPLORATION", "AWAITING_POINTER_LOCK"].includes(inputManager.getContext())) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (surveyKey) {
        if (!open) openInstrument();
        else if (closing) cancelClose();
        else close();
      } else if (open) {
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [cancelClose, close, closing, open, openInstrument]);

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
    if (pose) {
      archiveSurveyZonesAt([pose.x, pose.z], pose.feetY).forEach((zone) => discovered.add(zone.id));
      const currentFloor = archiveSurveyFloorAt(pose.feetY);
      if (currentFloor?.discovery.reveal === "reach-floor") {
        ARCHIVE_SURVEY_ZONES.filter(
          (zone) => zone.floorId === currentFloor.id && zone.discovery.reveal === "reach-floor",
        ).forEach((zone) => discovered.add(zone.id));
      }
    }
    ARCHIVE_SURVEY_DOORS.filter((door) => doorIsOpen(door, openDoors)).forEach((door) => door.connects.forEach((id) => discovered.add(id)));
    if (discovered.size) revealZones([...discovered]);
  }, [open, openDoors, pose, revealZones]);

  return <div data-testid="archive-survey-controller" data-open={open || undefined}>
    {open && (
      <ArchiveSurvey
        playerPose={pose}
        revealedZoneIds={new Set(revealedZoneIds)}
        openDoorKeys={openDoors}
        onClose={close}
        className={className}
        closing={closing}
      />
    )}
  </div>;
}

export default ArchiveSurveyController;
