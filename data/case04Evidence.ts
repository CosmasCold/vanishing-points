/**
 * Case 04 — Ani (Kars Province, Türkiye).
 *
 * AN-01–AN-04: the northern double-wall traverse; the gorge rock-cut chamber
 * survey (the Kipshize test — regularized-cave claims explicitly Rejected);
 * the unexcavated-quarter subsidence map logged honestly as blank; and the
 * Citadel-to-gorge laser-prism sightline that strikes solid basalt 40 m short
 * of where the lost 1915 sheet says it should pass. The prism calibrated
 * here (with Dr. Kemal Arslan) becomes the campaign's long-range instrument.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import { allOf, flag, tool, type UnlockCondition } from "./narrativeTypes";
import type { NarrativeEvidence } from "./case01Evidence";

export const case04NarrativeEvidence: NarrativeEvidence[] = [
  {
    id: "AN-01",
    caseId: "case-04",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "ani-north-double-wall-lion-gate-traverse",
    claim: "The northern double-wall and Lion Gate traverse measures real tower spacing against the early 20th-century published plans — the walls stand where the honest surveys put them, and the published plans carry the errors.",
    observedBy: "INVESTIGATOR",
    provenance: "Northern wall circuit and Lion Gate approach, walked with Dr. Kemal Arslan",
    epistemicState: "UNKNOWN",
    tags: ["walls", "lion-gate", "traverse", "tower-spacing", "published-plans"],
    observation:
      "Ani announces itself at ground level: \"Look at the ground under your boots — streets, bathhouses, oil presses, a hundred thousand people once lived on this plateau.\" The double-wall circuit is walked tower to tower with tape and tablet; the Lion Gate approach is tied in. Measured tower spacing agrees with the better early surveys and disagrees, tower by tower in the published plates, with the regularized editions — the same editorial hand at work as in the gorge plans (AN-02).",
    interpretation:
      "AN-01 establishes the case's method: the built fabric is the primary source, the published plan is a secondary one with an editorial layer. Where they differ, the wall wins — a principle the rest of Case 04 then applies underground and across the gorge.",
    mundaneResolution:
      "Published-plan spacing errors are the ordinary product of 19th/early-20th-century plan regularization (straightened wall lines, averaged intervals) measured against standing masonry. No structural anomaly attaches to the walls themselves.",
    residual:
      "None for the wall circuit. AN-01 is the case's control traverse: clean, reducible, and the baseline against which AN-04's irreducible sightline failure becomes legible.",
    rejected: [
      "Rejected: \"don't ask one old map to be every map at once\" as a licence to discard all early plans — the better surveys (and the 1915 sheet behind AN-04) measure well where their authors measured rather than tidied.",
      "Rejected: tower-spacing discrepancies as evidence of unrecorded rebuilding — the masonry phases account for the variations the honest plans show.",
    ],
    unlockCondition: flag("case04.north-wall-traverse-complete"),
  },
  {
    id: "AN-02",
    caseId: "case-04",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "ani-gorge-rock-cut-chamber-kipshize-test",
    claim: "Crawling the Akhuryan gorge rock-cut chambers proves the Kipshize verdict: ~90% of the \"impossible geometric chambers\" on the 1915 plans were 19th-century draftsmen straightening irregular medieval caves into right angles for publication. The regularized-cave claim is marked Rejected on the wall map.",
    observedBy: "INVESTIGATOR",
    provenance: "Gorge rock-cut chambers below the plateau (crawl/sidle survey), tested against the 1915 regularized plan",
    epistemicState: "UNKNOWN",
    tags: ["gorge", "rock-cut", "kipshize", "rejected", "1915-plan", "skepticism"],
    observation:
      "The gorge chambers are crooked, low, basalt-dark and wind-scoured — lamps guttering in the vents. Chamber by chamber, the investigator's tape finds what Kemal predicted with a laugh: \"Wonderful draftsmen, terrible liars. When they crawled into a crooked medieval cave in the gorge, they couldn't bear to draw an ugly wall, so they straightened every corner with a ruler on paper.\" Corners the 1915 sheet draws at a crisp 90° are walked at 70°, 110°, or not at all; one photographed \"geometric chamber\" does not connect to its neighbour at any point a crawler can pass.",
    interpretation:
      "This is the investigation's cleanest Rejected verdict: a named, testable, mundane mechanism (publication-driven regularization) that accounts for the overwhelming majority of the allegedly impossible geometry. Kemal: \"Go down into the gorge and measure it yourself. You'll see.\" The investigator does, and does.",
    mundaneResolution:
      "Draftsmen's regularization for publication — straightened corners, squared chambers, connected passages that do not connect. Fully sufficient for ~90% of the 1915 plan's gorge claims, and verified by direct crawl survey.",
    residual:
      "A small remainder of gorge features the regularization account does not reach — which is precisely why AN-04 matters: it isolates the one measurement (a sightline through solid rock) that the Kipshize explanation cannot touch, because nobody drew that groove's target; a laser either hits it or it does not.",
    rejected: [
      "Rejected: the regularized geometric-chamber claim as a class — marked Rejected on the Carrel wall map, with the crawl measurements as the negative evidence.",
      "Rejected: extending the Kipshize verdict to AN-04 by association — a drawn corner can be tidied; a laser beam striking basalt 40 m short of a carved groove's line cannot.",
    ],
    unlockCondition: flag("case04.gorge-chamber-survey-complete"),
  },
  {
    id: "AN-03",
    caseId: "case-04",
    sourceType: "FIELD_OBSERVATION",
    sourceRef: "ani-unexcavated-quarter-subsidence",
    claim: "Raking dusk light across the unexcavated lower plateau reveals buried street grids and subsidence lines — logged honestly as unexcavated, with blank spaces left blank.",
    observedBy: "INVESTIGATOR",
    provenance: "Unexcavated quarter, lower city plateau (dusk sighting survey)",
    epistemicState: "UNKNOWN",
    tags: ["unexcavated", "subsidence", "dusk", "buried-grid", "restraint"],
    observation:
      "At dusk the light rakes flat and the unexcavated quarter shows its buried grammar: street lines as shadow seams, wall junctions as slight rises, subsidence troughs over voids nobody has opened. The tablet logs positions and alignments — and nothing else. Kemal: “Leave blank spaces blank. That is the hardest lesson in archaeology.” No structure is invented to complete a pattern the light merely suggests.",
    interpretation:
      "AN-03 is an evidentiary discipline item: a map of what is known to be there without excavation, drawn so that its own limits are part of the record. The subsidence lines are real observations; every building outline beyond them would be conjecture, and the file refuses it.",
    mundaneResolution:
      "Buried street grids under colluvium and subsidence over robbed or silted voids — ordinary plateau archaeology, visible in raking light, requiring no excavation to log responsibly.",
    residual:
      "None claimed. AN-03's function in the pattern is methodological: it is the case where the investigator demonstrates, on the record, the difference between measuring and imagining — the standard AN-04 will be held to.",
    rejected: [
      "Rejected: completing buried outlines into named structures on dusk-light evidence alone.",
      "Rejected: treating unexcavated absence as negative evidence about AN-04 — the groove and its target are in standing, exposed rock; nothing here is buried.",
    ],
    unlockCondition: flag("case04.unexcavated-quarter-logged"),
  },
  {
    id: "AN-04",
    caseId: "case-04",
    sourceType: "PHYSICAL_EXAMINATION",
    sourceRef: "ani-citadel-gorge-laser-sightline",
    claim: "Shot with the laser prism from the Citadel threshold along the deeply carved 1915 sighting groove, the beam strikes solid, uncarved basalt cliff 40 metres short of the gorge pier it should reach — the recorded sightline passes through a mountain spur that has stood for ten thousand years.",
    observedBy: "INVESTIGATOR",
    provenance: "Citadel threshold → gorge masonry pier, prism calibrated with Dr. Kemal Arslan (tool issued this case)",
    epistemicState: "UNKNOWN",
    tags: ["laser-prism", "sightline", "citadel", "groove", "1915", "residual"],
    observation:
      "The groove is real: deeply carved, on the Citadel threshold, aimed by eye and by the lost 1915 sheet cleanly toward a gorge masonry pier. The laser prism — Kemal's calibrated instrument, lent for exactly this test — is aligned in the groove and fired. The beam terminates on uncarved basalt, 40 metres short, inside a spur of the gorge wall. There is no landslide scar, no quarrying, no removed rock: the spur is continuous, old, and was never cut. After Ani, the prism stays with the investigator — it is the instrument that will close Borovsko's precision loop (BO-04), test the Archive's own cadastre (AR-02/FN-02), and shoot Falkenruh's courtyard sightlines.",
    interpretation:
      "Two honest measurements disagree: a carved groove and its 1915 documentation both point at the pier; a laser, which does not have opinions, hits the mountain. Unlike AN-02's drawn corners, this cannot be a draftsman's tidiness — the groove is cut in stone, and the stone it aims through is also stone. Either the sighting was made from a geometry that no longer — or never — obtained, or the groove was cut for a purpose its alignment only coincidentally suggests.",
    mundaneResolution:
      "Tested and insufficient: groove-as-ritual-marker, groove-as-plumb-reference and surveyor's-error accounts each fail on a specific point — the groove's depth and alignment are too deliberate for a marker, too exact for a single failed sighting, and the 1915 sheet records the pier hit as observed, not assumed.",
    residual:
      "A recorded sightline that passes through standing rock. AN-04 is Ani's irreducible item and the reason the laser prism enters the campaign's toolkit with a warning attached: the instrument that proves Bourne consistency everywhere else (BO-04, VL-04, AR-02) here produces a clean, repeatable impossibility.",
    rejected: [
      "Rejected: Kipshize regularization extended to the groove — the groove is carved, not drawn; AN-02's Rejected verdict does not transfer.",
      "Rejected: recent rockfall or quarrying removing the spur's notch — the cliff face is uncarved and continuous; no scar, no debris cone.",
      "Rejected: prism misalignment — the instrument closes BO-04 and AN-01 sightlines to centimetres in the same campaign.",
    ],
    optionalArtifact: {
      title: "1912 excavation tea-break tally",
      body: "Baku tea — 4 cups; figs — 2; Hasan owes Ibrahim 10 kopecks… scratched in chalk/pencil in a sheltered arch alcove, lower city."
    },
    backtrackNotes: [
      {
        label: "UV pass — faded 1915 ink margins",
        body: "Under the portable UV lamp (post-Sedlec), the surviving 1915 sheet's margins yield faded ink annotations around the Citadel groove entry: field-note fragments in a second hand, recording the pier observation as made \"through the groove, clear\" with a bearing figure. Chemical fading, not removal — the annotations were never erased, only lost to time. They corroborate that the 1915 sighting was entered as an observation, sharpening rather than softening AN-04's residual.",
        unlockCondition: tool("uv-lamp"),
      },
    ],
    unlockCondition: allOf(tool("laser-prism"), flag("case04.citadel-sightline-shot")),
  },
];

export const case04Evidence: Evidence[] = case04NarrativeEvidence;

/** id → unlock gate for every AN item. */
export const CASE04_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = Object.fromEntries(
  case04NarrativeEvidence.map((item) => [item.id, item.unlockCondition]),
);

export const case04Hypotheses: Hypothesis[] = [
  {
    id: "H-AN-kipshize",
    caseId: "case-04",
    label: "Kipshize Regularization (Rejected)",
    description: "The 1915 gorge plans' impossible geometry was draftsmen straightening irregular caves for publication — verified by crawl survey and marked Rejected (AN-02). Wall spacing errors are published-plan artefacts (AN-01).",
    status: "REJECTED",
    supportingEvidence: [],
    contradictingEvidence: ["AN-01", "AN-02"],
  },
  {
    id: "H-AN-sightline",
    caseId: "case-04",
    label: "Citadel Sightline Through Standing Rock (Residual)",
    description: "The carved groove and its 1915 record aim at the gorge pier; the laser prism strikes uncarved basalt 40 m short. No mundane account in the file covers AN-04.",
    status: "UNKNOWN",
    supportingEvidence: ["AN-04"],
    contradictingEvidence: [],
  },
];
