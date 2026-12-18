# VANISHING POINTS
## Opening, Archive & St. Elmo Lighthouse
### Authoritative Production Specification · Foundation Pass 01

**Scope lock:** This document establishes only the opening experience, Carrel 7-B / the Archive, its Act I feature set, and Case 01: St. Elmo Lighthouse. It does not specify Bodie's scenes or advance the production into Case 02.

**Source authority:** The approved `VANISHING POINTS: DEFINITIVE LORE & VISUAL BIBLE, Revision 3.0`, the consolidated Act I master script, the approved `ST. ELMO LIGHTHOUSE — Complete Production Script · Reconstruction Pass 01`, and the current project snapshot.

**Status vocabulary used in this document**

- **LOCKED SOURCE:** directly specified by approved source material.
- **EXISTING IMPLEMENTATION:** visible in the inspected project snapshot. This does not mean it is complete or working correctly.
- **REQUIRED:** needed to deliver the approved experience.
- **OPEN DECISION:** source material does not settle this; do not silently invent an answer.
- **QA GATE:** observable behavior that must pass before the foundation is considered complete.

---

# 0. Executive contract

The opening must teach the player how to inhabit and investigate the Archive without presenting it as a menu. St. Elmo must then teach the player how to move from an authenticated record to a personally observed physical contradiction, preserve uncertainty, and return that finding to the Archive.

The first case is complete only when the player has experienced the full loop:

**Encounter → Inspect → Verify → Travel → Observe → Examine → Record → Compare → Contradict → Hypothesize → Archive → Reconsider the institution.**

The intended outcome is not “the player solved the supernatural mystery.” It is:

1. Edward Vance's account exists as an authentic record.
2. The player personally examines the lighthouse and lamp mechanism.
3. The physical condition does not fully correspond with the documented maintenance sequence.
4. The contradiction is preserved as unresolved.
5. **Physical Record Drift** is supported as a hypothesis, not confirmed as truth.
6. The Archive generates a sentence the investigator did not enter.
7. A St. Elmo–Bodie relationship appears and can be formalized as a provisional cross-case relationship.
8. St. Elmo is archived, but its contradiction remains unresolved.
9. The player wants to investigate the related location because of the evidence, not because a level-unlock banner told them to.

The governing principle is:

> **Contradiction is evidence, not explanation.**

## 0.1 What this document does not authorize

It does not authorize the game to conclude that:

- the lighthouse is haunted;
- Vance travelled through time;
- the lamp operated supernaturally;
- the Archive is definitely conscious;
- the Grid exists or explains St. Elmo;
- Vance is connected to the later identity pattern;
- St. Elmo and Bodie share a proven cause.

Those are not valid conclusions from Case 01.

---

# 1. Source and implementation boundary

This specification combines approved design and a snapshot audit, but these are different kinds of truth.

## 1.1 Approved source facts

- St. Elmo Lighthouse is Case 01 in Act I.
- Edward Vance maintained the lighthouse for forty years.
- The Keeper's Log is dated **14 March 1942**.
- Vance recorded waking to find the lamp already lit.
- The lamp's physical condition does not completely agree with its documented maintenance history.
- The primary hypothesis is **Physical Record Drift**, status **SUPPORTED**, not TRUE.
- The contradiction between record and physical state remains **UNRESOLVED**.
- The Archive produces a sentence absent from the investigator's original report.
- St. Elmo and Bodie can be provisionally related because both involve a discrepancy between documented history and observed physical condition.

## 1.2 Existing implementation observed in the snapshot

The inspected project snapshot contains a substantial Archive scene, 3D assets and environmental systems, an interaction prototype, St. Elmo environment work, Case 01 evidence data, inspection UI, and a Zustand game store with persistence.

The snapshot also shows limitations that must not be mistaken for finished features:

- `data/case01Evidence.ts` seeds six evidence records and one hypothesis.
- E-01 is the Keeper's Log; E-02 is the Vance recording; E-03 is the lamp mechanism examination; E-04 is the investigator's field observation; E-05 is an Archive-generated statement; E-06 is a St. Elmo-to-Bodie relationship record.
- The seed data marks these evidence items `UNKNOWN`, while the approved experience requires meaningful states such as source verified, finding discovered, persistent observation, and cross-case relationship.
- H-01 `hyp-physical-record-drift` is seeded with support references to E-01, E-03 and E-04, but its `contradictingEvidence` array is empty.
- `components/case01/StElmoInspectionModal.tsx` targets the recording, lamp mechanism, and field observation. The recording content and final audio/transcription are still a production dependency.
- `components/case01/InvestigationTargets.tsx` defines target hitboxes for the exit, recording, lamp mechanism, and field observation. Comments indicate visible props have been hidden in parts of this interaction pass.
- `stores/gameStore.ts` contains persisted case state, evidence, observations, hypotheses, relationships and events, but the observed model is minimal and must be audited against the full experience.
- The store's rehydration path sets the phase to `boot` and can clear Case 01 progress when `travelInitiated` is false. This requires a deliberate persistence test so that a normal reload cannot unexpectedly erase valid investigation state.
- The inspected snapshot's own master context says the generalized Evidence Station, relationship board, hypothesis ledger and full cross-case epistemic pipeline are not yet complete in that snapshot.

These are audit findings, not permission to discard approved design. They establish the gap between the target experience and the inspected implementation.

## 1.3 Audit rule

Every implementation feature in this specification must eventually receive one of these labels in the working project:

- **PASS:** implemented and QA-verified against its acceptance test.
- **PARTIAL:** some interaction exists, but its state, presentation, persistence or semantics are incomplete.
- **MISSING:** no working implementation is present.
- **BLOCKED:** depends on a defined asset, design decision or upstream system.
- **NOT REQUIRED FOR FOUNDATION:** deliberately deferred without damaging the Archive + St. Elmo loop.

Do not mark a feature PASS because the page compiles, the object renders, or a button responds. It must produce the intended player-facing and persistent state.

---

# 2. Player experience contract

## 2.1 The player inhabits a place

The Archive is a physical institution. Its desk, lamp, paper, shelving, drawers, CRT, reel-to-reel machine, telephone, clock, filing cabinets, secondary work surface and institutional door must feel like objects in one coherent room.

The hierarchy is:

**ROOM → WORKSTATION → PHYSICAL OBJECTS → INTERACTIVE RECORDS → RESTRAINED INFORMATIONAL UI**

