import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, tool, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

const case02LegacyEvidence: Evidence[] = [
  {
    id: "E-201",
    caseId: "case-02",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "falkenruh-admission-registry-1938",
    claim: "Clinical admission registers for Patient Pavilion Ward B-3 end abruptly in November 1938 without discharge receipts, patient transfer notices, or mortuary certificates.",
    observedBy: "SOURCE",
    provenance: "Main Sanatorium Registry Office, Filing Cabinet A-4",
    epistemicState: "UNKNOWN",
    tags: ["primary", "historical", "admission-register", "patient-records"],
  },
  {
    id: "E-202",
    caseId: "case-02",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "falkenruh-surgical-theater-ledger-1941",
    claim: "Surgical Pavilion Theater 1 log documents nocturnal pulmonary thoracoplasties performed with unindexed patient serial numbers and redacted surgeon signatures.",
    observedBy: "SOURCE",
    provenance: "Surgical Pavilion Operating Theater 1 Console",
    epistemicState: "UNKNOWN",
    tags: ["clinical", "surgical", "anomalous-records", "pulmonary"],
  },
  {
    id: "E-203",
    caseId: "case-02",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "falkenruh-heating-tunnel-manifest-1944",
    claim: "Boilerhouse Fernwärmetunnel steam manifold gauges and valve manifests indicate continuous pressurized steam distribution to subterranean sector E long after campus surface evacuations.",
    observedBy: "INVESTIGATOR",
    provenance: "Heizkraftwerk Central Distribution Manifold",
    epistemicState: "UNKNOWN",
    tags: ["infrastructure", "heating-tunnel", "steam-valve", "discrepancy"],
  },
  {
    id: "E-204",
    caseId: "case-02",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "falkenruh-director-vault-memorandum",
    claim: "Directorial memorandum instructs immediate walling-off of the lower basement archival vault beneath Administration and transfer of experimental therapy case files to sealed iron casework.",
    observedBy: "INVESTIGATOR",
    provenance: "Administrative Building Subterranean Records Vault",
    epistemicState: "UNKNOWN",
    tags: ["administrative", "memorandum", "classified-vault", "closure"],
  },
];

