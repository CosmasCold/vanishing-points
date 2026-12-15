import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export type EvidenceConfidence = "HIGH" | "MODERATE" | "LOW";

export interface Case07EvidencePlacement {
  id: string;
  evidenceId: string;
  code: "GE-01" | "GE-02" | "GE-03" | "GE-04";
  title: string;
  locationName: string;
  position: readonly [number, number];
  source: string;
  confidence: EvidenceConfidence;
  observation: string;
  interpretation: string;
  waterSystemLinks: readonly string[];
  revealsSurveyIds: readonly string[];
}

export const case07NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "GE-01",
    caseId: "case-07",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "gedi-great-mosque-ne-well-conduit",
    claim: "The Great Mosque NE well and its deepened stone conduit show medieval builders chasing a dropping freshwater lens — conduits, troughs and sumps remain legible as hydrological documents across the town.",
    observedBy: "INVESTIGATOR",
    provenance: "Great Mosque NE well & conduit (gedi-water-great-mosque-well), with Joseph Kazungu, NMK site warden; UNESCO 200793 sheets p2, p6, p7 (Confidence: HIGH)",
    epistemicState: "UNKNOWN",
    tags: ["well", "conduit", "freshwater-lens", "deepened", "confidence-high"],
    observation:
      "A deep stone-lined coral-rag well feeds a raised surface lime-plaster conduit and ablution trough beside the Great Mosque — and the well has been deepened: a later, narrower shaft continues below the original waterline masonry. Joseph Kazungu at the North Gate: wells have been going down for centuries; take the reading again in a different season before you conclude anything. Similar wells, sumps and soak pits recur at the Mosque of the Long Conduit, the Palace and the houses.",
    interpretation:
      "Gedi's builders documented their own water table in stone: each deepening is a dated response to a falling freshwater lens. The conduit system is a surface distribution network fed by distributed wells — a working hydraulic town, not a ruin with holes in it.",
    mundaneResolution:
      "Centuries of falling freshwater table and coastal salinity intrusion explain both the deepened shafts and the conduit layout. The well series is the physical archive of a dropping lens, read directly in masonry.",
    residual:
      "The deepened conduit's phase behaviour is measured in GE-04; GE-01 itself leaves no residual — it is the case's well-documented baseline, deliberately so.",
    rejected: [
      "Rejected: hidden underground aqueducts or sewers as the town's water system — the visible system is wells, surface conduits and troughs.",
      "Rejected: reading the deepening as a single crisis event — the shaft phases are incremental, generational work.",
    ],
    unlockCondition: flag("case07.great-mosque-well-inspected"),
  },
  {
    id: "GE-02",
    caseId: "case-07",
    sourceType: "FIELD_OBSERVATION",
    sourceRef: "gedi-palace-twin-wells-courtyard-plumbing",
    claim: "The Palace twin wells and the named courtyard houses' private wells, drop-toilet wash chambers and indoor plumbing test the inside-wall/outside-wall segmentation against domestic fittings — the town's water infrastructure crosses the formal social lines.",
    observedBy: "INVESTIGATOR",
    provenance: "Palace complex and West Courtyard Houses (gedi-palace, gedi-water-palace-wells, GediP4Fabric); UNESCO 200793 sheets p6–p7 (Confidence: MODERATE)",
    epistemicState: "UNKNOWN",
    tags: ["palace", "twin-wells", "courtyard-houses", "plumbing", "segmentation", "confidence-moderate"],
    observation:
      "Monumental Palace courts and sunken reception suites sit adjacent to compact named courtyard houses — Venetian Bead, Chinese Cash, Iron Lamp, Ivory Box, Scissors, Porcelaine Bowl — each enclosing private courtyards with its own wells and drop-toilet wash chambers, all within the inner wall circuit and linked by ~4–6 m public streets. The water fittings are domestic and functional at every social level: private wells are not a palace monopoly, and the trough-and-sump grammar repeats from mosque to merchant house.",
    interpretation:
      "Settlement space was segmented by walled thresholds and courtyard scale, yet hydraulic practice was shared across the segments. The inside/outside-wall social model survives as urban form; as a water story, the town was integrated — every quarter drew, stored and washed by the same distributed means (GE-01's system).",
    mundaneResolution:
      "Domestic plumbing distribution follows wealth and household size in an ordinary pre-modern town: palace-scale twin wells for the monumental complex, household wells for courtyard houses. Segmentation explains form; hydrology explains fittings; neither requires a hidden system.",
    residual:
      "None attributable to GE-02's fabric. Its evidential role is to fix the town's water baseline against which GE-04's phase anomaly is measured — the wells behave as expected everywhere except in the between-walls logger's phase.",
    rejected: [
      "Rejected: a strict hydraulic apartheid between palace and town — houses have their own wells and wash chambers.",
      "Rejected: inferring the segmentation model from wall lines alone — the fittings, not the walls, carry the water story.",
    ],
    unlockCondition: flag("case07.palace-wells-surveyed"),
  },
  {
    id: "GE-03",
    caseId: "case-07",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "gedi-first-great-mosque-gate-survey",
    claim: "Comparing the 2024 NMK/Zamani laser-scan plans against early excavation sketches for the First Great Mosque (Feature 22) and the gates resolves most wall-placement discrepancies into root heave and early clearing limits.",
    observedBy: "INVESTIGATOR",
    provenance: "First Great Mosque salient margin and North/East/South gates (GediP5FirstGreatMosque); UNESCO 200793 sheet p2 Feature 22 vs sheets p6–p7 (Confidence: HIGH)",
    epistemicState: "UNKNOWN",
    tags: ["first-great-mosque", "gates", "laser-scan", "root-heave", "plan-comparison", "confidence-high"],
    observation:
      "On the whole-town sheet the inner wall's NE corner meets the outer bastion as an unbroken line and outer-band structures sit at approximate Class B positions; on the ground, eroded breaches and surviving coral-rag courses diverge — and under the forest margin, baobab roots have heaved courses out of line by exactly the discrepancies the early sketches record. The 2024 laser scan confirms the standing fabric; the early sketches confirm what the roots have since moved. Two honest surveys, one forest between them.",
    interpretation:
      "GE-03 is Gedi's cartographic control: where plan and ground disagree, the disagreement has a named, visible, physical agent (root heave, erosion, schematic Class B plotting). A case whose plan discrepancies all resolve this cleanly earns the right to have its one unresolvable measurement (GE-04) taken seriously.",
    mundaneResolution:
      "Root heave, coastal erosion and early clearing limits account for the wall-placement discrepancies between laser scan, excavation sketches and standing masonry.",
    residual:
      "None for the plan geometry. The residual budget of Case 07 is spent entirely in GE-04's logger traces — water behaviour, not wall positions.",
    rejected: [
      "Rejected: misattributed or shifted wall circuits as a standing mystery — heave and erosion, measured in place, retire them.",
      "Rejected: using GE-03's clean resolutions to pre-dismiss GE-04 — each measurement is judged on its own controls, which is the case's whole discipline.",
    ],
    unlockCondition: flag("case07.first-mosque-gate-survey-complete"),
  },
  {
    id: "GE-04",
    caseId: "case-07",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "gedi-between-walls-well-tidal-oscillation",
    claim: "The hydrostatic logger in three isolated wells (Palace, Long Conduit, Between-Walls) records a synchronized 4 cm oscillation running out of phase with the Indian Ocean tide by an exact constant lag no coastal aquifer model produces.",
    observedBy: "INVESTIGATOR",
    provenance: "Between-Walls deepened well + Palace wells + Long Conduit well, hydrostatic/barometric depth logger calibrated with Joseph Kazungu",
    epistemicState: "UNKNOWN",
    tags: ["hydrostatic", "logger", "4cm", "phase-lag", "between-walls", "tidal", "residual"],
    observation:
      "Three wells, hydraulically isolated from one another, logged together: the Palace wells, the Long Conduit well, and the deepened Between-Walls well. Each trace carries the same small signature — a 4 cm oscillation, synchronized across all three wells to the minute, and offset from the Indian Ocean tide curve by an exact constant lag. The forest falls silent for fifteen seconds at dusk over the Between-Walls well (cicadas, birds, wind in the baobabs cutting dead) while the logger drops; the oscillation does not pause for the silence. Barometric pressure, rainfall and seasonal lens models were logged alongside; none reproduces a constant phase lag shared by isolated wells.",
    interpretation:
      "Synchrony across isolated wells rules out local aquifer behaviour as the carrier: whatever sets the 4 cm rhythm acts on all three shafts together, and its constant lag behind the ocean tide is a phase relationship, not a level relationship — the signature of a driven response with a fixed delay, in water that has no business responding in unison at all.",
    mundaneResolution:
      "Tested and insufficient: falling lens and salinity explain the wells' long-term deepening (GE-01) and the town's abandonment pressures; barometric loading and earth-tide effects were modelled against the traces and do not produce a shared constant lag of this form.",
    residual:
      "A synchronized 4 cm oscillation, out of phase with the tide by an exact constant, in three isolated wells — Case 07's irreducible residual, and methodologically the twin of Borovsko's sub-seabed pulse family (BO-03's hydrophone) and Hashima's Shaft 2 thud (HA-02): small periodic water/pressure signatures that refuse their local explanations.",
    rejected: [
      "Rejected: single-well instrument artefact — three instruments, three wells, one signature.",
      "Rejected: direct tidal forcing through a connected aquifer — the wells are isolated; a shared lag in isolated shafts is the anomaly, not its explanation.",
      "Rejected: seasonal re-reading as a dismissal — Kazungu's own discipline (re-read in a different season) was applied; the lag persists across the logging window.",
    ],
    optionalArtifact: {
      title: "Bao board in the Venetian Bead courtyard threshold",
      body: "Two neat rows of shallow cups carved into a shaded coral-stone threshold step — a centuries-old bao (mancala) board worn glossy by generations of thumbs. Happy, ordinary, untouched: recorded where it sits.",
    },
    unlockCondition: flag("case07.between-walls-logger-complete"),
  },
];

