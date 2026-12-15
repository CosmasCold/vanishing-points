/**
 * Archive narrative records (Pass 1): Prologue, Carrel 7-B / Schopenhauer,
 * Floor 1, Basement B and the Floor 4 Observatory finale.
 *
 * Structured narrative data lives in TypeScript, not design documents. Every
 * record carries the three-layer discipline — Observation (what the object or
 * instrument actually shows), Interpretation (what the investigator may
 * defensibly conclude), Truth (the mundane resolution, the irreducible
 * residual, and the negative/rejected evidence) — plus an explicit
 * `unlockCondition` evaluated by `evaluateUnlockCondition`.
 *
 * Canon: Martin Callaghan (1949–2004); Helen Lind (Records Custodian),
 * Tomasz Kowalski (Systems & Instruments Technician), Nadia Osei (Field
 * Coordinator), Paul Brenner (Comparative Researcher), retired Director
 * Arthur Kemp, who hung the 1859 Schopenhauer lithograph in Carrel 7-B in
 * 1981 ("A.K., 1981").
 */
import {
  NARRATIVE_FLAGS as F,
  allOf,
  anyOf,
  caseCompleted,
  evidenceObserved,
  flag,
  tool,
  type EndingSelection,
  type NarrativeSnapshot,
  type UnlockCondition,
} from "./narrativeTypes";
import { evaluateUnlockCondition } from "./narrativeTypes";

export type NarrativeSurface = "aris" | "carrel" | "tablet" | "archive-tablet";

export interface NarrativeRecordSection {
  heading: string;
  body: string;
  fields?: readonly (readonly [label: string, value: string])[];
  /** Withheld until this gate passes (e.g. the back of the portrait frame). */
  unlockCondition?: UnlockCondition;
}

export interface NarrativeRecord {
  id: string;
  title: string;
  /** Institutional designation when the record carries one. */
  designation: string | null;
  caseId: string | null;
  author: string | null;
  date: string | null;
  summary: string;
  /** Layer 1 — what is directly observed. */
  observation: string;
  /** Layer 2 — defensible interpretation. */
  interpretation: string;
  /** Layer 3a — the explicit mundane resolution. */
  mundaneResolution: string;
  /** Layer 3b — what remains unreconciled after the mundane account. */
  residual: string;
  /** Layer 3c — negative and rejected evidence, recorded honestly. */
  rejected: readonly string[];
  sections: readonly NarrativeRecordSection[];
  /** Surfaces that may expose this record once unlocked. */
  surfaces: readonly NarrativeSurface[];
  keywords: readonly string[];
  unlockCondition: UnlockCondition;
}

const PR03_SECTIONS: readonly NarrativeRecordSection[] = [
  {
    heading: "REC-1994-0811 — Callaghan contract",
    body: "CALLAGHAN, MARTIN — CONTRACT GEODESIST. SITE: ST. ELMO HEADLAND (44.67°N, 124.11°W). STATUS: REJECTED CLOSURE ADJUSTMENT (REFUSAL TO DISTRIBUTE +8.9M HORIZONTAL RESIDUAL). DISPUTED BY DIRECTORATE; FILED UNRECONCILED.",
    fields: [
      ["Engagement", "November 1994, routine baseline check"],
      ["Duration", "Three weeks on the payroll, no renewals"],
      ["Disposition", "Closure adjustment refused by the surveyor; filed unreconciled"],
    ],
  },
  {
    heading: "CIV-2004-1019 — Civil record",
    body: "CALLAGHAN, MARTIN (1949–2004). NATURAL CAUSES, ASTORIA OR. PERSONAL EFFECTS: MERIDIAN TRUST TRANSIT #14 RETURNED BY DAUGHTER (CLAIRE CALLAGHAN) WITH NOTE: \"HE ALWAYS SAID NEVER TRUST A MAP THAT DOESN'T SHOW ITS MISTAKES.\"",
    fields: [
      ["Died", "October 2004, Astoria, Oregon"],
      ["Cause", "Heart failure (natural causes)"],
      ["Effects returned", "Meridian Trust transit #14, by Claire Callaghan"],
    ],
  },
  {
    heading: "SIT-1942-0314 — St. Elmo closure",
    body: "ST. ELMO LIGHTHOUSE. DECOMMISSIONED BY COAST GUARD ORDER 14 MARCH 1942. FINAL KEEPER: THOMAS HALE. REASON: STRUCTURAL SUBSIDENCE & WARTIME BLACKOUT CONSOLIDATION. MAINS SEVERED AT CELLAR BULKHEAD.",
    fields: [
      ["Closure", "14 March 1942"],
      ["Final keeper", "Thomas Hale"],
      ["Mains", "Severed at the cellar bulkhead by the district crew, 13 March 1942"],
    ],
  },
];

