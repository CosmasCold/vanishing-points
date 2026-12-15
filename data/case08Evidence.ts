/**
 * Case 08 — Vallencourt Estate (Northern France).
 *
 * VL-01–VL-04: the estate cadastre and four-century renovation ledger;
 * mason's invoices and the behind-wall servant-corridor fabric check;
 * the 1911 domestic inventory (with the Henri nursery height-marks as
 * optional artifact); and the mausoleum tunnel traverse — 42.8 m underground
 * against 31.4 m on the surface, an irreducible +11.4 m interior excess
 * verified twice with the Ani laser prism.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case08NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "VL-01",
    caseId: "case-08",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "vallencourt-cadastre-renovation-ledger",
    claim: "The estate cadastre and four-century renovation ledger explain most blocked doors and servant corridors as ordinary 17th–19th-century renovations and inheritance partitions.",
    observedBy: "SOURCE",
    provenance: "Château study estate records (VallencourtInteriors), read with Claire de Vallencourt, custodian and heir",
    epistemicState: "UNKNOWN",
    tags: ["cadastre", "renovation", "ledger", "partitions", "four-centuries"],
    observation:
      "Claire at the courtyard gate, pruning shears in her pocket: “Four generations of my family argued over heating bills, inheritance, and bad marriages under this roof. Every bricked-up doorway has a boring family story behind it. Don't turn my grandmother's house into a gothic novel.” The cadastre and ledger bear her out across four centuries: partitions for inheritances, blocked doors for changed heating, a wing re-planned for a marriage, service rooms renamed by use. On the 1890 cadastre's \"storage\" versus the 1911 inventory's \"east room\": “My grandmother called it the east room. The builders may have called it something else. People name rooms by what they do in them.”",
    interpretation:
      "VL-01 is the estate's mundane constitution: a house continuously adapted by a family that named rooms by use and walled doors for reasons of marriage, money and draughts. Read through the ledger, the château's \"missing rooms\" and phantom corridors are mostly an archive doing exactly what archives do.",
    mundaneResolution:
      "Renovation, inheritance partition and room-renaming — documented century by century — account for the great majority of Vallencourt's architectural puzzles, including every blocked door the ledger reaches.",
    residual:
      "The ledger's explanations stop at the cellar door: nothing in four centuries of estate paperwork addresses the mausoleum tunnel's length (VL-04), which the family sealed in 1956 after the drains backed up and never paced.",
    rejected: [
      "Rejected: a single \"secret\" building campaign behind the blocked doors — the ledger shows four centuries of boring, dated, invoiced ordinary work.",
      "Rejected: treating the 1890/1911 naming difference as a lost room — it is a grandmother's usage versus a surveyor's category.",
    ],
    unlockCondition: flag("case08.cadastre-ledger-inspected"),
  },
  {
    id: "VL-02",
    caseId: "case-08",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "vallencourt-mason-invoices-servant-corridor",
    claim: "The mason's repair invoices and the behind-wall servant-corridor fabric probe date the lime-mortar patches cleanly and rule out modern structural tampering.",
    observedBy: "INVESTIGATOR",
    provenance: "Behind-wall servant passage (crawl traverse) and estate repair invoices, with Claire de Vallencourt",
    epistemicState: "UNKNOWN",
    tags: ["masonry", "invoices", "lime-mortar", "servant-corridor", "fabric-probe"],
    observation:
      "The behind-wall passages are narrow, cold-breathed and honest: served stairs, coal-run niches, lime-mortar patching whose binder and tooling match the invoice dates to the season. Each patch the investigator probes is the patch the mason billed for; each blocked opening is the block the ledger (VL-01) records. Nothing in the fabric is younger than its paperwork, and nothing is older than its invoice claims. The corridor work — sidle, crawl, torch discipline — is the case's physical price of admission: Claire сроков it with a lamp and the truth: “If you go down there, take a good lamp — and tell me honestly what you measure.”",
    interpretation:
      "VL-02 certifies the château's upper works as documentary all the way through: where the estate says it built, the fabric agrees; where it says it blocked, the block is period. This narrows the case's anomaly with precision — whatever VL-04 is, it is not tampering, not modern work, and not paperwork error in the house proper.",
    mundaneResolution:
      "Complete for the corridor system: dated invoices, matching mortar, recorded blockings. Modern structural tampering is ruled out by fabric dating.",
    residual:
      "None in the servant corridors. Their clean mundane bill is what makes the cellar tunnel's measurement (VL-04) stand out: the same instruments, the same investigator, the same estate — one ledger-consistent house above, one ledger-silent length below.",
    rejected: [
      "Rejected: modern insertion of the behind-wall system — mortar and tooling predate every suspect by a century or more.",
      "Rejected: smuggler folklore as the corridors' origin — the invoices and fabric describe domestic service circulation, full stop.",
    ],
    unlockCondition: flag("case08.servant-corridor-checked"),
  },
  {
    id: "VL-03",
    caseId: "case-08",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "vallencourt-1911-domestic-inventory",
    claim: "The 1911 domestic inventory resolves the \"missing rooms\" into informal family naming conventions — the east room was always the east room, under whatever the cadastre called it.",
    observedBy: "SOURCE",
    provenance: "Blocked children's wing and 1911 room list (VallencourtInteriors)",
    epistemicState: "UNKNOWN",
    tags: ["inventory", "1911", "naming", "childrens-wing", "domestic"],
    observation:
      "The 1911 inventory lists the blocked children's wing room by room in the family's own working names — the same names the cadastre (VL-01) renders as categories on its surveyor's sheet. Cross-read, the \"missing\" rooms of earlier inquiries are all present, listed under the words the household actually used. The wing itself is quiet, dust-sealed and intact in its arrangements; the investigator's entry is by Claire's leave, torch low, nothing moved.",
    interpretation:
      "VL-03 closes the naming question that cadastre-versus-inventory comparisons keep opening: estates are surveyed by category and lived in by nickname, and both records are truthful in their own register. The children's wing was never lost; it was renamed on paper by people who did not live in it.",
    mundaneResolution:
      "Informal naming conventions, documented across VL-01/VL-03: the apparent disappearances are lexical, not architectural.",
    residual:
      "None for the room list. The wing's human residue is recorded as an artifact (below), not as evidence — the height-marks measure children, and the file leaves them measuring children.",
    rejected: [
      "Rejected: a deliberately unrecorded nursery wing — the 1911 inventory records it plainly, in household words.",
      "Rejected: conflating the blocked wing's later sealing with the cellar tunnel's history (VL-04) — different dates, different doors, different paperwork.",
    ],
    optionalArtifact: {
      title: "Henri's height-marks, 1906–1914 (nursery doorframe)",
      body: "Lightly pencilled horizontal ticks climbing the painted wood beside the nursery door: Henri, 1906 — 1908 — 1910 — 1912 — 1914. Above 1914, the wood is blank. On the window ledge sits a tiny yellowed paper boat folded from a page of Debussy sheet music. Mentioned gently to Claire before departure, she nods once, eyes glistening without tears: “My great-uncle Henri. He never came back from the Marne. Thank you for leaving the boat where it was.” The boat is left where it was.",
    },
    unlockCondition: flag("case08.domestic-inventory-inspected"),
  },
  {
    id: "VL-04",
    caseId: "case-08",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "vallencourt-mausoleum-tunnel-surface-traverse",
    claim: "The dead-straight mausoleum tunnel measures 42.8 metres underground while the exact straight-line surface distance between its two plumb shafts is 31.4 metres — an irreducible +11.4 m interior excess, verified twice with the Ani laser prism.",
    observedBy: "INVESTIGATOR",
    provenance: "Cellar → park mausoleum tunnel traverse (VallencourtGrounds), laser prism from Ani (Case 04); sealed by the family in 1956 after drain flooding",
    epistemicState: "UNKNOWN",
    tags: ["tunnel", "traverse", "11.4m", "interior-excess", "laser-prism", "verified"],
    observation:
      "The descent is cold and breath-fogging: a dead-straight limestone barrel vault from the château cellar out beneath the misty lawn to the detached mausoleum, paced with survey wheel and tablet, plumb shafts fixed at both ends above ground. Underground: 42.8 metres, run twice, both directions, prism-checked. The straight surface line between the shaft plumbs: 31.4 metres. Difference: 11.4 metres — the largest interior excess in the investigation, in a tunnel that is visibly, stubbornly straight, with no jog, sump or side passage in which the extra length could hide.",
    interpretation:
      "No mundane term survives contact with the numbers: the tunnel does not wander (it is straight), the shafts are plumb-verified, the instruments close every other loop in the case (VL-01–VL-03), and the prism that measured it is the same prism that closed Borovsko's loop (BO-04). What remains is the pattern's largest signed instance: interior measure exceeding exterior by a fixed, repeatable amount — measured, as Claire asked, honestly.",
    mundaneResolution:
      "Datum, instrument and route explanations tested and exhausted: wheel calibration on the surface leg, prism closure underground, plumb verification at both shafts. The mundane column records the tests.",
    residual:
      "+11.4 m interior excess at Vallencourt — entered on the wall map archive↔vallencourt as Tentative (shared signed character with the Archive's +1.40 m documented; shared cause not asserted). It is the measurement that fractured the Archive's mid-game consensus (Helen Lind, Paul Brenner, Nadia Osei and Tomasz Kowalski read the printout together) and opened Act III.",
    rejected: [
      "Rejected: tunnel curvature hidden by mist/fog discipline — the vault is straight throughout its bore; no lateral room exists for 11.4 m.",
      "Rejected: shaft misidentification — both plumbs verified against the cellar window and mausoleum shaft overground.",
      "Rejected: sealing-date confusion (1956) as the anomaly's cause — the family's sealing explains the tunnel's disuse, not its length.",
    ],
    unlockCondition: flag("case08.mausoleum-traverse-complete"),
  },
];

export const case08Evidence: Evidence[] = case08NarrativeEvidence;

/** id → unlock gate for every VL item. */
export const CASE08_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case08NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case08Hypotheses: Hypothesis[] = [
  {
    id: "H-VL-mundane",
    caseId: "case-08",
    label: "Four Centuries of Ordinary Renovation (Mundane, Partial)",
    description: "Cadastre, invoices and domestic naming explain the blocked doors, servant corridors and 'missing rooms' (VL-01–VL-03); fabric dating rules out modern tampering.",
    status: "UNKNOWN",
    supportingEvidence: ["VL-01", "VL-02", "VL-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-VL-residual",
    caseId: "case-08",
    label: "Mausoleum Tunnel Interior Excess +11.4 m (Residual)",
    description: "A straight tunnel measures 42.8 m underground against 31.4 m between its surface plumbs — verified twice with the laser prism (VL-04).",
    status: "UNKNOWN",
    supportingEvidence: ["VL-04"],
    contradictingEvidence: [],
  },
];