UI may support the interaction, but it must not replace the physical scene with a dashboard.

## 2.2 The player learns by doing

The opening uses object response, sound, camera movement and physical handling to teach interaction. It does not begin with a wall of tutorial text, a conventional objective list or a sequence of floating markers.

Not every object is evidence. Ordinary interactions matter because they teach the player that observation includes testing mundane explanations and deciding that something is not relevant.

## 2.3 Evidence and interpretation remain distinct

- **Observation:** what the investigator directly sees, hears, measures or records.
- **Source:** the document, recording, object or other origin from which information is obtained.
- **Evidence:** a retained, traceable record of an observation or source.
- **Relationship:** an explicitly typed connection between evidence or records.
- **Contradiction:** a recorded incompatibility between claims or states.
- **Hypothesis:** the player's revisable interpretation of evidence.
- **Knowledge state:** what the investigation can defensibly claim.
- **Canonical interpretation:** the authoritative case-level state, updated only when its defined conditions are met.

A hypothesis is not evidence merely because the player believes it. A contradiction is not automatically a cause. A source can be authentic while the account it contains remains uncertain.

## 2.4 Wrong interpretations are allowed

The player may believe Vance was mistaken. That interpretation remains possible. The player may suspect someone altered the lamp. That remains a hypothesis until evidence supports or contradicts it.

The game must not punish an incorrect interpretation by making the case unwinnable. It should preserve the interpretation, expose its evidential limits, and allow revision.

---

# 3. Opening sequence: Carrel 7-B

The following scene order is locked by the approved St. Elmo production script.

## 3.1 Black

**Visual:** Black screen.

**Audio:** A very faint electrical hum. After a pause: one relay click, silence, a second relay click, then the hum returns.

No title exposition or tutorial paragraph is required at this moment.

**QA gate:** The sound has room and distance implied by its mix; the player is not overwhelmed by music or a horror sting.

## 3.2 First light

A desk lamp activates. The camera is at seated height and stationary.

Visible within the lamp's pool:

- worn desk;
- paper;
- pencil;
- brass lamp;
- closed archival folder.

The rest of the room remains dark.

**QA gate:** The player can immediately read the scene as a physical desk, not a UI splash screen.

## 3.3 Room reveal

Visual attention expands to reveal:

- shelving and archival boxes;
- drawers and filing cabinets;
- CRT;
- reel-to-reel machine;
- telephone;
- wall clock;
- institutional door;
- secondary work surface.

Nothing is highlighted as a clue. The room exists independently of the current investigation.

**Visual rule:** Keep the opening's light hierarchy intentional. The desk lamp creates the first focal point; the rest of the room becomes legible without flattening its depth or turning every prop into a bright hotspot.

## 3.4 First interaction: desk lamp

The player interacts with the lamp. It clicks off. A second interaction turns it on.

This teaches that objects respond to the player without tutorial text.

**Required interaction behavior:**

- the lamp has a stable physical target;
- input feedback is immediate;
- the light change is visible and accompanied by a grounded click;
- the interaction does not accidentally advance the case;
- the lamp's state is not confused with an evidence flag.

## 3.5 Free observation

The player may inspect the clock, telephone, CRT, reel-to-reel, drawers, pencil, lamp and miscellaneous archive materials.

Most are atmospheric interactions. They do not all yield evidence.

**Required principle:** Do not force every object into a clue, collectible or quest step. The room becomes believable partly because it contains things that are simply there.

## 3.6 Distant drawer sound

A drawer opens somewhere beyond the immediate room: scrape, then close. The source is not immediately identifiable.

The sound establishes the Archive as an active environment. It must not be presented as a guaranteed supernatural event or a quest objective.

## 3.7 Archival message

A speaker activates with static. Neutral, dry, procedural voice:

> “Investigator present.”

Pause.

> “Case intake ready.”

Click. Silence.

**Performance direction:** Restrained and institutional. Unsettling meaning comes from timing and provenance, not distorted delivery or a villainous tone.

**Open decision:** The exact speaker source and its in-world physical location must be confirmed against the existing scene implementation. Do not add a new visible device solely to justify the sound without checking the snapshot.

## 3.8 Field case drawer

A desk drawer opens approximately two centimetres. The player opens it.

Inside is a physical folder marked:

**ST. ELMO LIGHT**  
**14 MAR 1942**

The folder is physically handled.

## 3.9 Folder handling

The player picks up the folder. The camera moves closer while the room remains visible. Background depth of field increases, making the folder the visual center without replacing the world with a flat overlay.

**Required:** The close-up must preserve enough room context for the player to understand they are handling an object at the desk.

## 3.10 Keeper's Log

The player opens the folder. The Keeper's Log is a physical document that can be picked up, rotated, paged through, inspected, zoomed, closed and reopened.

No important sentence is automatically highlighted. The player must read and notice.

**Accessibility requirements:**

- essential text remains readable at supported display sizes;
- zoom does not crop away the provenance or date;
- page turning and rotation have clear input feedback;
- the document can be closed and reopened without losing its content or creating duplicate evidence;
- the source's identity and date remain available after verification.

## 3.11 First anomaly and initial uncertainty

The player encounters Vance's account: he maintained the lighthouse for forty years and reported waking to find the lamp already lit.

The player is not told what to believe. “Vance may have been mistaken” is a reasonable initial interpretation.

The player closes the log. Nothing dramatic triggers. The room returns to normal. The desk lamp flickers once as an environmental afterimage. The player may ignore it.

## 3.12 Source verification

The player performs source examination using a physical/optical verification device.

Sequence:

- focused light crosses the document;
- motor;
- relay;
- paper vibration;
- result: **SOURCE VERIFIED**.

This confirms the source's authenticity/authorship status within the case. It does **not** confirm that the account is true.

**State contract:**

- the verified status attaches to E-01 / Keeper's Log;
- the verification method and result are recorded;
- the account's claim remains an account, not a proven physical fact;
- re-verification must not create duplicate evidence or repeatedly award progression;
- verification remains visible when the player later revisits the source.

**QA gate:** A tester can ask “What has been verified?” and the correct answer is “the source,” not “the lamp definitely behaved as Vance said.”

## 3.13 Exit state of the opening

The player knows:

- St. Elmo exists as an assigned investigation;
- Vance's account is present in a verified source;
- the lamp anomaly is a genuine recorded claim;
- the physical location must be investigated to test the claim.

The next action is discovered through the physical map, not presented as a conventional “Start Level” button.

