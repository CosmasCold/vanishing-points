# Vanishing Points — Physical Objects, Interactions, Archive Tools & 3D Model Sourcing Manifest

*Read-only extraction from `docs/narrative/game-bible.md`, `data/case01–15Evidence.ts`, `data/archiveRecords.ts`, `data/narrativeTypes.ts`, `data/caseConclusion.ts`, `components/archive/**`, and `components/case01–15/**`. No files modified during extraction.*

---

## 1. Archive Hub (Floors B, 1, 2, 3, 4) — Interactive Stations, Examination Tools & Props

### 1.1 Field tools carried by the investigator (`data/narrativeTypes.ts` → `NARRATIVE_TOOLS`)

| Tool (id) | Fiction source | What it opens/proves | Physical 3D prop in FP |
|---|---|---|---|
| Insulated waders & submersible hydrophone (`waders`) | Fitted by Tomasz at Borovsko (Case 03 conclusion) | BO-03 Pier 2 rivet read; SE-06 St. Elmo cellar sump log-tube | **MISSING** — data-only; no worn/carried mesh |
| Precision laser prism & gorge rigging (`laser-prism`) | Calibrated with Dr. Kemal Arslan at Ani (Case 04 conclusion) | AN-04 Citadel sightline; backtrack notes at Borovsko (BO-04), Vallencourt (VL-04) | **MISSING** — no prism/tripod prop |
| Portable UV examination lamp (`uv-lamp`) | Archive Repository after Sedlec (Case 05) | Bleached FK-01 transfer annotations; AN-04 faded 1915 ink margins | **MISSING** — no UV torch mesh |
| Floor 2 photographic lightbox clearance (`floor2-lightbox`) | Helen Lind, after Case 01 | Floor 2 photographic archive + FK-04 glass-plate verification (backtrack note) | Clearance only; station exists procedurally (§1.4) |
| Floor 1 Director's Office clearance (`floor1-director`) | Registry after Sedlec (Case 05) | Director's Office, Security Office, boardroom; AR-02 cadastre check | Clearance only |
| Maintenance turnkey & acoustic stethoscope (`maintenance-turnkey`) | Recovered in Falkenruh service tunnel (Case 02 conclusion) | Locked Floor 3 department doors, Basement B pipe hatches; listen behind sealed masonry | **MISSING** — no key/stethoscope prop |
| Signal-box timing calibrator (`timing-calibrator`) | Fitted at Canfranc (Case 06 conclusion) | Voron-2 array calibration (VO-03) | **MISSING** — no meter prop |
| Barometric & hydrostatic depth logger (`hydrostatic-logger`) | Calibrated with Joseph Kazungu at Gedi (Case 07 conclusion) | GE-04 three-well logging; backtrack comparisons at Borovsko/St. Elmo | **MISSING** — no probe/winch prop |
| Vault B.90 two-key release (`vault-b90`) | Helen (custody key) + Tomasz (sign-off), at Case 15 conclusion | Basement B Vault B.90 → 1879 Pre-Charter Ledger | Two physical keys implied; **no key meshes** |
| Floor 4 Observatory key (`observatory`) | Recovered inside Vault B.90 | Floor 4 Observatory; FN-01 Final Comparative Traverse | **No key mesh** |

Carried props that **do** exist: hand flashlight (`public/objects/flashlight_swiss_arms.glb`, `components/shared/FlashlightModel.tsx`) and the Survey Tablet (`public/objects/survey-tablet/rugged-field-tablet.glb`) — the only two first-person tool meshes in the game.

### 1.2 Basement B (B.04 · B.22 · B.90)

| Station / prop | Interaction mechanic | Unlocks | 3D status |
|---|---|---|---|
| **MAIN DISTRIBUTION · E-01 switchboard** (B.04 Electrical) | Stand before switchboard → engage transfer throw (Prologue Scene 02) | `prologue.switchboard-e01-engaged` → PR-01 gate half | **PROCEDURAL** — box/cable-tray construction, labeled sign; no hero switchboard GLB |
| Boilers 01/02, heating riser H-01, potable W-01, drain sump D-01, supply air A-01 (B.20/B.21 plant rooms) | Ambient set dressing; shortcuts/flavour signage | — | PROCEDURAL plant |
| **Cage B.22 / CAGE 01** (B.22 Historical collections) | Locked mesh cage; opens after Case 12 (`caseCompleted case-12`) or Act II "audit Basement B" choice | AR-03 — 1879 Founding Fragment; two-key rule for B.90 | **PROCEDURAL** — solid mesh cage, labelled "B.22 / CAGE 01 · LOCKED"; no hero cage/lock |
| **Vault B.90 door** (B.90 Sealed repository) | Dual-custody door; only yields after Case 15 + SK-05 + `vault-b90` + Helen/Tomasz flags (Slice 2 `sealedUnlocked` proof) | AR-04 — 1879 Pre-Charter Ledger + brass Observatory key on registry ring | **PROCEDURAL** door + sign "B.90 · TWO KEYS REQUIRED"; interior ledger/key are text-only |

### 1.3 Floor 1 — Reception, Director's Office, Security, Boardroom

