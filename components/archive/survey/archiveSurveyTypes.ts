import type { PlayerPose } from "@/components/shared/survey/surveyTypes";
import type { ArchiveSurveyRoute } from "@/lib/archive/archiveSurveyLayout";

export interface ArchiveSurveyRenderedRoute {
  id: string;
  route: ArchiveSurveyRoute;
  label?: string;
  tone?: "planned" | "historic" | "restricted";
}

export interface ArchiveSurveyProps {
  playerPose?: PlayerPose;
  routes?: readonly ArchiveSurveyRenderedRoute[];
  revealedZoneIds?: ReadonlySet<string>;
  openDoorKeys?: ReadonlySet<string>;
  initialFloorId?: string;
  onClose?: () => void;
  className?: string;
  /** Plays the instrument's lower-and-power-down sequence before unmount. */
  closing?: boolean;
}

export interface ArchiveSurveyControllerProps {
  initiallyOpen?: boolean;
  className?: string;
}

export interface ArchiveCameraControls {
  getPosition(): { x: number; y: number; z: number };
  getYaw(): number;
  getStairFloorElevation(): number;
}