---

# 4. The Archive feature specification

The Archive must support the opening and the complete St. Elmo loop through one coherent physical and epistemic system. Features are listed by player purpose, not as unrelated UI panels.

## 4.1 Physical navigation and object interaction

**Purpose:** Establish that the Archive is an inhabitable room.

**Required:** Stable interaction targets, immediate feedback, physical handling where authored, spatial sound, camera behavior, and clear return from close inspection to room view.

**Failure conditions:**
- props are clickable but visually absent without a deliberate and justified inspection mode;
- interactions depend on tiny or unstable hitboxes;
- a modal behaves like a separate app and loses the physical room;
- decorative interactions accidentally change case progression;
- the player cannot tell whether an object is interactive or simply ornamental.

**QA gate:** The player can inspect ordinary objects, close the interaction, and return to the same room state without losing position or progress.

## 4.2 Desk, folders and archival documents

**Purpose:** Make records physical objects with provenance and a persistent place in the institution.

**Required behaviors:**
- open and close folders;
- pick up and inspect documents;
- rotate, page, zoom and reopen the Keeper's Log;
- preserve document identity, date, source status and acquired state;
- allow later retrieval after the field trip;
- distinguish reading a source from verifying it and from agreeing with its claims.

**QA gate:** The player can leave for St. Elmo, return, and re-open the same verified Keeper's Log with no duplicated record or lost status.

## 4.3 Source verification device

**Purpose:** Teach the difference between source authenticity and factual truth.

**Required behaviors:**
- a deliberate physical interaction;
- a legible result such as `SOURCE VERIFIED`;
- provenance stored against the correct source;
- no automatic conversion of the account into a confirmed event;
- repeat-safe behavior.

**Implementation note:** The approved script defines the physical/optical verification experience. The exact internal authenticity algorithm is not specified in the script. Implement the authored player-facing contract without inventing an elaborate forensic simulation that does not improve it.

## 4.4 Field-location drawer and physical map

**Purpose:** Make travel a continuation of archival investigation.

The player discovers the drawer labelled **FIELD LOCATIONS**, pulls it open, removes a large folded map and unfolds it physically. The map includes roads, railways, coastlines, topography, printed labels, handwriting, brass pins, paper flags, worn edges and annotations.

At the St. Elmo marker, a brass pin catches the light. Hover/inspection reveals:

**ST. ELMO LIGHTHOUSE**  
**FIELD REVIEW PENDING**

Activating the marker presents a physical field card:

**ST. ELMO LIGHTHOUSE**  
**FIELD REVIEW**  
Keeper's account requires physical verification.  
**PRIMARY RECORD:** Keeper's Log  
**DATE:** 14 March 1942

The player chooses **FIELD REVIEW**. A subtle drafting animation draws a route across the map.

**Do not use:** “Start Level,” a progress meter, a conventional quest unlock banner or an Atlas-style dashboard in place of the physical map.

**Required map state:**
- case marker status is derived from canonical case state;
- field notes and pins persist;
- the player can inspect the record associated with a marker;
- later relationships are visually distinguishable from travel routes;
- the map never independently unlocks a case if the canonical progression registry says it is unavailable.

**QA gate:** The player understands where the next field visit is and why it is needed from the physical field card and source, without a tutorial wall.

## 4.5 Travel framework

The player is traveling, not operating a driving simulator.

**Departure transition:**
- route line travels across the map;
- map texture transitions from paper to rain-streaked glass to vehicle window;
- audio moves from room tone to engine, tires, rain and wipers.

**Journey imagery:** wet road, forest, roadside infrastructure, ocean glimpses, coastline and distant lighthouse.

**Arrival:**
- vehicle stops;
- engine dies;
- silence and wind remain;
- lighthouse is visible through the windshield;
- the lamp cannot yet be confidently identified as lit;
- door opens and rain/wind become spatially dominant;
- player steps onto wet ground.

**Return:** a shorter authored journey home. Engine, road, radio and coast recede. The radio briefly loses signal and produces a `click... click` rhythm resembling the lighthouse mechanism, then returns to normal. This is an unresolved echo, not an explanation.

**Required architecture:** Travel transitions must be reusable and state-driven. They must not create a separate progression model or lose field evidence.

**Open decision:** Exact travel duration, player control during the journey, and whether some segments are interactive or authored camera sequences must be settled against the current build and production budget. The approved script requires a short authored travel experience, not a full driving system.

## 4.6 Field investigation environment

St. Elmo is a physical place, not a room-sized puzzle interface.

The player must be able to look back toward the coast, enter the lighthouse, explore the keeper's quarters and climb to the lantern room. No immediate objective marker should overpower the environment.

Required environment vocabulary:
- overcast daylight;
- rain and ocean-reflected light;
- wet stone, salt-damaged surfaces, rust and peeling paint;
- glass, brass, old mechanical components, wood and practical interior lamps;
- wind, rain, glass vibration, footsteps, wood, machinery and mechanical clicks;
- spatially coherent changes between exterior, quarters, stairwell and lantern room.

The lighthouse's physical materials should communicate weather and use without turning every surface into exaggerated grime. Moisture, corrosion and wear should read as material history, not as a universal horror filter.

## 4.7 Recording playback and transcripts

**Purpose:** Give the player a human account they can revisit after learning more.

The Vance recording establishes:
- he maintained the light for forty years;
- he never missed a night;
- he woke to find it already lit;
- he is uncertain how this happened;
- he is uncertain whether the light had been doing its work without him.

**Performance:** tired, personal and uncertain. Avoid theatrical horror delivery.

**Required behaviors:**
- play, stop and replay;
- stable speaker/source identity;
- essential transcript;
- readable transcript synchronized or otherwise clearly associated with the recording;
- no audio-only gate for essential reasoning;
- the player can replay the recording after the contradiction has been discovered;
- audio is spatially grounded when played in-world.

**Production dependency:** The snapshot indicates the final voice asset and transcription are not complete. This must remain a tracked dependency, not be represented as finished just because placeholder text exists.

## 4.8 Physical examination and inspection camera

**Purpose:** Convert a vague suspicion into a bounded, reproducible observation.

At the lamp, the player can inspect housing, lens, gears, wiring, mounting, wear, corrosion and maintenance points. The player opens the maintenance panel and sees wiring, components, fasteners, corrosion and maintenance markings.