| Station / prop | Interaction mechanic | Unlocks | 3D status |
|---|---|---|---|
| **Reception/repository console legacy magnetic voice-logger** | Approach console; reel clicks awake as mains stabilize (Prologue Scene 03) | `prologue.reception-radio-approached` → PR-01 (Callaghan 1994 reel) | **HERO GLB** — `repository/reel-to-reel_tape_recorder.glb` (RepositoryZone + department rooms); tape label/UNINDEXED stamp are text |
| **Director's desk** (Director's Office) | Inspect desk (needs `floor1-director` or desk flag) | `archive.director-desk-inspected` → AR-02; `archive.kemp-memo-read` (Kemp 1995 resignation memo) | **EMBEDDED** — Victorian desk GLBs + inkwell-and-nib GLB; memo is a record surface, no paper prop |
| Security Office / boardroom (side of Floor 1) | Clearance-gated rooms; Act V deliberation + custody choice | FN-03 ending stamp (with Expedition Register) | PROCEDURAL rooms, GLB furniture |
| **Expedition Register** (stamp station) | Stamp one of three permanent endings (Open / Restricted / Distributed) | `endingSelected` → FN-03; persisted `vp.expedition.v1` | DOM UI (`ExpeditionRegister.tsx`) over desk set; **no hero register book / stamp prop** |
| Stairwell intercom (Floor 3 corridor → Basement) | Tomaszo dialogue trigger (Prologue) | Narrative only | Door/intercom set dressing |

### 1.4 Floor 2 — General Archives, Photographic & Microfilm (Light Table / Analysis Room)

| Station / prop | Interaction mechanic | Unlocks | 3D status |
|---|---|---|---|
| **Photographic lightbox / light table** (Photographic Archive: "Plate · negative · print") | Backtrack verification station (FK-04 with Paul Brenner, via data note) | `floor2-lightbox` clearance is the gate | **PROCEDURAL** — timber slab + emissive `lampGlass` pane + point light; **no dedicated lightbox GLB, no interactable registration** |
| **Microfilm reader stations** | Ambient department set | — (clearance fiction) | PROCEDURAL box reader |
| Conservation bench with microscope | Set dressing | — | HERO GLB (`repository/game_ready_pbr_microscope.glb`) + caliper/scale/pestle GLBs in repository set |
| Plate/negative/document storage (cabinets, doc boxes, folders) | Set dressing | — | HERO GLBs (victorian cabinet, document box/folder) |

### 1.5 Floor 3 — Carrel 7-B, A.R.I.S. Terminal, Wall Map

| Station / prop | Interaction mechanic | Unlocks | 3D status |
|---|---|---|---|
| **Carrel 7-B desk CRT** (`archive-terminal`) | Access CRT; monochrome St. Elmo survey overlay (Layer A/B shear 8.9 m, "248° — UNCLOSED", date 00/00/0000) | `prologue.carrel-crt-accessed` → PR-02, PR-04; gains live SE-05 traverse comparison after Case 01 | **HERO GLB** — `archive/computer_terminal.glb`; overlay is a screen texture/DOM |
| **Banker's lamp** (`desk-lamp`) | Click on/off; warm amber pool | Comfort beat only | HERO GLB (`desk_lamp.glb` / `old_desk_lamp.glb`); also `repository/1920s_gooseneck_desk_lamp.glb` |
| **Schopenhauer portrait** (walnut frame, brass tag "A.K., 1981") | Inspect front (Act I); lift/inspect back in Act IV | `archive.schopenhauer-inspected` → AR-01; backing-board Kemp pencil note + Callaghan folded slip | **HERO GLB** — `archive/schopenhauer_picture_with_frame.glb`; notes are text |
| **Case 01 folder** (St. Elmo Headland, incomplete) | Open at carrel | PR-04 | ArchivalFolder DOM + GLB folder props |
| **A.R.I.S. terminal** | Query provenance records (REC-1994-0811 Callaghan contract; CIV-2004-1019; SIT-1942-0314) | `prologue.aris-queried` → PR-03 | HERO GLB terminal (shared with CRT mesh); UI is DOM (`ArisTerminal.tsx`) |
| **Wall Map** (carrel/repository wall) | Pin case edges; mark Verified/Tentative/Rejected (15-case comparative web, `WALL_MAP_EDGES`) | Act V comparison surface; FN-02 relations | **PROCEDURAL/DOM** — map GLBs exist (`world_map.glb`, `old_map_3d_model.glb`) but pins/string/edge states are UI, no physical pin board |
| Radiator, pendant lamps, carrel furniture | Ambient | — | HERO GLBs (radiator, ceiling lamps, chair, desk carrel 7-B GLB) |

### 1.6 Floor 4 — Observatory

| Station / prop | Interaction mechanic | Unlocks | 3D status |
|---|---|---|---|
| **Brass refracting telescope + observation plate** | Reach telescope in dome; open weather-sealed shutter; run Final Comparative Traverse | `archive.observatory-ascended` + `final-traverse-run` → FN-01, FN-02 (+1.40 m cadastre note) | **HERO GLB** — `archive/floor4/brass-refracting-telescope.glb`; dome + shutter guides PROCEDURAL |
| Comparative chart table / old map | Reference during FN-01 | — | HERO GLB (`old_map_3d_model.glb`) |

