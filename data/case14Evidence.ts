/**
 * Case 14 — Voron-2 (Eastern European Forest Zone).
 *
 * VO-01–VO-04: the 1989 Receiver Hall log and ionospheric chart (documenting
 * routine interference so weather is not mistaken for anomaly); Archive
 * Recording 1989/14 on the Signal Hall tape deck, linking the radar tape to
 * the Archive's legacy lineage; array calibration with Canfranc's timing
 * calibrator and Tomasz Kowalski's notes eliminating two false returns; and
 * the persistent Atlantic azimuth residual — one clean, unpowered return
 * holding 8.58° W (St Kilda) with the 6.0 s pulse of Case 01 echoing in it.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { allOf, flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case14NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "VO-01",
    caseId: "case-14",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "voron-1989-receiver-hall-log-ionospheric-chart",
    claim: "The 1989 Receiver Hall log and ionospheric chart document routine atmospheric and solar interference in disciplined detail — the control record that keeps weather from being mistaken for anomaly.",
    observedBy: "SOURCE",
    provenance: "Receiver Hall records (VoronReceiverHall): 1989 watch logs, ionospheric charts, interference annotations",
    epistemicState: "UNKNOWN",
    tags: ["receiver-hall", "1989", "ionospheric", "interference", "control-record"],
    observation:
      "Viktor Petrov (former radar technician), at the gatehouse, calm and unhurried: “A return. That's all it is until you have independent proof of an object. People stare at a scope long enough, they start seeing ships where there's only ionospheric scatter and old copper. Calibrate the rig first, then tell me what's left.” The 1989 log obeys him retroactively: watch entries tag solar conditions, chart the ionosphere's moods, and annotate every ambiguous return with the weather that probably fathered it. It is a well-kept record of a listening station doing ordinary work — the control against which VO-04's remainder is measured.",
    interpretation:
      "VO-01 establishes Voron's mundane baseline with unusual completeness: the station's operators already knew their false-return families and logged them. Any residual claimed after VO-03 must therefore survive not the investigator's scepticism but the station's own thirty-year habit of self-doubt — a far sterner test.",
    mundaneResolution:
      "Ionospheric scatter, solar interference and local VHF bleed account for the overwhelming majority of the 1989 log's ambiguous returns, exactly as its own annotations say.",
    residual:
      "None from the log itself. VO-01's function is eliminative preparation: it defines precisely what \"routine\" looked like here, so VO-04's survivor can be recognised by contrast.",
    rejected: [
      "Rejected: reading the 1989 log's many returns as many anomalies — the log itself files most of them under weather, correctly.",
      "Rejected: dismissing the log as cover paperwork — its interference annotations are technically literate and predictive; cover does not chart the ionosphere this well.",
    ],
    unlockCondition: flag("case14.receiver-log-inspected"),
  },
  {
    id: "VO-02",
    caseId: "case-14",
    sourceType: "AUDIO_RECORDING",
    sourceRef: "voron-archive-recording-1989-14-tape-deck",
    claim: "Archive Recording 1989/14, played on the Signal Hall tape deck, links the 1989 radar recording directly into the Archive's legacy tape lineage — and carries a faint rhythmic pulse at the 6.0-second interval first heard on Martin Callaghan's St. Elmo reel (PR-01).",
    observedBy: "INVESTIGATOR",
    provenance: "Signal Hall tape deck (VoronSignalHall): Archive Recording 1989/14, replayed through the calibrated deck",
    epistemicState: "UNKNOWN",
    tags: ["recording-1989-14", "tape-deck", "pulse", "6s", "callaghan", "lineage"],
    observation:
      "The reel is Archive stock, accessioned into the same legacy lineage as the unindexed logger tape of PR-01: same deck family, same cataloguing hand, same habit of keeping what does not fit. Played through the Signal Hall deck (with the array powered down and the room's own electronics accounted for), the recording carries its sweep-and-static body — and, once, faintly, a rhythmic pulse over the speaker at a steady interval. Measured against the deck's own timing reference (the Canfranc calibrator's discipline, CA-02): 6.0 seconds. The interval Martin Callaghan taped in a Pacific storm in 1994, from a dead channel, at a dead lens's rotation period. No transmitter is powered anywhere in the facility while it plays.",
    interpretation:
      "VO-02 is a lineage document with a timed core: the Archive's tape practice means this recording was preserved by the same institution, in the same spirit, as Callaghan's reel — and the 6.0 s pulse is present in a 1989 Eastern European radar recording, unpowered room, calibrated deck. The file records the interval measurement and the inventory facts; it does not assert what, if anything, emits the pulse.",
    mundaneResolution:
      "Deck artefacts, mains hum harmonics and replay-chain ringing were each tested against the pulse's timing and level (powered-down controls, alternate deck, calibrator reference): none reproduces a clean 6.0 s interval at that amplitude. Tape-age wow is periodic with the reel, not with six seconds.",
    residual:
      "A 6.0 s pulse in Archive Recording 1989/14, measured under controls, with no powered source in the room — the acoustic twin of SE-05's silent-coil needle drop. Entered as VO-04's companion residual.",
    rejected: [
      "Rejected: replay-chain artefact — survives deck swap and powered-down controls at the same interval.",
      "Rejected: splicing the pulse's meaning to Callaghan's reel as identity — the file claims a measured interval match across two recordings, nothing more (see FN-01's restraint).",
    ],
    unlockCondition: flag("case14.recording-1989-14-played"),
  },
  {
    id: "VO-03",
    caseId: "case-14",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "voron-array-calibration-clutter-elimination",
    claim: "Calibrated with Canfranc's signal-box timing calibrator and Tomasz Kowalski's instrument notes, the array test eliminates two false returns — local VHF bleed and damp-insulator arcing — leaving a disciplined remainder.",
    observedBy: "INVESTIGATOR",
    provenance: "Substation yard and Engineered Array (VoronSubstationBuilding, VoronEngineeredArray); perimeter discipline observed",
    epistemicState: "UNKNOWN",
    tags: ["calibration", "array", "clutter", "vhf-bleed", "insulator-arcing", "tomasz-notes"],
    observation:
      "The work is done the way Viktor prescribed: calibrate first. Canfranc's timing calibrator (CA-02's recovered instrument) disciplines the array's clock and sweep; Tomasz's notes — cables, grounds, the sins of damp insulators — discipline its body. Two candidate anomalies die properly under the procedure: one return resolves into local VHF bleed from a still-live transmitter down the valley, the other into arcing across a damp insulator string in the substation yard, each reproducible on demand and each extinguished by its fix. The perimeter sweeps check the approaches while the investigator works quietly; the array ends the session calibrated, grounded and honest about its own noise floor — except for what VO-04 logs next.",
    interpretation:
      "VO-03 is the case's eliminative engine and the campaign's methodological summit: every mundane return the site can produce is produced, named, and killed in the open. What survives calibration is therefore not \"unexplained\" in the lazy sense — it is the residue after the best available instruments of two cases (Canfranc timing, Tomasz's craft) have done their worst.",
    mundaneResolution:
      "VHF bleed and insulator arcing: identified, reproduced, eliminated. The mundane account for Voron-2's clutter is complete — and the file can say so because the calibration was real.",
    residual:
      "Whatever survives VO-03's procedure — carried into VO-04 with the calibration certificate stapled to it, in effect. The strength of the residual is exactly the strength of the elimination that preceded it.",
    rejected: [
      "Rejected: skipping calibration and logging raw returns — the file's VO-04 would be worthless without VO-03, and says so.",
      "Rejected: counting the two eliminated returns as anomalies deferred — they are solved, on the record, mechanism and all.",
    ],
    unlockCondition: flag("case14.array-calibration-complete"),
  },
  {
    id: "VO-04",
    caseId: "case-14",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "voron-persistent-atlantic-azimuth-residual",
    claim: "After calibration, one clean return persists under quiet twilight conditions along a steady azimuth over empty Atlantic water toward 8.58° W — St Kilda (57.81° N) — carrying the same 6.0-second pulse echo measured in VO-02.",
    observedBy: "INVESTIGATOR",
    provenance: "Underground Signal Vault log (VoronUnderground), post-calibration (VO-03), twilight conditions; azimuth 8.58° W / 57.81° N",
    epistemicState: "UNKNOWN",
    tags: ["azimuth", "st-kilda", "8.58w", "6s-pulse", "residual", "bookend"],
    observation:
      "The vault log is written the way Viktor demanded: calibration first (VO-03), then the remainder. Under quiet twilight conditions — ionosphere settled per VO-01's charts, bleed killed, insulators dry and silent — one return holds: clean, steady, unpowered on the receiving end, bearing west-north-west across empty Atlantic water. Reduced on the chart, its great-circle azimuth passes over no landfall, no transmitter site, no known emitter — and intersects the St Kilda corridor at 8.58° W, 57.81° N. On the replay (VO-02's deck discipline applied to the vault log), the faint pulse rides it at the same measured interval: 6.0 seconds. The Pacific end of the investigation (SE-05) and the Atlantic end (SK-05) are now joined by a calibrated bearing and a timed echo, measured by the same investigator with the same discipline that killed two false returns an hour earlier.",
    interpretation:
      "VO-04 is the bookend made instrumental: Case 01's dead-channel cadence and unclosed bearing, Case 15's 1892 marginal benchmark, and a 1989 radar array's surviving return converge on one azimuth. The file's claim is precisely bounded — a persistent, calibrated, unexplained return toward St Kilda with a 6.0 s pulse, logged after the elimination of every mundane source the site could produce. Viktor's sentence is the caption: \"Calibrate the rig first, then tell me what's left.\" This is what's left.",
    mundaneResolution:
      "Exhausted by procedure: ionospheric scatter (VO-01 charts, twilight conditions), VHF bleed and insulator arcing (VO-03), replay artefacts (VO-02 controls) — each tested, each insufficient for the survivor. The mundane column records the full elimination, which is the most valuable thing Case 14 contributes.",
    residual:
      "One clean azimuth to 8.58° W with a 6.0 s pulse, unpowered, unexplained, and pointing at the island whose 1892 sheet already carries the same signed residual (SK-05). Carried into FN-01 as the investigation's connective residual — the Final Comparative Traverse's hardest line.",
    rejected: [
      "Rejected: ionospheric ducting to a distant emitter — no emitter is catalogued on the great-circle, and the pulse interval matches no broadcast structure (VO-01 baseline).",
      "Rejected: asserting transmission from St Kilda as established — the file logs an azimuth and an interval; direction of causation is not claimed, and FN-01 keeps the edge Tentative.",
      "Rejected: discarding the return because two siblings were mundane — siblinghood is not a mechanism; VO-03 killed what it could kill and this survived it.",
    ],
    optionalArtifact: {
      title: "Control-room mug & 1988 shift roster",
      body: "A coffee mug chipped on the rim on the control-room bench, a faded 1988 shift roster taped to the wall — ordinary men counting quiet hours in a cold forest before the shutters came down for good. Left on the bench; recorded, not removed.",
    },
    unlockCondition: allOf(flag("case14.array-calibration-complete"), flag("case14.azimuth-residual-logged")),
  },
];

export const case14Evidence: Evidence[] = case14NarrativeEvidence;

/** id → unlock gate for every VO item. */
export const CASE14_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case14NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case14Hypotheses: Hypothesis[] = [
  {
    id: "H-VO-mundane",
    caseId: "case-14",
    label: "Ionospheric Scatter, VHF Bleed & Insulator Arcing (Mundane, Eliminated)",
    description: "The 1989 log's baseline interference (VO-01) plus two calibrated eliminations — VHF bleed and damp-insulator arcing (VO-03) — account for the site's clutter.",
    status: "UNKNOWN",
    supportingEvidence: ["VO-01", "VO-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-VO-residual",
    caseId: "case-14",
    label: "Persistent St Kilda Azimuth with 6.0 s Pulse (Residual)",
    description: "After calibration, one clean unpowered return holds 8.58° W toward St Kilda (57.81° N), echoing Case 01's 6.0 s interval (VO-02, VO-04).",
    status: "UNKNOWN",
    supportingEvidence: ["VO-02", "VO-04"],
    contradictingEvidence: [],
  },
];
