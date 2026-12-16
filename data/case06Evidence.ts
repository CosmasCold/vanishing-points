/**
 * Case 06 — Canfranc Station (Pyrenees, Spain).
 *
 * CA-01–CA-04: the 1943 dual-gauge freight manifest; the master-clock and
 * 1940 CET time-standard check; the unaltered paper-tape relay log recording
 * an identical 14-axle Track-4 passage at 23:41 on three January nights;
 * and the mechanical interlock proving Track 4 was pinned out of service —
 * leaving simultaneous portal logs with zero transit time across the Somport
 * tunnel as the irreducible residual. The signal-box timing calibrator
 * recovered here later strips false returns at Voron-2 (Case 14).
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { allOf, flag, tool, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case06NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "CA-01",
    caseId: "case-06",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "canfranc-1943-dual-gauge-manifest",
    claim: "The 1943 dual-gauge freight manifest's Iberian-gauge and standard-gauge transfer sheets log the same tungsten-ore wagons twice under conflicting dates.",
    observedBy: "SOURCE",
    provenance: "Grand Vestibule customs desk manifest (CanfrancStationInterior), read with Mateo Iglesias",
    epistemicState: "UNKNOWN",
    tags: ["manifest", "1943", "dual-gauge", "tungsten", "customs"],
    observation:
      "Two gauge bureaucracies, one consignment: Spanish transfer sheets on Iberian gauge and French sheets on standard gauge enter the same wagons on different dates, with the predictable double-counting of a border station in wartime. Mateo Iglesias (retired railway historian, wool flat cap, leather satchel): “People come here asking about Nazi gold and ghost trains. I tell them: check the customs stamps first.” And, on the Archive's mismatched Floor 2 timetable copy: “A timetable is an instruction. It isn't a diary of what happened.”",
    interpretation:
      "The manifest is a customs instrument, not a movement record: it logs what each administration needed to be true for its own gauge, dates included. Read that way, its contradictions are the expected signature of wartime dual-gauge transfer — including the tungsten traffic both sides had reasons to record carefully and date loosely.",
    mundaneResolution:
      "Wartime customs falsification and dual-gauge bookkeeping explain the manifest's double entries and date conflicts. Smuggling cover and gauge-transfer paperwork, not unrecorded trains, generate the paper trail.",
    residual:
      "The manifest can be fully reconciled as paperwork — which is exactly why CA-03 matters: the paper-tape relay log is not paperwork of intent but a mechanical registration, and it does not reconcile the same way.",
    rejected: [
      "Rejected: reading manifest dates as actual movement times — a timetable/manifest is an instruction, not a diary (Mateo).",
      "Rejected: \"missing freight\" as lost wagons — the wagons are present twice, not absent once.",
    ],
    unlockCondition: flag("case06.manifest-inspected"),
  },
  {
    id: "CA-02",
    caseId: "case-06",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "canfranc-master-clock-time-standard",
    claim: "The master station clock and signal-box synchronizer prove the 1940 CET shift (Spain onto Berlin time) and manual pendulum resets — resolving ~85% of the manifest's chronological contradictions.",
    observedBy: "INVESTIGATOR",
    provenance: "Upper Control Room master clock & synchronizer (CanfrancUpperFloors), with Mateo Iglesias",
    epistemicState: "UNKNOWN",
    tags: ["clock", "1940", "cet", "timezone", "synchronizer", "calibrator"],
    observation:
      "The great station clock, its synchronizer linkage and the signal-box timing apparatus carry the station's time history in brass and pendulum: the 1940 shift when Franco moved Spain onto Berlin time, and the manual resets by which the staff kept a border station's two countries approximately in agreement. Mateo: “Franco moved Spain onto Berlin time in forty. Half the 'impossible' timestamps in these folders are just a French clerk and a Spanish clerk arguing over an hour.” The recovered signal-box timing calibrator (upper control room, with Mateo's permission) goes into the investigator's kit — the campaign's precision timing instrument from here on.",
    interpretation:
      "CA-02 is the case's master key for its paperwork anomalies: shift the Spanish entries by the 1940 hour, allow for manual reset intervals, and most of the manifest's \"impossible\" chronology collapses into ordinary border timekeeping. What it cannot do — and is not asked to do — is move a mechanically registered tape event (CA-03) by any amount of clock argument, because the tape's evidence is sequence, not timestamp.",
    mundaneResolution:
      "1940 CET adoption plus pendulum-reset practice: quantified, documented, and sufficient for ~85% of the chronological contradictions across CA-01 and the Floor 2 copies.",
    residual:
      "The remaining ~15% is not chronological at all. CA-03/CA-04's simultaneous-portal problem survives every clock correction because it is about simultaneity itself: no timezone shift makes zero transit time into transit time.",
    rejected: [
      "Rejected: clock error as a universal solvent for Canfranc — it dissolves date conflicts and leaves the relay-log simultaneity untouched.",
      "Rejected: that the station clock evidence is too coarse to matter — the synchronizer's reset log is precisely the instrument that bounds the mundane explanation.",
    ],
    unlockCondition: flag("case06.clock-standard-checked"),
  },
  {
    id: "CA-03",
    caseId: "case-06",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "canfranc-1943-paper-tape-signal-relay-log",
    claim: "The unaltered 1943 mechanical punch-tape in its sealed brass canister records an identical 14-axle northbound passage on Track 4 at 23:41 on 12, 13 and 14 January 1943.",
    observedBy: "INVESTIGATOR",
    provenance: "Underground Passage Relay Vault punch-tape canister (CanfrancUndergroundPassages), recovered past the night scavengers",
    epistemicState: "UNKNOWN",
    tags: ["paper-tape", "relay-log", "1943", "track-4", "2341", "14-axle"],
    observation:
      "The vault is reached past two urban explorers with a radio and a cheap flood — kill the torch, let them pass. The canister is sealed, the tape continuous, the punches machine-cut: fourteen axle events in steady rhythmic succession, the exact cadence of a 14-axle freight consist at 25 km/h, entered identically on three consecutive January nights at 23:41. No hand edits, no splices; the tape is a mechanical registration of what the track circuit did, kept unaltered since 1943. Mateo's distinction governs the reading: \"That is closer to a record of what the iron actually registered. It still isn't a record of what a train did.\"",
    interpretation:
      "CA-03 is Canfranc's irreducible core precisely because it is the best kind of evidence in the case: contemporaneous, mechanical, tamper-evident and triple-repeated. The investigator's duty is Paul Brenner's sentence from the Archive debrief: \"We have a sequence in the logs that the timetable cannot account for. We do not have a train. Those are different statements.\"",
    mundaneResolution:
      "Sought in good faith and not found in the tape itself: relay chatter, frost effects and test pulses were each considered against the punch pattern — the cadence, axle count and three-night repetition match none of the station's documented test regimes (CA-04's interlock removes the mundane reading's last support).",
    residual:
      "An identical mechanical registration of a 14-axle passage, three nights running, on a track the interlock (CA-04) proves was pinned out of service. Carried to FN-01 as the acoustic instance of the pattern; cross-stripped at Kamen-12 (KM-03).",
    rejected: [
      "Rejected: timetable/manifest reconciliation as a complete account — CA-01/CA-02 reconcile paperwork; the tape is not paperwork.",
      "Rejected: tape tampering — seal, punches and continuity are unaltered; no interested party in 1943 gained anything from a freight cadence.",
    ],
    unlockCondition: flag("case06.relay-tape-recovered"),
  },
  {
    id: "CA-04",
    caseId: "case-06",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "canfranc-track4-interlock-portal-logs",
    claim: "Track 4's switch was mechanically pinned open for frost-heave repair all that week — yet the relay logs register the identical passage at both the Spanish and French portals of the 7.8 km Somport tunnel simultaneously: zero transit time across a mountain, on a track locked out of service.",
    observedBy: "INVESTIGATOR",
    provenance: "Mechanical switch lock & 1943 maintenance tag (CanfrancRailInfrastructure) reconciled against both portal logs",
    epistemicState: "UNKNOWN",
    tags: ["interlock", "track-4", "somport", "simultaneous", "portal-logs", "residual"],
    observation:
      "The lever frame's frost-heave lock is iron, tagged and dated: Track 4 stood pinned open for repair through the second week of January 1943 — no rolling stock could enter it. Against that physical fact, both portal registrations (Spanish and French ends of the 7.8 km Somport tunnel) carry the CA-03 passage at the same instant. A consist at 25 km/h needs over eighteen minutes in the tunnel; the logs allow zero. The mountain between the portals is, on this evidence, not traversed but skipped — in registration, at least, which is all the file claims.",
    interpretation:
      "CA-04 welds the case shut mundanely and opens it residually at the same time: the interlock kills every \"ghost train\" reading that needs a physical train, while the simultaneous registrations kill every purely mechanical reading that needs the signal to travel through the mountain in sequence. What is left is exactly Brenner's formulation — a sequence the timetable cannot account for, without a train.",
    mundaneResolution:
      "The interlock itself: Track 4 was out of service, frost-heave repair is documented, and no physical passage occurred. The mundane column owns the track; it does not own the tape.",
    residual:
      "Simultaneous identical registrations at both portals of a 7.8 km tunnel, on a locked-out track, three nights running — the case's irreducible residual, and (via KM-03) a thread into Kamen-12's decommissioning chronology.",
    rejected: [
      "Rejected: a physical train traversing Track 4 — mechanically impossible under the pinned interlock.",
      "Rejected: portal clock error as simultaneity's explanation — CA-02's corrections are bounded to minutes and in any case cannot manufacture simultaneity from an eighteen-minute transit.",
      "Rejected: asserting what the registrations \"were\" — the file records sequence without a train, and stops there.",
    ],
    optionalArtifact: {
      title: "Customs clerk's pocket dictionary (1942)",
      body: "A worn French–Spanish pocket dictionary in a clerk's drawer, a pressed Pyrenean edelweiss between pages 88 and 89, and a pencilled French margin note: “If the border closes on Tuesday, wave the blue handkerchief from the upper footbridge at noon. I will be on the Pau platform with the little dog. — C.” Left in the drawer; recorded, not removed.",
    },
    backtrackNotes: [
      {
        label: "Timing calibrator - Voron-2 calibration",
        body: "The signal-box timing calibrator (CA-02 recovered instrument) disciplines the passive receiving array at Voron-2 (Case 14) against the Canfranc relay timing record. Carried to FN-01 as the acoustic instance of the pattern; cross-stripped at Kamen-12 (KM-03).",
        unlockCondition: tool("timing-calibrator"),
      },
    ],
    unlockCondition: flag("case06.interlock-reconciled"),
  },
];

export const case06Evidence: Evidence[] = case06NarrativeEvidence;

/** id → unlock gate for every CA item. */
export const CASE06_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case06NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case06Hypotheses: Hypothesis[] = [
  {
    id: "H-CA-mundane",
    caseId: "case-06",
    label: "Customs Falsification & the 1940 Time Shift (Mundane, Partial)",
    description: "Dual-gauge double-booking and Franco's 1940 move to Berlin time explain the manifest's contradictions and ~85% of the chronology (CA-01, CA-02).",
    status: "UNKNOWN",
    supportingEvidence: ["CA-01", "CA-02"],
    contradictingEvidence: [],
  },
  {
    id: "H-CA-residual",
    caseId: "case-06",
    label: "Simultaneous Portal Registrations on a Locked Track (Residual)",
    description: "Identical 14-axle registrations at both Somport portals at 23:41 on three nights, on Track 4 pinned out of service (CA-03, CA-04). A sequence without a train.",
    status: "UNKNOWN",
    supportingEvidence: ["CA-03", "CA-04"],
    contradictingEvidence: ["CA-01", "CA-02"],
  },
];