export const ARCHIVE_RECORDS: readonly NarrativeRecord[] = [
  {
    id: "PR-01",
    title: "Martin Callaghan's 1994 magnetic field reel",
    designation: "UNINDEXED — HOLD",
    caseId: "case-01",
    author: "Martin Callaghan (reel); playback on the reception/repository voice-logger",
    date: "1994",
    summary:
      "Undated field reel auto-resumed when mains returned: lighthouse dark since 1942, a clean bearing back to the lantern room, St. Elmo's fire on the lightning rod, a dead-flat 6.0 s cut in the static, and a jetty traverse that will not close against the 1942 chart by nearly nine metres.",
    observation:
      "The legacy Racal logger on the reception console clicks awake as voltage stabilises. Callaghan's voice, wind and storm hiss behind him: the tower has been dark since 1942 with mains cut clean at the cellar bulkhead; the receiver still pulls a clean bearing back toward the lantern room even after he moves the aerial forty yards down the jetty and checks coax and ground; St. Elmo's fire sits thick on the lightning rod; every six seconds the static cuts out dead flat — the cadence of the old Fresnel rotation; his jetty bearings will not close against the 1942 chart by nearly nine metres. The tape label is blank grey cloth, edge-stamped UNINDEXED — HOLD.",
    interpretation:
      "A competent contract surveyor, working alone in a storm, records three separable things: storm charge on an ungrounded rod (ordinary), a bearing that survives aerial and ground checks (instrument-independent within his means), and a periodic interruption of static at the dead lens's rotation period. He treats the first as weather and the other two as measurements he refuses to adjust away.",
    mundaneResolution:
      "The reel plays because the old dictation deck auto-resumes the last unparked tape when mains kick back in after the Basement B transfer throw (Switchboard E-01). St. Elmo's fire on the rod is corona discharge from the corroded, ungrounded strap — broadband static included. Neither requires anything beyond the storm and the building's electrical state.",
    residual:
      "The 6.0 s dead-flat cut in the static and the unclosed jetty bearing (+8.9 m) are reported by Callaghan as checked measurements, not impressions. Both survive into the investigator's own Case 01 traverse (SE-05).",
    rejected: [
      "Rejected: that the reel's playback implies a live transmitter of 1994 or later vintage — the tower has had no mains since 1942 (SIT-1942-0314).",
      "Rejected: that Callaghan mistook storm static for a bearing — he moved the aerial, checked the coax and the ground, and repeated the observation.",
    ],
    sections: [
      {
        heading: "Reel transcript (abridged)",
        body: "\"Callaghan. Field log. St. Elmo Headland. The tower's been dark since forty-two, mains are cut clean at the cellar bulkhead… the old receiver's pulling a clean bearing straight back toward the lantern room. I moved the aerial forty yards down the jetty, checked the coax, checked the ground — same needle, same hiss. St. Elmo's fire is sitting thick on the lightning rod tonight, blue as gaslight… every six seconds the static cuts out dead flat. Same cadence the old Fresnel lens used to turn before the war. And my jetty bearings still won't close against the forty-two chart by nearly nine metres.\"",
      },
      {
        heading: "Logger plate",
        body: "Legacy magnetic voice-logger, reception/repository console. Tape label blank grey cloth; edge stamped UNINDEXED — HOLD. No accession number exists in the A.R.I.S. index.",
      },
    ],
    surfaces: ["carrel", "tablet"],
    keywords: ["callaghan", "reel", "tape", "racal", "st elmo", "6.0", "bearing", "prologue"],
    unlockCondition: allOf(flag(F.switchboardE01Engaged), flag(F.receptionRadioApproached)),
  },
  {
    id: "PR-02",
    title: "St. Elmo coastal survey overlay (00/00/0000)",
    designation: "00/00/0000",
    caseId: "case-01",
    author: "Unattributed print, pulled to the Carrel 7-B CRT local queue",
    date: null,
    summary:
      "Monochrome CRT scan: two survey layers aligned on the circular tower footprint but sheared apart by 8.9 m across the jetty and reef layers, with an unlabelled 248° pencil bearing in the margin. Metadata date reads 00/00/0000.",
    observation:
      "Two coastal survey layers sit aligned on the lighthouse tower footprint, yet the rocky jetty and reef shoreline shear apart by 8.9 metres. A hand-drawn pencil bearing, 248° — UNCLOSED, sits unlabelled in the margin. The file metadata date reads 00/00/0000: a print pulled to the carrel's local queue, not an accessioned holding.",
    interpretation:
      "The tower is the common datum both surveys agree on; the disagreement lives in the seaward geometry — jetty, reef, shoreline. The 248° pencil bearing matches the bearing Hale took through the gallery glass in 1942 (SE-01) against charts that swear 254°.",
    mundaneResolution:
      "A diverged layer pair is ordinary archival material: two surveys at different epochs, one datum shift (WGS84 vs NAD27 accounts for ~90 m systematic, not this local shear), and a pencil annotation by a surveyor who measured the reef line himself. Nothing about the print requires the tower, the reef, or the paper to have moved.",
    residual:
      "After Case 01, the investigator's live traverse (SE-05) reproduces Callaghan's pin coordinates to centimetres and the same 8.9 m / 6.1° failure to close against the 1942 chart. The overlay's shear is therefore not a printing or datum artefact the investigator can retire.",
    rejected: [
      "Rejected: datum-shift explanation — checked by Callaghan in 1994 (declination 19°E; NAD27/WGS84 shift) and insufficient in form: it cannot shear the jetty relative to the tower within one local loop.",
      "Rejected: that the 00/00/0000 date proves fabrication — it proves only that the print was never accessioned; the geometry it carries is independently reproduced in the field.",
    ],
    sections: [
      {
        heading: "Overlay plate",
        body: "Layer A and Layer B registered on the tower footprint circle. Jetty/reef shoreline offset between layers: 8.9 m. Margin pencil: \"248° — UNCLOSED\".",
        fields: [
          ["Registered on", "Lighthouse tower footprint"],
          ["Shear", "Jetty & reef layers, 8.9 m"],
          ["Margin bearing", "248° (pencil, unlabelled)"],
          ["Metadata date", "00/00/0000"],
        ],
      },
      {
        heading: "Post-Case-01 live comparison",
        body: "With SE-05 recorded, the CRT plate gains the investigator's traverse: two independent runs agree to 1.8 cm with each other and with Callaghan's M.C. #2 pin, and fail to close against the 1942 coastal chart by the same 8.9 m / 6.1° reef shear. The plate is not altered; the comparison is appended beneath it.",
        unlockCondition: caseCompleted("case-01"),
      },
    ],
    surfaces: ["carrel", "aris", "tablet"],
    keywords: ["overlay", "shear", "248", "crt", "st elmo", "jetty", "reef", "prologue"],
    unlockCondition: flag(F.carrelCrtAccessed),
  },
  {
    id: "PR-03",
    title: "A.R.I.S. provenance records — Callaghan & the 1942 closure",
    designation: "REC-1994-0811 · CIV-2004-1019 · SIT-1942-0314",
    caseId: "case-01",
    author: "Greater Archive Registry (A.R.I.S. index)",
    date: "1942–2004",
    summary:
      "Three registry holdings establish the human chain: Callaghan's November 1994 contract and his refusal to smooth the closure error; his October 2004 death in Astoria; and St. Elmo's 14 March 1942 closure under Thomas Hale.",
    observation:
      "REC-1994-0811 records Martin Callaghan (1949–2004) engaged in November 1994 for a routine baseline check at St. Elmo Headland, refusal to distribute the +8.9 m horizontal residual, dispute by the Directorate, file marked UNRECONCILED. CIV-2004-1019 records natural causes, Astoria, October 2004, and transit #14 returned by his daughter Claire. SIT-1942-0314 records the Coast Guard closure of 14 March 1942, final keeper Thomas Hale, mains severed at the cellar bulkhead.",
    interpretation:
      "The 1994 reel (PR-01) was not lost: it was filed. Callaghan measured a loop that closed cleanly on its own pins (1.4 cm) and refused to average an 8.9 m disagreement with the 1942 chart into either dataset. The Directorate would not sign an unclosed map. A clerk placed the reel in the unreconciled tray, where it sat in the logger transport for thirty years.",
    mundaneResolution:
      "Bureaucracy, fully documented: a three-week contract, no renewals, one disputed invoice, one unindexed reel. Helen Lind's summary stands — thirty years of ordinary filing looks like a conspiracy from far enough back.",
    residual:
      "The registry can explain why the tape was never indexed. It cannot explain why the measurement Callaghan refused to smooth is reproduced by an independent traverse thirty years later (SE-05).",
    rejected: [
      "Rejected: that Callaghan was dismissed for incompetence — the contract record cites the refused adjustment, not error; his own loop closure was 1.4 cm.",
      "Rejected: that the file's UNRECONCILED status implies the measurement was judged wrong — it records that neither party would move, which is a different statement.",
    ],
    sections: PR03_SECTIONS,
    surfaces: ["aris", "carrel", "tablet"],
    keywords: ["callaghan", "rec-1994-0811", "civ-2004-1019", "sit-1942-0314", "provenance", "contract", "astoria"],
    unlockCondition: flag(F.arisQueried),
  },
  {
    id: "PR-04",
    title: "Case 01 folder — St. Elmo Headland, closed 1942 / review 1994 (incomplete)",
    designation: "ST. ELMO HEADLAND — CLOSED 1942 / REVIEW 1994 (INCOMPLETE)",
    caseId: "case-01",
    author: "Registry intake; unsigned transfer slip",
    date: "1942 / 1994",
    summary:
      "The manila folder on the Carrel 7-B desk: 1942 decommissioning summary and an unsigned transfer slip placing the incomplete review file on the investigator's desk.",
    observation:
      "A manila folder stamped ST. ELMO HEADLAND — CLOSED 1942 / REVIEW 1994 (INCOMPLETE). Inside: the 1942 decommissioning summary and an unsigned transfer slip. No covering memo, no accession stamp, no named sender.",
    interpretation:
      "Someone — the registry does not record who — judged the 1994 review unfinished and routed it to the incoming surveyor's carrel rather than back to open stacks. The folder is an invitation with the institution's name filed off.",
    mundaneResolution:
      "Incomplete files migrate to whoever holds the desk. Transfer slips go unsigned when the routing officer is also the recipient's supervisor and sees no need for ceremony.",
    residual:
      "The slip's anonymity is itself unreconciled: neither Helen Lind nor the registry index claims the routing. It remains the only prologue document with no provenance at all.",
    rejected: [
      "Rejected: that the folder was planted as a lure — its contents are the ordinary, incomplete residue of the 1994 review, and everything checkable in it checks out against A.R.I.S. (PR-03).",
    ],
    sections: [
      {
        heading: "Folder contents",
        body: "",
        fields: [
          ["Cover stamp", "CLOSED 1942 / REVIEW 1994 (INCOMPLETE)"],
          ["Enclosure 1", "1942 decommissioning summary (SIT-1942-0314)"],
          ["Enclosure 2", "Unsigned transfer slip — no sender named"],
          ["Accession stamp", "None"],
        ],
      },
    ],
    surfaces: ["carrel", "tablet"],
    keywords: ["folder", "transfer slip", "st elmo", "incomplete", "prologue"],
    unlockCondition: flag(F.carrelCrtAccessed),
  },
  {
    id: "AR-01",
    title: "Carrel 7-B Schopenhauer portrait (A.K., 1981)",
    designation: "A.K., 1981",
    caseId: null,
    author: "Hung by retired Director Arthur Kemp, 1981; 1859 lithograph",
    date: "1859 / 1981",
    summary:
      "An 1859 lithograph of Arthur Schopenhauer in a worn walnut frame, hung slightly crooked above the carrel panelling with a brass tag: \"A.K., 1981.\" The back of the frame — Kemp's pencil note and Callaghan's tucked 1994 slip — is revealed only after Kemp's 1995 memo is read.",
    observation:
      "Front: the philosopher, the worn frame, the slight crook, the brass tag. Nothing in the registry explains why a pessimistic German philosopher hangs in a geography carrel, except Helen's remark that Kemp said the portrait kept him honest.",
    interpretation:
      "Front-of-frame, the portrait is a private discipline object: a retired director's reminder to its next occupant. Its meaning is archival rather than decorative — Kemp chose the one text about the limits of a field of vision for a building full of surveyors.",
    mundaneResolution:
      "A man hung a print he liked in his office in 1981 and left it, tag and crook intact, for whoever drew Carrel 7-B next. No mechanism beyond habit and regard is required.",
    residual:
      "What the back of the frame carries (below, once Kemp's memo is read) connects the portrait to both the Archive's own cadastre discrepancy and Callaghan's refusal — a coincidence of placement the registry has never annotated.",
    rejected: [
      "Rejected: that the crook of the hang is a survey datum — it is a crook; the Archive's +1.40 m discrepancy (AR-02) is measured in metres of masonry, not in frame tilt.",
    ],
    sections: [
      {
        heading: "Back of frame — Kemp's pencil note",
        body: "\"Every man takes the limits of his own field of vision for the limits of the world.\" — pencil, in Arthur Kemp's hand, on the backing board.",
        unlockCondition: flag(F.kempMemoRead),
      },
      {
        heading: "Back of frame — Callaghan's tucked slip (1994)",
        body: "\"Leave the gap in ink. Someone later will know you didn't cheat.\" — folded slip in Martin Callaghan's hand, tucked behind the backing board, dated by its paper stock and his November 1994 presence at the headland.",
        unlockCondition: flag(F.kempMemoRead),
      },
    ],
    surfaces: ["carrel", "archive-tablet", "tablet"],
    keywords: ["schopenhauer", "kemp", "portrait", "carrel 7-b", "callaghan slip", "field of vision"],
    unlockCondition: flag(F.schopenhauerInspected),
  },
  {
    id: "AR-02",
    title: "Kemp's 1995 resignation memo & the +1.40 m cadastre discrepancy",
    designation: "MEMO 1995 — A. KEMP",
    caseId: null,
    author: "Arthur Kemp, Director (retiring)",
    date: "1995",
    summary:
      "Kemp's resignation memo explains the open clearance code left on the investigator's desk and records the Archive's own unreconciled measurement: Floor 3's internal span is 1.40 m wider than Floor 1's exterior masonry permits.",
    observation:
      "The memo, read on Floor 1 after the Director's desk and laser-prism check: Kemp resigned rather than sign a cadastre that reconciled figures he had measured twice and found irreconcilable — Floor 3 internal span exceeding the Floor 1 exterior masonry dimension by 1.40 m. He left Carrel 7-B's open clearance code on the desk deliberately.",
    interpretation:
      "The pattern the investigator has been carrying between field sites — an interior measure that exceeds its exterior by a fixed, repeatable amount (Falkenruh +2.2 m, Vallencourt +11.4 m, St. Elmo +8.9 m of shear) — exists inside the institution that keeps the files. Kemp's memo converts the Archive from referee to specimen.",
    mundaneResolution:
      "Every mundane candidate is named and set aside in the memo itself: later lining of the Floor 3 walls, masonry measurement convention (face vs arris), and stair-tower encroachment each account for centimetres, and Kemp — a surveyor before he was a director — measured for all three before resigning over the remainder.",
    residual:
      "+1.40 m, interior-vs-exterior, inside a standing, surveyed, inhabited building. It is the only residual in the entire investigation that can be re-measured any working day, and the registry has filed it as unsmoothed — on purpose.",
    rejected: [
      "Rejected: wall-lining build-up as a full explanation — measured faces already exclude it (AR-02 fields).",
      "Rejected: that Kemp left the clearance code carelessly — the memo states the bequest plainly, with the portrait (AR-01) as its accompanying instruction.",
    ],
    sections: [
      {
        heading: "Cadastre figures",
        body: "",
        fields: [
          ["Floor 3 internal span", "Measured between finished faces"],
          ["Floor 1 exterior masonry", "Measured face-to-face on the street elevation"],
          ["Discrepancy", "+1.40 m (interior exceeds exterior)"],
          ["Status", "Unreconciled — recorded unsigned by the Director, 1995"],
        ],
      },
      {
        heading: "Bequest",
        body: "Memo closes with the Carrel 7-B clearance code left open on the investigator's desk and a single instruction: measure the building the way Martin Callaghan measured the headland — twice, in ink, unsmoothed.",
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["kemp", "resignation", "memo", "cadastre", "1.40", "floor 1", "director"],
    unlockCondition: allOf(
      caseCompleted("case-05"),
      anyOf(tool("floor1-director"), flag(F.directorDeskInspected)),
    ),
  },
  {
    id: "AR-03",
    title: "Basement B Cage B.22 — 1879 pre-charter survey fragment",
    designation: "CAGE B.22 · 1879",
    caseId: null,
    author: "Pre-charter surveyors of the Meridian circle",
    date: "1879",
    summary:
      "A fragment in Cage B.22, fifteen years before the Trust's 1894 charter: early surveyors already tracking unclosed traverses, and the two-key rule for Vault B.90 stated in the same hand.",
    observation:
      "Cage B.22 holds an 1879 survey fragment: field notes recording traverses that would not close, annotated without adjustment, in the same ink discipline Callaghan later refused to abandon. Beside the Vault B.90 door, the brickwork carries a bolted brass date stamp: M.T. 1879 — fifteen years before the official plaque upstairs (1894).",
    interpretation:
      "The Trust did not acquire its problem late. The pre-charter circle existed to do one thing — walk lines, record closures honestly, and keep the residuals — and the 1894 charter later gave a building, a registry and a directorate to what had been a practice.",
    mundaneResolution:
      "An 1879 date stamp predating an 1894 charter needs no mystery: unincorporated circles of practitioners precede their charters routinely, and the plaque records the legal act, not the first handshake. The fragment's survival in B.22 is ordinary basement storage.",
    residual:
      "The 1879 notes record the same class of unclosed traverse the investigator now measures at St. Elmo, Falkenruh and Vallencourt — before the seismographs, before the lamps, before any of the site-specific explanations existed. What persisted across 1879, 1942 and 1994 is not a device; it is a discrepancy and a discipline for recording it.",
    rejected: [
      "Rejected: that B.22's fragment is a forgery planted for inquietude — paper, ink and hand are consistent with the cage's other 19th-century holdings and predate every interested party.",
      "Rejected: that the 1879 stamp proves the charter plaque false — both can be true; institutions routinely date from incorporation, not origin.",
    ],
    sections: [
      {
        heading: "Two-key rule (as inked on the fragment)",
        body: "Vault B.90 opens to two keys held separately: the Records custody key (Helen Lind's office) and the instrument log sign-off (Tomasz Kowalski's bench). Neither key alone opens anything; neither holder may delegate. Stated 1879, never amended.",
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["cage b.22", "1879", "pre-charter", "vault b.90", "two keys", "basement b"],
    unlockCondition: anyOf(caseCompleted("case-12"), flag(F.basementBAuditChosen)),
  },
  {
    id: "AR-04",
    title: "Basement B Vault B.90 — 1879 Pre-Charter Ledger & Floor 4 Observatory Key",
    designation: "B.90 · TWO KEYS REQUIRED",
    caseId: "case-15",
    author: "Meridian circle (1879); released by Helen Lind & Tomasz Kowalski",
    date: "1879",
    summary:
      "Inside Vault B.90, after St Kilda (SK-05): the 1879 Pre-Charter Ledger confirming the Trust began as surveyors tracking unclosed traverses, and the Floor 4 Observatory Key.",
    observation:
      "Two keys, two holders, one opening: Helen Lind provides the Records custody key, Tomasz Kowalski unlocks the instrument log. Inside: the bound 1879 Pre-Charter Ledger — the master record of the circle's unclosed traverses — and a single labelled key: FLOOR 4 OBSERVATORY.",
    interpretation:
      "The ledger is the institution's true founding document: before charter, plaque or building, there was a book in which unclosed lines were entered and left unclosed. Every case file the investigator carries is, structurally, a continuation of its entries.",
    mundaneResolution:
      "Custody mechanics are entirely ordinary — two authorised holders, two keys, a signed release. That the contents predate the Trust's own founding story is a cataloguing embarrassment, not a physical impossibility.",
    residual:
      "The ledger's earliest entries record residuals of the same signed character as the modern cases, entered by men with chains, theodolites and boats. Bridging 1879 to 1994 requires no mechanism to be named in this record — FN-01 exists precisely to state what can and cannot be claimed across that span.",
    rejected: [
      "Rejected: single-key or delegated opening — the two-key rule (AR-03) has never been amended and both holders performed their part in person.",
    ],
    sections: [
      {
        heading: "Ledger opening entry (1879, abridged)",
        body: "\"Entered without adjustment, per standing practice. The line does not close. It is written as walked.\" — first leaves of the Pre-Charter Ledger; subsequent entries continue in multiple hands to the present volume.",
      },
      {
        heading: "Key",
        body: "One brass key, labelled FLOOR 4 OBSERVATORY, on a registry ring inside the vault door. No second key is recorded for the Observatory.",
        fields: [
          ["Custody key", "Helen Lind — Records Custodian"],
          ["Instrument sign-off", "Tomasz Kowalski — Systems & Instruments Technician"],
          ["Contents", "1879 Pre-Charter Ledger; Floor 4 Observatory Key"],
        ],
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["vault b.90", "1879", "ledger", "observatory key", "two keys", "helen", "tomasz"],
    unlockCondition: allOf(
      caseCompleted("case-15"),
      evidenceObserved("SK-05"),
      tool("vault-b90"),
      flag(F.helenCustodyRelease),
      flag(F.tomaszInstrumentSignOff),
    ),
  },
  {
    id: "FN-01",
    title: "Floor 4 Observatory — Final Comparative Traverse (Cases 01–15)",
    designation: "FINAL COMPARATIVE TRAVERSE",
    caseId: null,
    author: "Investigator, Floor 4 Observatory",
    date: null,
    summary:
      "The weather-sealed dome opened, the brass refracting telescope aligned, and the fifteen cases cross-checked on one plate: what is Verified, what is Mundane/Rejected, and what remains Unreconciled.",
    observation:
      "From the Observatory plate, every case residual is entered in one hand: St. Elmo +8.9 m / 6.1° and the 6.0 s interval; Falkenruh +2.2 m; Borovsko +1.45 m after datum correction; Vallencourt +11.4 m; the tidal phase lags at Gedi and Borovsko; Voron-2's Atlantic azimuth; St Kilda's 1892 marginal benchmark. Each line is marked Verified, Mundane/Rejected with its reason, or Unreconciled.",
    interpretation:
      "No single mechanism is asserted across the fifteen. What the traverse establishes is narrower and stronger: the residuals are not artefacts of one instrument, one surveyor, one epoch or one coastline. They recur under independent re-measurement — the only claim the plate makes, and it makes it case by case.",
    mundaneResolution:
      "The majority of each case file resolves mundanely and is stamped so: smuggling and time-zone clerks at Canfranc, water tables at Gedi, renovations at Vallencourt, a corroded ground strap at St. Elmo. The traverse preserves those resolutions rather than overwriting them.",
    residual:
      "The Unreconciled column, entered in the investigator's own hand, unsmoothed: the 6.0 s cadence at St. Elmo and Voron-2; the interior excesses at Falkenruh, Vallencourt and the Archive itself; the 1892/1994 bearing agreement across two oceans.",
    rejected: [
      "Rejected: a unified mechanism — the plate explicitly refuses one; Paul Brenner's comparative enthusiasm is recorded as interpretation, not finding.",
      "Rejected: dismissing the residuals as accumulated survey error — error does not reproduce to centimetres under independent re-traverse (SE-05, VL-04).",
    ],
    sections: [
      {
        heading: "Method",
        body: "Brass refracting telescope and observation plate, dome shutter opened to the weather. Each case entered from its archived file — no case re-walked, no figure re-averaged. Discrepancies between case files are left standing where they occur.",
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["observatory", "final traverse", "comparative", "fn-01", "residuals"],
    unlockCondition: allOf(tool("vault-b90"), tool("observatory"), flag(F.vaultB90Opened)),
  },
  {
    id: "FN-02",
    title: "The Archive's own +1.40 m — unreconciled cadastre note",
    designation: "CADASTRE NOTE — FLOOR 1 / FLOOR 3",
    caseId: null,
    author: "Investigator, checked against Kemp (AR-02)",
    date: null,
    summary:
      "Checked from Floor 4 down through Floor 3's corridor against Floor 1's exterior masonry: the Archive confirms Kemp's 1995 figure — its own internal span exceeds its exterior by 1.40 m, right beneath the investigator's boots.",
    observation:
      "Floor 3 internal span measured between finished faces; Floor 1 exterior masonry measured on the street elevation. Difference: +1.40 m, agreeing with Kemp's 1995 memo (AR-02) within the tolerance of the building's own fabric movement. The building the registry occupies is the sixteenth unclosed traverse in the file.",
    interpretation:
      "The institution has never stood outside its own subject matter. Kemp resigned over this figure; Callaghan filed his over the headland's. The Final Traverse (FN-01) therefore ends where the investigation began: in Carrel 7-B, under the portrait.",
    mundaneResolution:
      "The mundane candidates (lining build-up, measurement convention, stair encroachment) were measured and exhausted by Kemp in 1995 and re-checked now; they account for centimetres of the 1.40 m. The note records them as rejected, individually, rather than waving at them.",
    residual:
      "+1.40 m, in a standing, inhabited, repeatedly surveyed building, reproduced across thirty years by two surveyors who refused to adjust it. Entered unreconciled, in ink, per standing practice since 1879 (AR-04).",
    rejected: [
      "Rejected: re-measurement convention (face vs arris) as a full account — measured faces already exclude it.",
      "Rejected: that the discrepancy is a narrative device of the filed cases — it is measurable in the building the player is standing in.",
    ],
    sections: [
      {
        heading: "Relation to case edges",
        body: "Wall-map edges archive↔st-elmo, archive↔falkenruh and archive↔vallencourt remain Tentative after FN-02: a shared signed character is documented; a shared cause is not asserted.",
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["1.40", "cadastre", "archive itself", "fn-02", "floor 3", "floor 1"],
    unlockCondition: allOf(
      tool("observatory"),
      flag(F.observatoryAscended),
      anyOf(flag(F.kempMemoRead), tool("floor1-director")),
    ),
  },
  {
    id: "FN-03",
    title: "Custody filing — the three dispositions",
    designation: "EXPEDITION REGISTER — FINAL STAMP",
    caseId: null,
    author: "Investigator, Floor 1 Boardroom (Helen Lind, Tomasz Kowalski, Nadia Osei, Paul Brenner present)",
    date: null,
    summary:
      "The Expedition Register receives one permanent stamp — Open Record, Restricted Custody, or Distributed Custody — recording what becomes of the full fifteen-case ledger, its mundane resolutions, its rejected hypotheses and its unreconciled residuals.",
    observation:
      "Round the boardroom table the four colleagues state the costs plainly: provenance against smoothing (Helen), publication against secrecy (Paul), living communities near the sites against open doors (Nadia), and instruments that measure without explaining (Tomasz). The investigator stamps one disposition. It cannot be re-stamped.",
    interpretation:
      "The choice is about custody, not truth: all three dispositions carry the same figures, the same rejections and the same residuals. They differ in who may test them, who bears the risk of exposure, and whether any single institution can ever bury the file again — the fate of the 1994 reel (PR-01) being the standing warning.",
    mundaneResolution:
      "Distributed Custody (the recommended default) is deliberately unglamorous: certified holdings shared between the Archive, local heritage stewards and independent geodetic institutes under shared agreements — harder to coordinate, impossible for one institution to own or erase alone.",
    residual:
      "Whichever stamp is chosen, the Unreconciled column (FN-01) travels with the files unchanged. Helen's closing line for the record: \"That will have to be enough.\"",
    rejected: [
      "Rejected: stamping a disposition that suppresses the residuals or the rejected hypotheses — all three lawful options publish the full ledger internally; they differ in audience and custody, not in content.",
      "Rejected: indefinite deferral — the Register requires the stamp; an unfiled investigation is what happened to Callaghan's reel.",
    ],
    sections: [
      {
        heading: "Ending A — Open Record",
        body: "Publish the full 15-case ledger — raw traverses, mundane resolutions, rejected hypotheses, unreconciled residuals — for open scientific scrutiny. Accepts the risk of public over-interpretation and site traffic.",
      },
      {
        heading: "Ending B — Restricted Custody",
        body: "Originals remain inside the Meridian Trust under strict provenance and site-protection rules. Preserves safety and order; risks institutional blind spots and secrecy — the failure mode of PR-01.",
      },
      {
        heading: "Ending C — Distributed Custody (recommended default)",
        body: "Originals and certified copies distributed across the Archive, local heritage stewards and independent geodetic institutes under shared custody agreements. Harder to coordinate; impossible for any single institution to own or erase alone.",
      },
    ],
    surfaces: ["aris", "carrel", "tablet", "archive-tablet"],
    keywords: ["ending", "custody", "open", "restricted", "distributed", "fn-03", "register"],
    unlockCondition: allOf(flag(F.finalTraverseRun), { kind: "endingSelected" } as UnlockCondition),
  },
];

export function archiveRecordById(id: string): NarrativeRecord | undefined {
  return ARCHIVE_RECORDS.find((record) => record.id === id);
}

export function isArchiveRecordUnlocked(
  record: NarrativeRecord,
  snapshot: NarrativeSnapshot,
): boolean {
  return evaluateUnlockCondition(record.unlockCondition, snapshot);
}

/** All records whose gate passes under the snapshot, in registry order. */
export function unlockedArchiveRecords(snapshot: NarrativeSnapshot): NarrativeRecord[] {
  return ARCHIVE_RECORDS.filter((record) => isArchiveRecordUnlocked(record, snapshot));
}

/** Unlocked records exposed on one surface. */
export function unlockedArchiveRecordsForSurface(
  surface: NarrativeSurface,
  snapshot: NarrativeSnapshot,
): NarrativeRecord[] {
  return unlockedArchiveRecords(snapshot).filter((record) => record.surfaces.includes(surface));
}

/** Sections of a record visible under the snapshot (gated sections withheld). */
export function visibleRecordSections(
  record: NarrativeRecord,
  snapshot: NarrativeSnapshot,
): NarrativeRecordSection[] {
  return record.sections.filter((section) =>
    evaluateUnlockCondition(section.unlockCondition ?? null, snapshot),
  );
}

/** The custody disposition stamped in FN-03, if any. */
export function stampedEnding(snapshot: NarrativeSnapshot): EndingSelection | null {
  return snapshot.endingSelection;
}
