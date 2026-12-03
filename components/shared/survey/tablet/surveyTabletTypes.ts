import type { ReactNode } from "react";
import type { PlayerPose, SurveyBBox } from "../surveyTypes";

export type SurveyTone = "default" | "accent" | "warm" | "danger" | "muted" | "ok";

export interface SurveyTabletFloor {
  id: string;
  label: string;
  shortLabel?: string;
  elevation: number;
  subtitle?: string;
  underground?: boolean;
}

export interface SurveyTabletStat {
  label: string;
  value: string;
  tone?: SurveyTone;
}

export interface SurveyTabletDetail {
  label: string;
  value: ReactNode;
}

export interface SurveyTabletMedia {
  src: string;
  alt: string;
  caption?: string;
  kind?: "photo" | "render" | "reference" | "evidence";
  /** Short plate designation, e.g. "PLATE 02". */
  plate?: string;
  credit?: string;
}

export interface SurveyTabletRoomInfo {
  id: string;
  title: string;
  subtitle?: string;
  status?: string;
  statusTone?: SurveyTone;
  details: SurveyTabletDetail[];
  description?: string;
  media?: SurveyTabletMedia[];
  tags?: string[];
}

export interface SurveyTabletLegendItem {
  label: string;
  color: string;
  shape?: "square" | "line" | "dot" | "diamond";
  dashed?: boolean;
}

export interface SurveyTabletCaseTheme {
  accent?: string;
  warm?: string;
  danger?: string;
  bg?: string;
}

export interface SurveyTabletCaseConfig {
  caseId: string;
  caseNumber: string;
  caseName: string;
  location: string;
  classification?: string;
  status?: string;
  designation?: string;
  theme?: SurveyTabletCaseTheme;
  legend?: SurveyTabletLegendItem[];
  /** Dossier cover plate used when no room is selected. */
  hero?: SurveyTabletMedia;
  /** Additional photographic plates available in the dossier. */
  plates?: SurveyTabletMedia[];
}

export interface SurveyTabletShellProps {
  config: SurveyTabletCaseConfig;
  floors: readonly SurveyTabletFloor[];
  activeFloorId: string;
  onFloorChange: (id: string) => void;
  onClose?: () => void;
  onRecenter?: () => void;
  onFit?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  zoom: number;
  pose?: PlayerPose;
  currentRoomLabel?: string;
  selectedRoom?: SurveyTabletRoomInfo | null;
  dossierTitle?: string;
  dossierEmptyText?: string;
  railExtra?: ReactNode;
  dossierExtra?: ReactNode;
  /** Layer controls shown inside the map's layer drawer. Defaults to railExtra. */
  layersContent?: ReactNode;
  /** Route planning content shown in the dossier. Defaults to dossierExtra. */
  routeContent?: ReactNode;
  /** Field notes / expedition content shown in the notes mode. */
  notesContent?: ReactNode;
  headerExtra?: ReactNode;
  /** Drives the closing sequence; the host keeps the shell mounted until it completes. */
  closing?: boolean;
  /** Collapses the contextual room card as soon as a navigation route becomes active. */
  collapseSelection?: boolean;
  footerLeft?: ReactNode;
  footerRight?: ReactNode;
  map: ReactNode;
  mapOverlay?: ReactNode;
  compassLabel?: string;
  scaleMeters?: number;
  bbox?: SurveyBBox;
  className?: string;
  children?: ReactNode;
}