---

## 2. Cases 01–15 — Per-Case Breakdown

### Case 01 — St. Elmo Lighthouse (`SE-01..06`) · `components/case01/**` (best-resourced case)

**Primary evidence objects**

| ID | Physical object | In-level location | Interaction | 3D status |
|---|---|---|---|---|
| SE-01 | Thomas Hale's final watch logbook (leather, under dust sheet) | Keeper's House parlour desk | `[E]` inspect → modal | **HITBOX ONLY** — visible prop hidden (Phase 1 note in `InvestigationTargets.tsx`); parlour desk is a furniture GLB (`keeper_house_furniture/desk/Desk.glb`) |
| SE-02 | Open steel cellar breaker box, cut copper mains, snapped lightning-rod ground clamp, earth spike | Keeper's House flooded cellar | Inspect + later ground-strap clamp (multi-stage with SE-05) | **EMBEDDED/HITBOX** — cellar set is procedural; Slice 3 added invisible hitbox at the box |
| SE-03 | Callaghan's stamped brass jetty pin "M.T. 1994 — M.C. #2" + waterproof notepad + unsent postcard (field tin) | Boulder jetty pin; Coastal Shed workbench tin | Inspect both sub-points | **HITBOX ONLY** — pin/tin props hidden; jetty is procedural boulders |
| SE-04 | County weather & tide ledger (13–14 Mar 1942 entries) | Coastal Shed workbench | `[E]` document inspect | **HITBOX ONLY** (shed is `worn_shed_pbr_game-ready.glb`; ledger prop hidden) |
| SE-05 | Two tablet traverse runs pin→tower; bronze ground-strap clamp onto earth spike; lantern-room receiver cabinet/coil (6.0 s needle) | Jetty + cellar/tower base + Lantern Room | **Multi-stage**: traverse (flag) → clamp strap → receiver check; gate needs SE-02 observed | Receiver cabinet mesh EMBEDDED in procedural lantern room (`lantern-receiver` userData); strap/clamp **HITBOX ONLY**; corpusant VFX exists as effect, no hero Fresnel-lens/brass-cage mesh (lantern set procedural) |
| SE-06 | Sealed 1939 brass log-tube behind boiler in deep sump | Rear cellar sump | **Tool-gated backtrack**: waders + Case 03 complete + flag | **HITBOX ONLY** (Slice 3) — no brass tube mesh |

**Optional artifact:** Unmailed letter to Anne Hale (Aug 1941) under porcelain salt jar, kitchen table; two enamel mugs + pressed-tin tea caddy (bible). **Status: text-only** — kitchen set exists (cabinets/sink/oven/fireplace GLBs in `keeper_house_appliances/`), letter/mugs/caddy have no meshes.

**Set-piece/story props:** Lighthouse tower + lantern room (procedural shell; spiral staircase GLB exists), keeper's house (`OldHouse.glb` + furniture GLBs — fireplace, rusted oven, sofa, horror paintings, doors), coastal shed (GLB), **Victorian return lamp** (recurring hero GLB `case01/victorian_street_lamp.glb` — the exit interactable), boulder jetty, dead brass lamp cage (PROCEDURAL, needs hero), storm corpusant effect (VFX, exists). NPCs (Hale/Callaghan): voice/text only, no character meshes.

### Case 02 — Falkenruh Sanatorium (`FK-01..04`)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| FK-01 | 1938 clinical admission & ward-transfer register | Administration Wing registry | Document inspect; **UV backtrack note** (post-Case 05) | **GENERIC MARKER** — anchor slab+prism; no ledger mesh |
| FK-02 | 1904/1927/1938 blueprint plan sets | Main Sanatorium office / director's vault anchor | Document inspect | **GENERIC MARKER** — no plan-chest/blueprint prop |
| FK-03 | Bathhouse → Underground Network → Surgical Pavilion tunnel traverse | Service tunnel route | **Traverse** (walk the pumped route) | Tunnel ENVIRONMENT procedural; no traverse markers/waypoints mesh |
| FK-04 | 1934 glass plate negative (pristine, RUHE sign) | Surgical Pavilion darkroom shelf | Collect; **Floor 2 lightbox verification** backtrack | **GENERIC MARKER** — no glass-plate/darkroom prop |

**Optional artifact:** Lukas's 1936 sketchbook (Ward B-2 balcony sill) — text-only, no mesh. **Set-pieces:** copper strippers (2 NPC thieves, bolt-cutters/work-lamp — **no character meshes**), Upper-Floor Pacer footsteps + bulkhead clang + flashlight flicker (audio/VFX beats; bulkhead procedural), surgical theatre/hydrotherapy tubs (procedural interiors), birch forest + vegetation GLBs (exist). Sanatorium buildings are procedural architecture — no hero GLBs beyond vegetation and the borrowed Case 01 street lamp.