**Required camera behavior:**
- move closer without losing the player's sense of being in the lantern room;
- narrow depth of field in a controlled way;
- reduce ambient sound slightly and clarify mechanical detail;
- allow inspection-light adjustment;
- support magnification and a second, more detailed pass;
- return cleanly to the environment.

Inspection lighting reveals metal highlights, scratches, wear and indentations. It teaches that observation depends on conditions, but it must not hide essential evidence behind inaccessible visual subtleties.

**Mechanism test:** The player can manually rotate or test-run the mechanism. The normal sequence is click → motor → gear → rotation → stop. It behaves normally. This keeps mundane explanations viable.

**Finding:** A localized mechanical condition is inconsistent with the documented maintenance sequence. The exact physical cause must not be expanded beyond the approved finding without a source-backed decision.

## 4.9 Investigator-authored observation

After the physical examination, the player can record:

> Mechanical condition does not fully correspond with recorded maintenance history.

This is an observation, not a conclusion.

**Required state:**
- observation has its own identity and provenance as investigator-authored;
- it records the target and relevant context;
- it can be retrieved at the Archive;
- repeated interaction does not create unlimited duplicate observations;
- it remains distinct from the derived finding **MECHANICAL EXPOSURE** and the hypothesis **PHYSICAL RECORD DRIFT**.

## 4.10 Evidence model

The current Case 01 manifest is the starting point for the implementation audit.

| ID | Record | Medium / role | Required behavior |
|---|---|---|---|
| E-01 | Keeper's Log | Physical primary record | Source can be verified; account claim remains distinct from fact |
| E-02 | Vance Recording | Audio / human account | Replayable, transcript available, provides human context |
| E-03 | Mechanical Exposure | Physical examination finding | Captures the bounded maintenance-sequence discrepancy |
| E-04 | Field Observation | Investigator-authored record | Persistent observation, not a conclusion |
| E-05 | Archive-Generated Statement | Generated archival record | Preserves the sentence not entered by the investigator and its provenance |
| E-06 | Bodie Cross-Case Record | Map/archive relationship | Records a provisional cross-case relationship, not a proven shared cause |

**Important:** The evidence manifest is not a checklist of six items to collect for loot. Each item exists because it represents a different epistemic role.

The model must support:
- stable evidence IDs;
- source and provenance;
- author/origin;
- medium/type;
- case/location association;
- observation and verification status;
- relationships to other evidence;
- history of status changes;
- persistent retrieval;
- explicit separation of authored evidence and Archive-generated content.

## 4.11 Evidence Station / processing surface

On return, the player places the Keeper's Log, field examination and Vance recording on a physical processing surface. The camera closes in while the objects remain tangible.

The player can read, replay, inspect, compare, annotate and establish relationships.

This is not permission to turn the game into a generic evidence-board interface. The station is a physical place for comparing evidence. Its UI must remain subordinate to the objects and the player's reasoning.

**Required:**
- the original source remains inspectable;
- the field observation remains identifiable as investigator-authored;
- the examination finding remains distinct from the observation that led to it;
- relationships are explicit and typed;
- the player can compare the log and examination without being told what conclusion to draw;
- evidence provenance remains visible enough to evaluate the relationship.

**QA gate:** A player can explain why the physical record and the historical record conflict without having to accept a supernatural explanation.

## 4.12 Contradiction model

The primary contradiction is:

**CONTRADICTION: RECORD ↔ PHYSICAL STATE**

Description: Recorded maintenance history does not fully account for the observed mechanical condition.

Status: **UNRESOLVED**

This must be a first-class state, not merely a line of text in a modal.

**Required semantics:**
- it references the relevant record and physical finding;
- it preserves the two sides of the conflict;
- it remains unresolved after Case 01 is archived;
- it does not silently become resolved when the hypothesis is supported;
- the player can revisit the contradiction and see what evidence supports it;
- new evidence can later revise its status through the same model.

## 4.13 Hypothesis Ledger

The player forms:

**PHYSICAL RECORD DRIFT**

Player-facing shorthand: “The thing doesn't match the record.”

Formal archival interpretation: Physical states at abandoned sites may not correspond reliably to their archived histories.

Status: **SUPPORTED**, not TRUE.

**Required behavior:**
- hypothesis is separate from evidence and contradiction;
- support and contradiction references are stored independently;
- status derives from the actual evidence and the authored evaluation rules, not from a button click alone;
- the player can preserve a mundane alternative such as unreliable memory;
- the player can revise an interpretation without losing its history;
- the system must not represent SUPPORTED as confirmed fact.

**Implementation issue to resolve:** The snapshot's seeded H-01 has support references but an empty `contradictingEvidence` array. The data model must distinguish “no contradictory evidence currently recorded” from “contradiction impossible,” and the UI must not imply that a hypothesis is proven merely because its contradiction list is empty.

## 4.14 Typed relationships

The foundation requires relationships to have meaning, not just lines between cards. At minimum, the shared model must be able to distinguish the project's established relationship vocabulary, including:

- SUPPORTS
- CONTRADICTS
- REVEALS
- UNLOCKS
- REQUIRES
- RESOLVES
- REFERENCES

For St. Elmo, the critical relationship is the contradiction between record and physical state. The St. Elmo–Bodie connection is a provisional cross-case relationship grounded in a similar kind of discrepancy.

**Required:** The player can inspect why a relationship exists, which records support it, and what its current status permits the game to claim.

**Forbidden:** A visual line alone must not automatically mean “same cause,” “same event” or “confirmed connection.”

## 4.15 Archive-generated statement

After the player files the field report, a mechanical printer produces a sentence absent from the investigator's original report. Approved example form:

> Lamp condition consistent with previous observation.

The player can compare:
- original field report;
- generated archival record.

The system then says:

**FIELD RECORD SUCCESSFULLY ARCHIVED.**

No error message. No explanation. No ominous voice-over.

**Required provenance:** The generated sentence must be recorded as Archive-generated, not silently appended to the investigator's authored report. The original report must remain available for direct comparison. The new record persists and can be reopened.

**Narrative boundary:** This is evidence that the institution has produced information the investigator did not explicitly enter. It is not proof that the Archive is conscious, omniscient or responsible for the lighthouse anomaly.

**QA gate:** A player can identify the exact sentence they did not write and compare it to the original report.

## 4.16 Map updates and cross-case relationship

After the archival processing, the map displays a relationship:

**ST. ELMO → BODIE**

The player has not yet formally established it. Inspecting the related field card reveals:

