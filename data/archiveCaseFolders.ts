/**
 * Canonical Archive case-folder roster.
 *
 * Mirrors `docs/narrative/game-bible.md` §0 (Phase 9.2 roster) exactly: case id, canonical
 * site, region, serialized route location and evidence packet. The St. Elmo
 * cover stamp is the verbatim folder stamp from Prologue Scene 04. No case
 * synopsis is authored here — folder contents come from each canonical
 * `data/case*Evidence.ts` packet and the live investigation store.
 */
import { ALL_NARRATIVE_EVIDENCE } from "./evidenceRegistry";
import type { NarrativeEvidence } from "./case01Evidence";

export interface ArchiveCaseFolder {
  caseId: string;
  /** Printed case number, e.g. "CASE 01". */
  caseNumber: string;
  /** Evidence packet prefix, e.g. "SE". */
  prefix: string;
  title: string;
  region: string;
  /** Canonical route location from `lib/caseRoutes.ts`. */
  route: string;
  /** Coordinate suffix printed in the bible roster when one is given. */
  coordinate: string | null;
  /** Evidence packet range from the bible roster. */
  packet: string;
  /** Exact manila folder stamp where the bible gives one. */
  folderStamp: string;
}

export const ARCHIVE_CASE_FOLDERS: readonly ArchiveCaseFolder[] = [
  {
    caseId: "case-01",
    caseNumber: "CASE 01",
    prefix: "SE",
    title: "St. Elmo Lighthouse",
    region: "Oregon",
    route: "st-elmo-lighthouse",
    coordinate: "44.67° N, 124.11° W",
    packet: "SE-01–SE-06",
    folderStamp: "ST. ELMO HEADLAND — CLOSED 1942 / REVIEW 1994 (INCOMPLETE)",
  },
  {
    caseId: "case-02",
    caseNumber: "CASE 02",
    prefix: "FK",
    title: "Falkenruh Sanatorium",
    region: "Brandenburg",
    route: "falkenruh",
    coordinate: null,
    packet: "FK-01–FK-04",
    folderStamp: "FALKENRUH SANATORIUM — BRANDENBURG",
  },
  {
    caseId: "case-03",
    caseNumber: "CASE 03",
    prefix: "BO",
    title: "Borovsko",
    region: "Central Bohemia",
    route: "borovsko",
    coordinate: null,
    packet: "BO-01–BO-04",
    folderStamp: "BOROVSKO — CENTRAL BOHEMIA",
  },
  {
    caseId: "case-04",
    caseNumber: "CASE 04",
    prefix: "AN",
    title: "Ani",
    region: "Kars Province, Türkiye",
    route: "ani",
    coordinate: null,
    packet: "AN-01–AN-04",
    folderStamp: "ANI — KARS PROVINCE, TÜRKİYE",
  },
  {
    caseId: "case-05",
    caseNumber: "CASE 05",
    prefix: "SD",
    title: "Sedlec Ossuary",
    region: "Kutná Hora",
    route: "sedlec-ossuary",
    coordinate: null,
    packet: "SD-01–SD-04",
    folderStamp: "SEDLEC OSSUARY — KUTNÁ HORA",
  },
  {
    caseId: "case-06",
    caseNumber: "CASE 06",
    prefix: "CA",
    title: "Canfranc Station",
    region: "Pyrenees",
    route: "canfranc-station",
    coordinate: null,
    packet: "CA-01–CA-04",
    folderStamp: "CANFRANC STATION — PYRENEES",
  },
  {
    caseId: "case-07",
    caseNumber: "CASE 07",
    prefix: "GE",
    title: "Gedi",
    region: "Kilifi County, Kenya",
    route: "gedi",
    coordinate: null,
    packet: "GE-01–GE-04",
    folderStamp: "GEDI — KILIFI COUNTY, KENYA",
  },
  {
    caseId: "case-08",
    caseNumber: "CASE 08",
    prefix: "VL",
    title: "Vallencourt Estate",
    region: "Northern France",
    route: "vallencourt-estate",
    coordinate: null,
    packet: "VL-01–VL-04",
    folderStamp: "VALLENCOURT ESTATE — NORTHERN FRANCE",
  },
  {
    caseId: "case-09",
    caseNumber: "CASE 09",
    prefix: "HA",
    title: "Hashima Island",
    region: "Nagasaki",
    route: "hashima-island",
    coordinate: null,
    packet: "HA-01–HA-04",
    folderStamp: "HASHIMA ISLAND — NAGASAKI",
  },
  {
    caseId: "case-10",
    caseNumber: "CASE 10",
    prefix: "GO",
    title: "Goli Otok",
    region: "Kvarner Gulf",
    route: "goli-otok",
    coordinate: null,
    packet: "GO-01–GO-04",
    folderStamp: "GOLI OTOK — KVARNER GULF",
  },
  {
    caseId: "case-11",
    caseNumber: "CASE 11",
    prefix: "VE",
    title: "Villa Epecuén",
    region: "Buenos Aires",
    route: "villa-epecuen",
    coordinate: null,
    packet: "VE-01–VE-04",
    folderStamp: "VILLA EPECUÉN — BUENOS AIRES",
  },
  {
    caseId: "case-12",
    caseNumber: "CASE 12",
    prefix: "KM",
    title: "Kamen-12",
    region: "Dinaric Alps",
    route: "kamen-12",
    coordinate: null,
    packet: "KM-01–KM-04",
    folderStamp: "KAMEN-12 — DINARIC ALPS",
  },
  {
    caseId: "case-13",
    caseNumber: "CASE 13",
    prefix: "VY",
    title: "Veyrsk",
    region: "High Arctic",
    route: "veyrsk",
    coordinate: null,
    packet: "VY-01–VY-04",
    folderStamp: "VEYRSK — HIGH ARCTIC",
  },
  {
    caseId: "case-14",
    caseNumber: "CASE 14",
    prefix: "VO",
    title: "Voron-2",
    region: "Eastern European forest zone",
    route: "voron-2",
    coordinate: null,
    packet: "VO-01–VO-04",
    folderStamp: "VORON-2 — EASTERN EUROPEAN FOREST ZONE",
  },
  {
    caseId: "case-15",
    caseNumber: "CASE 15",
    prefix: "SK",
    title: "St Kilda",
    region: "Outer Hebrides",
    route: "st-kilda",
    coordinate: "8.58° W",
    packet: "SK-01–SK-05",
    folderStamp: "ST KILDA — OUTER HEBRIDES",
  },
];

const EVIDENCE_BY_FOLDER = new Map<string, NarrativeEvidence[]>();
for (const item of ALL_NARRATIVE_EVIDENCE) {
  const list = EVIDENCE_BY_FOLDER.get(item.caseId) ?? [];
  list.push(item);
  EVIDENCE_BY_FOLDER.set(item.caseId, list);
}

export function archiveCaseFolderById(caseId: string | null | undefined): ArchiveCaseFolder | undefined {
  if (!caseId) return undefined;
  return ARCHIVE_CASE_FOLDERS.find((folder) => folder.caseId === caseId);
}

/** Canonical evidence items belonging to one case folder, in packet order. */
export function caseFolderEvidence(caseId: string): readonly NarrativeEvidence[] {
  return EVIDENCE_BY_FOLDER.get(caseId) ?? [];
}

export function evidenceStateLabel(state: string | undefined): string {
  switch (state) {
    case "OBSERVED":
      return "OBSERVED";
    case "VERIFIED":
      return "VERIFIED";
    case "RECORDED":
      return "RECORDED";
    case "SUPPORTED":
    case "STRONGLY_SUPPORTED":
      return state;
    case "REJECTED":
      return "REJECTED";
    default:
      return "NOT RECORDED";
  }
}