### Case 03 — Borovsko (`BO-01..04`)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| BO-01 | 1939–1950 highway engineering drawings (Adriatic datum) | South abutment survey box | Document inspect at station | **PROXIMITY ONLY** — Slice 4 landmark point `[0,52]`; no drawing chest prop |
| BO-02 | Drawdown/maintenance logbooks (incl. 1998 2 m drawdown) | Shoreline gauging post | Document inspect | **PROXIMITY ONLY** `[4,40]`; no gauging-post logbook prop |
| BO-03 | Bolted 1940 brass elevation rivet plate on submerged Pier 2 (+ hydrophone creak) | Pier 2 waterline | **Tool-gated**: waders + flag; wading/drowning system | **PROXIMITY ONLY** `[2,-56]`; rivet plate **not modeled** on pier |
| BO-04 | Valley→deck→embankment traverse loop (+1.45 m residual) | Full bridge route z 50→−158 | **Traverse**; laser-prism backtrack note | Bridge ENVIRONMENT procedural concrete; far benchmark has no marker mesh |

**Optional artifact:** 1941 tin lunchbox with four-leaf clover + Czech pencil note (dry formwork niche under abutment) — text-only. **Set-pieces:** unfinished 1940s motorway bridge (PROCEDURAL — exists), reservoir/volumetric mist/wading+drowning systems (exist), **Far-Span Silhouette** (motionless dark-coated figure at far gap — **no figure mesh found**; compass-needle beat unimplemented as prop), Victorian lamp exit (Case 01 GLB reused), spruce/bush vegetation GLBs (exist).

### Case 04 — Ani (`AN-01..04`) — fully procedural case (no GLBs)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| AN-01 | Northern double wall + Lion Gate tower spacing | Wall circuit / Lion Gate approach | Traverse measurement (tower to tower) | **PROXIMITY ONLY** at `ani-lion-gate`; walls/gate PROCEDURAL masonry |
| AN-02 | Rock-cut gorge chambers vs 1915 regularized plan | Akhuryan gorge chambers | Crawl/sidle survey chamber-by-chamber | **PROXIMITY ONLY** at `ani-west-rim`; chambers procedural, no plan prop |
| AN-03 | Buried street grids/subsidence lines in raking dusk light | Unexcavated lower plateau | Field observation at dusk | **PROXIMITY ONLY** at `ani-wall-frontage` |
| AN-04 | Deeply carved 1915 sighting groove, Citadel threshold → gorge pier | Citadel threshold | **Tool-gated**: laser prism shot (reward tool) + flag; UV backtrack note on 1915 sheet | **PROXIMITY ONLY** at `ani-citadel`; groove/pier **not modeled as hero props**; no laser beam prop |

**Optional artifact (BIBLE-ONLY):** 1912 excavation crew's **tea-break tally** scratched in chalk/pencil in a sheltered arch alcove, lower city ("Baku tea — 4 cups; figs — 2; Hasan owes Ibrahim 10 kopecks…"). **Missing from `case04Evidence.ts` data and from 3D** — needs alcove wall texture/prop + data entry. **Set-pieces:** Lion Gate, cathedral, citadel, double walls, gorge (all PROCEDURAL — present but low-detail vs bible's basalt hero structures; no hero GLBs). NPC Kemal Arslan: voice/text only.

### Case 05 — Sedlec Ossuary (`SD-01..04`)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| SD-01 | 1870 parish inventory ledger (sacristy) | Chapel sacristy archive table | Document inspect | **GENERIC MARKER** (`anchor-chandelier-log` mapped) — sacristy is PROCEDURAL furnishing; no ledger prop |
| SD-02 | Lower chapel stone floor + eastward drainage channel pitch | Subterranean vault | Laser-level/tape survey (traverse-style measurement) | Floor/channel EMBEDDED procedural; **no laser level prop** |
| SD-03 | Cemetery transfer & conservation ledger | Cemetery gatehouse | Document inspect | **GENERIC MARKER** (`anchor-uv-schwarzenberg-shield`); gatehouse procedural |
| SD-04 | Folio IX-B parish archive cross-reference (3.1 m east annex benchmark) | Parish archive table | Document inspect (honest absence) | **GENERIC MARKER** (`anchor-chandelier-inspect`) |

**Optional artifact:** 1872 parish notebook of small cares (wildflowers/candles/hinge repairs) — text-only. **Set-pieces:** ossuary bonework — **skull GLBs exist** (`public/objects/sedlec/skull*.glb` + derived LODs), bone chandelier present in `SedlecBonework.tsx` (procedural — hero upgrade candidate), chapel/cemetery/vaults procedural. No threats by design; ethical "stop digging" beat is dialogue-only.

### Case 06 — Canfranc Station (`CA-01..04`) — fully procedural (no GLBs)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| CA-01 | 1943 dual-gauge freight manifest (Iberian + standard sheets) | Grand Vestibule customs desk | Document inspect | **GENERIC MARKER**; customs desk procedural |
| CA-02 | Master station clock + signal-box synchronizer | Upper Control Room | Instrument inspect | **GENERIC MARKER** (`anchor-station-clock`); clock **not hero-modeled** |
| CA-03 | 1943 mechanical punch-tape in sealed brass canister | Underground Relay Vault | Stealth approach (past 2 scavengers) → recover canister | **GENERIC MARKER**; canister/tape **no prop** |
| CA-04 | Track 4 switch interlock lever frame + 1943 maintenance tag | Platform/underground | Physical reconcile vs portal logs | **GENERIC MARKER**; lever frame/tag **no prop** |

