/**
 * Case 11 — Villa Epecuén (Laguna Epecuén, Buenos Aires, Argentina).
 *
 * VE-01–VE-04: the 1977–1985 dyke and lake-level series (the 10 November 1985
 * breach); the pre-1985 street plan against the re-exposed grid; salt-crust
 * stratigraphy as a physical immersion record; and the 1986 collapse
 * photograph versus the intact, continuously salt-crusted vault — the one
 * item in the case that refuses the otherwise complete hydrological account.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case11NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "VE-01",
    caseId: "case-11",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "epecuen-dyke-lake-level-series-1977-1985",
    claim: "The 1977–1985 dyke and lake-level series establishes the full mundane history of the rising hypersaline lagoon and the 10 November 1985 dyke breach that drowned the town.",
    observedBy: "SOURCE",
    provenance: "Breached dyke line and hydrological records (VillaEpecuenLake), with Elena Morales, former resident and local archivist",
    epistemicState: "UNKNOWN",
    tags: ["dyke", "lake-level", "1977-1985", "breach", "1985-11-10", "hydrology"],
    observation:
      "Elena Morales, 60s, steady and candid, at the breached dyke: “When the water came up in eighty-five, people thought it would go down in a year or two. Twenty years it stayed over the roofs.” The series shows the lag — hypersaline, endorheic, fed by rains the town's dyke was never sized for — rising year on year from 1977 until the night of 10 November 1985, when the dyke breached and Laguna Epecuén took the town. “Check the dike elevations and the rainfall records — it's all right there.” It is: every gauge, every overtopping, every deferred raising of the dyke, in order.",
    interpretation:
      "VE-01 is a complete mundane disaster history: a rising terminal lake, an undersized defence, a breached dyke, twenty years underwater, then — when the regional drought came — the slow return of unveiled streets. Nothing in the case's eerie white landscape requires anything beyond this series plus time and salt.",
    mundaneResolution:
      "Complete: hydrological series, dyke elevations and rainfall records account for the inundation, its duration and the re-exposure. The town's drowning and return are documented natural history.",
    residual:
      "None for the flood. VE-01's discipline is to grant the hydrological account its full, uncontested victory everywhere it applies — so that VE-04, where it does not apply, can be seen plainly.",
    rejected: [
      "Rejected: any supernatural framing of the inundation itself — the gauges convict the rainfall and the dyke, in that order.",
      "Rejected: treating the re-exposed town as a preserved moment — twenty years of hypersaline immersion rewrote every surface (VE-03).",
    ],
    unlockCondition: flag("case11.dyke-series-inspected"),
  },
  {
    id: "VE-02",
    caseId: "case-11",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "epecuen-street-plan-reexposed-grid",
    claim: "The pre-1985 street plan aligns against the re-exposed grid once flood shift and collapse are accounted for — the town that came back is the town that went under, displaced only where water and weight moved it.",
    observedBy: "INVESTIGATOR",
    provenance: "Town centre and railway alignments (VillaEpecuenStreamedStructures / VillaEpecuenStreamedTerrain) vs pre-1985 survey",
    epistemicState: "UNKNOWN",
    tags: ["street-plan", "grid", "re-exposed", "alignment", "pre-1985"],
    observation:
      "Salt-crusted streets re-emerge under the surveyor's tape in the plan's own geometry: corner to corner, the grid matches its pre-1985 survey wherever foundations survived immersion, and diverges exactly where collapse, scour or later clearing moved the evidence — each divergence with a physical cause visible in place. Skeletal white trees, peeling facades, tilted rails: every eerie sight in the re-exposed town arrives with its hydrological explanation attached (VE-01), and the plan comparison confirms the attachment holds at survey precision.",
    interpretation:
      "VE-02 retires the \"shifted town\" reading of Epecuén: the re-exposed grid is the pre-1985 plan, mineralised by twenty years underwater. Where the two disagree, the disagreement is local, physical and accounted — a control result that certifies the investigator's survey methods before VE-04 tests them.",
    mundaneResolution:
      "Flood shift, foundation collapse and post-recession clearing account for every plan-versus-grid divergence the traverse measures.",
    residual:
      "None at plan scale. VE-02 is the case's clean control: if the town had \"come back wrong,\" this is where it would show. It shows correct — which is what makes VE-04's single-structure contradiction worth isolating rather than celebrating.",
    rejected: [
      "Rejected: a displaced or duplicated street grid — alignments close on the pre-1985 survey within collapse tolerances.",
      "Rejected: haunting-by-whitewash readings of the salt crust — VE-03 measures the crust as immersion record, not omen.",
    ],
    unlockCondition: flag("case11.street-grid-compared"),
  },
  {
    id: "VE-03",
    caseId: "case-11",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "epecuen-salt-stratigraphy-corrosion",
    claim: "Salt-crust thickness and corrosion state measure immersion time structure by structure — a physical stratigraphy of the flood years written on every wall, sampled without damage.",
    observedBy: "INVESTIGATOR",
    provenance: "Lakeshore ruins: salt-crust stratigraphy & corrosion checks (VillaEpecuenStreamedStructures)",
    epistemicState: "UNKNOWN",
    tags: ["salt-crust", "stratigraphy", "corrosion", "immersion", "sampling"],
    observation:
      "The town wears its twenty years as layered mineral: crust thickness varies with elevation and exposure exactly as the VE-01 level series predicts; corrosion states on metalwork order themselves by immersion depth and duration; wicked salt lines mark the years the water stood highest. Elena, dry as the crust: “Just don't tell me the salt is haunted.” It isn't: it is a tide gauge made of the town itself, readable in millimetres, structure by structure — the most complete physical record in the case of how long each wall was under, and how the water behaved while it was there.",
    interpretation:
      "VE-03 converts Epecuén's eeriness into instrumentation: the salt is a stratigraphic clock, and it agrees with the paper hydrograph (VE-01) wherever both survive. That agreement is the case's evidentiary spine — and the reason VE-04's vault, whose crust should record a collapse and reconstruction but instead records unbroken immersion, cannot be waved away.",
    mundaneResolution:
      "Complete for the town at large: crust thickness and corrosion follow the logged levels (VE-01) and exposure geometry. The salt is haunted only by chemistry.",
    residual:
      "None town-wide. The stratigraphy's local exception is VE-04's intact vault — filed there, where its crust is continuous across a height the 1986 photograph shows collapsed.",
    rejected: [
      "Rejected: occult readings of the white town — the crust is measurable chemistry with a paper hydrograph to match.",
      "Rejected: sampling by destruction — stratigraphy is read at edges and existing fractures; the ruins are documented, not mined.",
    ],
    unlockCondition: flag("case11.salt-stratigraphy-measured"),
  },
  {
    id: "VE-04",
    caseId: "case-11",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "epecuen-1986-collapsed-vault-photograph",
    claim: "A documented 1986 post-flood photograph shows the lakeshore hotel corner collapsed; the standing structure is intact, with continuous, unbroken salt stratigraphy across the very height the photograph shows fallen — an irreducible documentary/physical contradiction.",
    observedBy: "INVESTIGATOR",
    provenance: "Lakeshore hotel vault (VE-04 structure) vs dated 1986 collapse photograph; stratigraphy per VE-03 method",
    epistemicState: "UNKNOWN",
    tags: ["photograph", "1986", "collapse", "vault", "contradiction", "residual"],
    observation:
      "The 1986 photograph is dated, sourced and unambiguous: the corner masonry down, the vault breached, flood debris in the breach. The structure today stands complete to its full height — and VE-03's method, applied here, reads the crust across the photographed breach line as one continuous, unbroken deposition: no rebuild seam, no younger mortar, no discontinuity in thickness or corrosion where the fall and any hypothetical reconstruction would have to break the record. Elena, quietly, at the corner: “I remember that corner. We used to sit on the steps in summer. If a photo shows it down in eighty-six and it's standing clean now… well, some things out here don't make sense even to me.” The file adopts her restraint as its conclusion form.",
    interpretation:
      "Two honest records conflict: a dated photograph of a collapse, and a standing structure whose salt stratigraphy denies both the collapse and any repair. The mundane candidates — misdated/misattributed photograph, undocumented reconstruction, a second similar corner — are each tested against the image's provenance, the archive's other 1986 plates, and the fabric (VE-03); none survives intact. What remains is Epecuén's single refusal to bend: the case's ultimate test of not jumping at shadows ends with exactly one shadow that does not move when examined.",
    mundaneResolution:
      "Sought exhaustively (photo provenance, rebuild records, twin-corner confusion, stratigraphic misreading) and not found: no reconstruction is documented, the photograph's chain of custody is sound, and the crust is continuous.",
    residual:
      "A documented collapse and an intact, continuously crusted vault occupying the same corner — entered as an irreducible documentary/physical contradiction, the photographic instance of the cross-case pattern (cf. FK-04's window).",
    rejected: [
      "Rejected: misdated photograph — the 1986 plate sits in a dated, sourced sequence with matching debris states.",
      "Rejected: undocumented faithful reconstruction — no work record, no seam, no younger crust; and salt does not deposit in twenty years over a rebuild to match its neighbours millimetre for millimetre (VE-03 rates).",
      "Rejected: dismissing VE-01–VE-03's mundane victories because VE-04 resists — the file keeps both columns, which is the case's whole lesson.",
    ],
    optionalArtifact: {
      title: "Promenade bench plaque & 1982 photograph",
      body: "On a submerged-then-returned promenade bench: a chipped enamel town plaque and a weathered 1982 family snapshot sealed inside a tarnished metal frame — smiling faces on a sunny afternoon before the water rose. Left in place. Elena's town is a homecoming, not a set piece.",
    },
    unlockCondition: flag("case11.vault-contradiction-recorded"),
  },
];

export const case11Evidence: Evidence[] = case11NarrativeEvidence;

/** id → unlock gate for every VE item. */
export const CASE11_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case11NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case11Hypotheses: Hypothesis[] = [
  {
    id: "H-VE-mundane",
    caseId: "case-11",
    label: "Complete Hydrological Account (Mundane)",
    description: "Dyke series, plan alignment and salt stratigraphy explain the inundation, return and white landscape of Epecuén (VE-01–VE-03).",
    status: "UNKNOWN",
    supportingEvidence: ["VE-01", "VE-02", "VE-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-VE-residual",
    caseId: "case-11",
    label: "1986 Collapse Photo vs Intact Vault (Residual)",
    description: "A dated photograph shows the corner collapsed; the standing vault's salt crust is continuous across the breach height with no rebuild seam (VE-04).",
    status: "UNKNOWN",
    supportingEvidence: ["VE-04"],
    contradictingEvidence: ["VE-03"],
  },
];
