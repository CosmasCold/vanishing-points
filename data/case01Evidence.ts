import type { Evidence, Hypothesis } from "@/types/investigation";
import {
  allOf,
  caseCompleted,
  evidenceObserved,
  flag,
  tool,
  type UnlockCondition,
} from "./narrativeTypes";

/**
 * Pass 1 narrative evidence item: the store's `Evidence` plus the three-layer
 * discipline (Observation / Interpretation / Truth) and an explicit unlock
 * gate. Legacy E-01–E-06 above are retained verbatim for save compatibility;
 * SE-01–SE-06 are the canonical game-bible evidence packet for Case 01
 * (St. Elmo, Oregon / North Pacific, 124.11° W: real St. Elmo's fire, the
 * 6.0 s cadence, and the unclosed coastal bearing).
 */
export interface NarrativeEvidence extends Evidence {
  observation: string;
  interpretation: string;
  /** Explicit mundane resolution. */
  mundaneResolution: string;
  /** What remains unreconciled after the mundane account. */
  residual: string;
  /** Negative / rejected evidence, recorded honestly. */
  rejected: readonly string[];
  /** Optional human artifact with no mystery-clue function. */
  optionalArtifact?: { title: string; body: string };
  /** Metroidvania deepening passes (lightbox, UV, laser prism, waders…). */
  backtrackNotes?: readonly { label: string; body: string; unlockCondition: UnlockCondition }[];
  unlockCondition: UnlockCondition;
}

const case01LegacyEvidence: Evidence[] = [
  {
    id: "E-01",
    caseId: "case-01",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "keeper-log-1942-03-14",
    claim: "Edward Vance recorded that he woke to find the lighthouse lamp already lit.",
    observedBy: "SOURCE",
    provenance: "Keeper's Log, dated 14 March 1942",
    epistemicState: "UNKNOWN",
    tags: ["primary", "historical", "keeper-log"],
  },
  {
    id: "E-02",
    caseId: "case-01",
    sourceType: "AUDIO_RECORDING",
    sourceRef: "vance-recording",
    claim: "Vance's account provides a corroborating human record of the lamp anomaly.",
    observedBy: "SOURCE",
    provenance: "Vance Recording",
    epistemicState: "UNKNOWN",
    tags: ["audio", "corroborating", "vance"],
  },
  {
    id: "E-03",
    caseId: "case-01",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "st-elmo-lamp-mechanism",
    claim: "The lamp's mechanical condition is inconsistent with the documented maintenance sequence.",
    observedBy: "INVESTIGATOR",
    provenance: "Physical examination at St. Elmo Lighthouse",
    epistemicState: "UNKNOWN",
    tags: ["mechanical", "physical", "contradiction"],
  },
  {
    id: "E-04",
    caseId: "case-01",
    sourceType: "FIELD_OBSERVATION",
    sourceRef: "case-01-field-observation",
    claim: "Investigator-authored observation of the lighthouse mechanism and its condition.",
    observedBy: "INVESTIGATOR",
    provenance: "Investigator field record",
    epistemicState: "UNKNOWN",
    tags: ["persistent", "observation"],
  },
  {
    id: "E-05",
    caseId: "case-01",
    sourceType: "ARCHIVE_GENERATED_RECORD",
    sourceRef: "case-01-generated-statement",
    claim: "The Archive generated a statement not explicitly entered by the investigator.",
    observedBy: "ARCHIVE",
    provenance: "Archive-generated statement",
    epistemicState: "UNKNOWN",
    tags: ["persistent", "archive", "anomaly"],
  },
  {
    id: "E-06",
    caseId: "case-01",
    sourceType: "MAP_ARCHIVE_RELATIONSHIP",
    sourceRef: "st-elmo-to-bodie",
    claim: "The St. Elmo record establishes a meaningful documentary relationship to Bodie.",
    observedBy: "ARCHIVE",
    provenance: "Archive map/relationship record",
    epistemicState: "UNKNOWN",
    tags: ["cross-case", "map", "bodie"],
  },
];