**Optional artifact:** 1942 customs clerk's French–Spanish pocket dictionary, pressed edelweiss pp.88–89, pencilled note — text-only (**no book prop**). **Set-pieces:** monumental Beaux-Arts station (PROCEDURAL architecture), underground passages (procedural), **Dead Relay Beat** (brass relay clacking 14× — relay hardware **not modeled**; scavenger NPCs + radio/LED flood **no meshes**), frost-heave pinned switch (above).

### Case 07 — Gedi (`GE-01..04`) — fully procedural + survey markers

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| GE-01 | Great Mosque NE well + deepened conduit/troughs | Great Mosque well | Inspect (well cover interaction exists: `gedi-mlc-well-cover` reveals reference) | **SURVEY MARKER** stakes; well/conduit procedural stonework; cover is interactive prop (procedural) |
| GE-02 | Palace twin wells + named courtyard house wells/plumbing | Palace + West Courtyard Houses | Field observation survey | **SURVEY MARKER**; coral-rag fabric procedural |
| GE-03 | First Great Mosque (Feature 22) + gate survey vs plans | Inner/outer walls, gates | Compare plans on site | **SURVEY MARKER**; walls/gates procedural |
| GE-04 | Hydrostatic logger drops in 3 isolated wells | Palace / Long Conduit / Between-Walls wells | **Tool use**: hydrostatic logger (calibrated with Kazungu this case) | **SURVEY MARKER**; logger/winches **no props** |

**Optional artifact:** Bao (mancala) board — two rows of cups carved in coral-stone threshold, Venetian Bead courtyard — text; threshold exists procedurally, cups **not carved as geometry**. **Set-pieces:** coastal forest city (procedural coral-rag architecture), dusk stillness 15 s silence (audio beat; no prop), deepened wells (procedural). NPC Joseph Kazungu voice-only.

### Case 08 — Vallencourt Estate (`VL-01..04`)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| VL-01 | Estate cadastre + 4-century renovation ledger | Château study | Document inspect | **GENERIC MARKER** (`anchor_study_deed`); study procedural, no ledger-cabinet prop |
| VL-02 | Mason's repair invoices + lime-mortar patches | Behind-wall servant passage (crawl) | Crawl traverse + fabric probe | Passage EMBEDDED procedural; invoices/probe **no props** |
| VL-03 | 1911 domestic inventory (room list) | Blocked children's wing | Document inspect | **GENERIC MARKER** (`anchor_nursery_letter`) |
| VL-04 | Mausoleum tunnel (42.8 m) vs surface plumb line (31.4 m) | Cellar → park mausoleum | **Traverse measurement** + laser-prism verification | Tunnel EMBEDDED procedural limestone vault; plumb/survey-wheel **no props** |

**Optional artifact:** Henri's pencilled height-marks 1906–1914 on nursery doorframe + tiny paper boat (Debussy sheet music) on window ledge — text-only (**no decal/prop**). **Set-pieces:** château + grounds (procedural; borrowed tree/bush GLBs), **brass door-latch closing beat + toolbag left behind door** (beat props **not modeled**), mausoleum, misty lawn. NPC Claire voice-only.

### Case 09 — Hashima (`HA-01..04`) — hero GLB case

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| HA-01 | 1973 housing/elevation sheets vs Block 65 fabric | Block 65 / management office | Document inspect | **PROXIMITY ONLY** at `hashima-65` — but Block 65 itself is **HERO GLB** (`hashima_block65_full_v1.glb`); sheets no prop |
| HA-02 | Shaft 2 bunker, sub-seabed seam chart, sealed bulkhead pressure thud | Shaft 2 Winding Hall | Instrument/acoustic check | **PROXIMITY ONLY** at `hashima-winder`; bunker procedural; bulkhead wheel/instruments **no hero prop** |
| HA-03 | 1974 closure & hospital inventory ledger | Hospital / Block 65 records | Document inspect | **PROXIMITY ONLY** at `hashima-30`; hospital geometry procedural |
| HA-04 | Dolphin Pier V2 → seawall → Block 65 traverse | Exterior loop | **Traverse** within patrol window | **HERO GLBs** — `hashima_dolphin_pier_v2.glb`, seawall procedural; patrol craft **missing** |

**Optional artifact:** Child's calligraphy sheet + tin wind-up toy (Block 65 alcove) — text-only. **Set-pieces:** Block 65 (**HERO GLB ✓**), Dolphin Pier (**✓**), east conveyor ruins (**✓** `hashima_east_conveyor_ruins_v3.glb`), lighthouse (**✓** `hashima_lighthouse_v3.glb`), seawall/hospital/bunker (procedural), harbour patrol craft (**MISSING** — implied by script), Shaft 2 resonance (audio/VFX).

