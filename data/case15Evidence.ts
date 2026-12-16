/**
 * Case 15 — St Kilda (Outer Hebrides / North Atlantic, Scotland, 8.58° W).
 *
 * Canonical evidence packet SK-01–SK-05 under the three-layer discipline:
 * ~1,400 cleits and subsistence; the 29 August 1930 evacuation aboard
 * HMS Harebell; the modern missile-range layer kept separate; the 1929
 * factor's calm-sky corpusant notebook (inverting Case 01's storm corona);
 * and the cartographic typo origin of "St Kilda" — no real saint — tied to
 * the 1892 marginal benchmark. Each item carries an explicit unlock gate.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { allOf, flag, tool, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export type Case15NarrativeEvidence = NarrativeEvidence;

export const case15NarrativeEvidence: Case15NarrativeEvidence[] = [
  {
    id: "SK-01",
    caseId: "case-15",
    sourceType: "FIELD_OBSERVATION",
    sourceRef: "st-kilda-cleit-distribution-subsistence",
    claim: "~1,400 stone cleits across Village Bay and Gleann Mor form a working agricultural and fowling system — peat, wool, bird oil and turf stores built to keep a winter survival economy dry, not a scatter of random ruins.",
    observedBy: "INVESTIGATOR",
    provenance: "Village Bay slopes & Gleann Mor cleit fields, surveyed with Callum MacLeod (National Trust archaeologist/ranger)",
    epistemicState: "UNKNOWN",
    tags: ["cleits", "subsistence", "survey", "village-bay", "gleann-mor"],
    observation:
      "Stone cleits — small dry-stone stores with corbelled roofs — climb the slopes in their hundreds, clustered by grazing ground, fowling ledges and peat banks rather than by the present-day street. Their distribution follows the old working landscape: every cluster sits within carrying reach of what it stored. Callum MacLeod, 40s, salt-weathered oilskin: \"Every stone cleit on those slopes was built to keep peat, wool, bird oil, or turf dry so people could survive the winter.\"",
    interpretation:
      "Read as a system, the cleit fields are the island's subsistence infrastructure made visible — storage capacity mapped onto terrain. Their density is evidence of a working economy at full stretch, not of abandonment by preference.",
    mundaneResolution:
      "Cleit distribution is fully explained by 19th- and early-20th-century St Kildan subsistence practice: communal grazing, fulmar and gannet fowling, peat cutting and turf. No function beyond storage is required or attested.",
    residual:
      "Nothing in the cleit survey is anomalous; its evidentiary weight is baseline. It fixes what the unclosed measurements elsewhere in the case are being measured against — a real, worked, documented landscape.",
    rejected: [
      "Rejected: cleits as ritual or astronomical structures — their siting, doors and contents match storage use cluster by cluster.",
      "Rejected: a prehistoric origin for the field system — the standing fabric is predominantly post-medieval working construction.",
    ],
    unlockCondition: flag("case15.cleit-survey-complete"),
  },
  {
    id: "SK-02",
    caseId: "case-15",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "st-kilda-1930-evacuation-village-fabric",
    claim: "The 29 August 1930 evacuation aboard HMS Harebell is documented in the village fabric itself: the 1862 house row, church, school and manse records of a community that left because the island could no longer sustain it — neighbours, primarily, not ghosts.",
    observedBy: "SOURCE",
    provenance: "1862 House Row, Church, School and Manse records, Village Bay",
    epistemicState: "UNKNOWN",
    tags: ["1930", "evacuation", "hms-harebell", "village-street", "1862"],
    observation:
      "The street fabric survives as a complete planned village: the 1862 house row facing the bay, church, school and manse at its head. The evacuation record — last families embarked 29 August 1930 aboard HMS Harebell, the islanders' request carried out with their remaining livestock and effects — matches the fabric room by room: houses left clean, inventoried, and locked rather than fled. Callum: \"the people who left in nineteen-thirty weren't ghosts — they were neighbors who simply couldn't keep the island going anymore.\"",
    interpretation:
      "The village is a document of consent under necessity. The evacuation was requested, organised and recorded; the fabric's tidiness is the material signature of a decision, taken by some of the last 36 islanders, that the subsistence system mapped in SK-01 could no longer carry a winter.",
    mundaneResolution:
      "Complete: economic isolation, the decline of the tweed and oil trades, wartime and post-war attrition, and the impossibility of sustaining services on Hirta — the documented causes of the 1930 evacuation. No residue attaches to the departure itself.",
    residual:
      "None for the evacuation. SK-02's weight in the case file is human and historical: it establishes that everything else measured on this island happened to people who chose, documented and witnessed their leaving.",
    rejected: [
      "Rejected: a forced or mysterious emptying of the village in 1930 — the record is a requested evacuation, executed in daylight, with an inventory.",
      "Rejected: dating the village fabric's abandonment to a single night's flight — the houses were closed in order, over the final season.",
    ],
    optionalArtifact: {
      title: "School reader with pressed sea-pink",
      body: "A small, well-thumbed school reader, sea-pink pressed between two pages, margin pencilled: \"Last day of school — everyone signed their name twice so we wouldn't forget the sound of each other's voices.\" Left where it belonged. Recorded, not removed.",
    },
    unlockCondition: flag("case15.village-records-inspected"),
  },
  {
    id: "SK-03",
    caseId: "case-15",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "st-kilda-missile-range-quarry-audit",
    claim: "The modern missile-range and quarry layer on the headland road is a separable 20th-century military/industrial stratum — present, active and documented — that must be kept analytically distinct from the historic island.",
    observedBy: "INVESTIGATOR",
    provenance: "Headland road, range perimeter infrastructure and quarry faces",
    epistemicState: "UNKNOWN",
    tags: ["missile-range", "quarry", "modern-layer", "separation", "audit"],
    observation:
      "Range roads, compounds, cabling runs, instrumentation shelters and quarry benches overlie the older landscape without belonging to it: different materials, different documented dates, different custodians. Access rules for the active perimeter are posted and current; the investigator's survey keeps to permitted ground and logs the modern layer as its own stratum.",
    interpretation:
      "SK-03 is a separation exercise. Every modern structure is evidence about the range, and none of it is evidence about the historic island, the 1892 sheet, or the residuals in SK-04/SK-05. Keeping the layers apart is what allows the older measurements to be read cleanly.",
    mundaneResolution:
      "The South Uist rocket range (Benbecula) has used Hirta's headland since the 1950s for range-safety and tracking infrastructure; the quarry supplied road metal for both eras of use. Fully documented, fully mundane.",
    residual:
      "None attributable to the modern layer. Its audit function is negative: it retires a class of false correlations (new cable runs, range electronics, quarry faces) before they can contaminate SK-04 and SK-05.",
    rejected: [
      "Rejected: attributing calm-sky electrical phenomena noted in SK-04 to range emissions — the 1929 notebook predates the range by three decades.",
      "Rejected: dating historic fabric by proximity to modern road metal or quarry benches — the layers are separately documented and separately walked.",
    ],
    unlockCondition: flag("case15.range-audit-complete"),
  },
  {
    id: "SK-04",
    caseId: "case-15",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "st-kilda-1929-factor-calm-sky-corpusant",
    claim: "The 1929 factor's weather notebook logs a dead-calm, storm-free November night with pale violet corpusant resting on dry cleit lintels — St. Elmo's fire with zero storm charge in the air, the exact inversion of Case 01.",
    observedBy: "SOURCE",
    provenance: "Manse study meteorological log, November 1929 (factor's notebook)",
    epistemicState: "UNKNOWN",
    tags: ["1929", "corpusant", "calm-sky", "factor-notebook", "inversion-of-se02"],
    observation:
      "Entry, November 1929: glass high and steady, no wind, no rain in the day preceding; after dark a faint, cold blue-violet corona clings to dry cleit lintels and ironwork, silent, steady, and — the factor underlines it — present in air with no storm charge in it. The phenomenon was seen standing on the island in still, clear twilight, exactly where Case 01's storm corona would be impossible.",
    interpretation:
      "At St. Elmo, corpusant was storm physics on an ungrounded rod, and grounding the rod ended it (SE-02/SE-05). SK-04 records the same visible phenomenon under the conditions that forbid that explanation: calm, dry, charge-free air, 1929, decades before the missile range (SK-03). The two cases are deliberate mirrors — same glow, opposite weather.",
    mundaneResolution:
      "Partial, and honestly partial: corpusant requires an electric field; the notebook records none available. Mundane candidates contemporary to the entry (distant lightning, charged precipitation, frictional effects) are excluded by the factor's own meteorological record for that night — calm, glass steady, no weather in the preceding day.",
    residual:
      "A corona phenomenon with no recorded field to sustain it, entered by a competent meteorological observer in a kept notebook. It is the Atlantic counterweight to St. Elmo: there, the storm explained the fire and exposed the 6.0 s interval; here, there is no storm, and the fire is the whole entry.",
    rejected: [
      "Rejected: range-emission causation — the range did not exist in 1929 (SK-03).",
      "Rejected: dismissing the entry as a factor's fancy — the notebook is a kept meteorological log with barometric series; the corpusant entry sits inside checked weather, not beside it.",
      "Rejected: importing Case 01's ground-strap explanation — there is no storm charge here for a corroded strap to discharge; the mechanism that resolved SE-02 is disqualified by SK-04's own conditions.",
    ],
    unlockCondition: flag("case15.factor-notebook-read"),
  },
  {
    id: "SK-05",
    caseId: "case-15",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "st-kilda-cartographic-typo-1892-benchmark",
    claim: "The island's name is a cartographic typo — Dutch mapmakers misread Norse skildir/keldar as \"S. Kilda\" and Europe copied the saint into existence — and the 1892 Meridian hydrographic sheet's marginal benchmark carries an unclosed bearing residual (6.1° / 8.9 m equivalent) matching Callaghan's 1994 St. Elmo traverse across opposite oceans.",
    observedBy: "SOURCE",
    provenance: "Schoolhouse / cliff-station benchmark and the 1892 Meridian Trust hydrographic sheet (marginalia)",
    epistemicState: "UNKNOWN",
    tags: ["cartographic-typo", "1892", "benchmark", "meridian", "bookend", "callaghan-match"],
    observation:
      "No Saint Kilda ever existed: 16th-century mapmakers, Dutch chiefly, misread the Norse name (skildir/keldar — shields/kelps, on the usual readings) as an abbreviated saint's name, and the error hardened into the island's name on every chart thereafter. Callum MacLeod at the pier: \"There never was a Saint Kilda… Funny how a typo becomes a name.\" Beside the schoolhouse/cliff benchmark, the 1892 Meridian sheet's margin carries a hydrographer's unclosed bearing — entered, unsmoothed, in the practice of AR-04's ledger — with a residual of 6.1° / 8.9 m equivalent. It is Callaghan's 1994 St. Elmo figure (SE-03/SE-05), and Hale's 248° problem (SE-01/SE-06), on the opposite side of the Atlantic, a century earlier.",
    interpretation:
      "SK-05 is the bookend the whole investigation has been walking toward. St. Elmo is a real saint's name attached to a real storm phenomenon that physics resolves; St Kilda is a nonexistent saint attached to a calm-sky phenomenon that physics, so far, does not. And beneath both names, the same 6.1° / 8.9 m marginal residual, inked in 1892 by a Meridian hydrographer who — like Hale, like Callaghan — wrote it as walked and left the gap in the record.",
    mundaneResolution:
      "The name: a copying error, fully mundane and fully documented in the toponymic record. The benchmark: a competent 1892 hydrographic observation entered with its closure failure attached, per the Meridian practice of AR-04. Both halves are ordinary archival facts.",
    residual:
      "The numerical agreement itself. 6.1°/8.9 m at St. Elmo (1942–1994–present, three surveys) and on the 1892 St Kilda sheet are the same residual across two oceans and two centuries of instruments. SK-05 records the agreement; FN-01 is where it may — and may not — be claimed.",
    rejected: [
      "Rejected: a Saint Kilda of record — no hagiography, calendar entry or pre-cartographic attestation exists; the saint is a misreading with good engraving.",
      "Rejected: that the 1892 marginal residual is a scribal echo of the St. Elmo figure — the sheet predates Hale's first bearing by decades and was inked on the other side of the Atlantic (see AR-03/AR-04 on the practice that produced it).",
      "Rejected: asserting a mechanism from the agreement — the wall-map edge st-elmo↔st-kilda is entered Tentative, and stays tentative until the Final Comparative Traverse (FN-01).",
    ],
    backtrackNotes: [
      {
        label: "St. Elmo traverse validation",
        body: "The 1892 Meridian hydrographic sheet's marginal benchmark carries an unclosed bearing residual (6.1° / 8.9 m equivalent) matching Callaghan's 1994 St. Elmo traverse across opposite oceans. SK-05 records this agreement; FN-01 is where it may be claimed per the bookmark residue protocol.",
        unlockCondition: tool("timing-calibrator"),
      },
    ],
    unlockCondition: flag("case15.marginal-benchmark-inspected"),
  },
];

export const case15Evidence: Evidence[] = case15NarrativeEvidence;

/** id → unlock gate for every SK item. */
export const CASE15_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case15NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case15Hypotheses: Hypothesis[] = [
  {
    id: "hyp-st-kilda-subsistence",
    caseId: "case-15",
    label: "Cleit-Field Subsistence System & Documented Evacuation",
    description: "The ~1,400 cleits map a working storage economy (SK-01); the 1930 evacuation aboard HMS Harebell was requested, inventoried and executed (SK-02). The historic layer is fully mundane and fully documented.",
    status: "UNKNOWN",
    supportingEvidence: ["SK-01", "SK-02"],
    contradictingEvidence: [],
  },
  {
    id: "hyp-st-kilda-calm-corpusant",
    caseId: "case-15",
    label: "Calm-Sky Corpusant (Residual)",
    description: "The 1929 factor's notebook records corpusant in charge-free, storm-free air — inverting Case 01, where grounding resolved the storm corona (SE-02). No mundane account in the file covers SK-04's conditions.",
    status: "UNKNOWN",
    supportingEvidence: ["SK-04"],
    contradictingEvidence: ["SK-03"],
  },
  {
    id: "hyp-st-kilda-typo-benchmark",
    caseId: "case-15",
    label: "Cartographic Typo & the 1892 Marginal Benchmark (Residual)",
    description: "\"St Kilda\" originates in a 16th-century mapmakers' misreading; no such saint existed. The 1892 Meridian sheet's unclosed marginal bearing (6.1° / 8.9 m equivalent) matches Callaghan's 1994 St. Elmo traverse — recorded, not yet explained (FN-01).",
    status: "UNKNOWN",
    supportingEvidence: ["SK-05", "SE-03", "SE-05"],
    contradictingEvidence: [],
  },
];