export const case02NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "FK-01",
    caseId: "case-02",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "falkenruh-1938-admission-transfer-register",
    claim: "The 1938 clinical admission and ward transfer register moves patients from Ward B-2 to Room 44 (North Hydrotherapy) in the same week Room 44 is logged as a coal-chute vestibule and a linen store.",
    observedBy: "SOURCE",
    provenance: "Falkenruh Administration Wing registry (FalkenruhAdministration)",
    epistemicState: "UNKNOWN",
    tags: ["primary", "register", "ward-transfer", "room-44", "1938"],
    observation:
      "The register's transfer column sends a run of Ward B-2 patients to Room 44 (North Hydrotherapy) across one week in 1938. The same week's inventories log Room 44 as a coal-chute vestibule and, separately, as a linen store. Three ministries ran Falkenruh across its life; Herr Richter (heritage caretaker): “Every time a new director arrived, they painted over the door numbers and renamed the laundry room Hydrotherapy C. People love a secret wing. Usually it's just bad filing.”",
    interpretation:
      "The triple identity of Room 44 is a filing artefact first and a mystery second: successive administrations reused numbers while renaming rooms by function. The register proves patients were moved and paperwork was sloppy; it does not by itself prove a hidden ward existed.",
    mundaneResolution:
      "Bureaucratic room-renaming across the 1904, 1927 and 1938 regimes (FK-02), plus renovation invoices for bricked-over coal chutes, accounts for roughly 80% of the missing-ward puzzle. Richter's testimony and the invoices converge on the same mundane story.",
    residual:
      "The transfer volume into Room 44 in that single week is larger than renaming alone comfortably absorbs, and the register gives no discharge or death entries to balance it. The residual is documentary, not architectural — until FK-03/FK-04 measure the building.",
    rejected: [
      "Rejected: a purpose-hidden ward proved by the register alone — the paper trail is exactly what three renaming regimes would produce.",
      "Rejected: forged entries — hands, inks and pagination are continuous with the surrounding years; sloppy is not the same as fabricated.",
    ],
    backtrackNotes: [
      {
        label: "UV pass — bleached transfer annotations",
        body: "Under the portable UV lamp (available after Sedlec, Case 05), a bleached column on the transfer pages resolves into faint ward-transfer annotations erased by chemical washing. The erasure is administrative — a later hand tidying the 1938 mess — over contemporaneous ink: concealment by clerks, not proof of a hidden room.",
        unlockCondition: tool("uv-lamp"),
      },
    ],
    unlockCondition: flag("case02.admission-register-inspected"),
  },
  {
    id: "FK-02",
    caseId: "case-02",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "falkenruh-blueprints-1904-1927-1938",
    claim: "The 1904, 1927 and 1938 blueprints are individually crisp but cannot be stacked on one grid without intersecting load-bearing brick piers.",
    observedBy: "SOURCE",
    provenance: "Main Sanatorium office architectural plans (FalkenruhMainSanatorium)",
    epistemicState: "UNKNOWN",
    tags: ["blueprints", "1904", "1927", "1938", "grid", "cartography"],
    observation:
      "Three complete plan sets, each internally consistent, each drawn to a slightly different datum. Laid over one another they disagree in the surgical wing: walls that are load-bearing in 1904 pass through operating rooms in 1938, and pier lines cross without respecting one another. The drawings themselves are honest draughtsmanship of three different buildings-as-recorded.",
    interpretation:
      "The plans are three snapshots of a building repeatedly re-planned under three ministries, surveyed to different datums. Their mutual incompatibility is the expected signature of renovation, not tampering: what changed between sheets is exactly what the renovation invoices say changed.",
    mundaneResolution:
      "Datum differences plus documented renovations (blocked coal chutes, renamed hydrotherapy rooms, surgical wing extensions) reconcile the sheets once each is reduced to its own datum. The 80% mundane account of Case 02 rests here.",
    residual:
      "Once all three sheets are datum-reduced, a stubborn remainder persists in the tunnel/surgical junction measured physically in FK-03: 2.2 m of masonry thickness with no room on any sheet to put it in.",
    rejected: [
      "Rejected: that one of the three sheets is a forgery — paper, draughting conventions and amendment layers are period-consistent for all three.",
      "Rejected: forcing all three onto a single modern grid and calling the misfits anomalies — that manufactures residuals the datum reduction removes.",
    ],
    unlockCondition: flag("case02.blueprints-inspected"),
  },
  {
    id: "FK-03",
    caseId: "case-02",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "falkenruh-tunnel-surgical-traverse",
    claim: "The tablet traverse through the underground service tunnel proves the Surgical Pavilion operating theatre matches the 1904 room dimensions at the 1938 coordinate offset — leaving 2.2 metres of unaccounted masonry between corridor and exterior wall.",
    observedBy: "INVESTIGATOR",
    provenance: "Bathhouse → Underground Network → Surgical Pavilion traverse (FalkenruhUndergroundNetwork)",
    epistemicState: "UNKNOWN",
    tags: ["traverse", "tunnel", "surgical-wing", "2.2m", "residual"],
    observation:
      "The traverse is walked in darkness and haste: bolt-cutters in the bathhouse wing where two copper strippers work the pipes, and above the tunnel the slow wet pacing of the upper-floor footsteps — stopping, as ever, half a second late. Measured tablet-to-tape: the operating theatre's internal dimensions are the 1904 room; its position is the 1938 offset. Between its corridor wall and the building's exterior there are 2.2 metres of solid, surveyed masonry thickness that no blueprint (FK-02) allocates.",
    interpretation:
      "The building is telling the truth twice, in two different years, about the same room. Dimension from one era, position from another, and a 2.2 m slab of wall between them that belongs to neither plan. The traverse converts Falkenruh from a filing puzzle into a measurement: the discrepancy is in the masonry, not the paperwork.",
    mundaneResolution:
      "Partial: wartime walling-off work (the director's memorandum in the legacy file) thickened selected walls, and pipe-chase voids account for some thickness — but the surveyed 2.2 m at this junction exceeds the documented thickening by a wide, repeated margin.",
    residual:
      "+2.2 m interior excess at Falkenruh — the second instance of the pattern (after St. Elmo's shear, before Vallencourt's +11.4 m and the Archive's own +1.40 m). Entered on the wall map archive↔falkenruh as Tentative.",
    rejected: [
      "Rejected: lone-investigator traverse error — the loop closes cleanly on its own pins; the excess is between the room and the exterior wall, not inside the measurement.",
      "Rejected: a concealed chamber inside the 2.2 m — the masonry is solid where probed; thickness, not a void, is what the survey finds.",
    ],
    unlockCondition: flag("case02.tunnel-traverse-complete"),
  },
  {
    id: "FK-04",
    caseId: "case-02",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "falkenruh-1934-glass-plate-ward-photograph",
    claim: "A pristine 1934 glass negative shows tall arched windows facing south into the birch grove — in a room whose south wall is solid 1904 load-bearing brick on both sides.",
    observedBy: "INVESTIGATOR",
    provenance: "Surgical Pavilion darkroom shelf glass plate; verified later on the Floor 2 photographic lightbox with Paul Brenner",
    epistemicState: "UNKNOWN",
    tags: ["photographic", "glass-plate", "1934", "lightbox", "south-window"],
    observation:
      "The glass plate is undamaged, correctly exposed, and shows a ward interior with tall arched windows on the garden side, birch crowns beyond the glass, and the German word RUHE on a wall sign reading left-to-right. The room photographed is FK-03's surgical space; its south wall today is unbroken 1904 brick on both faces, mortar original lime, no opening ever cut or re-blocked.",
    interpretation:
      "The photograph is either a flipped negative, a photograph of somewhere else, or a record of a window the wall never had. Each mundane candidate is testable: flip from the sign's lettering, place from the room's surviving fixtures, opening from the masonry fabric. FK-04 is the rare anomaly that arrives with its own controls.",
    mundaneResolution:
      "None survives testing (see backtrack). Negative-flip, wrong-room and bricked-up-window accounts are each examined and retired on the lightbox and in the fabric probe — the mundane column therefore records the tests, not a verdict.",
    residual:
      "A correctly oriented 1934 photograph of south windows inside a wall of undisturbed 1904 brick. The window existed in the photograph; it did not exist in the wall. Entered unreconciled, with Helen Lind's instruction followed: rule-outs written first.",
    rejected: [
      "Rejected: flipped negative — RUHE serif and wall-clock numerals read correctly; confirmed on the Floor 2 lightbox (backtrack).",
      "Rejected: post-war bricking-up — mortar joints are original 1904 lime with no patch boundary (FK-03 fabric).",
      "Rejected: misattributed room — fixtures in the plate match the surgical wing's surviving fittings.",
    ],
    optionalArtifact: {
      title: "Lukas's sketchbook, 1936 (Ward B-2 balcony sill)",
      body: "A water-warped sketchbook of a 19-year-old TB patient: Eurasian jays, pine cones, a nurse's crooked spectacles, drawn with care. Last page: “Nurse Clara smuggled two warm rolls up in her apron pocket today because I missed my mother's kitchen. Laughed so hard I coughed for ten minutes. Worth it. Going home to Potsdam in April.” Left on the sill where it was found; recorded, not removed.",
    },
    backtrackNotes: [
      {
        label: "Floor 2 lightbox verification",
        body: "On Floor 2's photographic lightbox with Paul Brenner: the R of RUHE is not reversed, the clock numerals are not mirrored, and the emulsion damage pattern matches a correctly oriented plate. Negative-flip ruled out in writing; post-war masonry patch ruled out by the 1904 mortar. What remains is a clean, small impossibility instead of a messy rumour (Helen Lind).",
        unlockCondition: tool("floor2-lightbox"),
      },
    ],
    unlockCondition: flag("case02.glass-plate-collected"),
  },
];