### Case 10 — Goli Otok (`GO-01..04`) — fully procedural streamed world

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| GO-01 | 1949–56 vs 1956–88 phase fabric (compounds/terraces) | Main compound | Traverse/observation survey | **PROXIMITY ONLY** (`goli-main-compound`); structures procedural streamed boxes |
| GO-02 | 12 km road & quarry bench traverse | Quarries/harbour | **Traverse** (stamina/water discipline) | **PROXIMITY ONLY** (`goli-lower-quarry`) |
| GO-03 | Contested records & survivor provenance dossier | Camp records | Document review | **PROXIMITY ONLY** (`goli-stara-zica`); no dossier prop |
| GO-04 | 1953 Kvarner sounding sheet w/ 1879 Meridian stamp | Harbour survey | Document inspect | **PROXIMITY ONLY** (`goli-tatinja-quay`); sheet **no prop** |

**Optional artifact:** Mason's plumb mark + thyme sprig in folded engineering paper (quarry shed wall) — text-only. **Set-pieces:** karst island, quarry benches, compounds (all PROCEDURAL streamed); harbour. No monster by design; Luka voice-only.

### Case 11 — Villa Epecuén (`VE-01..04`) — fully procedural streamed world

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| VE-01 | 1977–85 dyke & lake-level records; breached dyke line | Breached Dyke | Document inspect | **PROXIMITY ONLY** (`villa-dyke-breach`); dyke procedural earthwork |
| VE-02 | Pre-1985 street plan vs re-exposed grid | Town centre/railway | Traverse comparison | **PROXIMITY ONLY** (`villa-plaza`) |
| VE-03 | Salt-crust stratigraphy/corrosion samples | Lakeshore ruins | Measurement sampling | **PROXIMITY ONLY** (`villa-balneario`) |
| VE-04 | 1986 collapse **photograph** vs intact hotel vault | Lakeshore hotel (Hotel Radium) | Document-vs-structure reconcile | **PROXIMITY ONLY** (`villa-radium`); **1986 photo prop missing**; vault procedural |

**Optional artifact:** Chipped enamel plaque + 1982 family snapshot in tarnished frame on promenade bench — text-only (**no bench/plaque/photo meshes**). **Set-pieces:** drowned-then-returned town, salt-crusted ruins, skeletal trees, tilted rails (PROCEDURAL streamed); Elena voice-only.

### Case 12 — Kamen-12 (`KM-01..04`) — fully procedural

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| KM-01 | Final aircraft movement register + decommissioning order | Command facility (aux power restored) | Document pull from powered rack | **GENERIC MARKER** (`anchor-airfield-ops`); rack/procedural interiors |
| KM-02 | Blast-door & demolition stratigraphy (boreholes, spall, backfill) | Portals/galleries | Traverse fabric survey, light discipline | **GENERIC MARKER** (`anchor-main-gallery`); blast doors procedural |
| KM-03 | Gallery 3 telemetry transit strip (Canfranc cross-match) + soot over dust | Deep galleries/vault | **Set-piece sequence**: blackout, louvres slam, crouch behind piers | **GENERIC MARKER** (`anchor-comms`); telemetry rack **no prop** |
| KM-04 | Legacy telemetry printer + pre-timed strip (4 min early) | Command rack | Break seal → print strip | **GENERIC MARKER** (`anchor-command`); **printer hero prop missing** |

**Optional artifact:** Duty officer's 1984 chess problem clipping + pencil solution (locker) — text-only. **Set-pieces:** mountain galleries/vault/portals (PROCEDURAL), blast louvres (procedural — hero candidate), flashlight-flicker/EMI beat (VFX exists), perimeter sweeps (no NPC meshes).

### Case 13 — Veyrsk (`VY-01..04`) — fully procedural

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| VY-01 | Final evacuation register (summer-shutdown fiction) | Cultural Palace/harbour office | Document inspect | **GENERIC MARKER** (`anchor-cultural-logbook`) |
| VY-02 | Frozen steam plant: burst pipes, unburned coal beds, seized valves | Power & Heating District | Physical inspection under wind time-limit | **GENERIC MARKER** (`anchor-maintenance-records`); plant procedural — boiler/valve heroes **missing** |
| VY-03 | Municipal frost-heave check (residential/school/hospital/palace) | Town buildings | Building-by-building survey | **GENERIC MARKER** (`anchor-apartment-correspondence`) |
| VY-04 | 1879 brass survey tags in untouched deep drift | Underground mine drift | Deep traverse in timbered drift (boot-pacing set-piece) | **GENERIC MARKER** (`anchor-operations-ledger`); **brass tags no prop** |

**Optional artifact:** Frost-rimmed wooden pencil box + Cyrillic note (first-grade room) — text-only. **Set-pieces:** Arctic mining town, boiler house, mine with timber shoring (PROCEDURAL), katabatic wind/cold-breath systems (exist). Ice-pilot voice-only.