**BODIE**  
**FIELD REVIEW PENDING**  
Physical deterioration reported inconsistent with documented exposure history.

The player then places St. Elmo and Bodie records together and formalizes the relationship:

Both locations contain discrepancies between documented history and observed physical condition.

**Required distinction:** This is a provisional relationship based on a shared investigative pattern. It does not prove shared causation.

**Player motivation:** “I want to know if this is happening somewhere else.” Not “Case 02 unlocked.”

## 4.17 Persistence

The following states must survive leaving the scene and returning to the Archive:

- verified Keeper's Log;
- replayable Vance recording and transcript;
- physical examination finding;
- investigator-authored field observation;
- record/physical-state contradiction and unresolved status;
- Physical Record Drift hypothesis and supported status;
- original field report;
- Archive-generated sentence and its provenance;
- St. Elmo map markings;
- provisional St. Elmo–Bodie relationship;
- archived case status.

A revisit must not reset the lighthouse to its initial state. The exact revisit mechanics may be scoped separately, but state persistence must not be built on the assumption that the location is disposable.

**Critical store audit:** Test rehydration when `travelInitiated` is false. The snapshot's reset behavior could clear `caseProgress` during boot. Confirm whether this is an intentional first-boot initialization or an accidental loss of persisted state, and fix it before declaring persistence complete.

---

# 5. St. Elmo: complete scene-by-scene specification

## Scene 01: The Archive

Use Sections 3 and 4. The exit state is a verified source and a motivated need for physical investigation.

## Scene 02: Map and departure

1. The player discovers the **FIELD LOCATIONS** drawer.
2. The player pulls it open and unfolds the physical map.
3. The player finds the St. Elmo marker and sees `FIELD REVIEW PENDING`.
4. The player inspects the physical field card.
5. The player selects `FIELD REVIEW`.
6. A subtle drafting animation draws the route.
7. Paper transitions to rain-streaked glass, then vehicle window.
8. Audio transitions from Archive room tone to engine, tires, rain and wipers.
9. A short authored journey establishes wet road, forest, infrastructure, ocean glimpses, coastline and the distant lighthouse.
10. The vehicle stops. Engine dies. Silence and wind remain.
11. The lighthouse is visible through the windshield; whether the lamp is lit is not yet clear.
12. The door opens; rain and wind become spatially dominant; the player steps onto wet ground.

**Exit state:** The player has physically arrived at St. Elmo. There is no explicit objective beyond Field Review. The environment invites investigation.

## Scene 03: Arrival and physical location

### Threshold
The player stands inside the entrance. They can look back toward the coast or forward into the lighthouse. No immediate objective is imposed.

### Keeper's quarters
The player enters a lived-in room containing bed, coat, boots, cup, kettle, tools, calendar, books, desk and personal effects.

The room must look inhabited, not staged to display clues.

### Optional photograph
The player may pick up and turn over a photograph. It establishes Vance as a person with a life beyond maintenance duties. Do not invent unsupported biography.

### Kettle
The player can inspect the kettle. It is ordinary. No clue.

This is a deliberate lesson: investigation includes ruling things out.

### Keeper's desk
The player recognizes the workspace described in the Keeper's Log. A small discrepancy is observable. The player may record:

> WORKSPACE DIFFERS FROM ARCHIVAL DESCRIPTION.

This remains an observation, not a conclusion.

### Sound from above
A faint mechanical rotation: `tick... tick... tick`. It stops, then resumes. The player may look toward the stairwell.

### Stairwell and lantern room
Footsteps, wind, structural resonance and machinery change with the player's position. The lantern room becomes visible above.

The player sees the lamp for the first time. At this point it appears off.

The lantern room contains glass, ocean, rain, brass, old lens, mechanical assembly, salt and wind. It is the hero space of Case 01.

### Lamp first pass
The player can inspect housing, lens, gears, wiring, mounting, wear, corrosion and maintenance points. A faint click occurs. The player investigates; nothing obvious happens. Ambiguity remains.

### Maintenance panel
The player opens the panel and sees wiring, components, fasteners, corrosion and maintenance markings.

### Vance recording
The player activates the recording in the established recording location. The performance is tired, personal and uncertain. It establishes the forty-year maintenance history and the account of waking to find the lamp already lit.

The recording should be playable while the player can see the lamp, so the recorded account and physical object occupy the same perceptual space.

At the end: tape hiss, click, silence. Then a click. The lamp mechanism moves. The player did not operate it. It does not fully activate. No explanation.

**Exit state:** The player understands that Vance's account belongs to a person who lived with this machine. The player has stood beside the lamp and can now examine it more deliberately.

## Scene 04: Physical examination

### Entry and camera
The player approaches the lamp and selects `PHYSICAL EXAMINATION`. No Dust, cost or unlock meter is involved.

The camera moves closer; depth of field narrows; ambient sound reduces slightly; mechanical sound becomes clearer. The room remains visible.

### First pass
The player inspects housing, gears, lens, wiring, mounting, corrosion and maintenance marks. No immediate answer is supplied.

### Inspection light
The player adjusts inspection lighting. Metal highlights, scratches, wear and indentations become visible. This teaches that observation depends on conditions.

### Mechanism test
The player manually rotates or test-runs the mechanism:

`click → motor → gear → rotation → stop`

It behaves normally. This keeps the mundane explanation alive.

### Second examination
The player identifies a maintenance component whose physical condition does not fully correspond to the documented maintenance history. The exact mechanism is intentionally not over-specified.

### Field observation
The player records:

> Mechanical condition does not fully correspond with recorded maintenance history.

### Detailed examination
Magnification increases and inspection light changes. The player discovers:

**MECHANICAL EXPOSURE**

Description:

> A localized mechanical condition is inconsistent with the documented maintenance sequence.

### Limitation
The system does not claim that Vance was correct. It establishes that the surviving record does not explain everything observed.

### Comparison and contradiction
The player places the Keeper's Log beside the physical examination. Both objects can be moved and compared.

The Archive relationship is:

**CONTRADICTION: RECORD ↔ PHYSICAL STATE**  
Recorded maintenance history does not fully account for observed mechanical condition.  
**Status: UNRESOLVED**

### Hypothesis
The player supports:

**PHYSICAL RECORD DRIFT**  
**Status: SUPPORTED**

Not TRUE.

### Replay
The player listens to Vance again, now attending to his uncertainty rather than only the anomaly.

