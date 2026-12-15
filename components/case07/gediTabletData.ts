/**
 * Gedi (case-07) Survey Tablet data provider.
 *
 * Uses `surveyPoint` from `@/lib/expedition/surveyMapping` and reads only
 * existing authorities (`gediLayout`, `case07Evidence`, `getCondition`,
 * `useGameStore`). Supports progressive discovery via `archiveSurveyRevealed`
 * and observed `case07Evidence` items.
 */

import { getCondition } from "@/lib/expedition/condition";
import { surveyPoint } from "@/lib/expedition/surveyMapping";
import { narrativeSnapshot, useGameStore } from "@/stores/gameStore";
import { unlockedArchiveRecordsForSurface, visibleRecordSections } from "@/data/archiveRecords";
import { narrativeToolDefinition } from "@/data/narrativeTypes";
import type {
  TabletUiData,
  TabletWaypoint,
} from "../shared/survey/tablet/TabletDisplaySurface";
import {
  CASE07_EVIDENCE_PLACEMENTS,
  case07Evidence,
  case07NarrativeEvidence,
} from "@/data/case07Evidence";
import {
  GATES,
  PADS,
  STREETS,
  SURVEY_NOTES,
  WALK_BOUNDS,
  groundHeight,
} from "./gediLayout";

export interface GediPlayerPose {
  x: number;
  z: number;
  yaw: number;
}

export interface GediSurveyFeature {
  id: string;
  name: string;
  category:
    | "gate"
    | "monument"
    | "house"
    | "mosque"
    | "tomb"
    | "water"
    | "evidence";
  position: readonly [number, number];
  kind: TabletWaypoint["kind"];
  initiallyDiscovered?: boolean;
}

/**
 * Authoritative Survey Tablet features for Case 07 (Gedi), aligned to
 * `gediLayout.ts`, `gediCentralCore.ts`, `gediP4Fabric.ts`, and
 * `gediP5FirstGreatMosque.ts`.
 */
