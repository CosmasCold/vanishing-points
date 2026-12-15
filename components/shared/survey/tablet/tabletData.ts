/**
 * Shared tablet data registry.
 *
 * The Godot-port tablet (TabletPresenter + TabletDisplaySurface) is one
 * shared interface mounted once by TabletOverlayHost. Case-specific content
 * is supplied through providers registered here: Wittenoom registers its
 * rich plan/docs provider; every other case uses the generic builder below,
 * which reads only existing authorities (physical condition, investigation
 * store observations/evidence, traversal player pose, case routes). No
 * parallel store is introduced.
 */
import { getCondition } from "@/lib/expedition/condition";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { CASE_ROUTES } from "@/lib/caseRoutes";
import { narrativeSnapshot, useGameStore } from "@/stores/gameStore";
import {
  unlockedArchiveRecordsForSurface,
  visibleRecordSections,
} from "@/data/archiveRecords";
import { EVIDENCE_UNLOCK_CONDITIONS } from "@/data/evidenceRegistry";
import {
  evaluateUnlockCondition,
  narrativeToolDefinition,
  type EndingSelection,
} from "@/data/narrativeTypes";
import type { TabletUiData } from "./TabletDisplaySurface";

/** Window event a case shell may dispatch to present the shared tablet. */
export const OPEN_TABLET_EVENT = "vp:open-tablet";

export type TabletDataProvider = () => TabletUiData;

const providers = new Map<string, TabletDataProvider>();

/** Register a case data provider; returns the unregister function. */
export function registerTabletDataProvider(
  caseId: string,
  provider: TabletDataProvider,
): () => void {
  providers.set(caseId, provider);
  return () => {
    if (providers.get(caseId) === provider) providers.delete(caseId);
  };
}

export function getTabletUiData(caseId: string | null): TabletUiData {
  const provider = caseId ? providers.get(caseId) : undefined;
  if (provider) return provider();
  return buildGenericTabletData(caseId);
}

function timeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function caseTitle(caseId: string | null): string {
  if (!caseId) return "FIELD SURVEY";
  const slug = CASE_ROUTES[caseId as keyof typeof CASE_ROUTES]?.location ?? caseId;
  return slug.replace(/-/g, " ").toUpperCase();
}

/** Authoritative player pose from the shared traversal record, if any. */
function traversalPlayerPose(): { x: number; z: number; yaw: number } | null {
  try {
    const player = getTraversalManager().snapshot().player;
    if (!player?.pose || !Number.isFinite(player.pose.x + player.pose.z)) return null;
    return { x: player.pose.x, z: player.pose.z, yaw: player.yaw ?? 0 };
  } catch {
    return null;
  }
}

export function buildGenericTabletData(caseId: string | null): TabletUiData {
  const condition = getCondition();
  const store = useGameStore.getState();
  const now = timeNow();
  const title = caseTitle(caseId);
  const caseNumber = caseId ? caseId.replace("case-", "").toUpperCase() : "—";

  const observations = caseId
    ? store.observations.filter((o) => o.caseId === caseId)
    : [];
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
            subject: `${title} field sheet`,
            time: now,
            unread: false,
            messages: [
              {
                from: "Archive",
                time: now,
                text: "No observations recorded in this case yet. Examinations will appear here as field-log entries.",
              },
            ],
          },
        ];

  const snapshot = narrativeSnapshot(store);
  const evidenceUnlocks: Readonly<Record<string, unknown>> = EVIDENCE_UNLOCK_CONDITIONS;
  const evidenceVisible = (id: string) => {
    const gate = evidenceUnlocks[id] as Parameters<typeof evaluateUnlockCondition>[0] | undefined;
    return evaluateUnlockCondition(gate, snapshot);
  };
  const evidence = caseId
    ? Object.values(store.evidence).filter((ev) => ev.caseId === caseId && evidenceVisible(ev.id))
    : [];
  const narrativeDocs = unlockedArchiveRecordsForSurface("tablet", snapshot).map((record) => ({
    id: record.id,
    title: `${record.id} · ${record.title}`,
    tag: "ARCHIVE RECORD",
    body: [
      record.summary,
      ...visibleRecordSections(record, snapshot).map((section) => `[b]${section.heading}[/b]  ${section.body}`),
    ].join(String.fromCharCode(10)),
  }));
  const docs =
    evidence.length > 0 || narrativeDocs.length > 0
      ? evidence.map((ev) => ({
          id: ev.id,
          title: ev.claim.length > 56 ? `${ev.claim.slice(0, 53)}…` : ev.claim,
          tag: (ev.sourceType || "RECORD").toUpperCase(),
          body: `${ev.claim}\n\n[b]Provenance[/b]  ${ev.provenance}`,
        }))
      : [
          {
            id: "generic-field-sheet",
            title: `${title} field sheet`,
            tag: "FIELD NOTES",
            body: `No dossier entries have been recovered for this case yet.\n\nCase ${caseNumber} · ${title}. Examine locations in the field; recovered records will appear here.`,
          },
        ];

  const allDocs = [...docs, ...narrativeDocs];
  const toolLog = snapshot.tools.map((toolId) => narrativeToolDefinition(toolId));
  const endingLabel: Record<EndingSelection, string> = {
    open: "Open Record",
    restricted: "Restricted Custody",
    distributed: "Distributed Custody",
  };

  const impaired =
    condition.impairment > 0.01 || condition.exhausted || condition.level !== "normal";
  const pose = traversalPlayerPose();

  const narrativeThreads = unlockedArchiveRecordsForSurface("tablet", snapshot).map((record) => ({
    from: "Archive",
    subject: `${record.id} — ${record.title}`,
    time: now,
    unread: true,
    messages: [{ from: "Archive", time: now, text: record.summary }],
  }));

  return {
    apps: {
      map: {
        title: `${title} FIELD SURVEY`,
        subtitle: `CASE ${caseNumber} · FIELD EXPEDITION`,
      },
      docs: {
        title: "DOSSIER",
        subtitle: `${allDocs.length} FIELD NOTE${allDocs.length === 1 ? "" : "S"} · EXAMINE → RECOVER → RECONSTRUCT → INTERPRET`,
      },
      status: {
        title: "INVESTIGATOR STATUS",
        subtitle: `CASE ${caseNumber} · FIELD EXPEDITION`,
      },
      inbox: {
        title: "FIELD LOG",
        subtitle: `${observations.length} OBSERVATION${observations.length === 1 ? "" : "S"} RECORDED`,
      },
    },
    plan: {
      kicker: "FIELD PLAN · METRES · GRID NORTH UP (−Z)",
      title,
      subtitle: "",
      structures: [],
      tracks: [],
      waypoints: [],
      fitZoom: 6,
      fitCenter: pose ? [pose.x, pose.z] : [0, 0],
      footerLegend: "INVESTIGATOR  ●",
      scaleNote: undefined,
      player: pose ? { pos: [pose.x, pose.z], yaw: pose.yaw } : null,
    },
    docs: allDocs,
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
      ...toolLog.map((tool) => ({ time: now, text: `Held: ${tool?.label ?? "instrument"}`, kind: "info" as const })),
      ...(snapshot.endingSelection
        ? [{ time: now, text: `Custody stamped: ${endingLabel[snapshot.endingSelection]}`, kind: "ok" as const }]
        : []),
      {
        time: now,
        text: impaired ? `Condition ${condition.level}` : "Vitals nominal",
        kind: impaired ? "warn" : "ok",
      },
      { time: now, text: "Field plan loaded", kind: "info" },
    ],
    threads: [...narrativeThreads, ...threads],
    threadsKicker: "FIELD LOG",
  };
}