### Optional afterimage
The player may look toward the keeper's quarters and briefly see a light in a window. It disappears. This is optional and not required for completion.

### Departure
The player leaves the lighthouse. The weather has weakened. The lamp appears dark as the player looks back. Transition to the return journey.

**Exit state:** The physical discrepancy is recorded, the finding exists, the contradiction is unresolved, and the hypothesis is supported but revisable.

## Scene 05: Return to the Archive

1. A shortened journey home plays with engine, road, radio and coast.
2. The radio briefly loses signal. For a moment: `click... click`, resembling the lamp mechanism. Normal radio returns. The relationship remains unknown.
3. The player re-enters the Archive. Audio returns to ventilation, electrical hum, clock and institutional machinery.
4. The player returns to the map and physically inserts a brass field pin. `CLICK`.
5. The player creates the formal field report.

### Field report contents

- **LOCATION:** St. Elmo Lighthouse
- **OBSERVATIONS:** lamp mechanism examined; maintenance condition examined; physical condition does not completely correspond with archival maintenance history
- **SOURCE:** Keeper's Log
- **AUDIO:** Vance recording
- **STATUS:** REQUIRES CORRELATION

The exact report UI may be physical or supported by restrained interface elements, but the original authored content must remain identifiable and persistent.

### Processing table
The player places the Keeper's Log, Field Examination and Vance Recording on the processing surface. The camera closes in. The player can read, replay, inspect, compare, annotate and establish relationships.

### Formal contradiction and hypothesis
The player formalizes the unresolved record/physical-state contradiction and supports Physical Record Drift. The alternative explanation that Vance's memory may be unreliable remains possible.

### Archive-generated sentence
The player files the report. A mechanical printer produces an archival record containing a sentence the player did not enter. Approved example form:

> Lamp condition consistent with previous observation.

The player compares the original field report with the generated record. The sentence is physically present in the new record and absent from the original.

The system says:

**FIELD RECORD SUCCESSFULLY ARCHIVED.**

No error and no explanation.

### Map relationship
The player returns to the map. A relationship has appeared:

**ST. ELMO → BODIE**

The player has not yet formally established it. They inspect the Bodie card:

**BODIE**  
**FIELD REVIEW PENDING**  
Physical deterioration reported inconsistent with documented exposure history.

The player places the two records together and formalizes the limited connection: both locations contain discrepancies between documented history and observed physical condition.

### Human afterimage
The player may look at Vance's photograph. Nothing changes. It is not a clue. It reinforces that this investigation concerns a person, not just an anomaly.

### Case close

**CASE STATUS:** ARCHIVED  
**INVESTIGATIVE STATUS:** UNRESOLVED  
**KNOWLEDGE:** Physical record may diverge from historical record.  
**RELATED LOCATION:** Bodie, California

The player closes the map drawer. `CLICK`. Pause. A second click sounds somewhere else in the Archive. The player may investigate, but it is not required.

**Final emotional image:** Vance's photograph rests beside the field report. The map is open. St. Elmo is marked; Bodie is connected. The player has solved nothing supernatural, but has established a real discrepancy. The Archive quietly produces information the investigator never entered. Silence. Click. Cut.

---

# 6. St. Elmo state and progression contract

## 6.1 Required case state sequence

The following is the intended progression of knowledge. Individual physical interactions may be revisited, but the case state must not jump ahead.

1. **Case available:** St. Elmo folder is discoverable.
2. **Source inspected:** Keeper's Log read.
3. **Source verified:** authenticity status established; account remains unconfirmed.
4. **Field review initiated:** map route and travel transition begin.
5. **Location reached:** St. Elmo environment is active.
6. **Vance account heard:** recording is available and replayable.
7. **Physical object examined:** lamp and maintenance system inspected.
8. **Observation recorded:** investigator-authored statement exists.
9. **Finding discovered:** Mechanical Exposure exists with bounded wording.
10. **Contradiction established:** record versus physical state, unresolved.
11. **Hypothesis supported:** Physical Record Drift, not confirmed truth.
12. **Field report filed:** original report persists.
13. **Generated record discovered:** Archive-generated sentence persists separately.
14. **Cross-case relationship proposed:** St. Elmo–Bodie relation visible, not causal proof.
15. **Relationship formalized:** limited shared-discrepancy claim recorded.
16. **Case archived:** archived status with unresolved investigative status.
17. **Player motivation established:** Bodie is interesting because the evidence gives the player a reason to investigate it.

## 6.2 State invariants

These rules must remain true throughout implementation:

- Source verification does not confirm the claim contained in the source.
- An observation is not a hypothesis.
- A finding is not a causal explanation.
- Supporting a hypothesis does not resolve a contradiction.
- Archiving a case does not mean the mystery is solved.
- The Archive-generated sentence cannot be merged into the investigator's original report.
- A provisional cross-case relationship cannot be presented as a proven shared cause.
- Reloading the game cannot erase valid investigation state.
- Repeating an interaction cannot create duplicate canonical evidence or skip progression.
- The player can revise interpretations without losing the record of earlier reasoning.
- Atmospheric anomalies cannot silently change canonical evidence or progression.

---

# 7. Audio, visual and performance specification

## 7.1 Archive audio

Required sound vocabulary:
- electrical hum;
- ventilation;
- relay clicks;
- wall clock;
- drawers;
- paper;
- mechanical equipment;
- distant institutional activity;
- speaker static and procedural voice;
- printer and paper handling.

Sound must have spatial identity. The room should not be covered by continuous music that flattens small sounds into background texture.

## 7.2 Journey audio

Engine, tires, windshield rain, wipers, radio, intermittent static, wind and road ambience. The transitions must carry the player between spaces rather than feel like a loading-screen playlist.

## 7.3 St. Elmo audio

Ocean, wind, rain, glass vibration, footsteps, wood, lighthouse machinery, metal and mechanical clicks. The acoustic perspective changes between coast, entry, keeper's quarters, stairwell and lantern room.

## 7.4 Vance performance

Tired, personal, uncertain. His account should not announce a supernatural explanation. The emotional center is the uncertainty of a person whose long experience no longer gives him a complete explanation.

## 7.5 Signature moment: strict restraint

The player hears Vance describe waking to find the lamp already lit. They stand beside the actual machine. The mechanism is silent.

**CLICK.**

It moves. The player did not touch it.

Nothing else happens.

No chase. No monster. No loud sting. No explanatory subtitle. The player is left alone with the machine.

