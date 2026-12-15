/**
 * Wittenoom TabletUiData provider for the Godot-port tablet presenter.
 * Reads only existing authorities: wittenoomLayout (plan/docs), the shared
 * physical condition snapshot (status gauges) and the investigation store
 * (observations as inbox threads). No parallel store, no invented mechanics.
 */
import { getCondition } from "@/lib/expedition/condition";
import { narrativeSnapshot, useGameStore } from "@/stores/gameStore";
import { unlockedArchiveRecordsForSurface, visibleRecordSections } from "@/data/archiveRecords";
import { narrativeToolDefinition, evaluateUnlockCondition } from "@/data/narrativeTypes";
import { case04NarrativeEvidence } from "@/data/case04Evidence";
import type { TabletUiData } from "../shared/survey/tablet/TabletDisplaySurface";
import {
  LANDMARKS,
  ROADS,
  STRUCTURES,
  WALK_BOUNDS,
  groundHeight,
} from "./wittenoomLayout";

export interface WittenoomPlayerPose {
  x: number;
  z: number;
  yaw: number;
}

const KIND_LABEL: Record<string, string> = {
  postal: "POSTAL",
  civic: "CIVIC",
  house: "HOUSE",
  shed: "WORKSHOP",
  pad: "FOUNDATION",
  wall: "WALL",
};

function timeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function buildWittenoomTabletData(
  pose: WittenoomPlayerPose | null,
): TabletUiData {
  const condition = getCondition();
  const store = useGameStore.getState();
  const observations = store.observations.filter((o) => o.caseId === "case-04");
  const now = timeNow();

  const threads =
    observations.length > 0
      ? observations.slice(-8).map((o, i, arr) => ({
          from: "Field log",
          subject: `Observation ${i + 1} — ${o.sourceInteractionId}`,
          time: o.createdAt.slice(11, 16) || now,
          unread: i === arr.length - 1,
          messages: [
            { from: "Field log", time: o.createdAt.slice(11, 16) || now, text: o.text },
          ],
        }))
      : [
          {
            from: "Archive",
            subject: "Ani field sheet",
            time: now,
            unread: false,
            messages: [
              {
                from: "Archive",
                time: now,
                text: "No observations recorded in this case yet. Landmark examinations will appear here as field-log entries.",
              },
            ],
          },
        ];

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
  const aniEvidenceDocs = case04NarrativeEvidence
    .filter((item) => evaluateUnlockCondition(item.unlockCondition, snapshot))
    .map((item) => ({
      id: item.id,
      title: `${item.id} · ${item.claim.length > 64 ? `${item.claim.slice(0, 61)}…` : item.claim}`,
      tag: "CASE EVIDENCE",
      body: [
        item.observation,
        `[b]Interpretation[/b]  ${item.interpretation}`,
        `[b]Mundane resolution[/b]  ${item.mundaneResolution}`,
        `[b]Residual[/b]  ${item.residual}`,
      ].join(String.fromCharCode(10, 10)),
    }));

  const impaired =
    condition.impairment > 0.01 || condition.exhausted || condition.level !== "normal";

  return {
    apps: {
      map: {
        title: "ANI FIELD SURVEY",
        subtitle: "CASE 04 · BORDER PLATEAU SURVEY",
      },
      docs: {
        title: "DOSSIER",
        subtitle: `${LANDMARKS.length + narrativeDocs.length} FIELD NOTES · EXAMINE → RECOVER → RECONSTRUCT → INTERPRET`,
      },
      status: {
        title: "INVESTIGATOR STATUS",
        subtitle: "CASE 04 · FIELD EXPEDITION",
      },
      inbox: {
        title: "FIELD LOG",
        subtitle: `${observations.length} OBSERVATION${observations.length === 1 ? "" : "S"} RECORDED`,
      },
    },
    plan: {
      kicker: "ANI SURVEY PLAN · METRES · LION GATE ORIGIN",
      title: "Ani plateau",
      subtitle: "",
      structures: STRUCTURES.map((s) => ({
        rect: [s.x - s.width / 2, s.z - s.depth / 2, s.width, s.depth] as [
          number,
          number,
          number,
          number,
        ],
        name: KIND_LABEL[s.kind] ?? s.kind.toUpperCase(),
        kind: s.kind === "pad" || s.kind === "shed" ? ("utility" as const) : ("field" as const),
      })),
      tracks: ROADS.map((r) => r.points.map((p) => [p[0], p[1]] as [number, number])),
      waypoints: LANDMARKS.map((l) => ({
        pos: [l.position[0], l.position[1]] as [number, number],
        name: `${l.letter} · ${l.name}`,
        kind: "benchmark" as const,
        elev: `${groundHeight(l.position[0], l.position[1]).toFixed(1)} m`,
      })),
      // Ani plan extents derive from the layout walk bounds (960 x 860 m):
      // canvas 1280x534 host paint area -> fit zoom from the smaller ratio.
      fitZoom: Math.min(
        1280 / (WALK_BOUNDS.maxX - WALK_BOUNDS.minX),
        534 / (WALK_BOUNDS.maxZ - WALK_BOUNDS.minZ),
      ),
      fitCenter: [
        (WALK_BOUNDS.minX + WALK_BOUNDS.maxX) / 2,
        (WALK_BOUNDS.minZ + WALK_BOUNDS.maxZ) / 2,
      ] as [number, number],
      footerLegend: "LANDMARK  ●   — grid north up (−Z)",
      scaleNote: undefined,
      player: pose ? { pos: [pose.x, pose.z], yaw: pose.yaw } : null,
    },
    docs: [...LANDMARKS.map((l) => ({
      id: l.id,
      title: l.name,
      tag: l.classification.toUpperCase(),
      body: `${l.description}\n\n[b]Position[/b]  E ${l.position[0]} m · N ${l.position[1]} m · ground ${groundHeight(l.position[0], l.position[1]).toFixed(1)} m`,
    })), ...narrativeDocs, ...aniEvidenceDocs],
    docsKicker: "FIELD NOTES",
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
        text: impaired ? `Condition ${condition.level}` : "Vitals nominal",
        kind: impaired ? "warn" : "ok",
      },
      { time: now, text: "Field route loaded", kind: "info" },
    ],
    threads,
    threadsKicker: "FIELD LOG · CASE 04",
  };
}
