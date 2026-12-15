/**
 * Case 13 — Veyrsk (The High Arctic).
 *
 * VY-01–VY-04: the final evacuation register claiming an orderly summer
 * shutdown; the frozen boiler and steam plant proving heavy winter load at
 * abandonment; the municipal/permafrost building check separating real
 * frost heave from fabricated administrative claims; and the deep mine seam's
 * 1879 pre-charter brass survey tags — stamped decades before the town
 * existed, bearing a non-closing datum offset matching Hashima and Borovsko.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case13NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "VY-01",
    caseId: "case-13",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "veyrsk-final-evacuation-register",
    claim: "The final evacuation register claims an orderly summer shutdown — boilers drained and winterised, town closed in season — one of the Arctic's neatest pieces of administrative fiction.",
    observedBy: "SOURCE",
    provenance: "Evacuation log, Cultural Palace / harbour sector (VeyrskCulturalPalace)",
    epistemicState: "UNKNOWN",
    tags: ["evacuation", "register", "summer-claim", "shutdown", "paperwork"],
    observation:
      "The register is everything a file is supposed to be: sequenced, signed, seasonally tidy — boilers drained, systems winterised in advance, population drawn down in summer order. Against it stands the harbour ice-pilot's arrival briefing by radio: \"The town went quiet years ago — official paper says a neat summer evacuation, but the boiler house tells a different story.\" VY-01's tidiness is itself evidence: real abandonments are rarely this well-punctuated, and this one was written to be believed at a distance, by an office that never saw the boiler house in January.",
    interpretation:
      "VY-01 is a fabricated-order document: its function was to close Veyrsk on paper in a way that required no further questions. The investigator's task is not to debunk it rhetorically but to test it physically — which VY-02 does, in frozen iron.",
    mundaneResolution:
      "The register's claim (orderly summer shutdown) is the mundane hypothesis — and it fails its physical test (VY-02). The paper itself is explained mundanely: a distant administration closing an Arctic file neatly, whether from ignorance or intent the paper does not say.",
    residual:
      "Why the register was written as it was — ignorance at distance, or a closure that needed to look seasonal for reasons the file never states — remains open, and is entered as open. The residual is motivational, not physical.",
    rejected: [
      "Rejected: accepting the register at face value against the plant evidence — documents are tested, especially tidy ones.",
      "Rejected: asserting forgery intent without evidence — negligent tidiness and deliberate fiction produce identical registers; the file distinguishes what it cannot prove.",
    ],
    unlockCondition: flag("case13.evacuation-register-inspected"),
  },
  {
    id: "VY-02",
    caseId: "case-13",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "veyrsk-frozen-boiler-steam-plant",
    claim: "Burst pipes, unburned coal beds and seized valves prove the heating plant was running under heavy winter load when Veyrsk was abandoned — contradicting the register's summer claim outright.",
    observedBy: "INVESTIGATOR",
    provenance: "Power & Heating District steam plant (VeyrskPowerAndHeating), katabatic-wind time limit observed",
    epistemicState: "UNKNOWN",
    tags: ["boiler", "steam-plant", "winter-load", "burst-pipes", "coal"],
    observation:
      "The boiler house keeps its own minutes: pipes burst in the pattern of water left standing in a hard freeze; coal beds unburned at the loading face, as if the shift simply stopped mid-task; valves seized mid-travel. A plant drained and winterised for a summer closing does not burst — draining is precisely the act that prevents it. What the iron records is a heating system at full winter load, staffed, fed and then — between one watch and the next — not. The four-hour katabatic window (harbour ice-pilot) governs how long the investigator can stand in the open to read it; the reading does not need longer than the pipes took to freeze.",
    interpretation:
      "VY-02 is the case's discriminating experiment, performed by the town on itself: the register (VY-01) says summer; the plant says mid-winter, at load, abruptly ended. Physical evidence of this kind — distributed, unintended, and mutually corroborating across bursts, beds and valves — is the strongest mundane-falsification instrument in the case file.",
    mundaneResolution:
      "The abandonment was abrupt and in deep winter, under load. The register's seasonal claim is false as a description of the plant's state; whether the falsity was bureaucratic negligence or intent is VY-01's open question.",
    residual:
      "The abruptness itself: a staffed Arctic heating plant does not stop mid-shift for mundane administrative reasons, and no order, incident report or evacuation sequence in the file accounts for a mid-winter stop under load. Entered unreconciled as the human/operational residual — the town's ending is documented in iron, its reason is not documented anywhere.",
    rejected: [
      "Rejected: summer shutdown with drained boilers — burst-with-standing-water pipes are the physical negation of draining.",
      "Rejected: gradual drawdown — unburned coal at the face and mid-travel seized valves describe interruption, not wind-down.",
    ],
    unlockCondition: flag("case13.steam-plant-inspected"),
  },
  {
    id: "VY-03",
    caseId: "case-13",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "veyrsk-municipal-permafrost-check",
    claim: "The municipal buildings and permafrost check separates genuine frost heave, snow load and structural decay from the register's fabricated claims — the town's fabric is honestly Arctic, honestly damaged, and honestly not what its paperwork says.",
    observedBy: "INVESTIGATOR",
    provenance: "Residential district, school and hospital, cultural palace (VeyrskSchoolAndHospital, VeyrskResidentialDistrict), frost-heave survey",
    epistemicState: "UNKNOWN",
    tags: ["permafrost", "heave", "municipal", "school", "hospital", "fabric"],
    observation:
      "Building by building, the damage sorts itself with textbook patience: heave axes aligned to the frost table, snow-load failures at the documented drift lines, foundation behaviour matching the permafrost survey the town's own engineers left behind. Nothing in the municipal fabric is anomalous — and that is the point. Veyrsk's buildings tell a consistent, ordinary Arctic story of heave, load and decay; only the register (VY-01) and the plant's abrupt stop (VY-02) refuse to join it. In the schoolroom, a frost-rimmed wooden pencil box with two sharpened stubs and a folded note: “Save the good stove coal for the first-grade room tomorrow — the little ones' hands get too stiff to hold chalk.” Tomorrow, in Veyrsk, is a promise the plant evidence shows was never kept.",
    interpretation:
      "VY-03 is the control survey: it proves the investigator can tell ordinary Arctic damage from anomaly at a glance, which is what licenses reporting VY-02's abruptness and VY-04's tags as findings rather than atmosphere. The pencil-box note is entered as the human measure of VY-02: the plant stopped under load because the people did, mid-sentence.",
    mundaneResolution:
      "Frost heave, snow load and decay explain the municipal fabric completely; the administrative claims that contradict it are VY-01's, already retired by VY-02.",
    residual:
      "None in the buildings. VY-03 deliberately spends the case's anomaly budget nowhere in the town above ground — preserving it for the drift below (VY-04) and the register's motive (VY-01).",
    rejected: [
      "Rejected: reading heave damage as abandonment violence or haste — axes and loads are permafrost-ordinary throughout.",
      "Rejected: the register's implied building condition — the fabric check supersedes it wherever they differ.",
    ],
    optionalArtifact: {
      title: "Pencil box note, first-grade room",
      body: "“Save the good stove coal for the first-grade room tomorrow — the little ones' hands get too stiff to hold chalk.” Two sharpened stubs in a frost-rimmed wooden pencil box. Recorded in place; the classroom is left as the cold left it.",
    },
    unlockCondition: flag("case13.municipal-heave-check-complete"),
  },
  {
    id: "VY-04",
    caseId: "case-13",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "veyrsk-deep-mine-1879-brass-tags",
    claim: "In an untouched deep drift, brass survey tags stamped with the Meridian Trust's 1879 pre-charter mark — decades before Veyrsk existed — bearing a non-closing datum offset matching Hashima (Case 09) and Borovsko (Case 03).",
    observedBy: "INVESTIGATOR",
    provenance: "Deep exploratory drift, VeyrskUndergroundMine (timber shoring, flashlight discipline, breath/cold limits observed)",
    epistemicState: "UNKNOWN",
    tags: ["mine", "1879", "brass-tags", "pre-charter", "datum-offset", "deep-drift"],
    observation:
      "The drift sequence is survived by discipline: tight icy timbering, coal-dust air, the flashlight flickering while something that sounds like slow heavy boots paces somewhere behind the investigator — falling dead silent the moment the torch is cut and the investigator holds still. The tags are where the 1960s workings end and an untouched older drift begins: brass, stamped 1879 with the pre-charter Meridian mark (the same die-family as AR-03's fragment and GO-04's sheet), fixed to survey stations in rock that predates the town, the mine plan and the register alike. Their stations carry a datum offset — non-closing, signed the same way — matching the families at Hashima and Borovsko. Nobody's paperwork sends a surveyor down this drift in 1879; the town it would serve did not exist for another half-century.",
    interpretation:
      "VY-04 is the deep-time instance of the pattern: before the town, before the charter, before the instruments of every modern case, brass tags in an Arctic drift already record a survey that does not close — in the same signed character as the modern residuals. The footsteps and flicker are logged as experienced (file discipline: experience is data about the investigator, tags are data about the world) and are not spent as explanation.",
    mundaneResolution:
      "Tested: unrecorded early workings account for old drifts generally, but not for pre-charter-stamped stations carrying a datum offset that matches two 20th-century cases' residual families while predating both by generations. The tags' dating is the mundane account's failure point, and it is recorded as such.",
    residual:
      "Survey marks predating their town, in a signed residual family shared across 1879–present cases. VY-04 is the strongest single support for AR-04's ledger claim — the practice, and its unclosed lines, precede the institution that later housed them.",
    rejected: [
      "Rejected: later salting or planting of the tags — patina, fixing and drift stratigraphy are continuous and predate any interested access.",
      "Rejected: explaining the pacing sounds as the tags' mechanism — the sounds are logged as an encounter during the descent; the tags are measured as stations. The file does not merge its columns.",
    ],
    unlockCondition: flag("case13.deep-drift-tags-recovered"),
  },
];

export const case13Evidence: Evidence[] = case13NarrativeEvidence;

/** id → unlock gate for every VY item. */
export const CASE13_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case13NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case13Hypotheses: Hypothesis[] = [
  {
    id: "H-VY-paper",
    caseId: "case-13",
    label: "Orderly Summer Shutdown (Register Claim — Falsified)",
    description: "The evacuation register claims a drained, winterised summer closing (VY-01); the steam plant proves abandonment under heavy winter load, abruptly (VY-02). Municipal damage is ordinary permafrost behaviour (VY-03).",
    status: "REJECTED",
    supportingEvidence: [],
    contradictingEvidence: ["VY-02", "VY-03"],
  },
  {
    id: "H-VY-residual",
    caseId: "case-13",
    label: "1879 Brass Tags with Non-Closing Datum (Residual)",
    description: "Pre-charter survey tags in an untouched drift predate the town and carry a datum offset matching Hashima and Borovsko residual families (VY-04).",
    status: "UNKNOWN",
    supportingEvidence: ["VY-04"],
    contradictingEvidence: [],
  },
];