### Case 14 — Voron-2 (`VO-01..04`)

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| VO-01 | 1989 Receiver Hall log + ionospheric charts | Receiver Hall | Document inspect | **GENERIC MARKER** (`anchor-receiver-log`); hall procedural |
| VO-02 | Archive Recording 1989/14 on Signal Hall tape deck | Signal Hall | Play tape (audio recording; 6.0 s pulse) | **GENERIC MARKER** (`anchor-comms-tape`); tape deck **no hero prop** (repository reel-to-reel GLB could be reused) |
| VO-03 | Array calibration & ground/clutter test | Substation yard + Engineered Array | **Tool-gated procedure**: timing calibrator + Tomasz notes | **GENERIC MARKER** (`anchor-substation-control`); array lattice PROCEDURAL steel; calibrator prop missing |
| VO-04 | Underground Signal Vault azimuth residual log (8.58° W) | Underground vault | Log after calibration (compound gate) | **GENERIC MARKER** (`anchor-transmission-record`); vault log prop missing |

**Optional artifact:** Chipped coffee mug + 1988 shift roster taped to wall (control room) — text-only. **Set-pieces:** engineered receiving array (PROCEDURAL — hero lattice candidate), receiver/signal halls, substation (procedural), forest GLBs (exist). Viktor Petrov voice-only; perimeter security implied, no NPC meshes.

### Case 15 — St Kilda (`SK-01..05`) — fully procedural

| ID | Physical object | Location | Interaction | 3D status |
|---|---|---|---|---|
| SK-01 | ~1,400 stone cleits (Village Bay/Gleann Mor distribution) | Cleat fields | Field observation survey | **PROXIMITY ONLY** (`stkilda-cleits`); cleits via `StKildaStreamedCleits` (instanced procedural) |
| SK-02 | 1930 evacuation record + village fabric (1862 House Row, church, school, manse) | Village Bay | Document inspect | **PROXIMITY ONLY** (`stkilda-village`) |
| SK-03 | Missile-range & quarry audit layer | Headland road | Physical audit (separate modern stratum) | **PROXIMITY ONLY** (`stkilda-conachair`); range shelters/radar procedural — **no hero range instrumentation** |
| SK-04 | 1929 Factor's weather notebook (Manse study) | Manse study | Document read | **PROXIMITY ONLY** (village cycle 2); notebook **no prop** |
| SK-05 | 1892 Meridian hydrographic sheet marginal benchmark (6.1°/8.9 m) | Schoolhouse/cliff station | Document inspect | **PROXIMITY ONLY** (village cycle 3); sheet/benchmark bolt **no prop** |

**Optional artifact:** School reader with pressed sea-pink + pencilled margin note — text-only. **Set-pieces:** Village Bay, House Row, Gleann Mor, headland missile range (PROCEDURAL), **calm-sky corpusant on cleit lintels** (VFX beat — no hero cleit-lintel set), HMS Harebell (departure ship in record — **no vessel mesh**). Callum MacLeod voice-only.

---

## 3. Consolidated 3D Model Sourcing Shopping List

### A. Hand-held / first-person examination instruments — ALL MISSING (highest priority: player sees these constantly)
1. Insulated waders (worn, with belt-rigged submersible hydrophone + cable)
2. Precision laser prism on tripod/gorge rigging (+ visible beam emitter)
3. Portable UV examination lamp (torch form, violet emitter lens)
4. Barometric & hydrostatic depth logger (probe, winch cable, readout unit)
5. Signal-box timing calibrator (rugged meter with brass fittings)
6. Maintenance turnkey (large iron key) + acoustic stethoscope (chestpiece/hose)
7. Two custody keys: Records key (Helen) + instrument-log key (Tomasz), brass registry-ring set
8. Surveyor's field kit dressing: laser level (Sedlec), survey wheel (Vallencourt), plumb bob + line, tape — small shared "survey kit" prop set

