/**
 * Case 10 — Goli Otok (Kvarner Gulf, Croatia).
 *
 * GO-01–GO-04, handled with complete historical sobriety. Goli Otok was a
 * political camp from 1949–1956 and a prison until 1988; men built its roads
 * and quarries under coercion. Nothing in this file treats prisoner suffering
 * as a puzzle prop, atmosphere device or jumpscare — there is no anomaly
 * hunt over the barracks. The work is provenance: phase surveys, stone
 * measurement, and contested records preserved side-by-side unsmoothed.
 * GO-04's 1953 sounding sheet bearing an 1879 pre-charter stamp is the case's
 * single archival thread toward Basement B.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case10NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "GO-01",
    caseId: "case-10",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "goli-otok-phase-survey-1949-1988",
    claim: "The phase survey separates the 1949–1956 camp fabric from the 1956–1988 penal-industrial structures — two distinct building histories on one karst island, kept distinct in the record.",
    observedBy: "INVESTIGATOR",
    provenance: "Compounds and terraces across GoliOtokStreamedStructures, with Dr. Luka Kovačić, regional archivist",
    epistemicState: "UNKNOWN",
    tags: ["phase-survey", "1949-1956", "1956-1988", "camp", "prison", "fabric"],
    observation:
      "Dr. Luka Kovačić at the harbour terraces, firm and understated: “Between forty-nine and fifty-six this was a political camp, and until eighty-eight a prison; men built these roads and quarries under coercion. Don't turn human misery into riddles. Read the stone and the records for what they actually are.” Read that way, the island falls into two legible phases — the earlier camp compounds and the later penal-industrial works — in walling, mortar, siting and finish. The survey's first discipline is to keep the phases apart: what belongs to 1949–1956 is not evidence about 1956–1988, and neither is evidence for anything beyond its own documented history.",
    interpretation:
      "GO-01 is a dating exercise with moral weight attached: conflating the phases would falsify both. The camp phase and the prison phase are separate historical facts built by coerced labour in separate decades under separate logics, and the fabric — read soberly, stone by stone — keeps them separate for anyone willing to look.",
    mundaneResolution:
      "Complete: two documented construction phases under two documented regimes account for the island's built fabric. The survey's product is a phase plan, not a mystery.",
    residual:
      "None in the fabric phasing. GO-01's residual function is negative — it retires phase-conflation, the error that turns this island into a single undifferentiated \"haunted\" site. The one thread that leaves the island is documentary (GO-04), and it is filed as such.",
    rejected: [
      "Rejected: treating the camp and prison phases as one atmospheric \"camp\" — historically false and ethically impermissible in this file.",
      "Rejected: seeking anomaly in the barracks fabric — the buildings are evidence of documented coercion; the survey records them as such and moves on.",
    ],
    unlockCondition: flag("case10.phase-survey-complete"),
  },
  {
    id: "GO-02",
    caseId: "case-10",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "goli-otok-road-quarry-bench-traverse",
    claim: "The ~12 km road and quarry-bench traverse measures standing stone works and documents where terrain collapse or later clearing altered older descriptions — administrative discrepancies stay administrative.",
    observedBy: "INVESTIGATOR",
    provenance: "Quarry benches, road segments and harbour works (GoliOtokStreamedTerrain), heat/wind exposure discipline observed",
    epistemicState: "UNKNOWN",
    tags: ["traverse", "road", "quarry", "benches", "12km", "collapse"],
    observation:
      "Twelve kilometres of road and bench on wind-scoured karst with no surface water — traversal measured against the stamina and water discipline the terrain demands. Luka again, on the mismatched output logs, before the investigator sets out: “Administrative ledgers routinely padded numbers or shifted dates to satisfy superiors. Compare the stone phases carefully, keep your sources separate, and don't invent a mystery where a bad bureaucratic report already explains it.” The traverse obeys: stone is measured where it stands; where collapse or later clearing has altered a bench since its description, the alteration is logged as alteration — with its date where the record gives one — and the ledgers are kept in their own column, padded numbers and all.",
    interpretation:
      "GO-02 demonstrates the case's method at full length: the physical traverse is long, dull in the best sense, and conclusive about what the stone says; the paper discrepancies that prompted the question resolve into documented administrative padding and date-shifting. The endurance of the work is itself part of the evidence — this landscape was worked by prisoners, and the survey does not aestheticise that fact.",
    mundaneResolution:
      "Quarry output figures were padded and dates shifted by administrations satisfying superiors (documented practice, attested by the archivist); bench discrepancies are collapse and later clearing. Stone and ledger, separately kept, agree once each is read in its own terms.",
    residual:
      "None claimed for the roads and benches. If a residual attaches anywhere in Case 10, it is archival (GO-04) — deliberately off-island in kind, on-island in paper only.",
    rejected: [
      "Rejected: inventing a mystery where a bad bureaucratic report already explains it (Luka's rule, adopted as file policy).",
      "Rejected: pacing the quarry terraces as atmosphere — the traverse is measurement under exposure discipline, not a haunted-site walk.",
    ],
    unlockCondition: flag("case10.road-quarry-traverse-complete"),
  },
  {
    id: "GO-03",
    caseId: "case-10",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "goli-otok-contested-records-provenance",
    claim: "Conflicting prisoner numbers, production figures and survivor accounts are preserved side-by-side with full provenance — contested records kept contested, never smoothed into one tidy narrative.",
    observedBy: "SOURCE",
    provenance: "Camp/prison records dossier reviewed with Dr. Luka Kovačić; survivor testimony provenance sheets",
    epistemicState: "UNKNOWN",
    tags: ["contested-records", "provenance", "survivor", "dossier", "unsmoothed"],
    observation:
      "The dossier is uncomfortable reading done carefully: production tallies that cannot all be true, prisoner counts that shift by source and year, survivor accounts that conflict on particulars while agreeing on the essential character of the place. Luka's instruction governs the file: keep your sources separate. Each figure is entered with its provenance — who counted, when, under what incentive — and contradictions are left standing in parallel columns rather than averaged into a single authoritative number the record does not possess.",
    interpretation:
      "GO-03 is the investigation's methodological conscience made documentary: the same discipline Callaghan showed the headland (leave the gap in ink) applied to human records under coercion, where smoothing is not merely an error but a second falsification. Helen Lind's and Nadia Osei's pushback in the Archive interlude — against turning incomplete records into proof — is this dossier's policy stated in advance.",
    mundaneResolution:
      "The conflicts are explained by their provenance: padded production reporting, shifting counting regimes between camp and prison administrations, and memory across decades. Each is mundane; together they forbid a single smoothed figure.",
    residual:
      "The dossier closes no historical question that the sources themselves leave open — and records that closure's impossibility as the finding. What the file refuses, on principle, is a tidier island than the evidence supports.",
    rejected: [
      "Rejected: averaging contested counts into a definitive total — provenance heterogeneity makes the average a fabrication.",
      "Rejected: privileging the administrative ledger over survivor testimony (or the reverse) as a blanket rule — each claim carries its provenance and is weighed as such.",
      "Rejected: using contested suffering records as anomaly evidence — the dossier's subject is the record, and the record's people are not props.",
    ],
    unlockCondition: flag("case10.contested-records-reviewed"),
  },
  {
    id: "GO-04",
    caseId: "case-10",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "goli-otok-kvarner-sounding-sheet-1953",
    claim: "A 1953 Kvarner coastal sounding sheet in the harbour survey carries an external surveyor's bearings under a pre-charter 1879 Meridian mark — the case's lone unexplained archival thread, pointing back toward Basement B.",
    observedBy: "SOURCE",
    provenance: "Harbour survey sector sounding sheet, 1953 (GoliOtokSeaWater chart archive), bearing an 1879 Meridian pre-charter stamp",
    epistemicState: "UNKNOWN",
    tags: ["sounding-sheet", "1953", "kvarner", "1879", "pre-charter", "meridian", "basement-b"],
    observation:
      "Among ordinary hydrographic paper sits an anomaly of attribution, not of content: a 1953 sounding sheet whose bearings are competent coastal work, executed for an external surveyor, and stamped with the Meridian circle's pre-charter 1879 mark — fifteen years before the Trust's 1894 charter (AR-03), on a sheet drawn fifty-nine years after it. Luka, frowning at the stamp: “If an outside surveyor left marks on the coast, check when the sheet was drawn — and who paid for it. Not everything old is secret, and not everything quiet is innocent.” The sheet was drawn in 1953; the payer is not named on it; the mark is the 1879 one. Nothing on the island's stone (GO-01/GO-02) corroborates or needs it.",
    interpretation:
      "GO-04 is filed as an archival thread, deliberately: a pre-charter stamp still in use in 1953 connects this harbour's paperwork to the same Meridian practice that inked the 1879 fragment in Cage B.22 (AR-03) and the St Kilda marginal benchmark (SK-05). The sheet's soundings are ordinary; its stamp is the evidence — somebody's survey office was still working to the old mark, on this coast, in the camp's own decade, and left the fact in a harbour drawer.",
    mundaneResolution:
      "Pre-charter stamps lingering in successor offices are cataloguing phenomena with mundane precedents: dies outlive the reorganisations that supersede them, and field parties use the stamp in the drawer. The sheet's hydrography needs no special account.",
    residual:
      "Who paid, and why the 1879 die was still in service in 1953 on the Kvarner — unanswered in the file, and entered as such. GO-04 is the thread the Archive pulls: it corroborates AR-03's pre-charter circle as an operating practice with a paper trail reaching 1953, without asserting anything about the island's stone.",
    rejected: [
      "Rejected: reading the stamp as evidence about the camp/prison — GO-04 concerns survey paperwork provenance, and is kept off the island's human history entirely.",
      "Rejected: discarding the sheet as a mere mis-stamp without record — it is transcribed, stamped-mark and all, because AR-03's fragment makes the mark a documented practice, not a curiosity.",
    ],
    optionalArtifact: {
      title: "Mason's plumb mark and thyme sprig (quarry shed wall)",
      body: "A faint, carefully carved stone-mason's plumb mark on the quarry shed wall, and a tiny wild thyme sprig pressed inside a folded scrap of engineering paper — quiet endurance on barren stone. Recorded in place; the shed is part of the working landscape the survey measured, and is left as found.",
    },
    unlockCondition: flag("case10.sounding-sheet-inspected"),
  },
];

export const case10Evidence: Evidence[] = case10NarrativeEvidence;

/** id → unlock gate for every GO item. */
export const CASE10_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case10NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case10Hypotheses: Hypothesis[] = [
  {
    id: "H-GO-mundane",
    caseId: "case-10",
    label: "Documented Phases & Padded Ledgers (Mundane)",
    description: "Camp (1949–1956) and prison (1956–1988) fabrics are separately documented (GO-01); road/quarry discrepancies are collapse, clearing and administrative padding (GO-02); contested figures retain their provenance (GO-03).",
    status: "UNKNOWN",
    supportingEvidence: ["GO-01", "GO-02", "GO-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-GO-thread",
    caseId: "case-10",
    label: "1879 Pre-Charter Stamp on a 1953 Sheet (Archival Thread)",
    description: "A Kvarner sounding sheet bears the Meridian circle's 1879 mark in 1953 — paper provenance linking the harbour archive to Basement B's pre-charter practice (GO-04, AR-03).",
    status: "UNKNOWN",
    supportingEvidence: ["GO-04"],
    contradictingEvidence: [],
  },
];