export const case01NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "SE-01",
    caseId: "case-01",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "keeper-log-1942-03-14",
    claim: "Thomas Hale's final watch log (14 March 1942) records heavy corpusant on the dead brass cage during a squall — and a reef stack bearing of 248° against charts that swear 254°.",
    observedBy: "SOURCE",
    provenance: "Keeper's House parlor desk, leather logbook under dust sheet (KeeperHouseParlorZone)",
    epistemicState: "UNKNOWN",
    tags: ["primary", "historical", "keeper-log", "1942", "248-bearing"],
    observation:
      "11 March: wartime blackout orders; light extinguished 20:00. 13 March: mains cut at the cellar box by the district crew. 14 March, 22:40: squall off the southwest, heavy St. Elmo's fire along the dead brass cage, bright enough to read a pocket watch by. Hale takes a hand-bearing through the gallery glass during a lightning break: outer stack at 248°, clean as brass. His 1918 chart and the Admiralty sheet both swear it lies at 254°. Last line, smaller, in pencil: he will tell Anne he left because of the war — no sense making her worry an old man lost his eyes.",
    interpretation:
      "Hale watched that rock for forty years and distinguishes carefully between what the storm explains (the corpusant — “nothing unusual in that”) and what it does not (a six-degree bearing disagreement with both charts). The pencil line is a widower protecting his daughter from a worry he cannot himself resolve.",
    mundaneResolution:
      "The corpusant is textbook storm corona on an ungrounded dead structure. The bearing disagreement is a chart problem: Hale's own hand-bearing and the printed sheets were never forced onto one datum by anyone in 1942.",
    residual:
      "The 248° bearing Hale measured in 1942 is the same pencil bearing on the CRT overlay (PR-02) and the same shear Callaghan measured in 1994 and the investigator reproduces in SE-05. Three observers, three instruments, one disagreement with the charts.",
    rejected: [
      "Rejected: that Hale's eyesight failed — he records the corpusant accurately, distinguishes it from the bearing, and keeps the doubt in pencil rather than ink, the act of a man unsure whether to trust his chart or his hand.",
      "Rejected: that the 254° chart value is a typo to be corrected away — SE-05 reproduces the disagreement under modern instruments; whatever the charts say, the disagreement is real and repeatable.",
    ],
    optionalArtifact: {
      title: "Unmailed letter to Anne Hale, August 1941",
      body: "Tucked under a porcelain salt jar on the kitchen table: a calm morning, glassy water, a mother gray whale and calf inside fifty yards of the boulder jetty, burnt bacon, and a promise — “Bring the boy out next July when the road's dry. I'll teach him the star bearings properly.” The letter carries no mystery clue. He never got next July.",
    },
    unlockCondition: flag("case01.keeper-log-inspected"),
  },
  {
    id: "SE-02",
    caseId: "case-01",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "st-elmo-severed-mains-ground-strap",
    claim: "The flooded cellar breaker box shows copper mains cleanly cut in 1942 — zero power reaches the tower — and the lightning-rod ground clamp snapped green with salt corrosion, leaving the tower electrically floating in storms.",
    observedBy: "INVESTIGATOR",
    provenance: "Keeper's House flooded cellar (KeeperWaterlogging): open steel breaker box, braided copper ground cable, earth spike",
    epistemicState: "UNKNOWN",
    tags: ["physical", "electrical", "ground-strap", "severed-mains"],
    observation:
      "Ankle-deep cold seawater. The heavy copper mains are cut clean with bolt-cutters — 1942 district work, matching SIT-1942-0314; nothing electrical in the tower can be live. The thick braided copper lightning-rod ground cable runs out toward the tower foundation, but its clamp on the earth spike is snapped green with salt corrosion. The rod, the brass cage and the finial form one ungrounded conductor raised over the headland.",
    interpretation:
      "The “haunting” hardware is fully mundane: a dead, ungrounded lightning rod on an exposed headland is a corona generator in every wet front off the Pacific. Re-seating the spare bronze clamp from the shed discharges it — the violet-blue fire vanishes instantly and the broadband storm static clears, which is the single most informative experiment in the case.",
    mundaneResolution:
      "St. Elmo's fire explained completely: severed mains (no power source), corroded ground strap (no path to earth), storm charge (the energy). Grounding the strap extinguishes the corona and the hiss together. Hale's pocket-watch light in 1942 was the same physics, forty years earlier.",
    residual:
      "After grounding, with storm static at zero and the flashlight steady, the passive receiver needle in the lantern room still drops to dead zero for 1.5 seconds every 6.0 seconds — the dead lens's rotation period — with zero power, zero storm charge and no emitter on the headland.",
    rejected: [
      "Rejected: a live service or hidden feed to the tower — the mains are physically severed at the bulkhead and the finding is consistent with the 1942 closure order.",
      "Rejected: that corona explains the periodic static cut — corona is broadband and continuous with the storm; it does not interrupt itself on a 6.0 s clock, and it stops entirely once grounded while the interval continues.",
    ],
    unlockCondition: flag("case01.cellar-breaker-inspected"),
  },
  {
    id: "SE-03",
    caseId: "case-01",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "callaghan-brass-pin-mc2",
    claim: "Callaghan's stamped brass jetty pin (“M.T. 1994 — M.C. #2”) still sits where he left it, with his folded waterproof notepad and the unsent postcard to his daughter Claire.",
    observedBy: "INVESTIGATOR",
    provenance: "Coastal boulder jetty (StElmoCoastalBoulderJetty) and the Coastal Shed workbench field tin (StElmoShedInterior)",
    epistemicState: "UNKNOWN",
    tags: ["physical", "callaghan", "benchmark", "postcard", "claire"],
    observation:
      "Kelp brushed off a stamped brass pin: M.C. #2. In the shed's dented green field tin: the spare bronze grounding clamp and Callaghan's waterproof notepad. Nov 14, 1994 — a herring gull “the size of a terrier” steals his cheese sandwich, waxed paper and all. Nov 15, 16:30 — third run, Jetty Pin #2 to Lighthouse Center; his own loop closes at 1.4 cm, clean; against the 1942 chart the closure error is 8.9 metres horizontal shear, reef bearing off 6.1°. Back page: unsent postcard to Claire — wettest rock in the world, tomato stakes, a secondhand atlas bought in Astoria, and the line that ends the contract: “they want me to average out an error that isn't an error.”",
    interpretation:
      "The pin is the physical anchor of the whole case: an independent, recoverable 1994 datum point. The notepad proves Callaghan's loop was clean on its own terms — the error lives between his survey and the 1942 chart, not inside his work. The postcard is the human cost of the refusal recorded in REC-1994-0811.",
    mundaneResolution:
      "A surveyor in 1994 set a brass pin, closed his own loop to 1.4 cm, and declined to distribute an 8.9 m disagreement with an older chart. Every element is ordinary survey practice; the refusal, not the measurement, is what the institution found remarkable.",
    residual:
      "SE-05 locks the investigator's traverse to this pin within centimetres and reproduces the same failure to close. Callaghan's 6.1° is not his error to carry home.",
    rejected: [
      "Rejected: that Callaghan fabricated or mis-entered the pin — his coordinates are independently reproduced (SE-05).",
      "Rejected: that the postcard evidences distress or incapacity — its tone is dry, domestic and precise; the man who wrote it checked his declination and datum notes twice.",
    ],
    unlockCondition: flag("case01.callaghan-pin-inspected"),
  },
  {
    id: "SE-04",
    caseId: "case-01",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "county-weather-tide-ledger",
    claim: "The county weather and tide ledger corroborates the 14 March 1942 squall, tide state and storm-charge conditions Hale logged — the storm was real, and so was the electrical weather around the dead tower.",
    observedBy: "SOURCE",
    provenance: "County weather & tide ledger, Coastal Shed workbench (StElmoShedInterior)",
    epistemicState: "UNKNOWN",
    tags: ["documentary", "weather", "tide", "corroboration", "1942"],
    observation:
      "The ledger entries for 13–14 March 1942 record the southwest squall, falling glass, and the tide state against Hale's 22:40 log line. The electrical conditions for heavy corpusant on an ungrounded rod — wet front, charged air, exposed brass — are all present in the county record independently of the keeper's own account.",
    interpretation:
      "SE-04 is the control record: it lets the investigator grant Hale full credibility on the storm (and therefore on the corona, which needs no residual) while isolating the bearing entry, which the ledger cannot corroborate because weather ledgers do not carry bearings. What the ledger cannot explain is exactly the part of SE-01 that survives.",
    mundaneResolution:
      "Storm-driven corona discharge on a severed, ungrounded structure — corroborated by county weather and tide entries independent of the keeper's log. The ledger resolves the “ghost light” timeline completely.",
    residual:
      "Nothing in the weather or tide record touches the 248°/254° disagreement or the 6.0 s interval. Those entries stand outside the ledger's competence, which is why they remain open.",
    rejected: [
      "Rejected: using the ledger's corroboration of the storm to discredit Hale wholesale (“he was exaggerating that night”) — the ledger corroborates him; selective credulity is not a method.",
      "Rejected: tide-height geometrical explanations of the bearing shear — the ledger's tide state is ordinary for the date and does not move a reef stack six degrees.",
    ],
    unlockCondition: flag("case01.weather-ledger-inspected"),
  },
  {
    id: "SE-05",
    caseId: "case-01",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "independent-traverse-ground-strap-discharge",
    claim: "Two independent tablet sightings from Callaghan's pin agree with his 1994 coordinates to centimetres and fail to close against the 1942 chart by the same 8.9 m / 6.1°; clamping the ground strap extinguishes the corona and storm static — and the 6.0 s needle drop continues on a clean, silent coil.",
    observedBy: "INVESTIGATOR",
    provenance: "Jetty traverse (StElmoCoastalBoulderJetty) + cellar/tower-base ground-strap clamp + lantern-room receiver cabinet",
    epistemicState: "UNKNOWN",
    tags: ["traverse", "verification", "ground-strap", "6s-cadence", "residual"],
    observation:
      "Run 1 and Run 2 from M.C. #2 to the tower: agreement within 1.8 cm, matching Callaghan's pin coordinates. Against the 1942 coastal chart: the identical 8.9 m horizontal shear, reef bearing off by 6.1°. The spare bronze clamp is seated on the earth spike: a bright blue snap discharges into the wet rock, the St. Elmo's fire vanishes, the flashlight steadies, and the receiver's storm static goes to zero. On the silent coil, the needle still twitches once every 6.0 seconds — dropping dead for 1.5 seconds — with the mains severed, the strap grounded and no emitter anywhere on the headland.",
    interpretation:
      "This is the case's discriminating experiment, twice over. Geometrically: two surveyors, thirty-two years apart, different instruments, identical shear — the chart, not either surveyor, carries the discrepancy. Electrically: grounding removes every mundane source in sequence (power, corona, static) and the periodic cut remains, isolated at last from the storm that hid it.",
    mundaneResolution:
      "St. Elmo's fire, the broadband hiss and the flashlight EMI are fully resolved by the ground strap (SE-02). The chart shear is, mundanely, a defect of the 1942 chart relative to the physical coastline as twice measured.",
    residual:
      "The 6.0 s interval on an unpowered, grounded, silent receiver — and a chart that disagrees with two independent modern traverses by 8.9 m / 6.1° in exactly the same way. Both are carried to the wall map as Verified Local Traverse with Open Residual.",
    rejected: [
      "Rejected: investigator transit/datum error — two runs agree to 1.8 cm and reproduce Callaghan's independent 1994 result; WGS84/NAD27 shift is systematic (~90 m) and cannot shear jetty against tower inside one loop.",
      "Rejected: induced signal from the investigator's own equipment — the interval persists with flashlight off, tablet idle and strap grounded; it predates the investigator's arrival by decades (PR-01, SE-01's lens cadence).",
    ],
    unlockCondition: allOf(flag("case01.traverse-run"), evidenceObserved("SE-02")),
  },
  {
    id: "SE-06",
    caseId: "case-01",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "hales-1939-sealed-brass-log-tube",
    claim: "Thomas Hale's sealed 1939 brass log-tube, recovered from the deep cellar sump behind the boiler with Tomasz's insulated waders, carries his pre-war reef bearings — 248°, taken five years before the final log.",
    observedBy: "INVESTIGATOR",
    provenance: "Deep flooded rear cellar sump behind the boiler (KeeperWaterlogging, waders required)",
    epistemicState: "UNKNOWN",
    tags: ["metroidvania", "backtrack", "hale", "1939", "log-tube"],
    observation:
      "The tube is shouldered into the sump brickwork behind the boiler, reachable only in insulated waders above the knee in standing seawater. Inside, oiled canvas around Hale's 1939 maintenance slips: lamp-room servicing notes and his own hand-bearing series for the outer stack — 248°, entered in 1939, 1940 and again undated, in the same steady hand as the 1942 log.",
    interpretation:
      "Hale did not misread the reef once, in a storm, in 1942. He recorded 248° across years of ordinary nights and then watched the printed chart insist on 254°. The tube converts his final log from a possibly failing old man's last entry into a long-baseline observation series — and the chart into the outlier.",
    mundaneResolution:
      "A keeper's private maintenance cache, waterproofed against a cellar he knew flooded, is entirely ordinary practice. Its bearings are ordinary hand-bearings, competently taken and consistently entered.",
    residual:
      "If Hale's 248° was stable from 1939 to 1942, Callaghan's shear in 1994 and the investigator's in the present, then the 254° of the charts was never a measurement of the reef at all — and the question the case leaves open is what the printed value was ever taken from. The tube cannot answer that; it can only retire the comfortable answer that Hale misread.",
    rejected: [
      "Rejected: that the tube was planted or salted in the modern era — its slips meta-date and hand are continuous with SE-01, and the sump cache predates any interested party's access with waders.",
      "Rejected: reef movement between 1939 and 1942 as an account of Hale's own two values — his series is internally stable; the disagreement is with the chart throughout.",
    ],
    unlockCondition: allOf(tool("waders"), caseCompleted("case-03"), flag("case01.log-tube-recovered")),
  },
];