### B. Archive examination rigs & stations (upgrade/hero-build)
1. **Floor 2 photographic lightbox** — hero glass-pane light table with interactable registration (currently procedural boxes); needs plate/negative viewer + dimmer
2. **Floor 2 microfilm reader** — hero standing reader with screen/reel arms (currently procedural)
3. **B.04 MAIN DISTRIBUTION E-01 switchboard** — hero industrial switchboard: knife switches, bus bars, cable trays
4. **B.22 cage** — hero steel-mesh evidence cage with padlock/hasp and contents shelving
5. **B.90 vault door + interior** — hero dual-lock circular vault door; interior: 1879 ledger (hero book), registry ring with Observatory key
6. **Expedition Register** — hero lectern register book + brass custody stamp + inkpad (currently DOM-only)
7. **Wall Map pin board** — physical board with pins, string edges (Verified/Tentative/Rejected), case cards (currently UI)
8. **Director's desk set papers** — cadastre sheets + Kemp memo paper props on existing desk GLBs
9. A.R.I.S./CRT already have a terminal GLB — upgrade path only (hero CRT with curved screen would match bible's monochrome overlay)

### C. Case evidence hero props — MISSING (one per primary item; currently hitbox/marker/proximity)
- **01:** keeper's logbook, steel breaker box (door ajar, cut copper ends), brass jetty pin + notepad + field tin, weather ledger, bronze ground strap + clamp + earth spike, lantern-room receiver cabinet with coil/needle, sealed brass log-tube
- **02:** admission register (bound folio), blueprint plan chest + rolled sheets, glass plate negative (in darkroom tray)
- **03:** drawing survey box, gauging-post logbooks, Pier 2 brass rivet datum plate (bolt-on, algae version)
- **04:** Citadel sighting groove + gorge pier (hero stone detail), 1915 plan sheet prop; **tea-tally alcove** (chalk/pencil wall texture + data entry — bible-only today)
- **05:** parish inventory ledger, Folio IX-B sheet, conservation ledger (gatehouse)
- **06:** dual-gauge manifest sheets, master station clock (hero, pendulum + synchronizer), brass punch-tape canister + paper tape, interlock lever frame + dated maintenance tag
- **07:** well covers (heavy timber/stone), conduit trough detail, logger winch points
- **08:** cadastre ledger cabinet, mason's invoice folder, doorframe height-mark decals + paper boat, survey wheel/plumb set
- **09:** seam chart, bulkhead wheel + pressure gauges, closure ledger; patrol craft (Annex D)
- **10:** sounding sheet scroll (1879 stamp), provenance dossier folder
- **11:** **1986 collapse photograph** (framed print prop for VE-04), dyke level-record board, promenade bench + enamel plaque + framed 1982 snapshot
- **12:** **legacy telemetry printer with paper strip** (hero — KM-04 payoff prop), movement register rack terminal
- **13:** evacuation register, boiler-house gauges/valves (hero), **1879 brass survey tags** (hand-prop)
- **14:** Signal Hall tape deck (hero; or reuse repository reel-to-reel GLB), calibration test rig, vault azimuth log plate
- **15:** Factor's notebook, 1892 hydrographic sheet with marginalia, brass cliff-station benchmark bolt

### D. Optional human artifacts (small props — text-only today in every case)
Enamel mugs + tea caddy + unmailed letter (01) · sketchbook (02) · tin lunchbox + clover (03) · tea-tally (04, also missing from data) · parish notebook (05) · pocket dictionary + edelweiss (06) · bao-board cups carved in threshold (07) · height-marks + paper boat (08) · calligraphy sheet + tin toy (09) · plumb mark + thyme sprig (10) · bench plaque + snapshot frame (11) · chess clipping (12) · pencil box + note (13) · chipped mug + shift roster (14) · school reader + sea-pink (15). Most are one-mesh + decal-texture jobs; batch-source as a single "small paper/object props" pack.

### E. Vehicles, structures & set-piece heroes
1. **NPC character set (14 named locals + threat figures)** — Mateo (06), Joseph (07), Claire (08), Kenji (09), Luka (10), Elena (11), Viktor (14), Callum (15), Kemal (04), Jana (03), Tereza (05), Nadia/Paul/Helen/Tomasz (Archive, if ever embodied), Falkenruh copper strippers ×2, Canfranc scavengers ×2, Borovsko Far-Span Silhouette figure. *Today: zero case NPC meshes exist (`characters/` holds only player rigs); all dialogue is voice/text.* Highest-scope item — needs a modular low-poly human kit.
2. **Hashima patrol craft** (modern municipal launch) — the only missing case-09 hero vessel; Block 65/pier/conveyor/lighthouse GLBs already sourced ✓
3. **Voron engineered array** — hero lattice aerials/insulators/substation (today procedural; VO-03/VO-04 payoff visibility)
4. **St Kilda missile-range instrumentation** — radar/shelter/cabling hero set on headland road (SK-03 stratum contrast)
5. **Kamen blast doors + vent louvres** — hero armoured door/louvre set (KM-02/KM-03 set-piece)
6. **Sedlec bone chandelier** — hero ossuary chandelier (today procedural; skull GLBs ✓ exist)
7. **Ani hero stonework** — Lion Gate reliefs, cathedral arches, citadel groove/pier (today low-detail procedural)
8. **Lighthouse lantern-room hero set (01)** — Fresnel lens + dead brass cage + receiver cabinet (today procedural)
9. **Veyrsk steam plant heroes** — boiler, burst-pipe runs, coal beds, seized valve wheels (today procedural)
10. **HMS Harebell** (1930 evacuation ship, SK-02) — distant/anchored vessel mesh if the bay set-piece is ever staged

### F. Already sourced ✓ (do not re-buy)
Archive furniture/terminal/telescope/portrait/map/lamp GLBs (`public/objects/archive/`, `repository/`) · Case 01 keeper-house furniture + shed + lamp + vegetation · Sedlec skulls · Hashima Block 65/pier/conveyor/lighthouse · flashlight + survey tablet · Case 02/03/08/14 vegetation · player investigator rig.

**Summary of the gap:** the game's *places* are broadly built (procedural architecture everywhere, hero GLBs in Cases 01/05/09 and the Archive), but the *things the player examines* are almost universally hitboxes, generic markers, or proximity points — and every carried examination tool except flashlight/tablet lacks a mesh. Sourcing priority: **(A) FP tool props → (C) evidence hero props for the six partner/dialogue cases → (B) Archive station heroes (lightbox, switchboard, B.22/B.90, register, wall map) → (E) NPC kit + array/range/plant heroes.**
