# VANISHING POINTS
## Narrative Game Bible
### Version 0.2 | 12 December 2026

**Document purpose:** Master narrative reference for the story, characters, investigations, evidence, cross-case relationships, Archive progression, dialogue direction, and endings.

**Status:** Full narrative architecture and proposed story draft. This document combines established decisions with newly authored connective material. It is not a claim that every new detail was previously approved. Version 0.2 finalizes the definitive fifteen-case campaign roster (§0) following the Phase 9.2 roster decision, and reconciles all case references to it.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# Contents

1. [How to read this bible](#0-how-to-read-this-bible)
2. [The game in one page](#1-the-game-in-one-page)
3. [Foundational canon](#2-foundational-canon)
4. [Narrative principles and anti-trope rules](#3-narrative-principles-and-anti-trope-rules)
5. [The narrative model: a survey that does not close](#4-the-narrative-model-a-survey-that-does-not-close)
6. [The full story structure](#5-the-full-story-structure)
7. [Case dossiers and evidence design](#6-case-dossiers-and-evidence-design)
8. [Master evidence ledger](#7-master-evidence-ledger)
9. [Vance](#8-vance)
10. [The Archive and its cast](#9-the-archive-and-its-cast)
11. [Critical-path dialogue draft](#10-critical-path-dialogue-draft)
12. [Player agency and gameplay narrative systems](#11-player-agency-and-gameplay-narrative-systems)
13. [Endings](#12-endings-three-ways-to-hold-the-evidence)
14. [Timeline and continuity rules](#13-timeline-and-continuity-rules)
15. [Sound, visual, and environmental storytelling](#14-sound-visual-and-environmental-storytelling)
16. [Optional narrative content](#15-optional-narrative-content)
17. [Production checklist for each case](#16-production-checklist-for-each-case)
18. [What this story is not](#17-what-this-story-is-not)
19. [Open decisions](#18-open-decisions-that-must-remain-visible)
20. [Final narrative commitment](#19-final-narrative-commitment)

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 0. How to read this bible

This bible uses three status labels throughout:

- **ESTABLISHED** - explicitly decided in conversation and treated as canon unless deliberately revised.
- **PROPOSED STORY CANON** - newly authored material intended to make the whole narrative coherent and playable. It is the current recommended version, but remains open to revision.
- **OPEN** - a detail that cannot responsibly be fixed from the decisions made so far. The game should not treat it as answered until it is deliberately decided.

The distinction matters. A game bible should create continuity, not smuggle guesses into canon.

## Scope and honest boundaries

## The definitive fifteen-case campaign roster

**ESTABLISHED (Phase 9.2 roster decision).** The campaign comprises exactly fifteen major cases, in numerical order:

| Case | Canonical location | Basis |
|---|---|---|
| 01 | St. Elmo | Retain |
| 02 | Falkenruh | Retain — fictional sanatorium complex inspired by Beelitz; the campaign identity is Falkenruh itself |
| 03 | Borovsko | Retain |
| 04 | Ani, Türkiye | Replaces Wittenoom |
| 05 | Sedlec | Retain |
| 06 | Canfranc | Retain |
| 07 | Gedi, Kenya | New case |
| 08 | Vallencourt | Retain |
| 09 | Hashima, Japan | Retain |
| 10 | Goli Otok, Croatia | New case |
| 11 | Villa Epecuén, Argentina | New case |
| 12 | Kamen-12 | Retain |
| 13 | Veyrsk | Retain |
| 14 | Voron | Retain — the Voron radar array |
| 15 | St Kilda, Scotland | Replaces Kalyra |

This roster is definitive and **ESTABLISHED**. No case among 01–15 is unassigned, flexible, or awaiting location selection, and the selections must not be reopened in favour of alternative locations. Research foundations for the five new or replacement locations are recorded in the case research documents (`docs/cases/case04/ANI_RESEARCH.md`, `docs/cases/case07/GEDI_RESEARCH.md`, `docs/cases/case10/GOLI_OTOK_RESEARCH.md`, `docs/cases/case11/VILLA_EPECUEN_RESEARCH.md`, `docs/cases/case15/ST_KILDA_RESEARCH.md`).

The campaign is built on locations based on real places, researched from historical, archaeological and geographical sources. It does **not** require exact historical reconstruction: environments are faithful to their chosen real-world identity and documented context, with fictional evidence layered onto that foundation (see §3.7 and §6). Where a canonical identity is fictionalized (Falkenruh), the documentation distinguishes the campaign identity from its real-world inspiration (Beelitz).

**Lighthouse status (decided):** the lighthouse is the opening prologue investigation. All fifteen roster slots above are assigned, so the lighthouse is **not** one of the fifteen major cases. Its exact real-world identity remains deliberately undetermined in the story draft.

**Retired identities:** Wittenoom (former Case 04) and Kalyra (former Case 15) are no longer active canonical case identities. Their existing environments and documentation are retired implementation history, retained on disk pending a separate technical disposition decision; they must not be presented as current cases. Two further locations that appeared in earlier bible drafts — Vardzia and Hang Sơn Đoòng — were proposed dossier locations that were **not** selected for the definitive roster; their dossier sections (§6.5, §6.8) are retired accordingly.

**Canonical vs technical identifiers:** canonical location identities above are narrative facts. Serialized technical identifiers were reconciled in Phase 9.3 (`lib/caseRoutes.ts`): `CASE_ROUTES` now carries canonical locations (`case-04` → `"ani"`, `case-15` → `"st-kilda"`), every legacy identifier (`wittenoom`, `kalyra`, `bodie`, `roccavela`, `nara-dreamland`) resolves to its canonical case through `LOCATION_ALIASES`, and all new save writes use canonical identifiers. Existing saves load unchanged — historical event targets are never rewritten, only resolved. Case numbers, `caseId`s and scene ids were not renamed. The mounted case-04/case-15 environments remain the earlier Wittenoom/Kalyra builds until Ani/St Kilda environments are produced; that is an environment-production matter, not a routing one. Detail: `docs/architecture/case-environments.md`.

The document supplies a complete proposed story spine, detailed narrative functions for the fifteen roster places (plus the lighthouse prologue), a cross-case evidence graph, the Archive arc, the institutional and character arcs, a finale, and critical-path dialogue drafts. It does **not** pretend to contain the final production script for every optional conversation, ambient bark, local-language exchange, or branch in fifteen fully authored levels. Those require cast names, quest implementation, and localization decisions. The critical-path dialogue below is written so it can become the basis of that script without locking unresolved facts.

# 1. The game in one page

## Logline

A field investigator whose specialty is geography and environmental science is called to the Archive after a power failure. When an undated radio message from a dead man named Vance plays in the reception area, warning that something is wrong at a lighthouse abandoned for decades, the investigator begins what appears to be a single-site inquiry. The work gradually connects fifteen remote places through evidence that refuses to agree across maps, measurements, records, and testimony. The investigator's task changes from understanding individual anomalies to deciding who should hold the evidence, what should be done with it, and whether some questions should remain open.

## The story's central idea

**Places can be investigated separately. Their evidence cannot always be kept separate.**

The central mystery is not a creature, a hidden civilization, a government experiment, a cult, or a single secret project. It is a growing body of observations in which geography, time, physical space, environmental processes, and human records sometimes fail to agree. The correspondences are real enough to investigate, but they do not resolve into one reliable explanation.

The game does not finally identify one cause. Some events receive ordinary explanations. Some remain unresolved. Some findings support competing interpretations. The player's final responsibility is not to defeat an entity or save the world. It is to decide what to do with knowledge that is consequential, incomplete, and potentially dangerous to handle carelessly.

## Player experience

The player begins as an investigator by choice: scientifically curious, prepared, skeptical, open-minded, and professionally competent. Their specialization is geography and environmental sciences: terrain, geology, hydrology, mapping, environmental conditions, remote locations, and spatial relationships. They are competent but specialized, not a universal action hero.

The emotional movement is:

1. **Curiosity:** A grounded investigation with an unusual lead.
2. **Discomfort:** Independent measurements and records begin to disagree.
3. **Fascination:** The disagreements form correspondences across distant locations.
4. **Insignificance:** The emerging picture is larger than the organization or the investigator can comfortably contain.
5. **Responsibility:** The investigator's choices affect access, research, preservation, and other people, even though they cannot command or fully explain the phenomenon.

The player moves from observer, to participant, to decision-maker. That progression does not mean the player is secretly chosen, uniquely powerful, or destined to control the unknown.

# 2. Foundational canon

## 2.1 The mystery

**ESTABLISHED**

- The underlying mystery concerns the nature of reality, time, or something inexplicable beyond current understanding.
- Its emotional register combines wonder, dread, awe, fascination, melancholy, and existential uncertainty.
- The locations initially appear unrelated and become increasingly interconnected.
- Their connections may be geographical, historical, temporal, physical, or beyond those categories.
- The phenomenon's origin, age, nature, and behaviour are unknown.
- Its behaviour is inconsistent. It may be passive, reactive, or occasionally seem intentional. There are no dependable rules.
- The player is not guaranteed to be important to it. Cosmic indifference is central, with rare indications of possible personal significance.
- The story should not force every case into one explanation. Some questions can be answered, some can support competing explanations, and some can remain unanswered after the credits.
- The ultimate purpose of the phenomenon is not assigned in advance. Any sense of purpose must emerge through discoveries, and may remain uncertain.

## 2.2 The organization

**ESTABLISHED**

- It is small, discreet, and difficult to classify.
- It conducts legitimate research and investigates unusual places and reports, but does not have a clear institutional identity.
- Different people describe it differently. Employees may disagree about what the organization really is.
- Its history is uncertain. Founding dates conflict; archives are incomplete; some records appear to predate its official existence.
- Knowledge is distributed. No single person has a unified understanding.
- Information is deliberately compartmentalized. Staff and departments receive different pieces of the picture; some records are restricted.
- The player has unusually extensive access for reasons that are not initially explained. Their precise role and relationship with the organization remain unclear.

**PROPOSED STORY CANON**

The organization is best understood as a durable arrangement of people, budgets, rooms, equipment, permissions, and habits rather than a conventional secret agency. It may be described on paperwork as a research trust, a survey office, a specialist consultancy, a preservation body, or a records institution depending on who is asking. None of those descriptions is wholly false, and none explains the whole thing.

It is not secretly run by a villain. Compartmentalization has several origins: privacy, site protection, local agreements, uncertain provenance, professional caution, and the fact that no one can safely summarize all the material. Some restrictions are sensible. Some are outdated. Some are self-protective. Some have become tradition without anyone remembering why.

## 2.3 The investigator

**ESTABLISHED**

- The investigator is motivated by a combination of scientific curiosity, intellectual obsession, professional mission, and personal conviction.
- Their background combines credible professional training with some gaps or unusual circumstances.
- Their specialization is geography and environmental sciences.
- Their field competence is specialized: excellent at environmental investigation, dependent on colleagues, equipment, and preparation for other disciplines.
- Their personality is a combination of calm, cautious (unless presented with a mystery), melancholic, and curious.
- No tragic backstory is required to explain their melancholy.

**PROPOSED STORY CANON**

The investigator's melancholy is expressed through attention rather than exposition. They notice weathering, abandoned routines, altered coastlines, the marks left by removed equipment, and the difference between a place as remembered and a place as it stands. The character does not need a dead spouse, murdered family member, secret illness, or childhood prophecy. Their inner life can emerge through field notes, optional observations, quiet conversations, and the way they preserve things other people overlook.

## 2.4 The Archive

**ESTABLISHED**

- The Archive is a persistent, fully explorable hub and a mysterious place in its own right.
- It is where the player examines collected material and uses tools, instruments, and knowledge systems.
- Its wall map provides access to locations and evolves as discoveries are made.
- It has restricted spaces, secrets, history, and potentially changing contents.
- A small recurring cast makes it feel inhabited, with routines, opinions, disagreements, and unfinished work. The overall experience remains solitary.
- Physical interaction begins examination; specialized interfaces extend the physical objects rather than replacing the world with disconnected menus.

**PROPOSED STORY CANON**

The Archive should feel like a working place that was in use before the player arrived and will continue to be used after the player leaves. It has maintenance, filing, deliveries, ordinary conversations, coffee, repairs, paperwork, and disagreements about mundane matters. Its mysteries are embedded in this lived-in continuity. Not every malfunction is supernatural; not every locked door conceals a revelation.

# 3. Narrative principles and anti-trope rules

These are production rules, not merely tone notes.

## 3.1 Evidence before explanation

The game does not confirm that every anomaly belongs to one phenomenon. The singular word *phenomenon* in internal notes is shorthand for a subject of investigation, not a canon statement that one force causes every event. There may be several phenomena, unrelated events, coincidental patterns, and cases that were misclassified.


Organize every mystery into three separate layers:

1. **Observation:** What the player directly sees, hears, measures, handles, or reads.
2. **Interpretation:** What a character or institution thinks the observation means.
3. **Truth:** What actually happened, if that can be known at all.

A character's interpretation must never silently become objective truth. A dossier can contain multiple interpretations. The player may be able to test some and not others.

## 3.2 The world is not arranged for the player

Locations have histories, uses, hazards, residents, maintenance needs, and ordinary explanations that exist independently of the plot. The player arrives in the middle of other people's lives. Not every site is dangerous. Not every local person is cryptic. Not every discovery has a hidden second meaning.

## 3.3 No compulsory twist machine

The story should contain long stretches of ordinary investigation, practical decisions, environmental observation, and human conversation. A weather change can simply be weather. A locked room can simply be locked. A local person's memory can be inaccurate without being supernatural. Some evidence should lead to mundane conclusions.

## 3.4 No single explanatory villain

Do not reveal that one director, researcher, family, cult, government, or corporation planned everything. Institutional failures and harmful decisions may occur, but they arise from ordinary human motives and incomplete knowledge, not a grand master plan.

## 3.5 No chosen-one structure

The investigator's unusual access is a question, not a prophecy. The phenomena may occasionally appear to respond to the player, but the game must leave open whether this is intentional, incidental, a measurement effect, or a human tendency to recognize patterns.

## 3.6 Cosmic scale without spectacle inflation

The implications can be immense while the events remain small. A reading that cannot be reconciled may be more effective than a sky splitting open. The game does not need to end with an apocalypse, a boss fight, or a cosmic entity speaking directly to the player.

## 3.7 Respectful treatment of real places and human remains

The real-world foundations of the environments should be treated with historical and cultural care. In particular, Sedlec must not reduce human remains to a puzzle prop or horror decoration; Goli Otok must not sensationalize or trivialize political imprisonment and forced labour; St Kilda's evacuated community must not be reduced to picturesque cottages; and Ani and Gedi must be treated as complete archaeological cities, not backdrops of famous ruins. Local characters should not exist only to deliver clues. The game may fictionalize events, but must distinguish fictional anomalies from actual history in its development references and supporting material.

# 4. The narrative model: a survey that does not close

## 4.1 The working metaphor

In surveying, a traverse is a sequence of measured points and directions. A closed traverse should return to its starting reference within an accepted tolerance. Small errors are normal; they are measured, distributed, and documented.

The proposed narrative metaphor is **the survey that does not close**.

Across the cases, individual measurements can be repeated and local surveys can be internally consistent, yet different records or reference systems will sometimes fail to reconcile. The failure is not identical at every location. The discrepancies do not all share one scale, medium, duration, or apparent cause. Some are spatial. Some involve chronology. Some concern environmental movement. Others exist only in documents or testimony.

The organization does not initially call this a phenomenon. Staff use practical phrases: *closure error*, *unmatched reference*, *unreconciled record*, *the second plan*, or simply *the discrepancy*. These are working descriptions, not names for an entity.

## 4.2 Four families of correspondence

The following categories help players and designers compare evidence without asserting a single cause.

### A. Spatial correspondence

Plans, dimensions, bearings, elevations, routes, and physical spaces do not always reconcile. A site can be internally measurable while conflicting with other valid records of itself.

### B. Chronological correspondence

Dates, sequences, signal logs, maintenance entries, and human recollections can disagree. This does not mean every case is a time loop. Most chronology problems should remain local and potentially mundane until independent evidence justifies comparison.

### C. Environmental correspondence

Water, air, temperature, sound, erosion, and other physical processes sometimes imply conditions that are not accounted for by the known environment. The game should preserve credible physical behaviour even when measurements become inexplicable.

### D. Documentary correspondence

Photographs, inventories, maps, blueprints, catalogues, and testimony sometimes describe different but partially compatible versions of a place. Missing information is not automatically evidence of deliberate concealment.

## 4.3 The correspondence graph is not a magic map

The Archive wall map becomes a tool for visualizing the investigator's current hypotheses. It does not reveal a secret route, a set of coordinates to a hidden chamber, or a supernatural network of fifteen nodes. Links are added only when the player has evidence to justify them. The interface must distinguish:

- **Verified relation:** Independent records support the same specific relationship.
- **Methodological resemblance:** Two cases produce similar problems through different measurement methods.
- **Possible relation:** A comparison is suggestive but incomplete.
- **Rejected relation:** The player tested a theory and found it does not hold.

The map's most important job is to show the player's reasoning, including uncertainty and rejected ideas.

# 5. The full story structure

This is the recommended five-act architecture over the definitive fifteen-case roster (§0). The lighthouse is the opening prologue investigation and is not one of the fifteen major cases. The order in which the player visits the fifteen cases remains a level-production decision; §6.17 proposes a narrative-escalation order.

## Prologue: Power

The investigator is asleep when an alert reports a power failure at the Archive. The alert is practical, not ominous. The player travels to the Archive, enters under emergency lighting, and starts the backup generator physically. This establishes that the Archive is a place the player knows how to move through and operate, not a menu hub.

After the generator is running, as the player approaches the office, a radio in the reception area begins playing a message from Vance. The player does not know who Vance is. Vance is dead. The lighthouse he refers to has been out of commission for decades. The recording has no date, and its age is unknown.

The player then enters the office and finds the CRT displaying a monochrome scan of a coastal survey sheet. Two registered survey layers show the same lighthouse footprint, but their shorelines and reference bearings cannot be aligned at the same time. One bearing line is marked by hand and has no source label. The scan has no trustworthy creation date. It is a technical document, not a message addressed to the player.

**PROPOSED STORY CANON:** The radio message is a stored magnetic voice-log recording, not a live transmission. The reception radio is connected to a legacy logger that automatically resumes the last unindexed recording when its circuit regains power. This explains why the recording plays after the generator starts. It does not explain why this particular recording remained unindexed, why it was retained, or why its content corresponds to the CRT sheet. The player can test the playback mechanism and find the ordinary explanation without resolving the larger discrepancy.

The CRT scan is later traced to a paper field sheet associated with Vance. This establishes that the message and the image belong to the same historical investigation, but it does not establish that they were created on the same day or that one caused the other. The player searches the Archive, identifies the lighthouse as a defunct site, discovers that Vance is deceased, gathers equipment, and prepares for a field investigation. The organization does not hand the player a complete mission briefing. The player assembles a working file from incomplete sources.

**Prologue outcome:** The player has an undated field recording, an undated survey image, a deceased investigator's name, and a reason to visit a lighthouse that has been closed for decades. The central question is concrete, but its explanation remains open.

## Act I: Separate places

The first investigations are grounded and self-contained. They teach the player to examine a site, compare physical conditions with records, use instruments, make field notes, and return to the Archive to test interpretations.

The lighthouse establishes the first discrepancy. The next cases should feel like different kinds of work, not repeated versions of the same haunted-location formula. Borovsko emphasizes water, terrain, elevation, and the relationship between infrastructure and landscape. Falkenruh (the Beelitz-inspired sanatorium complex) emphasizes built space and institutional records. Canfranc emphasizes records, schedules, and the practical meaning of sequence. Their first connections are weak enough that a skeptical investigator could dismiss them.

The player is not told to connect them. The wall map shows separate case files until the player compares a specific piece of evidence and chooses to add a tentative link.

**Act I turning point:** A second independent case produces a discrepancy that can be compared to the lighthouse evidence using a method neither site shares. The player cannot yet explain why the comparison is meaningful.

## Act II: The pattern is in the relationships

The player investigates St. Elmo, Ani, Sedlec, and the other roster cases in the order production adopts. The growing body of evidence suggests that the sites do not simply share one visible anomaly. Instead, different forms of measurement and record-keeping produce related failures of reconciliation.

The organization becomes more present. Staff members offer different explanations: poor data provenance, old survey conventions, environmental change, local folklore, equipment bias, undocumented maintenance, or something they cannot name. Some of these explanations are correct for individual findings. None explains the full body of evidence.

The player discovers that the organization's history is not one clean chronology. Different founding dates appear in different records; some documents have been copied forward; a few entries are filed under a department that did not officially exist at the time. The game does not turn this into a conspiracy reveal. The organization is old enough, fragmented enough, and administratively untidy enough that records can conflict for ordinary reasons. The unusual part is that a few conflicts line up with independently measured site discrepancies.

**Act II turning point:** The player creates the first defensible cross-case evidence graph. It does not produce a single answer. It shows several different relationships, some strong, some weak, and one or two that fail under repeat testing.

## Act III: Participation

Until now, the player has mainly observed and documented. In this act, field actions begin to matter beyond ordinary site operations. The player adjusts instruments, restores local systems, opens or closes access, changes a water or power condition where safe and justified, repeats a route, or chooses which reference point to use. On a few occasions, the resulting observations differ in ways that cannot be predicted reliably.

The game must not turn this into a power fantasy. The player does not learn a universal control method. An action may produce a measurable result without proving that the phenomenon responded. Repeating the same procedure may produce a different result. Sometimes the only consequence is that a local person is inconvenienced, a fragile site is disturbed, or a useful measurement is lost.

This is where the player's ethical responsibilities deepen. They must decide when to continue an experiment, when to stop, whether to share raw information, how to protect sites, and whether local consent or safety overrides the desire for a complete data set.

A small number of encounters may feel personal. The investigator may find an observation that seems to anticipate their next action, or a record that seems to include a measurement they have not yet taken. Each must admit at least one alternative reading: an overlooked prior survey, a stale cache, a transcription error, a human intervention, or an effect whose cause is unknown. These events are rare. They are not a trail of increasingly obvious messages to the player.

**Act III turning point:** The player recognizes that continuing to investigate is itself an intervention. The work cannot be treated as neutral observation anymore, but neither can the player know exactly what their presence changes.

## Act IV: The institution cannot answer for the world

The organization reaches a practical disagreement. Some staff want the evidence restricted until it can be reviewed. Others want independent scrutiny because secrecy makes bad interpretations harder to correct. Field staff are concerned about local safety and the preservation of sites. Records staff are concerned about provenance and the possibility that a misleading summary will become accepted truth.

No faction has the complete answer. No director reveals a master file. The player's access is questioned, but no definitive explanation for the access arrangement is uncovered. The player may learn that multiple people approved it for different reasons, or that the surviving authorization is incomplete. This is not a reveal that the investigator was secretly involved in the original events.

The final roster cases, including the Voron radar array (Case 14) and St Kilda (Case 15), broaden the evidence again. Signals, spatial reference, environmental records, and architecture all contribute, but the network refuses to collapse into one model. The most useful discovery is not a diagram of the hidden mechanism. It is an understanding of what can responsibly be claimed and what cannot.

**Act IV turning point:** The player has enough evidence to make a consequential decision about custody, access, and publication. They do not have enough evidence to explain the underlying reality.

## Act V: The last survey

The climax is a return to the work, not a battle. The player conducts or completes a comparative survey using selected evidence from the cases. The purpose is to test whether the accumulated records can be reconciled under a consistent set of declared assumptions. The process is physical and investigative: choose reference material, calibrate instruments, examine original records, compare field notes, and decide which uncertainties must remain visible.

The survey produces a result that is meaningful but incomplete. Some individual discrepancies are explained. Some apparent connections disappear when the data is checked carefully. Several correspondences remain robust across independent sources. The result does not reveal an entity, a hidden machine, a cosmic map, or a single origin story.

The player returns to the Archive and decides what should happen to the accumulated evidence. This is the actual climax: who gets to know, who gets to use it, what protections are necessary, and whether the organization should continue operating in the same way.

The final scene is quiet. The people in the Archive continue to work. The wall map holds verified links, tentative links, rejected links, and gaps. The world remains unresolved. The player's decision changes the human future of the evidence, not the laws of reality.

# 6. Case dossiers and evidence design

The following are proposed narrative functions for the named locations. They are not claims about the real histories of these places. The environments should remain faithful to their chosen real-world identity and documented context; the fictional evidence is layered into that foundation.

## 6.1 The lighthouse - opening investigation

**Narrative function:** Establish the first impossible question without beginning with a monster, a chase, or a full explanation.

**Known facts:** The lighthouse has been out of commission for decades. Vance is dead. The player has never heard of Vance. The radio message is undated. The player is awakened by an Archive power alert, starts the backup generator, hears the radio near the office, then notices something unusual on the CRT.

**Proposed evidence packet:**

- **LH-01 - Radio record:** A stored magnetic voice-log recording by Vance plays after the generator restores power to the legacy receiver. The recording is not live. Its tape has no date label.
- **LH-02 - Vance's field report:** The recording is a restrained technical report. Vance says the lighthouse has been out of operation for decades, its mains are disconnected, and the receiver continues to register a signal whose bearing points back toward the tower. He has checked the aerial, cable, and a second observation point. The bearing remains. He says he will inspect the old receiver cabinet. The message ends normally; it is not cut off by a scream, impact, or theatrical interruption.
- **LH-03 - CRT survey overlay:** The office CRT shows two registered survey layers. Both align the lighthouse footprint, but their shorelines and bearings cannot be reconciled under one transformation. A hand-marked bearing has no source label. The player later matches the scan to Vance's paper field sheet.
- **LH-04 - Decommissioning record:** An official or locally held record establishes that the lighthouse ceased operation decades before Vance's recorded visit.
- **LH-05 - Vance identity record:** The player identifies Vance as Elias Vance, a contract field surveyor who undertook a limited coastal reference survey for an earlier version of the organization. He was not a founder, director, or secret architect of the wider story.
- **LH-06 - Dating the recording:** The tape has no timestamp. The recorder model, voice-log format, and surviving contract ledger place the recording in a narrow period in the mid-1990s, but not on a specific day. The player must infer this from independent sources.
- **LH-07 - Death record:** A civil record establishes that Elias Vance died in 2004, years after the estimated recording period. His death is ordinary and unrelated to the lighthouse investigation. It is not a second mystery.
- **LH-08 - Receiver cabinet:** At the lighthouse, the player finds the cabinet Vance referred to. Its active equipment is absent or disconnected. The cabinet and cable route do not reveal a transmitter capable of explaining the recorded bearing.
- **LH-09 - Field traverse:** The investigator repeats the relevant survey with independent equipment and control points. Local measurements are internally consistent, but the two historic survey layers still cannot be reconciled.
- **LH-10 - Negative result:** The player rules out at least one suspected source, such as a surviving beacon, a powered transmitter, a recent structural alteration, or a known chart-datum conversion. The absence of a source is documented, not dramatized.

**Cross-case links:** Lighthouse to Canfranc through chronology and record sequence; lighthouse to Voron through signal measurement and the limits of detection. These are methodological links, not proof that a signal travelled between the sites.

**Still open:** Exact lighthouse identity and country (deliberately undetermined; the lighthouse's roster status is decided — prologue investigation, not one of the fifteen major cases); the precise day the recording was made; whether Vance's bearing was caused by a local signal, an equipment effect, or something else. The proposed message and CRT relationship are now the working story draft, not previously established canon.

## 6.2 Borovsko (Case 03) - water, valley, and reference levels

**Narrative function:** Show that an anomaly can sit inside a convincing, physically coherent landscape. The reservoir, terrain, bridge, roads, and water remain real systems with real constraints.

**Proposed evidence packet:**

- **BO-01 - Water-level series:** Several valid records of reservoir level cannot all be reconciled to one vertical reference without introducing a correction unsupported by the surviving documentation.
- **BO-02 - Shoreline comparison:** A historic shoreline and a later survey disagree in a way that cannot be explained solely by known water-level changes. Some of the difference is ordinary erosion or reservoir operation; a smaller residual remains.
- **BO-03 - Bridge datum:** The bridge is measurable from its own structural references, but the resulting elevation conflicts with one valley benchmark. Both methods repeat locally.
- **BO-04 - Analytic terrain model:** The player's field observations broadly support the terrain model, but one route through the valley fails to close when tied to the water-level series.
- **BO-05 - Ordinary operations:** A dam or reservoir worker explains legitimate changes in water level, maintenance periods, and local practices. Their account resolves some discrepancies and narrows the unexplained remainder.

**Cross-case links:** Borovsko to St. Elmo through vertical reference and terrain survey; Borovsko to Gedi (Case 07, proposed) through environmental-flow interpretation — reservoir levels and reference marks at Borovsko against Gedi's wells, conduits and falling water table. The waters are not physically connected. The comparison is about what measured flow and volume imply, not a hidden connection spanning continents.

**Design safeguard:** Never sacrifice the reservoir, bridge, vegetation, roads, lighting, water simulation, or environmental behaviour to make the anomaly easier to show. The mystery must coexist with the environment's physical credibility.

## 6.3 St. Elmo (Case 01) - geology and what a map leaves out

**Narrative function:** Test the investigator's geological and terrain expertise. The site is not a generic ghost town; it is a place shaped by mining, settlement, weather, and abandonment.

**Proposed evidence packet:**

- **SE-01 - Mine plan comparison:** Surviving mine plans disagree about the extent or orientation of one worked area. The discrepancy is initially consistent with incomplete historic surveying.
- **SE-02 - Ground evidence:** Surface subsidence, drainage, or exposed geology provides a physical reason to revisit the plan. Some readings match known workings; a smaller section does not.
- **SE-03 - Sample provenance:** A geological sample has a sound chain of custody but is classified differently in two independent records. Laboratory re-analysis narrows but does not eliminate the discrepancy.
- **SE-04 - Traverse closure:** A field route tied to stable control points produces a repeatable local survey that does not align with the archived plan.
- **SE-05 - Local account:** A resident, caretaker, or historian gives a practical account of changes to access, weather, and the town's use. The account corrects the investigator's assumptions rather than simply foreshadowing the supernatural.

**Cross-case link:** St. Elmo to Borovsko: survey control and terrain references. The link is strong at the level of methodology, weaker at the level of cause.

## 6.4 Falkenruh (Case 02) - architecture, institutional memory, and plans

**Canonical identity:** Falkenruh is the campaign identity (Case 02). It is a fictional sanatorium complex whose documented real-world inspiration is Beelitz; the game presents Falkenruh as itself, not as a reconstruction of Beelitz.

**Narrative function:** Explore how buildings outlive the institutions that used them. The unsettling material comes from the difference between the structure, its records, and the stories people tell about it.

**Proposed evidence packet:**

- **BE-01 - Floor-plan series:** Several plans show changes that are plausible individually but do not form a consistent construction history.
- **BE-02 - Room dimensions:** A measured room matches one plan's dimensions but another plan's position. The investigator cannot make a single overlay satisfy both.
- **BE-03 - Use records:** Treatment, storage, maintenance, or administrative records refer to a room under more than one designation. Some changes are explained by repurposing; one sequence is unresolved.
- **BE-04 - Photograph comparison:** A photograph supports the room's physical existence but not the recorded date or use. Image provenance is checked before any extraordinary interpretation is accepted.
- **BE-05 - Human account:** A former worker or local custodian remembers an ordinary use of the building that is absent from official institutional records.

**Cross-case links:** Falkenruh to Vallencourt through the conflict between plans and built space; Falkenruh to Sedlec through the problem of how institutions classify, move, and record material. The link is about documentary practice, not a shared secret.

## 6.5 Retired proposed location — Vardzia (not in the definitive roster)

Vardzia appeared in earlier drafts of this bible as a proposed dossier location (a carved cave-city case about representing altered built space). It was **not selected** in the definitive Phase 9.2 roster (§0) and is not a campaign case; its proposed evidence packet is withdrawn with the location. The narrative function it carried — traverse closure and plan limits in altered, human-made subterranean space — is available to production through Ani (Case 04), whose documented rock-cut features and gorge complexes raise the same survey problems (see §6.11). No Vardzia environment, evidence, or dialogue from this bible should be treated as current campaign content.

## 6.6 Sedlec (Case 05) - records, care, and the meaning of an inventory

**Narrative function:** Bring the story into direct contact with memory, stewardship, and the ethics of classification. This case must be respectful and historically careful.

**Proposed evidence packet:**

- **SD-01 - Catalogue provenance:** The investigator examines the history and purpose of an inventory rather than treating a count as a mysterious code.
- **SD-02 - Space allocation:** A historic record describes a storage or display arrangement that does not align neatly with the surviving architectural documentation.
- **SD-03 - Transfer entries:** Several transfer or conservation entries use different administrative terms. Most differences are resolved by understanding the record-keeping conventions of the time.
- **SD-04 - Conservation record:** A conservation professional explains what can and cannot be inferred from the surviving material and why preservation practices matter.
- **SD-05 - Unresolved reference:** One archival cross-reference points to a plan or location that cannot be identified. Its absence is recorded as an absence, not proof that something was removed deliberately.

**Cross-case links:** Sedlec to Falkenruh through institutional records and classification; Sedlec to Ani (Case 04, proposed) through the relationship between built space, changing use across long occupation, and records of human activity.

**Design safeguard:** Human remains are never a collectible, jump-scare device, or puzzle key. The player's task is archival and spatial investigation, conducted with respect.

## 6.7 Canfranc (Case 06) - sequence, schedules, and the limits of a timestamp

**Narrative function:** Introduce chronology as a measurement problem without making every discrepancy a time-travel event.

**Proposed evidence packet:**

- **CA-01 - Timetable comparison:** Different versions of a timetable show ordinary revisions, local conventions, and a small set of entries that cannot be reconciled with the surviving operating record.
- **CA-02 - Clock sources:** Several clocks and logs used different standards or maintenance histories. The investigator must establish which comparisons are valid.
- **CA-03 - Signal log:** A signal or equipment record has a sequence that does not match the best-supported timetable. The original source is examined, not just a later transcription.
- **CA-04 - Staff account:** A former worker or historian explains practical operating routines and common record errors.
- **CA-05 - Residual interval:** After ordinary corrections, a small sequence remains without a defensible explanation. It is not presented as a train from another time or a repeating ghost event.

**Cross-case links:** Canfranc to the lighthouse through chronology and record sequence; Canfranc to Voron through time-stamped signal data.

## 6.8 Retired proposed location — Hang Sơn Đoòng (not in the definitive roster)

Hang Sơn Đoòng appeared in earlier drafts of this bible as a proposed dossier location (a large cave system case about scale, atmosphere, and underground flow). It was **not selected** in the definitive Phase 9.2 roster (§0) and is not a campaign case; its proposed evidence packet is withdrawn with the location. The narrative functions it carried — wonder at environmental scale, and testing environmental-flow interpretations against careful measurement — remain available to production through Gedi's documented water system (Case 07, §6.12) and Villa Epecuén's documented hydrology (Case 11, §6.14). No Hang Sơn Đoòng environment, evidence, or dialogue from this bible should be treated as current campaign content.

## 6.9 Vallencourt (Case 08) - a house and the stories built around it

**Narrative function:** Make the mystery intimate without turning it into a family curse. A house carries architectural history, repairs, domestic routines, and multiple versions of its own past.

**Proposed evidence packet:**

- **VL-01 - Plan history:** Several floor plans reflect legitimate renovations, but their dimensions and room relationships cannot all be placed on one consistent sequence.
- **VL-02 - Repair records:** Repair invoices, photographs, and building fabric explain most structural changes.
- **VL-03 - Domestic inventory:** Personal inventories describe rooms and uses in a way that differs from the plans. This may reflect naming conventions rather than missing rooms.
- **VL-04 - Repeated measurement:** One measured relationship remains inconsistent after known renovations are accounted for.
- **VL-05 - Family testimony:** A family member or custodian disputes a detail in the archive, but is not portrayed as lying. Memory, privacy, and incomplete records are treated as ordinary human realities.

**Cross-case links:** Vallencourt to Falkenruh through the relationship between plans, structures, and institutional descriptions; a weaker link to the documentary problems at Sedlec.

## 6.10 Voron (Case 14) - the radar array: detection and absence

**Narrative function:** Test the investigator's confidence in instruments. The case should not reveal aliens, a hidden spacecraft, or a world-ending signal.

**Proposed evidence packet:**

- **VO-01 - Original logs:** The player examines original radar or monitoring records, including calibration history and known equipment limitations.
- **VO-02 - Persistent return:** A return appears in a sector where no corresponding object or terrain feature is identified. The return is not stable enough to identify as a physical object.
- **VO-03 - Calibration:** Recalibration removes some false returns but leaves a smaller residual under a limited set of conditions.
- **VO-04 - Operator testimony:** A former operator describes ordinary procedures, maintenance, weather, and the temptation to overinterpret displays.
- **VO-05 - Independent comparison:** A second instrument or independent record confirms that something was measured, but not what produced it.

**Cross-case links:** Voron to Canfranc through time-stamped signal records; Voron to the lighthouse through signal interpretation and the difference between receiving a message and knowing its origin.

## Retired: the six flexible roster slots

Earlier drafts of this bible held six flexible slots (counterexample, human consequence, environmental system, contested record, participant test, quiet case) pending location selection. The Phase 9.2 roster decision (§0) assigns all fifteen cases, so the slots are retired as placeholders. The six narrative *functions* above remain available design resources for production planning; this bible does not assign them to specific roster cases. The five dossiers below (§6.11–§6.15) cover the newly established locations.

## 6.11 Ani (Case 04) - a complete city, and the limits of its plans

**Narrative function (proposed):** Make the player confront the difficulty of representing a complex, long-lived urban landscape whose surviving plans and descriptions were made at different times, for different purposes, and regularized in the retelling. Ani is a complete medieval city — citadel, walled lower city, market, palaces, houses, gorge-side rock-cut complexes (research basis: `docs/cases/case04/ANI_RESEARCH.md`) — not only its famous churches.

**Proposed evidence packet:**

- **AN-01 - Wall-circuit survey:** The northern double-wall line and the earlier citadel circuit are each measurable, but historic plans place gates and towers inconsistently against surviving fabric. The player must separate what stands from what was regularized on paper.
- **AN-02 - Rock-cut complexes:** Gorge chambers are individually simple, but their documented plans imply a regularity the ground does not reproduce — the documented Kipshize problem. Local guidance distinguishes the inventoried complexes from the scattered majority.
- **AN-03 - Buried quarters:** The unexcavated residential city means absence on a plan is not evidence of absence on the ground; the investigator records the limits of the survey rather than filling them.
- **AN-04 - Provenance of descriptions:** Nineteenth- and early-twentieth-century descriptions, excavation records, and modern conservation documents describe the same buildings differently; most differences resolve into period conventions, one residual relation does not.

**Cross-case links (proposed):** Ani to St. Elmo and Borovsko through survey closure against historic plans; Ani to Sedlec through changing use preserved in records.

## 6.12 Gedi (Case 07) - a city read through its water

**Narrative function (proposed):** Show that a city's records include its infrastructure: wells, conduits, drains and a falling water table are documents as legible as any plan. Gedi is a complete Swahili archaeological city — double wall rings, palace complex, mosques, houses, tombs, forest reclamation (research basis: `docs/cases/case07/GEDI_RESEARCH.md`) — not simply ruins in a forest.

**Proposed evidence packet:**

- **GE-01 - Well and conduit series:** Stone-lined wells, raised tanks and conduits form a readable distribution system; one documented deepening (by the Great Mosque) is the physical trace of a falling water table. Present-day brackish wells complicate any simple continuity claim.
- **GE-02 - Plan against ground:** Laser-scanned modern plans and early site plans disagree in small placements of walls and houses; excavation and standing fabric arbitrate most, not all.
- **GE-03 - Social segmentation:** The documented inside/between/outside-walls division is tested against house size, fittings (including indoor toilets) and mosque placement — the plan's social reading is strong but not total.
- **GE-04 - Forest succession:** Vegetation regrowth is itself a record: what the forest reclaimed, what clearing agents later exposed, and what remains conjectural.

**Cross-case links (proposed):** Gedi to Borovsko through measured water levels and reference marks; Gedi to Villa Epecuén (Case 11) through hydrology recorded in infrastructure rather than narrative.

**Design safeguard:** Gedi's history includes its abandonment causes as documented hypotheses; the case must not present a single invented cause as fact.

## 6.13 Goli Otok (Case 10) - a landscape built by its prisoners

**Narrative function (proposed):** Investigate how a landscape records coercion: roads, quarries, compounds and harbour works built by the prisoners themselves. The documented history — political imprisonment, forced labour, the 1949–56 camp and the later prison — is fact in this case's foundation, and must be handled with seriousness at all times (research basis: `docs/cases/case10/GOLI_OTOK_RESEARCH.md`).

**Proposed evidence packet:**

- **GO-01 - Period layering:** Camp-phase (1949–56) and prison-phase (1956–88) fabric occupy the same terraces; records describe both, and the investigator must date standing remains to the correct phase before comparing anything.
- **GO-02 - Road and quarry survey:** The prisoner-built road network (~12 km) and quarry benches are measurable systems; historic descriptions of their extent vary where terrain has since collapsed or been cleared.
- **GO-03 - Provenance of accounts:** Administrative records, survivor testimony and later scholarship agree on the system's operation but differ on numbers and detail; the case preserves provenance instead of forcing one account.
- **GO-04 - Ordinary operations:** Water (none on-island), supply by boat, weather exposure — the practical record explains much of the island's harshness without remainder.

**Cross-case links (proposed):** Goli Otok to Falkenruh through institutional records describing built space (methodological resemblance only; the histories are distinct and not equivalent).

**Design safeguard:** Prisoner suffering is never a puzzle prop, jump-scare device, or collectible. The investigation is archival and spatial, conducted with documented care; fictional material must never be presented as documented testimony.

## 6.14 Villa Epecuén (Case 11) - a town transformed by water

**Narrative function (proposed):** Confront a place whose defining event is environmental change itself: a resort town built on a hypersaline lake's margin, submerged for two decades, then re-exposed (research basis: `docs/cases/case11/VILLA_EPECUEN_RESEARCH.md`). The mystery layer, if any, must compete honestly against a powerful documented mundane explanation — which makes Epecuén the campaign's strongest test of disciplined inference.

**Proposed evidence packet:**

- **VE-01 - Water-level series:** The documented lake rise (1977–84), the annual dike raising, the 1985 breach and the post-2000s recession give a complete mundane frame; the investigator's task is to establish which observations actually fall outside it.
- **VE-02 - Shoreline against street plan:** The migrated shoreline crosses the street grid at different elevations; municipal photographs and the standing salt-encrusted fabric must be registered to the same datum before any comparison is valid.
- **VE-03 - Salt as record:** Mineral crust thickness and corrosion state vary by building and exposure duration underwater — a physical archive of immersion that can be measured but easily over-read.
- **VE-04 - Drowned-then-returned:** Buildings documented as destroyed in 1985 photographs stand in altered form after re-emergence; the investigator distinguishes flood damage, salt action, and later collapse.

**Cross-case links (proposed):** Villa Epecuén to Borovsko through water-level reference problems; Villa Epecuén to Gedi through infrastructure as hydrological record.

## 6.15 St Kilda (Case 15) - settlement, cleits, and an evacuation

**Narrative function (proposed):** Treat St Kilda as a coherent inhabited landscape — Village Bay, cleit fields, Gleann Mor, cliff fowling stations, outer islands — shaped by subsistence and extreme isolation, and ended by the documented 1930 evacuation (research basis: `docs/cases/case15/ST_KILDA_RESEARCH.md`). Not a few cottages: a working system distributed across cliffs that rise 430 m from the Atlantic.

**Proposed evidence packet:**

- **SK-01 - Cleat distribution:** ~1,400 cleits are recorded across Hirta and the outer islands; their placement along fowling routes and around settlements is a readable subsistence map that historic summaries describe incompletely.
- **SK-02 - Village fabric:** The 1862 house row, church, school and manse against earlier blackhouse/medieval predecessors: plans and photographs disagree in detail where buildings were rebuilt in place.
- **SK-03 - Access grammar:** One real landing (Village Bay), a normally impassable strait (Caolas an Dùin), and rope-and-scramble cliff stations define what could be reached, stored, and recorded — absence of evidence is often a statement about access.
- **SK-04 - Evacuation record:** The 1930 petition, evacuation aboard HMS *Harebell*, and the preserved houses/cleits afterwards: the documentary record is strong; the investigator's discipline is not to aestheticize it.
- **SK-05 - Modern layer:** The missile-range establishment, road and quarry are documented intrusions that any survey must register rather than mistake for the historic landscape.

**Cross-case links (proposed):** St Kilda to Sedlec through inventory ethics (what a catalogue preserves and omits); St Kilda to Vallencourt through domestic fabric and family/community testimony patterns.

## 6.17 Recommended campaign order and plot hand-offs

This order is a proposal for narrative escalation, not an irreversible production sequence. It follows the fifteen-case roster (§0) in numerical order after the lighthouse prologue; production may reorder visitation without changing canonical identities.

1. **Lighthouse prologue:** Vance's message, the decommissioned site, and the first unreconciled survey. (Prologue investigation; not one of the fifteen major cases.)
2. **Case 01 — St. Elmo:** Geological and terrain work establishes survey closure as a question, while local history corrects the investigator's first assumptions.
3. **Case 02 — Falkenruh:** The same broad problem appears in architecture and institutional records, weakening the theory that the first case was only a geographic surveying error.
4. **Case 03 — Borovsko:** Independently repeatable local measurements conflict with an archived reference; water, valley and datum become the vocabulary of the investigation.
5. **Case 04 — Ani:** A complete medieval city whose plans were regularized in the retelling; the problem appears in urban fabric and buried quarters.
6. **Case 05 — Sedlec:** The player confronts the limits and ethics of inventories, catalogues, and records of human activity.
7. **Case 06 — Canfranc:** Chronology and signal logs introduce a different class of discrepancy. The mystery is no longer spatial alone.
8. **Case 07 — Gedi:** A city's infrastructure — wells, conduits, a falling water table — becomes a record that must be read like a document.
9. **Case 08 — Vallencourt:** Domestic architecture and family records make the documentary problem intimate without turning it into a curse or family conspiracy.
10. **Case 09 — Hashima:** A dense industrial island settlement tests survey and record methods at vertical, institutional scale.
11. **Case 10 — Goli Otok:** A coercive landscape built by its prisoners; records, testimony and fabric must be kept in strict provenance, with the documented history never sensationalized.
12. **Case 11 — Villa Epecuén:** Environmental change itself is the documented explanation; the investigator must establish what, if anything, lies outside a very strong mundane frame.
13. **Case 12 — Kamen-12:** A late-campaign case whose records and site carry the accumulated methodological problems into a new setting.
14. **Case 13 — Veyrsk:** Records, plans and built space are compared at municipal scale before the signal problem returns.
15. **Case 14 — Voron:** Signal detection tests the limits of instruments and the difference between observing a return and knowing its source.
16. **Case 15 — St Kilda:** A complete subsistence landscape and its evacuation close the case sequence with the ethics of inventories and custody.
17. **Final comparative survey and Archive decision:** The player revisits original records, recalibrates selected evidence, records what can be claimed, and decides custody and access.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 7. Master evidence ledger

The ledger below summarizes the proposed cross-case relationships. It is the central continuity control for the mystery. The links are intentionally heterogeneous; no single symbol, number, phrase, or signal appears everywhere.

## Lighthouse - Canfranc | Possible relation

- **Shared question:** How reliable are time references in old records?
- **What the player can establish:** Both sites contain chronology that cannot be reconciled by the first available source.
- **What remains unknown:** Whether the residuals share any cause.

## Lighthouse - Voron | Methodological resemblance

- **Shared question:** What does a signal prove about its origin?
- **What the player can establish:** A received or recorded signal is evidence of detection, not proof of sender location or date.
- **What remains unknown:** When and where Vance's message was made, and whether it is related to the radar residual.

## Borovsko - St. Elmo | Methodological resemblance

- **Shared question:** Can local survey control be reconciled with regional records?
- **What the player can establish:** Both have repeatable local measurements that conflict with selected archived references.
- **What remains unknown:** Whether the difference is historical, instrumental, environmental, or something else.

## Borovsko - Gedi | Possible relation (proposed)

- **Shared question:** What can flow data tell us about an unobserved environment?
- **What the player can establish:** Water measurements — reservoir levels and reference marks at Borovsko, wells and a falling water table at Gedi — can imply volumes or exchanges not accounted for by a simple model.
- **What remains unknown:** Whether the residuals are related beyond the logic of environmental inference.

## Ani - St. Elmo | Methodological resemblance (proposed)

- **Shared question:** Can a traverse through altered passages and ruins be closed reliably against historic plans?
- **What the player can establish:** Both require careful separation of local survey accuracy from the relationship between separately mapped sections — at Ani, rock-cut complexes whose published plans were regularized; at St. Elmo, workings whose plans disagree with the ground.
- **What remains unknown:** Whether the mismatch is purely cartographic or points to something deeper.

## Falkenruh - Vallencourt | Strong methodological relation

- **Shared question:** How do plans preserve a building's history?
- **What the player can establish:** Different plans can each be internally plausible yet fail to form one complete architectural chronology.
- **What remains unknown:** Whether the residual room relationships have a shared explanation.

## Falkenruh - Sedlec | Methodological resemblance

- **Shared question:** What do institutional inventories actually describe?
- **What the player can establish:** Records can be accurate within their own conventions while misleading when compared without context.
- **What remains unknown:** Whether the remaining cross-reference has any physical referent.

## Sedlec - Ani | Weak / thematic (proposed)

- **Shared question:** How are changing uses of a place preserved in records?
- **What the player can establish:** Both require reading the history of use rather than treating a plan or catalogue as timeless truth — Sedlec's inventories against its fabric, Ani's descriptions against its buried quarters and changing occupations.
- **What remains unknown:** Whether the unresolved reference has any connection.

## Canfranc - Voron | Possible relation

- **Shared question:** How do instrument logs preserve sequence?
- **What the player can establish:** Timestamped systems can disagree despite valid calibration and documented procedures.
- **What remains unknown:** Whether the residual intervals share any cause.

## St. Elmo - Borovsko - Ani | Methodological cluster

- **Shared question:** What does it mean for a survey to close?
- **What the player can establish:** Each case exposes different limits of terrain, underground, or structural reference.
- **What remains unknown:** Whether the similarities are meaningful beyond method.

## 7.1 How the graph evolves

- **Early game:** The board shows only individual cases and source documents. The player can create tentative comparisons, but the game does not auto-connect sites.
- **Middle game:** The player can filter by evidence type: spatial, chronological, environmental, documentary. Some edges become stronger; others are rejected.
- **Late game:** The player can see that the relationships do not collapse into a single geometry or timeline. The graph is useful because it shows where models fail, not because it reveals a master answer.
- **Endgame:** The player chooses which edges and uncertainties to publish, restrict, or distribute. Rejected links remain in the research history so the final public record does not conceal the process of correction.

## 7.2 Required negative evidence

For every strong connection, the case design must include at least one observation that could weaken or disprove it. Examples:

- A similar measurement error that disappears after calibration.
- A historic plan whose apparent anomaly is explained by a known renovation.
- A signal return caused by weather, terrain, or equipment maintenance.
- A local account that contradicts an investigator's first interpretation.
- A comparison that fails when a different reference system is used.

The player should be rewarded for careful skepticism. The story is about inquiry, not collecting proof for a predetermined answer.

# 8. Vance

## 8.1 What is established

- Vance is not alive.
- The player does not know who Vance is when the message plays.
- The message concerns something wrong at the lighthouse.
- The lighthouse has been out of commission for decades.
- The message has no known date; its age must be investigated.

## 8.2 Recommended treatment

Vance is **Elias Vance**, a contract field surveyor engaged for a limited coastal reference survey by an earlier version of the organization. He is a working professional, not an occult investigator. The lighthouse had already been out of service for decades when he visited. His contract was ordinary and short. His surviving work contains one field report, the voice-log recording, and a set of survey sheets. He did not assemble the fifteen cases, did not know the present investigator, and did not understand the larger pattern.

The recording is placed in the Archive's legacy voice-log system. When the generator restores power to the reception circuit, the old logger resumes the last unindexed recording. This is a mundane playback mechanism. The mystery is why this particular piece remained unindexed, what Vance measured, and why his field sheet shares an unresolved relationship with other cases.

The recording is estimated to date from the mid-1990s by comparing the equipment format with Vance's contract record. The estimate can be narrowed during investigation, but it cannot be reduced to a confirmed day. Civil records establish that he died in 2004, from causes unrelated to the lighthouse. His death is not a plot twist. It is an ordinary fact made unsettling only by hearing his voice before knowing his identity.

The CRT survey overlay and the radio message are related pieces of Vance's fieldwork. Their relationship is established by matching the handwriting, linework, and survey references on the digital scan to the paper field sheet. This proves common provenance, not a common supernatural cause.

## 8.3 What remains open

- The exact day within the estimated recording period.
- The exact technical source of the signal Vance registered.
- Whether Vance's survey residual has any physical relationship to the other cases beyond the comparison methods described in the evidence ledger.
- The exact lighthouse identity and real-world setting.

These questions remain open because the evidence does not support a firmer claim, not because the story is withholding a secret reveal.

# 9. The Archive and its cast

## 9.1 The Archive's story progression

The Archive changes through use, not through a parade of dramatic reveals.

### Opening state

- Emergency lighting and backup systems establish the facility's physical layout.
- The player starts the generator manually.
- The reception radio plays Vance's message.
- The office CRT presents the first unexplained visual record.
- The player's work area, case files, equipment storage, and wall map are introduced through physical interaction.

### Early campaign

- The wall map contains separate case markers and ordinary geographic relationships.
- The records room provides source material and access restrictions.
- The player learns where field equipment is stored, signed out, maintained, and returned.
- Staff routines are visible. The Archive is not waiting in total silence for the player.

### Middle campaign

- Case comparisons add evidence links to the wall map.
- A worktable or survey station becomes the place where physical records are laid out and compared.
- The CRT and other instruments gain specific analytical functions. They do not become generic screens for every interaction.
- Restricted records become accessible through earned professional justification, successful requests, or documented need rather than arbitrary puzzle locks.
- The organization disagrees more openly about evidence handling.

### Late campaign

- The wall map visibly distinguishes verified, tentative, and rejected relationships.
- The Archive contains several incompatible interpretations, not a master explanation.
- Access privileges become a subject of conversation and accountability.
- The player prepares the final comparative survey and final evidence disposition.

### End states

The Archive's final arrangement depends on the player's decision about custody and access. It should remain a functioning place. Do not destroy the hub for a dramatic ending or reveal that the Archive itself is a living entity unless a later, deliberate design decision justifies that.

## 9.2 Recurring cast functions

Names are intentionally left as role labels until the cast is properly developed. Each role must be a person first and an exposition source second.

### Records custodian

Responsible for provenance, catalogues, permissions, and the difference between an original record and a copy. Careful, dryly funny, patient with the material, not automatically suspicious. Their conflict is that the organization often wants certainty faster than the records can provide it.

### Systems technician

Maintains power, radios, terminals, environmental controls, and field electronics. Practical, mildly opinionated, comfortable with repairs, not a universal hacker. Their conflict is that people often call something inexplicable before checking the wiring.

### Field coordinator

Handles travel, permissions, logistics, risk assessment, local contacts, and return plans. Their conflict is that the investigator's curiosity can impose costs on real people and places.

### Research colleague

Works across source comparison, environmental data, history, or another specialist discipline. They can be skeptical without being dismissive and enthusiastic without being credulous. Their role is to challenge the investigator's interpretation with evidence.

### Local contacts

Every case may include local staff, guides, residents, conservators, technicians, historians, or caretakers. They have their own priorities and knowledge. Some are cooperative; some decline access; some disagree. No local contact exists solely to say a spooky line and disappear.

## 9.3 Dialogue rules

- Ordinary people speak plainly. Do not make everyone sound like a poet, prophet, or conspiracy theorist.
- Characters may be wrong, but their errors should arise from limited information, experience, bias, or practical concerns.
- The investigator asks specific questions and listens. They do not narrate every obvious observation aloud.
- Technical dialogue should be understandable without flattening expertise.
- Avoid repeating the same ominous phrase across multiple characters.
- Keep silence, hesitation, incomplete recollection, and ordinary conversation. Not every pause needs a sting.
- Local dialogue should be reviewed for cultural, historical, and linguistic authenticity before recording.

# 10. Critical-path dialogue draft

These scenes are a first-pass script for the central story. Role names are placeholders. Player responses are selectable or can be represented through actions; the game does not require a fixed voiced protagonist.

## Scene 1: The alert

**DEVICE ALERT**

> ARCHIVE FACILITY: Primary power unavailable. Backup system requires manual start.

No ominous music sting. The alert is a practical interruption to sleep. The player can dismiss it, inspect details, and prepare to leave.

## Scene 2: Arrival and generator

**SYSTEMS TECHNICIAN** (radio or on-site, depending on staging):

> You're here. Emergency lighting is holding. Main supply hasn't come back.

**PLAYER OPTIONS**

- "How long has it been down?"
- "What failed?"
- "I'll start the backup."

**SYSTEMS TECHNICIAN:**

> I don't have a cause yet. The generator should carry the essential circuits. Start it at the panel, then give the load a moment before bringing the rest online.

The player physically starts the generator. The technician's next line is ordinary confirmation, not a portent.

> That's better. Let the systems settle before you start switching everything on.

## Scene 3: Reception radio

As the player approaches the office, the reception radio begins playing Vance's message.

**RADIO - VANCE (proposed recording script):**

> Vance. Field log. Lighthouse station. The lamp has been out for decades and the mains are disconnected. There's no active equipment up here. The receiver is still detecting a signal on the old channel. The bearing keeps pointing back toward the tower. I've moved the aerial, checked the cable, and taken another reading from the access road. Same result. Nothing on the water and nothing on the headland. I'm going back inside to check the old receiver cabinet. End log.

The recording ends with a normal switch click. No scream, dramatic cut-off, or added voice. The player can stop, replay, inspect the radio, or continue. Let the player decide when to engage.

**SYSTEMS TECHNICIAN** (if present):

> I didn't put that on.

**PLAYER OPTIONS**

- "Do you know the voice?"
- "Was the receiver connected during the outage?"
- "Leave it playing."

**SYSTEMS TECHNICIAN:**

> I know the equipment. I don't know the voice. I'll check the receiver path, but don't assume the power failure caused it.

This line protects the story from prematurely equating sequence with causation.

## Scene 4: Office CRT

The player enters the office and sees the CRT displaying the monochrome coastal survey overlay described in the prologue. The player can physically inspect the monitor, controls, attached media, and power state. It shows two survey layers that agree on the lighthouse footprint but cannot be aligned on the coastline and bearing. The sheet has no reliable date or source label.

**RECORDS CUSTODIAN** (arriving or via intercom):

> That file isn't in your current case queue.

**PLAYER OPTIONS**

- "What is it?"
- "Who opened it?"
- "Can we trace the source?"

**RECORDS CUSTODIAN:**

> I can trace the catalogue entry. I can't tell you who accessed the terminal until I check the local log.

**PLAYER:**

> The radio just played a message about the lighthouse.

**RECORDS CUSTODIAN:**

> The lighthouse? That site has been closed for years.

**PLAYER OPTIONS**

- "Decades, according to the public record."
- "Find me the closure file."

**RECORDS CUSTODIAN:**

> I'll pull the closure record and whatever site material we still have. Don't build a theory around the screen until we know where the file came from.

## Scene 5: First search for Vance

The player searches the current directory first. There is no obvious current personnel entry. An older index contains scattered references.

**RECORDS CUSTODIAN:**

> There are several Vances in the old material. This one is attached to field expenses and a survey reference. No current personnel record.

**PLAYER OPTIONS**

- "Keep going."
- "Search the death records."
- "Find the original source, not a summary."

**RECORDS CUSTODIAN:**

> That's the right order. We need to establish that these records refer to the same person before we attach a death notice to the voice.

Later, after provenance has been checked:

**RECORDS CUSTODIAN:**

> The identity is consistent across the field record and the civil notice. Vance is deceased.

No dramatic sting. Allow the player to read the documents and decide what the fact means.

## Scene 6: Preparing the lighthouse trip

**FIELD COORDINATOR:**

> The public record is clear about the lighthouse closure. Access is another matter. The structure has been out of operation for decades, and that does not make it safe.

**PLAYER OPTIONS**

- "What access do we have?"
- "What equipment should I take?"
- "I want the original plans."

**FIELD COORDINATOR:**

> I'll confirm access and local conditions. Take survey equipment, communications, lighting, environmental checks, and the standard safety kit. We can add specialist equipment after we know what the site actually presents.

**RESEARCH COLLEAGUE:**

> Start with the message as a source. We can test its age, but don't assume the voice tells us when it was recorded.

## Scene 7: At the lighthouse

A local contact or caretaker establishes site rules, hazards, and known history.

**LOCAL CONTACT:**

> The light hasn't operated in a long time. People still come out here, but mostly to look at the coast. The upper structure is not maintained as a working station.

**PLAYER OPTIONS**

- "Has anyone been inside recently?"
- "Do you know the name Vance?"
- "Have you noticed anything unusual?"

**LOCAL CONTACT:**

> I know the names on the maintenance records. I don't know everyone who came through before my time.

If asked about unusual activity:

> Depends what you mean. The building gets weather, visitors, and the usual damage. Show me what you found and I'll tell you whether it belongs here.

This character is helpful but not a walking folklore database.

## Scene 8: First field discrepancy

The player measures a feature, checks the plan, and repeats the traverse using another reference. The local measurement is sound; the records do not reconcile.

**RESEARCH COLLEAGUE** (after reviewing readings):

> Your two field runs agree. The plan doesn't.

**PLAYER OPTIONS**

- "Could the plan be a later copy?"
- "Could the reference point have moved?"
- "What can we rule out?"

**RESEARCH COLLEAGUE:**

> We can rule out the easy version of the instrument error. We can't rule out a bad source document, an undocumented alteration, or a reference we haven't found. Put all three in the report.

The first case closes as an investigation, not as an explanation.

## Scene 9: First cross-case comparison

Back at the Archive, the player compares the lighthouse record with a second case. The comparison is not forced by an automated revelation; the player physically places source material together or uses the analysis station.

**RECORDS CUSTODIAN:**

> These were filed under different systems. They were never compared.

**PLAYER OPTIONS**

- "Do they actually match?"
- "What is the common reference?"
- "Could this be a coincidence?"

**RECORDS CUSTODIAN:**

> The methods are similar. The source histories aren't. I'd call it a comparison, not a connection, until we have another independent point.

## Scene 10: Mid-game disagreement

**FIELD COORDINATOR:**

> We can send the next team, but the site has a local cost. Access, transport, and disturbance aren't abstract because the map has another marker.

**RESEARCH COLLEAGUE:**

> If we stop every time a result becomes inconvenient, we won't know whether the pattern holds.

**RECORDS CUSTODIAN:**

> And if we turn every incomplete record into evidence, we won't know what the pattern is.

**PLAYER OPTIONS**

- "We proceed, with conditions."
- "We pause until the source material is verified."
- "We ask the local team what they are willing to support."

The choice should affect access, staff trust, and evidence quality, not trigger a simplistic morality score.

## Scene 11: The player becomes part of the experiment

A field action changes a local condition or a measurement. The effect cannot be repeated consistently.

**SYSTEMS TECHNICIAN** (reviewing equipment logs):

> The instrument recorded the change. That doesn't tell us what changed it.

**PLAYER OPTIONS**

- "Run it again."
- "Check the calibration first."
- "Leave the setup untouched."

**SYSTEMS TECHNICIAN:**

> We can repeat the procedure. We can't promise the conditions are the same. Write down exactly what you touched.

## Scene 12: Late-game institutional meeting

**RECORDS CUSTODIAN:**

> We have enough to make a responsible record. We do not have enough to write a single explanation and call it settled.

**RESEARCH COLLEAGUE:**

> Independent scrutiny is the only way to find out which of our comparisons survive.

**FIELD COORDINATOR:**

> Public access changes what happens to the sites. Some of them cannot absorb a crowd. Some people have not agreed to be part of this work.

**SYSTEMS TECHNICIAN:**

> And some of the data is only useful if people can inspect the original logs. A summary won't be enough.

**PLAYER OPTIONS**

- "We publish the full record."
- "We keep custody within the Archive."
- "We distribute custody and access."

## Scene 13: Final quiet exchange

After the player's decision, the staff return to the practical work of implementing it. The final conversation should be small.

**SYSTEMS TECHNICIAN:**

> So. Do we know what it is?

**PLAYER OPTIONS**

- "We know more than we did."
- "We know what we can prove."
- "No."

**RECORDS CUSTODIAN:**

> That will have to be enough for the record.

The final image is the Archive in use, with the wall map showing both connections and gaps. No final monster reveal, no voice from the sky, no unexplained message spelling out a sequel hook.


## Case-specific dialogue inserts

These short exchanges are written as the memorable, grounded dialogue beats for the named environments. They are not meant to make every local character cryptic. Each exchange should occur after the player has asked a practical question or shown a specific piece of evidence.

### Borovsko - the reservoir operator

**PLAYER:** "Does the gauge account for the maintenance period?"

**RESERVOIR OPERATOR:** "For the maintenance period, yes. That's in the log. The older mark is a different reference."

**PLAYER:** "Could it have been moved?"

**RESERVOIR OPERATOR:** "It could have. That's why I don't use it on its own."

After the second field run:

**RESEARCH COLLEAGUE:** "The two readings agree with each other. They disagree with the record. That's a smaller problem than we thought, and a harder one."

### Falkenruh - the building custodian

**PLAYER:** "Why does this room have three names?"

**BUILDING CUSTODIAN:** "Three departments used it. Each one named it for what they did there."

**PLAYER:** "And the dimensions?"

**BUILDING CUSTODIAN:** "Those don't change because someone changes the label."

After comparing the plans:

**RECORDS CUSTODIAN:** "The plans are not necessarily wrong. They may be answering different questions. The problem is that we can't put them into one sequence."

### Canfranc - the railway historian

**PLAYER:** "Which timetable is the correct one?"

**RAILWAY HISTORIAN:** "Correct for what? A timetable is an instruction. It isn't a diary of what happened."

**PLAYER:** "And the signal log?"

**RAILWAY HISTORIAN:** "That is closer to a record of what the equipment registered. It still isn't a record of what a train did."

After the comparison:

**RESEARCH COLLEAGUE:** "We have a sequence in the logs that the timetable cannot account for. We do not have a train. Those are different statements."

### St. Elmo - the local guide

**PLAYER:** "The map shows this route continuing."

**LOCAL GUIDE:** "The map shows where someone expected the route to go. The ground shows what lasted."

**PLAYER:** "Do you know when it changed?"

**LOCAL GUIDE:** "Not exactly. I can tell you which parts were still used when I was young. The older part you'll have to date."

After the traverse:

**RESEARCH COLLEAGUE:** "We have a good survey of the ground. We don't have a good explanation for why the old plan lands where it does."

### Ani - the site guide

**PLAYER:** "Can we use this plan to follow the whole route?"

**SITE GUIDE:** "You can use it to understand the route it was made to show. Don't ask it to be every map at once."

**PLAYER:** "Has this passage changed?"

**SITE GUIDE:** "People changed it. Water changed it. Time changed it. You need to know which marks belong to which."

### Sedlec - the conservator

**PLAYER:** "The inventory doesn't match the arrangement in this plan."

**CONSERVATOR:** "An inventory is not a census. It records what that office needed to track."

**PLAYER:** "Can we establish what was moved?"

**CONSERVATOR:** "Some of it. The rest should stay unknown until the records support more. This is a place people cared for, not a box of clues."

### Gedi - the site warden

**PLAYER:** "The well levels don't match the old records."

**SITE WARDEN:** "The wells have been going down for centuries. The deepest one by the Great Mosque was already being dug deeper when the town was alive. Take the reading again in a different season before you conclude anything."

**PLAYER:** "Would that account for this difference?"

**SITE WARDEN:** "Part of it. The rest is why you are here with instruments and I am here to tell you where the paths are cleared."

After the corrected survey:

**RESEARCH COLLEAGUE:** "The correction removed one anomaly. It didn't remove all of them. That's what the report should say."

### Vallencourt - the custodian

**PLAYER:** "The plan calls this storage. The inventory calls it the east room."

**HOUSE CUSTODIAN:** "My grandmother called it the east room. The builders may have called it something else. People name rooms by what they do in them."

**PLAYER:** "Do you remember the partition?"

**HOUSE CUSTODIAN:** "I remember the repair. I don't remember what was behind it before."

After the comparison:

**RECORDS CUSTODIAN:** "Memory, plans, and building fabric each preserve a different part of the history. None gets to overrule the others without evidence."

### Voron - the former operator

**PLAYER:** "What is the return?"

**FORMER OPERATOR:** "A return."

**PLAYER:** "Not an object?"

**FORMER OPERATOR:** "Not until you have independent evidence that there's an object. The display tells you what the system registered. People are the ones who decide what it means."

After calibration:

**SYSTEMS TECHNICIAN:** "Calibration removed two of the returns. This one stayed. We can say the instrument registered it. We cannot say what was there."


# 11. Player agency and gameplay narrative systems

## 11.1 Investigation loop

Every case should support the following loop, adapted to its environment:

1. **Orient:** Read the site map, assess access, identify landmarks, and understand local conditions.
2. **Observe:** Walk the environment, notice changes, listen, inspect, and take initial measurements.
3. **Interact physically:** Open, move, position, operate, or examine real objects and instruments in the world.
4. **Analyze:** Use specialized interfaces to magnify photographs, rotate objects, compare documents, review recordings, examine instrument data, and reveal hidden details.
5. **Test:** Repeat a measurement, change one variable, consult another source, or ask a local specialist.
6. **Interpret:** Separate observations from hypotheses and identify confidence levels.
7. **Return:** Bring material to the Archive, preserve provenance, update the wall map, and decide whether to share or restrict the finding.

The UI must never substitute for the physical world where physical action is meaningful.

## 11.2 Knowledge gating

Use knowledge to open routes and interpretations, not just keys. A player may revisit a location after learning a new survey method, discovering a plan, or understanding a measurement convention. Backtracking should reveal meaningful new context rather than simply require another collectible.

The fifteen environments should function as interconnected worlds with internal routes, secrets, and progression. Their relationship to the larger game should be similarly interconnected: a finding in one case can change how a player reads another, unlock a safe route, alter an analysis option, or prompt a new conversation.

## 11.3 Survival

Survival is lightweight, consequential, and contextual. Environmental preparation matters; repetitive hunger and thirst chores do not. Avoid resource grinding, punishing death loops, arbitrary stamina gates, or a HUD that dominates the environment. Weather, exposure, terrain, water, fatigue, equipment, and access should matter when they are relevant to a particular field investigation.

## 11.4 Choices

Choices should operate on several layers:

- **Field ethics:** proceed, pause, document, or leave a site undisturbed.
- **Interpretation:** mark a relation as verified, tentative, or rejected.
- **Institutional trust:** share information with colleagues, request restricted material, or preserve uncertainty.
- **Public responsibility:** decide who receives the evidence and under what conditions.

Avoid obvious blue-good/red-bad dialogue choices. Consequences should be practical and sometimes delayed.

# 12. Endings: three ways to hold the evidence

The final decision is about the custody and circulation of knowledge. It does not decide the fate of reality. Each option has real benefits and costs.

## Ending A: Open record

The player authorizes a broad release of the evidence, source references, methods, rejected theories, and unresolved discrepancies. The release is not a sensational press conference. It is a substantial research record that outside specialists can examine.

**Benefits:** Independent scrutiny, wider expertise, correction of institutional blind spots, and reduced dependence on one organization.

**Costs:** Sensitive site information may circulate beyond the intended audience. Some locations may attract visitors or amateur investigators. Local communities may feel exposed or misrepresented. The organization loses some control over context and timing.

**Archive state:** The map and case records are widely accessible, but the Archive becomes one repository among many. Staff disagree about the release but continue working.

**Narrative aftertaste:** The evidence belongs to more people, and therefore can be challenged by more people. That is both the point and the risk.

## Ending B: Restricted custody

The player keeps the records within the organization, with stronger internal rules for provenance, access, and site protection. The public receives only limited information where safety, local consent, or heritage protection require it.

**Benefits:** Greater control over sensitive location data, reduced risk of casual disturbance, and time for careful analysis.

**Costs:** Institutional blind spots remain. External researchers cannot independently test the full evidence. The organization retains power over what is known and what is withheld.

**Archive state:** The Archive becomes more organized and more secure. Some restrictions are clarified; others remain contested. The staff continue to disagree.

**Narrative aftertaste:** The evidence is protected, but protection can become another name for control.

## Ending C: Distributed custody

The player arranges for the original records and verified copies to be held by several independent repositories: the Archive, relevant local or regional institutions, and appropriate specialist collections. Sensitive details are shared under agreements. No single party possesses the whole picture by default.

**Benefits:** Reduced dependence on one institution, multiple routes for independent verification, stronger local stewardship, and preservation against loss.

**Costs:** Inconsistent access, slow coordination, duplicated effort, and disagreement over standards. No one can guarantee that every recipient will preserve the material as intended.

**Archive state:** The Archive remains important but no longer centralizes everything. Its wall map tracks the custody of sources as well as the relationships between cases.

**Narrative aftertaste:** The record becomes harder to own and harder to erase. It also becomes harder to keep coherent.

**Recommended default ending:** Distributed custody. It best expresses the game's emphasis on shared inquiry, uncertainty, local responsibility, and the dangers of treating one institution as the sole guardian of truth. It is not the objectively correct ending.

# 13. Timeline and continuity rules

The game should maintain several separate timelines rather than one master chronology that magically resolves every contradiction.

## 13.1 Required timeline layers

- **Real-world site history:** The documented history of the actual place and its infrastructure.
- **Institutional history:** The organization's founding records, restructurings, staff histories, and filing conventions.
- **Case chronology:** When the player visits, when records were made, and when site events are independently dated.
- **Source chronology:** When a document was created, copied, amended, scanned, or catalogued.
- **Phenomenal chronology:** The order of events as experienced or recorded when no reliable date can be assigned.

These layers must not be silently merged. A document's file date is not necessarily the event date. A recording's playback date is not necessarily its recording date. A copied record may preserve an older date while being materially newer.

## 13.2 The opening chronology

What is known:

1. The lighthouse ceased operation decades before the player's visit.
2. Vance is deceased before the player hears his message.
3. The player does not know Vance at the beginning.
4. The message has no established date.
5. The Archive experiences a power failure.
6. The player starts the backup generator.
7. The radio near the office plays Vance's message as the player approaches.
8. The player then notices the CRT anomaly.

What is not known:

- Whether the message was recorded before or after the lighthouse closed.
- Whether it was recorded before or after Vance's death.
- Whether it was already stored at the Archive.
- Whether the power failure caused, enabled, or merely coincided with playback.
- Whether the CRT event is connected.

Do not invent a date in a subtitle, asset name, metadata field, or UI log before the story decides it.

## 13.3 Continuity rules

- Never give the phenomenon a definitive age unless a specific case provides reliable evidence for a limited claim.
- Never claim that all fifteen locations share the same physical mechanism.
- Never turn an uncertain file date into a confirmed event date.
- Never use an unexplained event as proof of the player's special identity.
- Preserve rejected hypotheses in the case history.
- If an ordinary explanation resolves an anomaly, let it remain resolved.
- If two witnesses disagree, preserve both accounts unless independent evidence resolves the discrepancy.
- A map connection is a player-authored research claim, not an objective supernatural route.

# 14. Sound, visual, and environmental storytelling

## 14.1 Sound

Sound should support observation. The player may compare room tone, radio noise, machinery, water, wind, cave airflow, and environmental recordings. Avoid a universal paranormal audio signature that appears at every location. If a sound recurs, the recurrence should be evidence the player has to establish, not a musical sting that tells them the answer.

Vance's voice should be human and specific, not theatrically ghostly. The performance should sound like someone recording a practical message under real conditions. The exact script remains open.

## 14.2 Visual language

The environments begin credible and earn their strangeness. Use lighting, scale, atmosphere, weather, material history, and spatial relationships to create unease. Do not rely on repeated flickering lights, sudden silhouettes, wall-writing, distorted faces, or visual glitches as the primary language of the mystery.

The Archive's visual changes should come from accumulated work: more plans on tables, annotated maps, additional instruments, revised labels, access notices, and staff routines. The hub should not become a haunted-house sequence every time the player returns.

## 14.3 Environmental pacing

Allow quiet stretches. A player may spend time crossing a valley, listening to weather, waiting for a reading, speaking with a caretaker, or taking a difficult route without receiving a clue every minute. Place-based atmosphere is a reward in itself.

# 15. Optional narrative content

Optional content should enrich the human and historical life of locations, not hide mandatory plot behind arbitrary collectibles.

Useful categories:

- Local maintenance records that clarify ordinary changes to a site.
- Personal field notes that show different investigators using different methods.
- Conversations about work, weather, family history, preservation, tourism, transport, and access.
- Rejected leads that demonstrate the discipline of investigation.
- Archive staff routines and disagreements that continue whether or not the player is present.
- Small discoveries that are meaningful emotionally but do not connect to the central mystery.
- Environmental records that help the player understand seasonal change and local ecology.

Optional material may change dialogue, access, or the ending's implementation. It should not create a hidden “true ending” that explains the phenomenon in full.

# 16. Production checklist for each case

Every case dossier should contain:

1. Real-world reference research and a clear boundary between historical fact and fictional addition.
2. Site purpose, history, human use, environmental conditions, access, hazards, and ordinary routines.
3. A survey map showing buildings, routes, entrances, floors, underground spaces, and major landmarks as relevant.
4. A main investigation question that can be stated without supernatural language.
5. At least three sources of evidence with provenance.
6. At least one ordinary explanation that is tested.
7. At least one negative result or rejected hypothesis.
8. A physical interaction sequence and a specialized analysis sequence.
9. A local character or credible reason for the absence of one.
10. A cross-case comparison, if justified, with a confidence level.
11. A meaningful consequence for the Archive or another location.
12. A return visit, route dependency, or knowledge gate where it adds genuine value.
13. A clear end state that records what is known, unknown, and disputed.
14. Safety and preservation requirements appropriate to the location.
15. A record of what must remain unresolved.

# 17. What this story is not

- It is not a story about a secret agency that caused every anomaly.
- It is not a hunt for fifteen keys, artifacts, or symbols that activate a machine.
- It is not a time-loop story disguised as a survey mystery.
- It is not an alien-contact story waiting for a final transmission.
- It is not an ancient cult story.
- It is not a chosen-one story.
- It is not an apocalypse timer.
- It is not a sequence of twist endings.
- It is not a collection of abandoned places that exist only to be haunted.
- It is not a puzzle box whose final answer makes every earlier event obvious.

It is a story about investigation, place, evidence, uncertainty, and responsibility in the presence of something that may not fit the categories humans use to understand the world.

# 18. Open decisions that must remain visible

The following are not hidden omissions. They are explicitly unresolved and should be addressed only when the relevant creative work is ready.

## Opening

- Exact lighthouse identity and country (decided: the lighthouse is the prologue investigation, not one of the fifteen major cases).
- Final wording and performance direction for Vance's proposed message.
- Exact recording day within the proposed mid-1990s date range.

## World roster

- The fifteen-case roster is decided (§0) and must not be reopened. Remaining open: the final production/visitation order of the fifteen cases (§6.17 is a proposal).
- Which cases are mandatory, optional, or revisit-heavy.
- Which case is the final comparative survey site, if any.
- Technical migration of serialized identifiers that no longer match canonical identities (`case-04`/`"wittenoom"`, `case-15`/`"kalyra"`) — a later technical phase; identifiers must not be renamed casually because they are persisted save data.
- Disposition of the retired Wittenoom and Kalyra implementations, and of the orphaned Bodie and Nara Dreamland trees — separate technical decisions, not roster questions.

## Characters and organization

- Organization name, legal status, founders, funding, official purpose, and actual origin.
- Recurring cast names, biographies, relationships, and voice direction.
- The investigator's exact title, employment arrangement, and reason for unusual access.
- Whether the investigator has a voice actor or communicates primarily through selectable text and action.

## Mystery

- Whether any recurring physical phenomenon can be demonstrated consistently.
- Whether apparent personal responses are intentional, incidental, or observer-dependent.
- Whether the organization has encountered comparable evidence before the current campaign.
- What, if anything, should be answered in the final scene beyond the player's custody decision.

## Production

- Complete branch dialogue and optional conversations for all cases.
- Exact document contents, asset labels, handwriting, recordings, and evidence metadata.
- Real-world historical and cultural review for each environment.
- Localization plan and terminology glossary.

# 19. Final narrative commitment

The player begins by trying to understand one message about one abandoned lighthouse. They end by deciding how to preserve and share evidence that has changed the meaning of several places and exposed the limits of the institution that collected it. They do not defeat the unknown or receive a final explanation. They learn to distinguish what they observed from what they believe, and from what they can responsibly claim. The final mystery remains open, but the human arc is complete: the investigator decides what kind of custodian of knowledge they will become.