Do not “improve” this beat by adding spectacle. Its meaning depends on the absence of an answer.

## 7.6 Visual materials and lighting

**Archive:** aged paper, manila folder, worn dark wood, brass, oxidized metal, glass, fabric, dust, water staining, fingerprints and old mechanical components. Warm practical desk lamp, low institutional ambient light, controlled shadows.

**St. Elmo:** overcast daylight, rain, ocean-reflected light, practical interior lamps, lantern-room daylight, mechanical highlights, wet stone, salt damage, rust, peeling paint, grass, glass and weathered wood.

**Return:** warm controlled Archive lighting. Field evidence receives focused examination light.

## 7.7 Accessibility

Essential audio evidence must have transcripts and replay. Essential visual evidence must have readable text, scalable inspection and adequate contrast. Spatial audio enhances investigation but never gates completion. Optional sensory discoveries may remain sensory-specific; required reasoning may not.

---

# 8. Optional interactions and scope control

Optional discoveries enrich the player's knowledge of the place but do not become mandatory puzzle pieces.

Approved examples:
- Vance photograph;
- personal object;
- mundane keeper equipment;
- weather and exterior details;
- optional exterior observations;
- optional radio behavior;
- second inspection of the lamp.

Optional interactions should not produce generic loot, XP, Dust currency or arbitrary completion percentages. Their value is human, environmental or interpretive.

If production scope must be reduced, preserve these in order:

1. human story;
2. physical lighthouse;
3. lamp hero object;
4. Vance audio;
5. Keeper's Log;
6. physical examination;
7. record/physical contradiction;
8. map;
9. Archive-generated anomaly;
10. cross-case relationship;
11. optional environmental detail;
12. additional spectacle.

This is a reduction order, not permission to omit the required foundation features without explicitly revising the scope.

---

# 9. Implementation audit checklist

The current snapshot must be tested against each row. This checklist is intentionally written as a QA contract, not as an assertion that every feature already works.

| Area | Required test | Failure means |
|---|---|---|
| Opening | Black, relay clicks, desk lamp, room reveal work in order | Opening is not yet the approved experience |
| Object interaction | Lamp toggles reliably without accidental progression | Interaction layer is unstable |
| Free observation | Ordinary props can be inspected without all becoming evidence | World feels like a clue menu |
| Case folder | Physical folder opens and returns cleanly to room view | Physical archive loop is incomplete |
| Keeper's Log | Read, turn, rotate, zoom, close, reopen | Document handling is incomplete |
| Source verification | Produces `SOURCE VERIFIED` without confirming claim truth | Epistemic model is incorrect |
| Field map | Physical drawer, unfold, marker, field card, route | Travel has become a menu flow |
| Departure | Map-to-window transition and spatial journey audio | Travel transition is not coherent |
| Arrival | Vehicle stops; exterior and entry have distinct spatial sound | Location lacks physical arrival |
| Keeper's quarters | Lived-in, explorable, mundane interactions work | Human story and exploration are thin |
| Vance audio | Replay and transcript available | Essential evidence is inaccessible |
| Lamp inspection | Close-up, inspection light, normal mechanism test | Player cannot personally verify the object |
| Mechanical Exposure | Bounded finding can be discovered | Finding is absent or overstates cause |
| Field observation | Investigator-authored and persistent | Observation/provenance is muddled |
| Contradiction | Record ↔ physical state remains unresolved | System prematurely resolves uncertainty |
| Hypothesis | Physical Record Drift is SUPPORTED, not TRUE | Interpretation is treated as fact |
| Processing surface | Original objects can be compared together | Evidence station is only a generic UI |
| Field report | Original report is retrievable and persistent | Investigation cannot be audited |
| Generated statement | New sentence exists separately from original report | Archive anomaly is not evidential |
| Map relationship | St. Elmo–Bodie appears provisionally and is formalizable | Motivation is an unlock banner |
| Persistence | Reload/revisit retains valid state without duplication | Investigation is not durable |
| Case close | Archived + unresolved; no supernatural overclaim | Ending violates canon |
| Accessibility | Transcript, readable text, scalable inspection | Essential reasoning depends on sensory access |
| Progression authority | UI and map cannot bypass canonical state | Duplicate progression logic exists |

---

# 10. Persistence and regression test suite

These tests must be repeatable from a clean save and a mid-investigation save.

## Test A: source authenticity is not event confirmation
1. Open the Keeper's Log.
2. Verify the source.
3. Inspect the case state.
4. Confirm the source is verified but the lamp event is not automatically confirmed.

## Test B: ordinary interactions do not advance the case
1. Toggle the desk lamp.
2. Inspect the kettle at St. Elmo.
3. Inspect unrelated Archive props.
4. Confirm no evidence or case completion flags are incorrectly added.

## Test C: normal mechanism behavior remains possible
1. Reach the lamp.
2. Perform the normal test-run.
3. Confirm the mechanism behaves normally.
4. Confirm this does not erase the already recorded account or force a conclusion.

## Test D: contradiction remains unresolved
1. Record the physical observation.
2. Discover Mechanical Exposure.
3. Compare with the Keeper's Log.
4. Establish the contradiction.
5. Support Physical Record Drift.
6. Confirm contradiction status is still UNRESOLVED.

## Test E: hypothesis remains revisable
1. Support Physical Record Drift.
2. Preserve the alternative that Vance's memory may be unreliable.
3. Reopen the hypothesis and its evidence.
4. Confirm that the alternative is not silently deleted and the supported hypothesis is not shown as truth.

## Test F: Archive-generated provenance
1. File the field report.
2. Compare the original report and generated record.
3. Confirm the sentence absent from the original is stored in a distinct Archive-generated record.
4. Reload.
5. Confirm both records remain available and distinct.

## Test G: persistence across reload
1. Complete several steps but not the entire case.
2. Save/reload or restart.
3. Confirm current valid evidence, observations, relationships and case state remain.
4. Repeat after the field report is filed.
5. Investigate the `travelInitiated` rehydration path and confirm no unintended clearing of `caseProgress`.

## Test H: idempotent interactions
1. Re-open the Keeper's Log.
2. Re-verify the source.
3. Re-open the lamp inspection.
4. Re-file or revisit the report where allowed.
5. Confirm no duplicate canonical evidence, duplicate relationships or accidental progression jumps.

## Test I: map relationship is not causal proof
1. Observe the St. Elmo → Bodie relationship.
2. Inspect the Bodie field card.
3. Formalize the shared discrepancy.
4. Confirm no shared cause, supernatural explanation or unsupported lore is asserted.