/** Store-seeded list: legacy E-01–E-06 (unchanged) followed by SE-01–SE-06. */
export const case01Evidence: Evidence[] = [...case01LegacyEvidence, ...case01NarrativeEvidence];

/** id → unlock gate for every SE item (legacy E items are ungated). */
export const CASE01_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case01NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case01Hypotheses: Hypothesis[] = [
  {
    id: "hyp-physical-record-drift",
    caseId: "case-01",
    label: "Physical Record Drift",
    description: "The physical condition of the lamp does not fully correspond with its documented history.",
    status: "UNKNOWN",
    supportingEvidence: ["E-01", "E-03", "E-04"],
    contradictingEvidence: [],
  },
  {
    id: "hyp-st-elmo-ground-strap",
    caseId: "case-01",
    label: "Storm Corona on an Ungrounded Tower (Mundane)",
    description: "Severed mains and a corroded ground strap left the dead tower electrically floating; storm charge produced St. Elmo's fire, broadband static and flashlight EMI. Grounding the strap resolves all three.",
    status: "UNKNOWN",
    supportingEvidence: ["SE-02", "SE-04", "SE-05"],
    contradictingEvidence: [],
  },
  {
    id: "hyp-st-elmo-unclosed-bearing",
    caseId: "case-01",
    label: "Unclosed Coastal Bearing (Residual)",
    description: "Hale (1939–1942), Callaghan (1994) and the investigator agree on the reef bearing and the jetty geometry; the 1942 chart disagrees by 6.1° / 8.9 m. The 6.0 s passive interval survives grounding. Both residuals remain open.",
    status: "UNKNOWN",
    supportingEvidence: ["SE-01", "SE-03", "SE-05", "SE-06"],
    contradictingEvidence: [],
  },
];
