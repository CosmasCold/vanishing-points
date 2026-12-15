/**
 * Case 09 — Hashima Island (Nagasaki Prefecture, Japan).
 *
 * HA-01–HA-04: Block 65 and stepped-seawall elevations (floor-numbering
 * conventions resolving most "missing room" claims); the Shaft 2 bunker and
 * sub-seabed seam chart with its dry pressure pulse beneath the sealed
 * bulkhead; the 1974 closure and hospital ledger; and the Dolphin Pier V2 →
 * seawall → Block 65 traverse — clean local closures, persistent vertical
 * offset across the full stepped survey.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case09NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "HA-01",
    caseId: "case-09",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "hashima-block65-seawall-elevations",
    claim: "Block 65 and the stepped seawall resolve most \"missing room\" claims into floor-numbering conventions: on a stepped island, \"third floor\" landward is \"first floor\" on the seaward face.",
    observedBy: "SOURCE",
    provenance: "Management office housing/elevation sheets vs Block 65 fabric (HashimaBlock65FullV1, HashimaSeawall), with Kenji Takahashi, municipal preservation engineer",
    epistemicState: "UNKNOWN",
    tags: ["block-65", "seawall", "elevations", "floor-numbering", "stepped"],
    observation:
      "Two 1973 housing sheets give conflicting floor numbers for the same stairwell — until the elevation benchmark is consulted. Hashima steps down toward the sea in concrete terraces; a corridor entered as third floor on the landward side emerges at first-floor level against the seaward face. Kenji Takahashi (launch/radio check-in, clipboard, windbreaker): “Check the elevation benchmark first before you blame the clerk.” Salt spray makes the pier steps like soap; five thousand people once ran those stairs. Measured against the benchmark, the sheets agree — the \"missing\" rooms were never missing, only numbered from different terraces.",
    interpretation:
      "HA-01 is a datum-discipline item in vertical form: Hashima's geometry defeats single-datum floor language, and every apparent contradiction in the housing sheets dissolves when each sheet is reduced to the terrace it was drawn on. The clerks were right; the island is stepped.",
    mundaneResolution:
      "Stepped-terrace floor-numbering conventions, verified against Block 65's standing fabric and the elevation benchmark. Most \"missing room\" claims on Hashima are numbering artefacts.",
    residual:
      "None for the numbering. The seawall survey's vertical behaviour at full-island scale is HA-04's subject — a different measurement, taken differently, and not retired by HA-01's paperwork resolution.",
    rejected: [
      "Rejected: clerk error or falsified sheets as the general account — both sheets are correct on their own terraces.",
      "Rejected: unrecorded floors/voids inferred from numbering gaps — the fabric accounts for the rooms the numbers describe.",
    ],
    unlockCondition: flag("case09.block65-elevations-inspected"),
  },
  {
    id: "HA-02",
    caseId: "case-09",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "hashima-shaft2-sub-seabed-seam-pressure",
    claim: "At Shaft 2 bunker, mine-depth telemetry against the surface seawall datum logs a slow, rhythmic dry pressure thud from deep below the datum — timed cleanly, with no surface wave beat and no barometric drop.",
    observedBy: "INVESTIGATOR",
    provenance: "Shaft 2 Bunker (HashimaShaft2BunkerGeometry) and sub-seabed seam chart; acoustic/pressure check beneath the sealed bulkhead",
    epistemicState: "UNKNOWN",
    tags: ["shaft-2", "bunker", "pressure-pulse", "seam-chart", "sub-seabed", "residual"],
    observation:
      "The sealed bulkhead keeps the lower workings shut; the instruments don't need it open. Against the seam chart's depth telemetry and the surface seawall datum, the pressure trace carries a slow rhythmic thud from below — dry, cleanly timed, recurring without a surface wave beat to parent it and without any barometric fall in the weather log. It is heard/felt in the lower concrete corridors as much as read on the trace: the Shaft 2 resonance, logged with the same restraint as Borovsko's hydrophone creak (BO-03) and Gedi's synchronized wells (GE-04).",
    interpretation:
      "HA-02 belongs to the investigation's family of small periodic pressure/water signatures in sealed industrial structures. Its mundane candidates (tidal loading through the seam, thermal cycling, residual mine-water migration) are each checked against the trace's timing and each fails on a specific point — the thud keeps its own time, indifferent to the sea state above the seawall.",
    mundaneResolution:
      "Tidal, barometric and thermal drivers sought against the logged trace and found insufficient: no correlation with wave beat or pressure fall survives the recording window.",
    residual:
      "A dry, rhythmic pressure pulse beneath a sealed bulkhead, timed to nothing on the surface. Entered as observed; cross-referenced (not equated) with BO-03 and GE-04 in FN-01.",
    rejected: [
      "Rejected: wave-slap transmission through the seawall — the pulse is dry-side and wave-beat-free.",
      "Rejected: instrument coupling to the structure's own vibration — the trace persists across sensor positions and mountings.",
    ],
    unlockCondition: flag("case09.shaft2-pressure-logged"),
  },
  {
    id: "HA-03",
    caseId: "case-09",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "hashima-1974-closure-hospital-ledger",
    claim: "The 1974 closure record and hospital inventory capture the abrupt April 1974 departure of the colliery community — ordinary household life left behind when the mine closed and the island emptied within months.",
    observedBy: "SOURCE",
    provenance: "Hospital and Block 65 residential records (HashimaHospitalGeometry); closure documentation, April 1974",
    epistemicState: "UNKNOWN",
    tags: ["1974", "closure", "hospital", "inventory", "departure"],
    observation:
      "The hospital ledger and closure inventory read the way abrupt endings read: equipment staged for a service that stopped, rooms inventoried at the moment of leaving, domestic traces — a child's calligraphy sheet taped by a Block 65 window, a tin wind-up toy with a chipped paint star — still in place decades on. Kenji: \"Five thousand people lived packed onto this rock, kids running stairs, coal dust everywhere, gone by seventy-four.\" The file records the departure as what it was: a company town closed by economics (undersea coal exhausted against oil), emptied in about four months.",
    interpretation:
      "HA-03 grounds Hashima's human datum: this vertical concrete city was a working community until 1974, and its abruptness is economic, documented and complete. The inventory's pathos is historical, not anomalous — which is precisely why the measurements in HA-02/HA-04, taken against this fully mundane backdrop, carry weight.",
    mundaneResolution:
      "Complete: undersea-coal exhaustion and the oil transition closed the mine in 1974; the island's evacuation followed within months, inventoried as it went.",
    residual:
      "None for the closure. HA-03's role is the same discipline as Borovsko's BO-02: a fully mundane human record that strips away melodrama so the unreconciled measurements (HA-02, HA-04) can be seen without it.",
    rejected: [
      "Rejected: a mysterious overnight abandonment — the closure was ordered, inventoried and executed over months in 1974.",
      "Rejected: treating left-behind domestic items as staged atmosphere — they are the documented residue of a rapid, ordinary company-town closure.",
    ],
    optionalArtifact: {
      title: "Child's calligraphy sheet & tin toy (Block 65 alcove)",
      body: "A faded 1973 child's calligraphy practice sheet taped beside a window frame, and a tin wind-up toy with a chipped paint star — ordinary family life in tight quarters above the sea. Recorded in place; Hashima's preservation rules (Kenji Takahashi) govern all handling: measure what stands, keep clear of rotten slabs, do not treat it like a theme park.",
    },
    unlockCondition: flag("case09.closure-ledger-inspected"),
  },
  {
    id: "HA-04",
    caseId: "case-09",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "hashima-dolphin-pier-seawall-traverse",
    claim: "The Dolphin Pier V2 → seawall → Block 65 traverse closes cleanly within each block, but carries a persistent vertical offset when tied across the full stepped survey.",
    observedBy: "INVESTIGATOR",
    provenance: "Exterior traverse: Dolphin Pier V2 → HashimaSeawall → Block 65 (within the agreed survey window; channel six)",
    epistemicState: "UNKNOWN",
    tags: ["traverse", "dolphin-pier", "seawall", "vertical-offset", "closure", "residual"],
    observation:
      "The island is surveyed in its working window, patrol craft respecting the same weather that makes the pier steps treacherous. Block by block, the loop closes: pier to seawall datum clean, seawall to Block 65 terraces clean — HA-01's numbering arithmetic doing its job. But tied across the full stepped survey from Dolphin Pier V2 to the Block 65 head, a vertical offset persists that no block's internal closure absorbs: the island's parts agree; the island as a whole does not quite add up vertically.",
    interpretation:
      "HA-04 is Hashima's version of the interior-excess pattern, expressed vertically and at island scale: locally true everywhere, globally offset — the same structural signature as Borovsko's +1.45 m (BO-04), with the paperwork (HA-01) already reduced and found honest. The stepping that explains the sheets (HA-01) is measured in doing so, and the offset outlives the explanation.",
    mundaneResolution:
      "Terrace numbering, benchmark reduction and per-block closure — all applied (HA-01). Structural settlement of individual blocks was checked against the seawall fabric and does not present.",
    residual:
      "A persistent vertical offset across the full stepped traverse, unabsorbed by any block. Entered for FN-01 beside BO-04's vertical instance; the survey window (patrol extraction limits) is recorded as the measurement's boundary condition, not its excuse.",
    rejected: [
      "Rejected: single-block settlement as a whole-island account — the offset lives between blocks, not inside them.",
      "Rejected: dismissing the traverse as weather-rushed — the window was used fully and the loop was re-run; per-block closures prove the instruments were behaving.",
    ],
    unlockCondition: flag("case09.pier-seawall-traverse-complete"),
  },
];

export const case09Evidence: Evidence[] = case09NarrativeEvidence;

/** id → unlock gate for every HA item. */
export const CASE09_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case09NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case09Hypotheses: Hypothesis[] = [
  {
    id: "H-HA-mundane",
    caseId: "case-09",
    label: "Stepped Floor-Numbering & Documented Closure (Mundane)",
    description: "Terrace numbering conventions resolve the sheet conflicts (HA-01) and the 1974 closure is a fully documented economic departure (HA-03).",
    status: "UNKNOWN",
    supportingEvidence: ["HA-01", "HA-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-HA-residual",
    caseId: "case-09",
    label: "Sub-Seabed Pulse & Whole-Island Vertical Offset (Residual)",
    description: "A dry rhythmic pressure pulse beneath Shaft 2 with no surface driver (HA-02), and a vertical offset across the full stepped traverse despite clean per-block closures (HA-04).",
    status: "UNKNOWN",
    supportingEvidence: ["HA-02", "HA-04"],
    contradictingEvidence: [],
  },
];