export const GEDI_SURVEY_FEATURES: readonly GediSurveyFeature[] = [
  // Gates & approach (initially known on arrival)
  {
    id: "gedi-north-gate",
    name: "North Gate (33)",
    category: "gate",
    position: [GATES[0].x, GATES[0].z],
    kind: "benchmark",
    initiallyDiscovered: true,
  },
  {
    id: "gedi-ne-inner-gate",
    name: "North-east inner gate",
    category: "gate",
    position: [GATES[1].x, GATES[1].z],
    kind: "benchmark",
  },
  {
    id: "gedi-east-gate",
    name: "East Gate (25)",
    category: "gate",
    position: [GATES[2].x, GATES[2].z],
    kind: "benchmark",
    initiallyDiscovered: true,
  },
  {
    id: "gedi-south-inner-gate",
    name: "South Inner Gate (36)",
    category: "gate",
    position: [GATES[3].x, GATES[3].z],
    kind: "benchmark",
    initiallyDiscovered: true,
  },

  // Primary monuments
  {
    id: "gedi-palace",
    name: "The Palace",
    category: "monument",
    position: [-110, 121],
    kind: "benchmark",
  },
  {
    id: "gedi-great-mosque",
    name: "Great Mosque",
    category: "monument",
    position: [-32, 164],
    kind: "benchmark",
  },
  {
    id: "gedi-first-great-mosque",
    name: "First Great Mosque (22)",
    category: "mosque",
    position: [118, 71],
    kind: "benchmark",
  },

  // Six named courtyard houses (P4)
  {
    id: "gedi-house-venetian-bead",
    name: "House of the Venetian Bead",
    category: "house",
    position: [-92, 101],
    kind: "sample",
  },
  {
    id: "gedi-house-chinese-cash",
    name: "House of the Chinese Cash",
    category: "house",
    position: [-94, 119],
    kind: "sample",
  },
  {
    id: "gedi-house-iron-lamp",
    name: "House of the Iron Lamp",
    category: "house",
    position: [-88, 90],
    kind: "sample",
  },
  {
    id: "gedi-house-ivory-box",
    name: "House of the Ivory Box",
    category: "house",
    position: [-88, 81],
    kind: "sample",
  },
  {
    id: "gedi-house-scissors",
    name: "House of the Scissors",
    category: "house",
    position: [-77, 61],
    kind: "sample",
  },
  {
    id: "gedi-house-porcelaine",
    name: "House of the Porcelaine Bowl",
    category: "house",
    position: [-90, 130],
    kind: "sample",
  },

  // Subsidiary mosques (P4)
  {
    id: "gedi-mosque-long-conduit",
    name: "Mosque of the Long Conduit",
    category: "mosque",
    position: [-27, 81],
    kind: "benchmark",
  },
  {
    id: "gedi-mosque-between-walls",
    name: "Mosque between Walls (26)",
    category: "mosque",
    position: [243, 207],
    kind: "benchmark",
  },
  {
    id: "gedi-mosque-three-aisles",
    name: "Mosque of the Three Aisles",
    category: "mosque",
    position: [193, 206],
    kind: "benchmark",
  },
  {
    id: "gedi-small-mosque",
    name: "Small Mosque (30)",
    category: "mosque",
    position: [-12, 260],
    kind: "benchmark",
  },
  {
    id: "gedi-mosque-sarcophagi",
    name: "Mosque of the Sarcophagi",
    category: "mosque",
    position: [-102, 272],
    kind: "benchmark",
  },

  // Three pillar tombs (P4)
  {
    id: "gedi-tomb-fluted-pillar",
    name: "Tomb of the Fluted Pillar",
    category: "tomb",
    position: [-22, 132],
    kind: "benchmark",
  },
  {
    id: "gedi-tomb-northern-palace",
    name: "Northern Palace Pillar Tomb",
    category: "tomb",
    position: [-107, 104],
    kind: "benchmark",
  },
  {
    id: "gedi-tomb-dated",
    name: "Dated Tomb (1)",
    category: "tomb",
    position: [30, 82],
    kind: "benchmark",
  },

  // Documented water features
  {
    id: "gedi-water-great-mosque-well",
    name: "Great Mosque NE Well & Trough",
    category: "water",
    position: [-19.5, 154.5],
    kind: "water",
  },
  {
    id: "gedi-water-long-conduit-well",
    name: "Long Conduit Well & Cistern",
    category: "water",
    position: [-19, 73],
    kind: "water",
  },
  {
    id: "gedi-water-palace-wells",
    name: "Palace Twin Wells",
    category: "water",
    position: [-118, 126],
    kind: "water",
  },
  {
    id: "gedi-water-chinese-cash-well",
    name: "Chinese Cash Courtyard Well",
    category: "water",
    position: [-96, 119],
    kind: "water",
  },
  {
    id: "gedi-water-fgm-well",
    name: "First Great Mosque East Well",
    category: "water",
    position: [134.2, 73.5],
    kind: "water",
  },
  {
    id: "gedi-water-between-walls-well",
    name: "Between-Walls Deepened Well",
    category: "water",
    position: [236, 211],
    kind: "water",
  },
];

const DISCOVERY_RADIUS = 24;

/** Return feature IDs within proximity radius of (x, z) for progressive reveal. */
export function gediFeaturesWithinReach(x: number, z: number): string[] {
  const ids: string[] = [];
  for (const f of GEDI_SURVEY_FEATURES) {
    if (f.initiallyDiscovered) continue;
    if (Math.hypot(f.position[0] - x, f.position[1] - z) <= DISCOVERY_RADIUS) {
      ids.push(f.id);
    }
  }
  return ids;
}

export function isGediFeatureDiscovered(
  feature: GediSurveyFeature,
  revealedIds: readonly string[],
): boolean {
  return Boolean(feature.initiallyDiscovered || revealedIds.includes(feature.id));
}

function timeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function buildGediTabletData(
  pose: GediPlayerPose | null,
): TabletUiData {
  const condition = getCondition();
  const store = useGameStore.getState();
  const observations = store.observations.filter((o) => o.caseId === "case-07");
  const revealed = store.archiveSurveyRevealed;
  const now = timeNow();

  const discoveredFeatures = GEDI_SURVEY_FEATURES.filter((f) =>
    isGediFeatureDiscovered(f, revealed),
  );

  const waypoints: TabletWaypoint[] = discoveredFeatures.map((f) => {
    const [sx, sz] = surveyPoint({ x: f.position[0], z: f.position[1] });
    return {
      pos: [sx, sz],
      name: f.name,
      kind: f.kind,
      elev: `${groundHeight(f.position[0], f.position[1]).toFixed(1)} m`,
    };
  });

  // Also show discovered GE-01..GE-04 evidence markers on the plan.
  for (const ev of CASE07_EVIDENCE_PLACEMENTS) {
    const state = store.evidence[ev.evidenceId]?.epistemicState;
    if (state && state !== "UNKNOWN") {
      const [sx, sz] = surveyPoint({ x: ev.position[0], z: ev.position[1] });
      waypoints.push({
        pos: [sx, sz],
        name: `${ev.code} · ${ev.title}`,
        kind: "sample",
        elev: `${groundHeight(ev.position[0], ev.position[1]).toFixed(1)} m`,
      });
    }
  }

  const snapshot = narrativeSnapshot(store);
  const narrativeDocs = unlockedArchiveRecordsForSurface("tablet", snapshot).map((record) => ({
    id: record.id,
    title: `${record.id} · ${record.title}`,
    tag: "ARCHIVE RECORD",
    body: [
      record.summary,
      ...visibleRecordSections(record, snapshot).map((section) => `[b]${section.heading}[/b]  ${section.body}`),
    ].join(String.fromCharCode(10)),
  }));
  const heldTools = snapshot.tools.map((toolId) => narrativeToolDefinition(toolId)?.label ?? toolId);

  const docs = [
    ...case07Evidence.map((ev) => {
      const current = store.evidence[ev.id] ?? ev;
      const placement = CASE07_EVIDENCE_PLACEMENTS.find(
        (p) => p.evidenceId === ev.id,
      );
      const observed = current.epistemicState !== "UNKNOWN";
      return {
        id: ev.id,
        title: `${ev.id} · ${placement?.title ?? ev.id}`,
        tag: observed ? current.epistemicState : "UNOBSERVED",
        body: observed && placement
          ? `${placement.observation}\n\n[b]Interpretation[/b]  ${placement.interpretation}\n\n[b]Mundane resolution[/b]  ${case07NarrativeEvidence.find((n) => n.id === ev.id)?.mundaneResolution ?? ""}\n\n[b]Residual[/b]  ${case07NarrativeEvidence.find((n) => n.id === ev.id)?.residual ?? ""}\n\n[b]Water Links[/b]  ${placement.waterSystemLinks.join("; ")}\n\n[b]Source & Confidence[/b]  ${placement.source} (${placement.confidence})`
          : `Field observation not yet recorded.\n\n[b]Target[/b]  ${placement?.locationName ?? "Gedi settlement"}\n\n[b]Source[/b]  ${placement?.source ?? ev.provenance}`,
      };
    }),
    {
      id: "gedi-survey-provenance",
      title: "Survey Provenance & Datum",
      tag: "REFERENCE",
      body: `[b]Origin[/b]  ${SURVEY_NOTES.originUtm}\n\n[b]Confidence[/b]  ${SURVEY_NOTES.confidence}`,
    },
    ...narrativeDocs,
  ];

  const threads =
    observations.length > 0
      ? observations.slice(-8).map((o, i, arr) => ({
          from: "Field log",
          subject: `Observation ${i + 1} — ${o.sourceInteractionId}`,
          time: o.createdAt.slice(11, 16) || now,
          unread: i === arr.length - 1,
          messages: [
            {
              from: "Field log",
              time: o.createdAt.slice(11, 16) || now,
              text: o.text,
            },
          ],
        }))
      : [
          {
            from: "Archive",
            subject: "Gedi coastal forest survey",
            time: now,
            unread: false,
            messages: [
              {
                from: "Archive",
                time: now,
                text: "Examine wells, thresholds, and forest margins (GE-01 to GE-04) to record field evidence and reveal settlement cartography.",
              },
            ],
          },
        ];

  const impaired =
    condition.impairment > 0.01 ||
    condition.exhausted ||
    condition.level !== "normal";

  const padStructures = PADS.map((p) => {
    const [sx, sz] = surveyPoint({ x: p.x, z: p.z });
    return {
      rect: [sx - p.width / 2, sz - p.depth / 2, p.width, p.depth] as [
        number,
        number,
        number,
        number,
      ],
      name: p.label,
      kind: (p.id.includes("mosque") || p.id.includes("palace")
        ? "field"
        : "utility") as "field" | "utility",
    };
  });

  const tracks = STREETS.map((r) =>
    r.points.map((pt) => surveyPoint({ x: pt[0], z: pt[1] })),
  );

  const playerPt = pose ? surveyPoint({ x: pose.x, z: pose.z }) : null;

  return {
    apps: {
      map: {
        title: "GEDI FIELD SURVEY",
        subtitle: `CASE 07 · ${discoveredFeatures.length}/${GEDI_SURVEY_FEATURES.length} FEATURES MAPPED`,
      },
      docs: {
        title: "DOSSIER",
        subtitle: `${case07Evidence.length} ARCHAEOLOGICAL EVIDENCE ITEMS · WATER & SETTLEMENT`,
      },
      status: {
        title: "INVESTIGATOR STATUS",
        subtitle: "CASE 07 · FIELD EXPEDITION",
      },
      inbox: {
        title: "FIELD LOG",
        subtitle: `${observations.length} OBSERVATION${observations.length === 1 ? "" : "S"} RECORDED`,
      },
    },
    plan: {
      kicker: "GEDI SURVEY PLAN · METRES · NORTH GATE ORIGIN (−Z NORTH)",
      title: "Gedi Ruins",
      subtitle: `${discoveredFeatures.length}/${GEDI_SURVEY_FEATURES.length} surveyed · water & architectural nodes`,
      structures: padStructures,
      tracks,
      waypoints,
      fitZoom: Math.min(
        1280 / (WALK_BOUNDS.maxX - WALK_BOUNDS.minX),
        534 / (WALK_BOUNDS.maxZ - WALK_BOUNDS.minZ),
      ),
      fitCenter: [
        (WALK_BOUNDS.minX + WALK_BOUNDS.maxX) / 2,
        (WALK_BOUNDS.minZ + WALK_BOUNDS.maxZ) / 2,
      ],
      footerLegend: "GATE / MOSQUE / TOMB  ●   HOUSE / EVIDENCE  ◆   WATER  ●",
      scaleNote: undefined,
      player: playerPt && pose ? { pos: playerPt, yaw: pose.yaw } : null,
    },
    docs,
    docsKicker: "ARCHAEOLOGICAL DOSSIER",
    gauges: [
      {
        name: "CONDITION",
        value: 1 - condition.impairment,
        unit: "MOTILITY",
        state: impaired ? "IMPAIRED" : "NOMINAL",
        detail: `Level ${condition.level} · speed ×${condition.speedScale.toFixed(2)}${condition.canRun ? "" : " · running withheld"}`,
      },
      {
        name: "STAMINA",
        value: condition.stamina,
        unit: "ENDURANCE",
        state: condition.exhausted ? "EXHAUSTED" : "NOMINAL",
        detail: condition.exhausted
          ? "Exhaustion active — pace limited until recovered."
          : "Endurance reserves within field tolerance.",
      },
      {
        name: "BREATH",
        value: condition.breath,
        unit: "AIR RESERVE",
        state: condition.drowning
          ? "DROWNING"
          : condition.submerged
            ? "SUBMERGED"
            : "NOMINAL",
        detail: condition.submerged
          ? `Submerged ${condition.submersionSeconds.toFixed(1)} s.`
          : "Airway clear.",
      },
    ],
    pillText: impaired ? "ATTENTION" : "ALL SYSTEMS NOMINAL",
    logEntries: [
      { time: now, text: "Survey tablet linked", kind: "ok" },
      ...heldTools.map((label) => ({ time: now, text: `Held: ${label}`, kind: "info" as const })),
      {
        time: now,
        text: `${discoveredFeatures.length}/${GEDI_SURVEY_FEATURES.length} sites mapped`,
        kind: "info",
      },
      {
        time: now,
        text: impaired ? `Condition ${condition.level}` : "Vitals nominal",
        kind: impaired ? "warn" : "ok",
      },
    ],
    threads,
    threadsKicker: "FIELD LOG · CASE 07",
  };
}