export const case07Evidence: Evidence[] = case07NarrativeEvidence;

/** id → unlock gate for every GE item. */
export const CASE07_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case07NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const CASE07_EVIDENCE_PLACEMENTS: readonly Case07EvidencePlacement[] = [
  {
    id: "gedi-ev-ge01",
    evidenceId: "GE-01",
    code: "GE-01",
    title: "The Well Series",
    locationName: "Great Mosque NE Well & Conduit",
    position: [-16.5, 155],
    source: "UNESCO 200793 sheets p2, p6, p7; GEDI_RESEARCH.md",
    confidence: "HIGH",
    observation:
      "A stone-lined coral-rag well feeds a raised surface lime-plaster conduit and ablution trough beside the Great Mosque's eastern courtyard. Similar wells, sumps, and soak pits appear at the Mosque of the Long Conduit, the Palace, the House of the Chinese Cash, and the Mosque between Walls.",
    interpretation:
      "Gedi's civic, religious, and domestic quarters were organized around distributed surface water-drawing and ablution nodes connected by street circulation rather than hidden underground aqueducts or sewers.",
    waterSystemLinks: [
      "Great Mosque NE Well, Conduit & Trough",
      "Mosque of the Long Conduit Well & Twin Conduits",
      "Palace Wells & Sump",
      "House of the Chinese Cash Courtyard Well",
      "Mosque between Walls Deepened Well",
    ],
    revealsSurveyIds: [
      "gedi-great-mosque",
      "gedi-water-great-mosque-well",
      "gedi-water-long-conduit-well",
      "gedi-mosque-long-conduit",
    ],
  },
  {
    id: "gedi-ev-ge02",
    evidenceId: "GE-02",
    code: "GE-02",
    title: "Plan Versus Ground",
    locationName: "NE Wall Junction Threshold",
    position: [11.5, 76.5],
    source: "UNESCO 200793 sheet p2 vs. sheets p6–p7; SITE_PLAN_PROVENANCE.md",
    confidence: "HIGH",
    observation:
      "On the whole-town sheet (p2), the inner wall's NE corner meets the outer bastion return as an unbroken line, and outer-band structures are plotted at approximate Class B (±10–25 m) positions. On the ground, eroded breaches and surviving coral-rag courses diverge from the schematic trace.",
    interpretation:
      "Survey plans compress multi-phase building, collapse, and unexcavated margins into a single line drawing; mapped geometry must be checked against physical survival and walkable thresholds.",
    waterSystemLinks: [
      "NE Bastion Approach & Surface Drainage",
      "First Great Mosque Extramural Cistern & Well",
    ],
    revealsSurveyIds: [
      "gedi-barbican",
      "gedi-ne-inner-gate",
      "gedi-first-great-mosque",
      "gedi-tomb-dated",
    ],
  },
  {
    id: "gedi-ev-ge03",
    evidenceId: "GE-03",
    code: "GE-03",
    title: "Social Segmentation",
    locationName: "Palace & West Houses Street Threshold",
    position: [-96, 139.5],
    source: "UNESCO 200793 sheets p6–p7; GEDI_SPATIAL_PRODUCTION_PLAN.md",
    confidence: "MODERATE",
    observation:
      "South of the named courtyard houses, the Palace presents a monumental coral-rag archway, audience verandah, and stepped sunken court, while adjacent houses enclose private courtyards, wells, and indoor drop-toilet wash chambers within the inner wall circuit.",
    interpretation:
      "Settlement space was segmented by walled thresholds and courtyard scale, yet domestic, palatial, and religious enclosures remained linked by ~4–6 m public streets and shared access to water.",
    waterSystemLinks: [
      "Palace Twin Wells & Sump",
      "House of the Chinese Cash Well",
      "House of the Cistern",
      "Drop-Toilet & Soak-Pit Chambers",
    ],
    revealsSurveyIds: [
      "gedi-palace",
      "gedi-house-venetian-bead",
      "gedi-house-chinese-cash",
      "gedi-house-iron-lamp",
      "gedi-house-ivory-box",
      "gedi-house-scissors",
      "gedi-house-porcelaine",
      "gedi-water-palace-wells",
      "gedi-water-chinese-cash-well",
    ],
  },
  {
    id: "gedi-ev-ge04",
    evidenceId: "GE-04",
    code: "GE-04",
    title: "Forest Succession",
    locationName: "First Great Mosque Salient Margin",
    position: [118, 84],
    source: "GEDI_RESEARCH.md; UNESCO 200793 sheet p2 Feature 22",
    confidence: "MODERATE",
    observation:
      "Outside the outer wall's north-eastern salient, Arabuko-Sokoke coastal forest canopy and root-disturbed coral-rag rubble press directly against the First Great Mosque's south entrance and flanking cistern/well.",
    interpretation:
      "Secondary forest succession has reclaimed the outer settlement margins over centuries. Available physical evidence cannot isolate a single definitive cause for Gedi's abandonment; shifting regional trade, coastal water-table changes, and political pressures remain competing factors.",
    waterSystemLinks: [
      "First Great Mosque West Ablution Cistern",
      "First Great Mosque East Well",
    ],
    revealsSurveyIds: [
      "gedi-first-great-mosque",
      "gedi-water-fgm-well",
      "gedi-tomb-fluted-pillar",
    ],
  },
];

export const case07Hypotheses: Hypothesis[] = [
  {
    id: "H-701",
    caseId: "case-07",
    label: "Distributed Surface Water Organization",
    description:
      "Gedi functioned as a coral-rag urban settlement organized around distributed stone-lined wells, surface ablution conduits, troughs, and domestic sumps linked by street circulation rather than centralized subterranean hydraulics.",
    status: "PROVISIONAL",
    supportingEvidence: ["GE-01", "GE-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-702",
    caseId: "case-07",
    label: "Multi-Factor Abandonment & Margin Reclamation",
    description:
      "Gedi's gradual abandonment and subsequent Arabuko-Sokoke forest succession reflect intersecting environmental, hydrological, and regional factors rather than a single attested event.",
    status: "PROVISIONAL",
    supportingEvidence: ["GE-02", "GE-04"],
    contradictingEvidence: [],
  },
];
