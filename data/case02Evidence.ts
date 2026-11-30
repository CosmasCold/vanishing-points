import type { Evidence, Hypothesis } from "@/types/investigation";

export const case02Evidence: Evidence[] = [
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
];
