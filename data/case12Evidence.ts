/**
 * Case 12 — Kamen-12 (Dinaric Alps, Southeastern Europe).
 *
 * KM-01–KM-04: the final aircraft movement register logging three sorties
 * after Gallery 2 was sealed; blast-door and demolition stratigraphy proving
 * the charges real (two sorties Cold War deception, one not); Gallery 3
 * telemetry cross-stripped against Canfranc's southern-corridor transit
 * record (CA-03) with jet soot over post-demolition dust; and the pre-timed
 * telemetry printout stamped four minutes before its seal was broken.
 * Returning from Kamen-12 opens Basement B Cage B.22 (AR-03).
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case12NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "KM-01",
    caseId: "case-12",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "kamen-final-aircraft-movement-register",
    claim: "The final aircraft movement register and decommissioning order log three sorties dated after demolition charges sealed Gallery 2.",
    observedBy: "SOURCE",
    provenance: "Command facility log, restored auxiliary power (KamenInteriors / KamenVault); Nadia Osei by secure comms: stay quiet near the portals, call on reaching the surface",
    epistemicState: "UNKNOWN",
    tags: ["register", "sorties", "decommissioning", "gallery-2", "sealed"],
    observation:
      "The command log, pulled from the powered rack in a mountain that has officially been sealed and decommissioned for decades, ends with three aircraft movements dated after the demolition that sealed Gallery 2. The decommissioning order itself is complete, signed and properly filed — and then the movements continue past it, in the same hand, with the same call-sign discipline, across the closure. Nadia, before entry: “Kamen-12 is officially decommissioned and sealed… watch your air and footing in the deep galleries, and don't linger if the pressure drops. Call me the moment you're back on the surface.” The register is produced first, under her discipline, because everything after it depends on its dates being exactly what they read.",
    interpretation:
      "KM-01 presents a chronology problem in its purest documentary form: a properly closed facility whose own log keeps moving aircraft after closure. The register does not claim the sorties happened inside the mountain — it logs movements, and the investigator's job (KM-02) is to test the mountain against the paper, not the paper against the mountain.",
    mundaneResolution:
      "Reserved pending KM-02: deception logging is a documented Cold War practice and is the mundane hypothesis of first resort for post-closure movements in a sealed facility's paperwork.",
    residual:
      "Three dated movements where the facility's own order says none can originate; two will resolve (KM-02), one is carried into KM-03/KM-04.",
    rejected: [
      "Rejected: dismissing the register as fantasy paperwork without testing the galleries — KM-02 exists to test it.",
      "Rejected: treating the decommissioning order as proof the log is false — the order and the log are both genuine documents; their chronology is the finding.",
    ],
    unlockCondition: flag("case12.movement-register-pulled"),
  },
  {
    id: "KM-02",
    caseId: "case-12",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "kamen-blast-door-demolition-stratigraphy",
    claim: "Blast-door and demolition stratigraphy confirm the Gallery 2 charges were real — two of the three logged sorties resolve as Cold War deception entries, and the seal itself was never theatrical.",
    observedBy: "INVESTIGATOR",
    provenance: "Blast portals and cratered/sealed passages (KamenPortals / KamenGalleries), fabric and stratigraphy",
    epistemicState: "UNKNOWN",
    tags: ["demolition", "blast-doors", "stratigraphy", "deception-logs", "gallery-2"],
    observation:
      "Under torch discipline (surface sweeps walk the portal apron; light discipline is taken seriously), the sealing is walked layer by layer: charge boreholes, spall patterns, door seating, backfill stratigraphy — all of it real demolition, expensively and correctly done. Against that fabric, two of KM-01's three post-closure sorties fall exactly where deception logging predicts them: call-signs belonging to decoy traffic patterns, dates matching known disinformation exercises, no corresponding wear, fuel or maintenance trace in the mountain. The paper lied, twice, in the professionally usual way.",
    interpretation:
      "KM-02 pays the mundane account its due and defines its boundary: the sealing was real, and deception paperwork over a genuinely sealed mountain is a complete mundane story for two-thirds of KM-01. What the demolition stratigraphy cannot do is exonerate the third sortie — deception explains entries; it does not manufacture soot (KM-03) inside a sealed gallery.",
    mundaneResolution:
      "Charges real; two sorties Cold War deception/disinformation logs — resolved, with the fabric evidence to carry the resolution.",
    residual:
      "The third sortie: unsupported by the deception pattern, and anchored by KM-03's physical evidence deposited after the demolition dust settled. Carried forward unsmoothed.",
    rejected: [
      "Rejected: faked demolition (charges as theatre) — the stratigraphy is unambiguous and expensive.",
      "Rejected: extending the deception verdict to all three sorties by momentum — each log line is tested separately, and the third fails the deception pattern's own criteria.",
    ],
    unlockCondition: flag("case12.demolition-stratigraphy-walked"),
  },
  {
    id: "KM-03",
    caseId: "case-12",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "kamen-gallery3-telemetry-canfranc-cross-strip",
    claim: "Gallery 3's surviving transit strip matches Canfranc's 1943 southern-corridor registration (CA-03) — and jet-exhaust soot lies over the post-demolition dust inside the sealed gallery.",
    observedBy: "INVESTIGATOR",
    provenance: "Deep galleries / vault telemetry (KamenGalleries, KamenVault), cross-matched against Case 06 (CA-03/CA-04); pulled during the Gallery 3 blackout sequence",
    epistemicState: "UNKNOWN",
    tags: ["telemetry", "gallery-3", "canfranc", "cross-strip", "soot", "southern-corridor"],
    observation:
      "The blackout sequence is survived rather than solved: blast louvres slam, pressure pops, the torch dies on EMI while footsteps echo down a parallel gallery with no exit — crouch movement behind blast piers, torch discipline, patience, and out through the portal without tripping the sweeps. The telemetry strip recovered in that window is the case's cross-case document: its southern-corridor transit signature matches the registration pattern of Canfranc's CA-03/CA-04 complex — the same cadence family, filed at the opposite end of the mountain systems. And in Gallery 3 itself, the stratigraphy reverses KM-02's clean story at this one spot: jet-exhaust soot deposited over undisturbed post-demolition dust, inside a gallery the charges sealed. Soot needs an exhaust; exhaust needs an engine; the seal predates both deposits and neither record nor stratigraphy shows a breach.",
    interpretation:
      "KM-03 is the investigation's cross-strip: Kamen's third sortie stops being a paperwork line when a second facility's mechanical registration (Canfranc) shares its signature and a sealed gallery carries exhaust soot over demolition dust. Each element alone could be argued; together they form the file's strongest cross-case link — entered as correlation with physical deposits, not as a mechanism.",
    mundaneResolution:
      "Deception (KM-02) covers the pattern, not the soot: no documented exercise puts exhaust deposition inside a charge-sealed gallery over settled demolition dust, and the Canfranc match is a registration signature, not a shared paper trail either office could have coordinated.",
    residual:
      "The third sortie, physically deposited. Cross-referenced to CA-03/CA-04 in FN-01; the blackout's footsteps and pressure pulse are logged as experienced and left unattributed, per file discipline.",
    rejected: [
      "Rejected: soot from demolition itself — charge residue and jet exhaust are distinguishable deposits, and their order (soot over dust) is the wrong way round for a demolition source.",
      "Rejected: coincidental signature match — cadence, structure and corridor logic align across two independent mechanical registrations (CA-03, KM-03).",
    ],
    unlockCondition: flag("case12.gallery3-telemetry-pulled"),
  },
  {
    id: "KM-04",
    caseId: "case-12",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "kamen-pre-timed-telemetry-printout",
    claim: "The legacy telemetry printer's strip is stamped four minutes earlier than the moment its seal was broken — deliberately ambiguous between a drifted battery-backed clock and an observer-linked timestamp.",
    observedBy: "INVESTIGATOR",
    provenance: "Command rack legacy printer (KamenVault), seal broken by the investigator on camera-logged entry",
    epistemicState: "UNKNOWN",
    tags: ["printout", "timestamp", "minus-four-minutes", "rtc", "residual"],
    observation:
      "The seal-break time is disciplined and witnessed by the investigator's own log: entry, rack opened, printer fed. The strip that emerges carries a barometric/time stamp four minutes earlier than that moment. The rack's real-time clock is battery-backed and old; drift is a live mundane candidate, and the file says so in the same breath as the anomaly: a clock four minutes slow after decades is unremarkable — and a printer that anticipates its operator's seal-break by four minutes is, at minimum, a coincidence the decommissioning paperwork never anticipated. Both readings are entered; the strip is retained as physical evidence either way.",
    interpretation:
      "KM-04 is framed by its own ambiguity, which is the finding: the investigation's instrumentation (Canfranc's calibrator discipline, CA-02) is good enough to bound ordinary clock behaviour, and within those bounds a −4 minute stamp at the moment of a witnessed seal-break remains odd without being provable. The file records the tension instead of resolving it — between a dead battery-backed RTC and something observer-linked, deliberately, in ink.",
    mundaneResolution:
      "Battery-backed RTC drift over decades of decommissioned storage: plausible, quantified as far as the rack's service history allows, and recorded as the leading mundane candidate — leading, not proven.",
    residual:
      "A pre-timed printout: −4 minutes against a witnessed, logged seal-break, in the vault where KM-03's soot already sits unexplained. The two Kamen residuals are filed together and neither is spent to pay for the other.",
    rejected: [
      "Rejected: operator clock error — the seal-break was logged against two independent references at entry.",
      "Rejected: asserting observer-linkage as established — KM-04's own framing is deliberate ambiguity; the strip is evidence for a question, not an answer.",
    ],
    optionalArtifact: {
      title: "Duty officer's chess problem (1984 locker)",
      body: "A dog-eared chess problem clipped from a 1984 newspaper in the duty officer's locker, a half-finished pencil solution, and a note: “Mate in three — if you ever get bored on night watch, 1984.” The locker is left as found; the solution, like the mountain, is someone else's unsolved work.",
    },
    unlockCondition: flag("case12.pre-timed-strip-retained"),
  },
];

export const case12Evidence: Evidence[] = case12NarrativeEvidence;

/** id → unlock gate for every KM item. */
export const CASE12_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case12NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case12Hypotheses: Hypothesis[] = [
  {
    id: "H-KM-mundane",
    caseId: "case-12",
    label: "Real Demolition & Deception Logging (Mundane, Partial)",
    description: "Gallery 2's charges were real and two post-closure sorties are Cold War deception entries (KM-01, KM-02).",
    status: "UNKNOWN",
    supportingEvidence: ["KM-01", "KM-02"],
    contradictingEvidence: [],
  },
  {
    id: "H-KM-residual",
    caseId: "case-12",
    label: "Third Sortie, Sealed-Gallery Soot & Pre-Timed Strip (Residual)",
    description: "The third sortie matches Canfranc's transit signature with jet soot over demolition dust in a sealed gallery (KM-03); the telemetry strip predates its seal-break by four minutes (KM-04).",
    status: "UNKNOWN",
    supportingEvidence: ["KM-03", "KM-04"],
    contradictingEvidence: ["KM-02"],
  },
];