/** Store-seeded list: legacy E-201-E-204 (unchanged) followed by FK-01-FK-04. */
export const case02Evidence: Evidence[] = [...case02LegacyEvidence, ...case02NarrativeEvidence];

export const CASE02_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case02NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);


export const case02Hypotheses: Hypothesis[] = [
  {
    id: "H-201",
    caseId: "case-02",
    label: "Emergency Wartime Evacuation & Institutional Relocation",
    description: "Sanatorium operations were terminated rapidly during the 1944 wartime emergency, leaving clinical casework and utility systems sealed without formal civic closure.",
    status: "PROVISIONAL",
    supportingEvidence: ["E-201"],
    contradictingEvidence: ["E-203"],
  },
  {
    id: "H-202",
    caseId: "case-02",
    label: "Subterranean Research Immurement & Redacted Quarantine",
    description: "A specialized clinical isolation cohort was sequestered in the subterranean infrastructure, with clinical manifests intentionally expunged from the surface registry.",
    status: "PROVISIONAL",
    supportingEvidence: ["E-202", "E-203", "E-204"],
    contradictingEvidence: [],
  },
  {
    id: "H-FK-mundane",
    caseId: "case-02",
    label: "Three-Era Renaming & Renovation (Mundane, Partial)",
    description: "Room-renaming across three ministries, datum-shifted blueprints and documented renovations explain most of the missing-ward puzzle (FK-01, FK-02).",
    status: "UNKNOWN",
    supportingEvidence: ["FK-01", "FK-02"],
    contradictingEvidence: [],
  },
  {
    id: "H-FK-residual",
    caseId: "case-02",
    label: "Tunnel Offset & South Window (Residual)",
    description: "The surgical theatre sits at the 1938 offset with 1904 dimensions (+2.2 m unaccounted masonry), and a correctly oriented 1934 plate shows south windows in solid 1904 brick (FK-03, FK-04).",
    status: "UNKNOWN",
    supportingEvidence: ["FK-03", "FK-04"],
    contradictingEvidence: [],
  },
];
