/**
 * Case 05 — Sedlec Ossuary (Kutná Hora, Czech Republic).
 *
 * SD-01–SD-04, handled with complete historical sobriety: this is a place of
 * consecrated burial cared for across centuries. The investigator's work is
 * architectural, archival and observational only — ledgers in the sacristy,
 * masonry floor pitch in the vault, conservation records at the gatehouse.
 * Remains are never touched, moved, sampled or treated as puzzle components;
 * there is no jumpscare and no intrusive probing. Folio IX-B's 3.1 m east
 * annex is recorded as an honest, untouched absence.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { flag, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case05NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "SD-01",
    caseId: "case-05",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "sedlec-1870-parish-conservation-inventory",
    claim: "The 1870 parish inventory in the sacristy is an administrative stewardship ledger — candles, timber, limewash, masonry repairs — and its \"missing counts\" against modern expectations resolve into ordinary Czech/Latin clerical conventions.",
    observedBy: "SOURCE",
    provenance: "Chapel sacristy parish archive (SedlecChapelFurnishings), read with Tereza Novotná, heritage conservator",
    epistemicState: "UNKNOWN",
    tags: ["1870", "inventory", "parish", "stewardship", "clerical"],
    observation:
      "Tereza at the sacristy table, steady and unsentimental: “An inventory is not a census. It records what that parish office needed to account for in 1870 — candles, timber, limewash, masonry repairs. When words change over a hundred years, people imagine something vanished. Usually only the clerk's vocabulary changed.” The 1870 Rint arrangement inventory bears her out line by line: stewardship entries, works accounts, fabric notes — kept by a parish office doing its duty, in the vocabulary of its century.",
    interpretation:
      "SD-01 retires the \"missing count\" reading of the inventory. The document was never a census of the chapel's contents in the modern sense; measuring it against one manufactures discrepancies that belong to the measurer's terms, not the clerk's. Vocabulary change across 150 years of Czech and Latin parish practice accounts for the mismatches.",
    mundaneResolution:
      "Complete: administrative purpose plus clerical vocabulary change. Nothing is missing from the count because the count was never of the thing modern readers expect.",
    residual:
      "None for the inventory itself. The one entry SD-01 cannot retire is Folio IX-B's cross-reference (SD-04) — which is a different kind of document problem, and is handled as one.",
    rejected: [
      "Rejected: treating the 1870 inventory as a contents census and its silences as disappearances.",
      "Rejected: any reading of the inventory that requires handling, moving or sampling the remains it administratively concerns — the ledger is paper, and paper is all the case needs from it.",
    ],
    unlockCondition: flag("case05.parish-inventory-inspected"),
  },
  {
    id: "SD-02",
    caseId: "case-05",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "sedlec-vault-floor-pitch-check",
    claim: "Laser-levelling the lower chapel stone floor confirms the masonry drainage channel pitches cleanly eastward into solid, unbroken medieval foundation stone — the floor's water goes where SD-04's folio says a room is.",
    observedBy: "INVESTIGATOR",
    provenance: "Subterranean vault architectural survey (SedlecVaults), laser level and tape",
    epistemicState: "UNKNOWN",
    tags: ["vault", "floor-pitch", "drainage", "laser-level", "foundation"],
    observation:
      "The survey is of stone, mortar and water's intentions: floor slopes taken station to station, the drainage channel traced eastward until it enters — and ends in — unbroken medieval foundation masonry. There is no door cut, no blocked opening, no void; the channel pitches into solid stone that predates every later document in the file. Tereza, at the east wall: “The stone was never cut for a door. Whatever the 1870 clerk thought he was copying, there is only earth on the other side.” Nothing in the vault is disturbed; the instruments read the building's fabric only.",
    interpretation:
      "SD-02 is the physical control on SD-04: the chapel's own drainage was built toward the east wall's foundation and stops there. Whatever Folio IX-B's benchmark meant to its copyist, the masonry it points through is continuous and was never opened — the building itself testifies, and it testifies against intrusion.",
    mundaneResolution:
      "Drainage pitch into foundation stone is ordinary medieval building practice: water is led away from the floor and discharged into the footing mass. The pitch is clean, consistent, and fully explained by the channel's design.",
    residual:
      "Only this: a drainage channel aimed with such consistency at a wall that contains neither drain, door nor void keeps Folio IX-B's question alive as a documentary one — while SD-02 closes it as a physical one. The case records both halves without forcing either.",
    rejected: [
      "Rejected: probing, coring or otherwise opening the foundation or the soil beyond it — refused on conservation grounds and recorded as refused (SD-04).",
      "Rejected: reading the pitch as evidence of a robbed or sealed chamber — a pitch into blind foundation is functioning drainage design, not an anomaly signature.",
    ],
    unlockCondition: flag("case05.vault-floor-pitch-checked"),
  },
  {
    id: "SD-03",
    caseId: "case-05",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "sedlec-cemetery-transfer-conservation-ledger",
    claim: "The cemetery transfer and conservation ledger documents centuries of respectful, continuous care and ordinary ground settling — a maintained place of burial, not an abandoned puzzle site.",
    observedBy: "SOURCE",
    provenance: "Cemetery gatehouse transfer & conservation ledger (SedlecCemetery / SedlecGrounds)",
    epistemicState: "UNKNOWN",
    tags: ["cemetery", "conservation", "transfer-ledger", "settling", "care"],
    observation:
      "The gatehouse ledger runs entry after entry of transfers, repairs, re-leadings, hinge-mendings and settling-level notes across centuries — the paperwork of people caring for the dead and the ground they rest in, without interruption. Ground movement where it occurs is ordinary settling on made ground, entered when it was noticed and addressed when it mattered. (Optional artifact, same archive: an 1872 parish notebook of townspeople bringing wildflowers, beeswax candles, or a repaired hinge — small quiet acts of care that outlasted every grand map.)",
    interpretation:
      "SD-03 establishes the case's ethical premise in documentary form: Sedlec has been continuously tended by identifiable communities of care. Any investigative proposal for this site is therefore a request made to living custodians about a maintained resting place — Tereza's \"remember whose house this is\" is policy, not politeness.",
    mundaneResolution:
      "Complete: documented transfers and conservation explain the cemetery's present arrangement; settling entries explain minor level changes. No unexplained disturbance is recorded in the ledger.",
    residual:
      "None. SD-03's weight is disciplinary: it is the evidence that forbids treating SD-04's absence as a target for intrusion.",
    rejected: [
      "Rejected: framing the cemetery as derelict or abandoned — the ledger evidences continuous, documented care.",
      "Rejected: using transfer entries as a covert remains inventory for puzzle purposes — the ledger is a conservation record and is read as one.",
    ],
    optionalArtifact: {
      title: "1872 parish notebook of small cares",
      body: "Ordinary townspeople bringing wildflowers, beeswax candles, or repairing a loose iron hinge at the cemetery gate — recorded in a small parish hand. Nothing in it is a clue. Everything in it is the point.",
    },
    unlockCondition: flag("case05.conservation-ledger-inspected"),
  },
  {
    id: "SD-04",
    caseId: "case-05",
    sourceType: "PHYSICAL_DOCUMENT",
    sourceRef: "sedlec-folio-ix-b-east-annex-absence",
    claim: "Folio IX-B cites a vaulted east annex benchmarked 3.1 m beyond the chapel wall — where SD-02's floor pitch ends in unbroken foundation and SD-03's custodians testify there is only earth. Recorded as an honest, untouched absence; the consecrated ground is left undisturbed.",
    observedBy: "SOURCE",
    provenance: "Parish archive table, Folio IX-B cross-reference (checked against SD-02 fabric survey and SD-03 ledger)",
    epistemicState: "UNKNOWN",
    tags: ["folio-ix-b", "3.1m", "east-annex", "absence", "restraint", "unresolved"],
    observation:
      "Folio IX-B benchmarks an annex 3.1 m east of the lower chapel wall — a precise, surveyor's figure, not a vagueness. Against it stand the case's two physical witnesses: SD-02's drainage pitch entering blind foundation stone, and SD-03's centuries of custodianship over exactly that ground. The investigator is offered the temptation in plain form: request an intrusive probe core (straining Nadia Osei and Tereza Novotná, and yielding — as the file's own risk note states — only undisturbed medieval clay), or record the absence honestly and leave the ground alone. The file records restraint, and Tereza's trust earned by it.",
    interpretation:
      "SD-04 is the investigation's ethical control case. A precise documentary benchmark points at consecrated ground that two independent physical records say contains no structure; the correct evidentiary act is to enter the discrepancy, unsmoothed and unprobed, and to let the absence stand as the finding. Folio IX-B may preserve a copyist's error, a lost building phase too slight to survive in the fabric, or a measurement taken from a datum nobody now holds — the file entertains all three and excavates none.",
    mundaneResolution:
      "Most probable mundane account (recorded as probable, not proven): a copyist's benchmark error or a datum misunderstanding in the folio's transmission, against masonry that was never cut. Tereza: “Whatever the 1870 clerk thought he was copying, there is only earth on the other side.”",
    residual:
      "3.1 m — again a small, precise, unreconciled number, filed beside the chapel wall it points through. Unlike Falkenruh's +2.2 m it is unverifiable by design: the case's residual is that the verification was rightly refused, and the number therefore stays exactly as Folio IX-B left it.",
    rejected: [
      "Rejected: intrusive ground-probing of the consecrated plot — refused; the ground is left undisturbed and the refusal is part of the record.",
      "Rejected: treating the absence as a puzzle lock awaiting a key (tool, core or otherwise) — SD-04 is closed as an ethical and evidentiary finding, not deferred as a technical one.",
      "Rejected: smoothing Folio IX-B away as \"just an error\" without record — the folio is transcribed in full, discrepancy and all.",
    ],
    unlockCondition: flag("case05.folio-ix-b-recorded"),
  },
];

export const case05Evidence: Evidence[] = case05NarrativeEvidence;

/** id → unlock gate for every SD item. */
export const CASE05_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case05NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case05Hypotheses: Hypothesis[] = [
  {
    id: "H-SD-mundane",
    caseId: "case-05",
    label: "Clerical Vocabulary & Ordinary Building Practice (Mundane)",
    description: "Inventory mismatches are vocabulary change (SD-01); floor pitch into foundation is functioning drainage (SD-02); cemetery arrangement is documented conservation (SD-03).",
    status: "UNKNOWN",
    supportingEvidence: ["SD-01", "SD-02", "SD-03"],
    contradictingEvidence: [],
  },
  {
    id: "H-SD-folio",
    caseId: "case-05",
    label: "Folio IX-B East Annex — Recorded Absence (Unresolved, Unprobed)",
    description: "A 3.1 m benchmarked annex with no corresponding fabric: entered honestly, ground left undisturbed by design (SD-04).",
    status: "UNKNOWN",
    supportingEvidence: ["SD-04"],
    contradictingEvidence: ["SD-02", "SD-03"],
  },
];