## Test J: case closure is not mystery resolution
1. Complete all required St. Elmo steps.
2. Confirm case status ARCHIVED.
3. Confirm investigative status UNRESOLVED.
4. Confirm Physical Record Drift remains SUPPORTED, not TRUE.
5. Confirm the player has a reason to want to visit Bodie rather than a generic unlock notification.

---

# 11. Shared architecture required before polishing

The smallest reusable implementation capable of delivering the approved experience needs the following shared systems. These are implementation requirements, not permission to build a large abstract framework before the vertical slice proves its value.

## 11.1 Canonical case state
One authoritative state for case availability, field-trip state, evidence requirements, unresolved questions, archive status and next-case relationship. The map, UI and scene cannot maintain conflicting versions of progression.

## 11.2 Evidence and provenance model
A common evidence record with stable identity, medium, source/origin, author, case/location, status, provenance, typed relationships and history. Case 01's six records must use the same model that later cases will use.

## 11.3 Observation model
Investigator-authored observations must remain distinct from authored source records, derived findings and Archive-generated records.

## 11.4 Hypothesis and contradiction model
Hypotheses need support and contradiction references, revisable status and history. Contradictions need two or more explicit sides, status and linked evidence. Neither should be encoded solely as modal text.

## 11.5 Relationship model
Typed relationships must have defined semantics. A `CONTRADICTS` edge is not interchangeable with `REFERENCES`; a provisional shared pattern is not a causal link.

## 11.6 Persistence and migration
Valid investigation state survives reload and revisit. Rehydration must not reset progress because a transient travel flag is false. Seed data must not overwrite player progress on every load.

## 11.7 Physical interaction layer
Interactions share a consistent contract for target, action, feedback, state mutation, close/return behavior and accessibility. Invisible hitboxes may be used as technical support, but their use must not make visible props inexplicably absent or misaligned.

## 11.8 Scene and travel framework
Archive and field locations share transition, camera, audio and persistence rules while preserving each location's identity. Travel does not own canonical evidence or progression.

## 11.9 Deterministic authored anomalies
Any anomaly that can influence evidence or canonical interpretation must be authored and deterministic. Ambient sounds or optional visual afterimages must not randomly alter progression.

## 11.10 Asset registry and licensing
Keep an authoritative record of asset path, role, source and required attribution. Reuse approved assets and respect the project's no-paid-assets constraint. Do not replace approved placements or scene composition as collateral damage while implementing interactions.

---

# 12. Explicit open decisions

These are not invitations to invent answers in code. They are items to settle by inspecting the current project and making a documented decision.

1. **Opening input model:** Which interaction input and accessibility alternatives are already used consistently by the current build?
2. **Source verification device:** Where is the physical/optical device located in the current Archive scene, and is it already modeled?
3. **Map interaction:** Is the physical unfold, marker interaction and field-card transition already implemented, partially implemented, or only represented by UI?
4. **Travel control:** Which portions are fixed authored transitions and which allow player look/control?
5. **Vance recording:** Final voice asset, transcript, duration and exact approved wording must be confirmed against the asset/script inventory.
6. **Inspection mechanics:** How do magnification and inspection-light changes map to the current input system without becoming a fiddly minigame?
7. **Mechanical Exposure:** Which visible maintenance detail supports the bounded finding? Do not add a precise physical cause without an approved source.
8. **Field report interaction:** Is report assembly performed through physical records, restrained UI, or a combination? The original authored report must remain separate from the generated record either way.
9. **Generated sentence:** The script gives an example form. Confirm whether the exact wording is locked or whether an approved alternate exists elsewhere in the source material.
10. **Cross-case relationship status:** Define the exact state transition from an Archive-discovered relation to a player-formalized provisional relation.
11. **Persistence semantics:** Confirm whether returning to St. Elmo later is enabled in the current production scope. Regardless, existing evidence and archived state must persist.
12. **Final click:** The second click is an optional invitation to investigate the Archive, not a required step. Confirm that it cannot block case completion.

---

# 13. Definition of done: the foundation is established

The Archive + St. Elmo foundation is ready to serve as the production reference only when all of the following are true:

- The opening works in order without a tutorial wall.
- The Archive feels like a physical institution and its objects behave coherently.
- The player discovers and verifies the Keeper's Log without mistaking authenticity for truth.
- The physical map leads into a comprehensible authored journey.
- St. Elmo feels inhabited and physically explorable.
- Vance is legible as a person, and his account is replayable and accessible.
- The lamp can be examined under different conditions, including a normal mechanism test.
- The player records a bounded physical observation and discovers Mechanical Exposure.
- The record/physical-state contradiction is explicit, linked to evidence and unresolved.
- Physical Record Drift is supported but not treated as true.
- The player returns to the Archive and files a durable field report.
- The Archive-generated sentence is a distinct record with distinct provenance.
- The St. Elmo–Bodie relation is provisional, evidence-grounded and formalizable.
- All important states survive reload and do not duplicate on repeated interaction.
- The case closes as archived but unresolved.
- The player understands what they observed, what they inferred, what remains unknown, and why the Archive itself has become worth questioning.
- QA passes the regression suite above on a clean save and on a mid-investigation reload.
- The project audit labels each feature PASS, PARTIAL, MISSING, BLOCKED or NOT REQUIRED FOR FOUNDATION.

Until these conditions pass, do not expand the case roster or spend effort on decorative polish that obscures missing interaction or state behavior.

---

# 14. Final player-knowledge boundary

At the end of St. Elmo, the player can reasonably state:

- Edward Vance genuinely recorded the lamp anomaly.
- The Keeper's Log is an authentic source.
- The physical lamp mechanism has a condition inconsistent with the documented maintenance sequence.
- The contradiction cannot currently be resolved conventionally.
- Physical Record Drift is a supported interpretation.
- Bodie contains a related discrepancy between physical condition and documented history.
- The Archive generated information the investigator did not explicitly enter.
- The significance of that Archive behavior remains unknown.

The player cannot reasonably state that the lighthouse is haunted, that Vance travelled through time, that the lamp operated supernaturally, that the Archive is conscious, that the Grid explains the event, or that Vance is connected to a later identity pattern.

**The foundation succeeds when the player leaves with a defensible observation, a revisable interpretation, an unresolved contradiction, and a question they personally want to pursue.**
