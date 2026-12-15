/**
 * Case 03 — Borovsko (Central Bohemia, Czech Republic).
 *
 * BO-01–BO-04: pre-war engineering drawings on the Adriatic datum; the
 * reservoir drawdown log; the submerged Pier 2 datum rivet read with
 * Tomasz Kowalski's insulated waders; and the valley-to-deck traverse loop
 * whose +1.45 m residual survives every datum correction — re-checkable
 * with the laser prism calibrated at Ani (Case 04).
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { allOf, flag, tool, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case03NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "BO-01",
    caseId: "case-03",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "borovsko-highway-drawings-1939-1950",
    claim: "The 1939–1950 highway engineering drawings confirm the original Adriatic (Trieste) datum, +0.40 m against the modern Baltic (Kronstadt) datum used by post-war sheets.",
    observedBy: "SOURCE",
    provenance: "Survey box at Borovsko Bridge Approach",
    epistemicState: "UNKNOWN",
    tags: ["drawings", "1939", "1950", "datum", "adriatic", "baltic"],
    observation:
      "A full set of highway engineering drawings for the unfinished motorway bridge: pier schedules, deck levels and approach grades, all levelled to the pre-war Adriatic datum. Jana Dvořáková (reservoir hydrologist) at the gauging post: “Pre-war Czech plans used the Adriatic datum — Trieste. Post-war switched to the Baltic datum — Kronstadt. That's forty centimetres right there.”",
    interpretation:
      "BO-01 supplies the conversion key for the whole case. Any elevation quoted from a pre-war sheet must be reduced by 0.40 m before it may be compared with a modern Baltic-datum figure — and, crucially, the drawings state their datum openly, so the correction is arithmetic, not interpretation.",
    mundaneResolution:
      "Datum difference accounts for exactly 0.40 m of the apparent deck/benchmark conflict the Archive flagged (\"nearly two metres\"). The drawings are competent, internally consistent 1939–1950 engineering.",
    residual:
      "After the 0.40 m reduction, roughly a metre and a half of the original conflict remains unexplained — the subject of BO-04. BO-01's role is to make that remainder honest by removing everything it legitimately can.",
    rejected: [
      "Rejected: treating the old sheets as simply \"wrong\" — on their own stated datum they are right, and the investigator's pier reading (BO-03) agrees with them once reduced.",
      "Rejected: applying the 0.40 m twice (once per sheet compared) — the offset is between datums, not between documents.",
    ],
    unlockCondition: flag("case03.engineering-drawings-inspected"),
  },
  {
    id: "BO-02",
    caseId: "case-03",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "borovsko-reservoir-drawdown-log",
    claim: "Jana Dvořáková's reservoir drawdown and maintenance log — including the two-metre drawdown of 1998 for valve maintenance — cleanly explains the historic shoreline erosion and waterline staining.",
    observedBy: "SOURCE",
    provenance: "Shoreline gauging post logbooks, Želivka reservoir",
    epistemicState: "UNKNOWN",
    tags: ["reservoir", "drawdown", "maintenance", "waterline", "1998"],
    observation:
      "Operational logs from the flooded valley: seasonal levels since the Želivka dam raised the reservoir in 1975 over the 1939 bridge works, the 1998 two-metre drawdown for valve maintenance, and gauging-station readings that tie the old waterline marks on the abutments to documented pool levels. Jana: “we drew the reservoir down two metres in ninety-eight for valve maintenance. Don't trust an old waterline mark on its own.”",
    interpretation:
      "The staining and erosion that look like evidence of the bridge having sunk or shifted are pool-level history written on concrete. BO-02 retires every waterline-based elevation argument before the traverse begins — marks on walls record where the water has been, not where the structure sits.",
    mundaneResolution:
      "Full: shoreline erosion, staining bands and silt lines correspond to the logged pool levels (1975 impoundment, seasonal range, 1998 drawdown). The bridge was built in 1939, stopped for the war, and flooded from 1975 — \"nothing spooky about concrete underwater.\"",
    residual:
      "None from the shoreline evidence. BO-02's residual function is negative — it disqualifies the waterline argument so BO-04's loop must stand on the rivet and the deck benchmark alone.",
    rejected: [
      "Rejected: reading differential staining as differential settlement — the bands match logged pool levels across all piers uniformly.",
      "Rejected: the 1998 drawdown as an explanation of BO-04's vertical residual — pool level explains marks, not the surveyed height of a brass rivet above a deck benchmark.",
    ],
    unlockCondition: flag("case03.drawdown-log-read"),
  },
  {
    id: "BO-03",
    caseId: "case-03",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "borovsko-pier2-datum-rivet-hydrophone",
    claim: "Read with Tomasz's insulated waders at submerged Bridge Pier 2: the bolted 1940 brass elevation rivet gives a clean depth reading, though the hydrophone carries a low rhythmic creak matching no current or wind load.",
    observedBy: "INVESTIGATOR",
    provenance: "Submerged Pier 2 datum plate (BorovskoReservoirWater), waders + submersible hydrophone fitted by Tomasz Kowalski",
    epistemicState: "UNKNOWN",
    tags: ["pier-2", "rivet", "hydrophone", "waders", "underwater", "1940"],
    observation:
      "Cold, silted water; breath short. Algae brushed from the bolted brass rivet plate on Pier 2 — the 1940 elevation datum cast into the pier itself. The reading is clean and repeatable. Through the hydrophone, though, the pier answers with a slow rhythmic creak, periodic and load-independent: no current pattern and no wind state in BO-02's log produces it. (Tomasz, by radio, on the waders: \"Good, you brought real waders\" is Jana's line for the gear; the chamber discipline is his fitting.)",
    interpretation:
      "The rivet is the case's fixed point: a datum physically embodied in the structure, immune to pool-level history (BO-02) and reducible by BO-01's datum key. The hydrophone creak is recorded as observed and left uninterpreted — a periodic structural sound is data, not yet a finding.",
    mundaneResolution:
      "The elevation reading itself is ordinary underwater survey work (compare SE-06's wader work at St. Elmo). Thermal contraction and silt-load creaks in submerged concrete are plausible mundane sources for the sound, and are recorded as candidates, not conclusions.",
    residual:
      "The rivet-to-deck vertical discrepancy that BO-04 measures (+1.45 m afterdatum reduction) is anchored here: whatever explains it must explain why a datum cast into Pier 2 sits 1.45 m from where the deck benchmark says it should.",
    rejected: [
      "Rejected: a misread rivet — the plate is bolted, stamped and re-read; depth agrees across two descents.",
      "Rejected: treating the hydrophone creak as evidence for the vertical residual — no mechanism is asserted between a sound and a height; the log keeps them in separate columns.",
    ],
    unlockCondition: allOf(tool("waders"), flag("case03.pier2-rivet-read")),
  },
  {
    id: "BO-04",
    caseId: "case-03",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "borovsko-valley-deck-traverse-loop",
    claim: "After the 0.40 m Adriatic→Baltic reduction, a repeatable +1.45 m vertical discrepancy remains between the submerged Pier 2 rivet and the intact upper-deck benchmark — with zero settling or fracture in the reinforced concrete piers.",
    observedBy: "INVESTIGATOR",
    provenance: "Valley-to-deck traverse loop: shoreline → bridge deck → far embankment benchmark (BorovskoValleyTerrain)",
    epistemicState: "UNKNOWN",
    tags: ["traverse", "loop", "1.45m", "vertical-residual", "datum-corrected"],
    observation:
      "The loop is walked shoreline-to-deck-to-embankment in valley mist: down to BO-03's rivet elevation, up the pier faces to the deck benchmark, across to the far embankment mark. The piers show no settlement cracking, no shear displacement, no fracture pattern that could move a datum 1.45 m. With BO-01's 0.40 m datum reduction applied, the loop still fails to close vertically by +1.45 m — repeatably, in both directions of travel.",
    interpretation:
      "Every mundane term in the elevation budget is now on the table and spent: datum (0.40 m, BO-01), pool history (BO-02), structural movement (none observed). What remains is a vertical interior excess in a bridge — the same signed pattern as Falkenruh's +2.2 m and Vallencourt's +11.4 m, here in the vertical rather than the horizontal.",
    mundaneResolution:
      "Datum shift and drawdown history — the two explanations every archivist reaches for first — are tested, quantified (0.40 m; pool marks retired), and insufficient. The mundane column records them as applied and exhausted.",
    residual:
      "+1.45 m, vertical, repeatable, datum-corrected, fracture-free. Carried to FN-01 as one of the vertical instances of the cross-case pattern; the far-embankment benchmark, mist-obscured, is the precision re-check point (backtrack).",
    rejected: [
      "Rejected: pier settlement — the concrete shows no associated cracking and the offset is uniform across loop directions.",
      "Rejected: double-counting or omitting the Adriatic reduction — the residual is stated after reduction, and BO-01's key is applied once.",
      "Rejected: instrument error — the loop closes horizontally on its own pins; only the vertical ties disagree.",
    ],
    optionalArtifact: {
      title: "1941 tin lunchbox under the abutment",
      body: "A rusted lunchbox wedged in a dry formwork niche, holding a dried four-leaf clover between wax paper and a pencil note in Czech: “For Josef — if the foreman yells about your boots again, tell him his wife bought them. Don't work late in the frost. — M.” Recorded in place; the niche is drier than it has any right to be, and is left as found.",
    },
    backtrackNotes: [
      {
        label: "Laser-prism precision re-check (post-Ani)",
        body: "With the precision laser prism calibrated at Ani (Case 04), the cross-valley sightline to the mist-obscured far-embankment benchmark can be shot cleanly and the loop re-closed from the valley floor. The +1.45 m vertical residual reproduces under the prism at the same figure — tightening the loop's precision without narrowing the discrepancy. The sightline also fixes Borovsko's benchmark into the Archive's Floor 4 meridian frame for FN-01.",
        unlockCondition: tool("laser-prism"),
      },
    ],
    unlockCondition: flag("case03.traverse-loop-complete"),
  },
];

export const case03Evidence: Evidence[] = case03NarrativeEvidence;

/** id → unlock gate for every BO item. */
export const CASE03_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case03NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case03Hypotheses: Hypothesis[] = [
  {
    id: "H-BO-mundane",
    caseId: "case-03",
    label: "Datum Shift & Drawdown History (Mundane, Partial)",
    description: "Adriatic→Baltic datum change (0.40 m) and logged pool levels explain the waterline marks and part of the elevation conflict (BO-01, BO-02).",
    status: "UNKNOWN",
    supportingEvidence: ["BO-01", "BO-02"],
    contradictingEvidence: [],
  },
  {
    id: "H-BO-residual",
    caseId: "case-03",
    label: "Vertical Interior Excess +1.45 m (Residual)",
    description: "After datum reduction the Pier 2 rivet-to-deck loop still fails vertically by +1.45 m with no structural movement observed (BO-03, BO-04); reproduces under the Ani laser prism.",
    status: "UNKNOWN",
    supportingEvidence: ["BO-03", "BO-04"],
    contradictingEvidence: [],
  },
];
