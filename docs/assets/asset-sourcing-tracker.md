# Vanishing Points — Asset Sourcing Tracker & `public/objects/` Folder Mapping

This tracker maps every asset needed across **Batch 1 (Field & Examination Tools)**, **Batch 2 (Archive Stations & Core Evidence Props)**, and **Batch 3 (Human Artifacts, Set-Piece Heroes & NPC Kit)** to a clean directory layout under `public/objects/`.

---

## 1. Proposed `public/objects/` Directory Layout

```text
public/objects/
├── archive/
│   ├── existing/                  # Already sourced GLBs (keep in place or organize non-destructively)
│   ├── stations/
│   │   ├── b04_e01_switchboard.glb
│   │   ├── b22_evidence_cage.glb
│   │   ├── b90_vault_door_and_interior.glb
│   │   ├── floor2_photographic_lightbox.glb
│   │   ├── floor2_microfilm_reader.glb
│   │   ├── floor1_expedition_register_set.glb
│   │   └── floor3_wall_map_board.glb
│   └── props/
│       └── director_desk_papers_and_memo.glb
├── tools/
│   ├── existing/                  # flashlight_swiss_arms.glb, survey-tablet/
│   ├── waders_and_hydrophone.glb
│   ├── laser_prism_and_rig.glb
│   ├── uv_examination_lamp.glb
│   ├── timing_calibrator.glb
│   ├── hydrostatic_depth_logger.glb
│   ├── maintenance_turnkey_and_stethoscope.glb
│   ├── custody_and_observatory_keys.glb
│   └── survey_kit_bundle.glb
├── evidence/
│   ├── documents_and_ledgers/
│   │   ├── archival_ledger_bound.glb
│   │   ├── rolled_blueprint_and_cadastre.glb
│   │   ├── glass_plate_negative.glb
│   │   └── collapse_photo_1986.glb
│   ├── brass_and_hardware/
│   │   ├── survey_rivet_plate_and_tags.glb
│   │   ├── sealed_brass_canister_and_logtube.glb
│   │   └── station_clock_and_interlock_lever.glb
│   └── instruments/
│       └── kamen_telemetry_printer.glb
├── artifacts/
│   ├── case01_letter_saltjar_tea_mugs.glb
│   ├── case02_lukas_sketchbook.glb
│   ├── case03_lunchbox_clover_note.glb
│   ├── case04_ani_tea_tally_alcove.glb
│   ├── case05_parish_notebook.glb
│   ├── case06_dictionary_edelweiss.glb
│   ├── case07_gedi_bao_threshold.glb
│   ├── case08_vallencourt_nursery_boat_marks.glb
│   ├── case09_hashima_calligraphy_tin_toy.glb
│   ├── case10_goli_plumb_thyme_note.glb
│   ├── case11_epecuen_bench_plaque_photo.glb
│   ├── case12_kamen_chess_clipping.glb
│   ├── case13_veyrsk_pencil_box_note.glb
│   ├── case14_voron_mug_and_roster.glb
│   └── case15_stkilda_reader_seapink.glb
├── setpieces/
│   ├── case01_lantern_room_hero_set.glb
│   ├── case04_ani_stonework_and_groove.glb
│   ├── case05_sedlec_bone_chandelier.glb
│   ├── case06_canfranc_relay_and_scavengers.glb
│   ├── case09_hashima_patrol_craft.glb
│   ├── case12_kamen_blast_doors_louvres.glb
│   ├── case13_veyrsk_steam_plant_heroes.glb
│   ├── case14_voron_engineered_array.glb
│   └── case15_stkilda_range_and_harebell.glb
└── characters/
    └── modular_npc_and_silhouette_kit.glb
```

---

## 2. Batch 1 — First-Person Examination & Field Tools Tracker

| Asset ID | Target Path (`public/objects/...`) | Linked Tool / Case(s) | Status | Notes (Scale, Pivot, Materials) |
|---|---|---|---|---|
| `T-01` | `tools/waders_and_hydrophone.glb` | `waders` (`BO-03`, `SE-06`) | `[ ] Todo` | Pivot at hip/mount; waders + submersible hydrophone probe + cable; clean PBR |
| `T-02` | `tools/laser_prism_and_rig.glb` | `laser-prism` (`AN-04`, `BO-04`, `VL-04`) | `[x] Done` | Refined instrument GLB: PBR textures (flaking painted metal, dull brass, synth rubber), consolidated screws/ribs/level screws, organized tripod/optical/chassis sub-assemblies; standing tripod (feet on origin) and handheld head inspection supported. Beam remains lightweight runtime. |
| `T-03` | `tools/uv_examination_lamp.glb` | `uv-lamp` (`FK-01`, `AN-04` UV notes) | `[ ] Todo` | Pivot at grip; inspection torch + violet emitter/lens; avoid extra heavy shadow casters |
| `T-04` | `tools/timing_calibrator.glb` | `timing-calibrator` (`VO-03`) | `[x] Done` | VP-T04 signal timing calibrator redesign: graphite powder-coated enclosure, recessed LCD, rotary selector, sealed measurement keys, labelled BNC/banana/sync/DC bay, rear service door, rubber corners, carry handle. Source in `tools/signal_timing_calibrator/`; spec in `docs/equipment/T-04-signal-timing-calibrator-design.md` |
| `T-05` | `tools/hydrostatic_depth_logger.glb` | `hydrostatic-logger` (`GE-04`) | `[ ] Todo` | Pivot at grip/spool; readout + winch cable + weighted hydrostatic probe |
| `T-06` | `tools/maintenance_turnkey_and_stethoscope.glb` | `maintenance-turnkey` (`AR` hatches, masonry checks) | `[ ] Todo` | Iron/steel turnkey + dual-tube acoustic stethoscope; separate sub-meshes |
| `T-07` | `tools/custody_and_observatory_keys.glb` | `vault-b90`, `observatory` (`AR-04`, `FN-01`) | `[ ] Todo` | Helen key, Tomasz key, brass Observatory key on registry ring |
| `T-08` | `tools/survey_kit_bundle.glb` | `SD-02`, `VL-04`, general fieldwork | `[ ] Todo` | Plumb bob + cord, measuring wheel/tape, compact laser/optical level |

---

## 3. Batch 2 — Archive Stations & High-Frequency Evidence Props Tracker

| Asset ID | Target Path (`public/objects/...`) | Linked Station / Case(s) | Status | Notes |
|---|---|---|---|---|
| `A-01` | `archive/stations/b04_e01_switchboard.glb` | Basement B.04 `E-01` (`PR-01`) | `[ ] Todo` | Industrial switchboard, knife switches, bus bars, warning signage |
| `A-02` | `archive/stations/b22_evidence_cage.glb` | Basement B.22 (`AR-03`) | `[ ] Todo` | Steel mesh cage + hasp/lock + interior shelves |
| `A-03` | `archive/stations/b90_vault_door_and_interior.glb` | Basement B.90 (`AR-04`, `FN-01`) | `[ ] Todo` | Dual-lock vault door + 1879 Pre-Charter Ledger + Observatory key |
| `A-04` | `archive/stations/floor2_photographic_lightbox.glb` | Floor 2 Lightbox (`FK-04`) | `[ ] Todo` | Angled illuminated glass light-table + plate carrier; hook to inspect action |
| `A-05` | `archive/stations/floor2_microfilm_reader.glb` | Floor 2 Microfilm / Records | `[ ] Todo` | Standing microfilm reader with reels and viewing screen |
| `A-06` | `archive/stations/floor1_expedition_register_set.glb` | Floor 1 Expedition Register (`FN-03`) | `[ ] Todo` | Lectern register book + brass custody stamp + inkpad |
| `A-07` | `archive/stations/floor3_wall_map_board.glb` | Floor 3 Wall Map (`FN-02`, Act V) | `[ ] Todo` | Pin-board map frame + pins/string/case card slots |
| `A-08` | `archive/props/director_desk_papers_and_memo.glb` | Floor 1 Director's Desk (`AR-02`) | `[ ] Todo` | Cadastre sheets + Kemp 1995 resignation memo props |
| `E-01` | `evidence/documents_and_ledgers/archival_ledger_bound.glb` | `SE-01`, `FK-01`, `SD-01/03`, `HA-03`, `VY-01`, `GO-03` | `[ ] Todo` | Reusable bound leather/cloth ledger & archival folder set |
| `E-02` | `evidence/documents_and_ledgers/rolled_blueprint_and_cadastre.glb` | `FK-02`, `BO-01`, `VL-01`, `GO-04`, `SK-05` | `[ ] Todo` | Rolled plans, survey sheets, and cadastre folios |
| `E-03` | `evidence/documents_and_ledgers/glass_plate_negative.glb` | `FK-04` (Case 02 darkroom) | `[ ] Todo` | Glass plate negative in darkroom tray/holder |
| `E-04` | `evidence/documents_and_ledgers/collapse_photo_1986.glb` | `VE-04` (Case 11 Hotel Radium) | `[ ] Todo` | Framed/mounted 1986 collapse photograph prop |
| `E-05` | `evidence/brass_and_hardware/survey_rivet_plate_and_tags.glb` | `BO-03`, `VY-04`, `SK-05` | `[ ] Todo` | Bolted rivet plate, 1879 brass tags, cliff benchmark bolt |
| `E-06` | `evidence/brass_and_hardware/sealed_brass_canister_and_logtube.glb` | `SE-03`, `SE-06`, `CA-03` | `[ ] Todo` | Field tin, sealed 1939 brass log-tube, brass punch-tape canister |
| `E-07` | `evidence/brass_and_hardware/station_clock_and_interlock_lever.glb` | `CA-02`, `CA-04` (Case 06) | `[ ] Todo` | Master station clock/synchronizer + switch interlock lever frame |
| `E-08` | `evidence/instruments/kamen_telemetry_printer.glb` | `KM-04` (Case 12 command rack) | `[ ] Todo` | Legacy telemetry printer + pre-timed paper strip |

---

## 4. Batch 3 — Human Artifacts, Set-Piece Heroes & NPC Kit Tracker

| Asset ID | Target Path (`public/objects/...`) | Case / Scope | Status | Notes |
|---|---|---|---|---|
| `H-01`..`H-15` | `artifacts/case01_...` through `case15_...` | Cases 01–15 optional human artifacts | `[ ] Todo` | Small props + decal textures; **Case 04 tea-tally** also needs data entry in `data/case04Evidence.ts` |
| `S-01` | `setpieces/case01_lantern_room_hero_set.glb` | Case 01 (St. Elmo) | `[ ] Todo` | Fresnel lens, dead brass lamp cage, receiver cabinet details |
| `S-02` | `setpieces/case04_ani_stonework_and_groove.glb` | Case 04 (Ani) | `[ ] Todo` | Lion Gate/citadel stonework + 1915 sighting groove & gorge pier |
| `S-03` | `setpieces/case05_sedlec_bone_chandelier.glb` | Case 05 (Sedlec) | `[ ] Todo` | Hero bone chandelier paired with existing `sedlec/skull*.glb` |
| `S-04` | `setpieces/case06_canfranc_relay_and_scavengers.glb` | Case 06 (Canfranc) | `[ ] Todo` | Relay clacker hardware + scavenger/radio set-piece props |
| `S-05` | `setpieces/case09_hashima_patrol_craft.glb` | Case 09 (Hashima) | `[ ] Todo` | Modern harbour patrol launch |
| `S-06` | `setpieces/case12_kamen_blast_doors_louvres.glb` | Case 12 (Kamen-12) | `[ ] Todo` | Heavy blast doors and vent louvres |
| `S-07` | `setpieces/case13_veyrsk_steam_plant_heroes.glb` | Case 13 (Veyrsk) | `[ ] Todo` | Boiler, burst pipe runs, coal bunker, seized valves |
| `S-08` | `setpieces/case14_voron_engineered_array.glb` | Case 14 (Voron-2) | `[ ] Todo` | Lattice aerials, insulators, substation details |
| `S-09` | `setpieces/case15_stkilda_range_and_harebell.glb` | Case 15 (St Kilda) | `[ ] Todo` | Headland missile-range gear + HMS Harebell vessel |
| `C-01` | `characters/modular_npc_and_silhouette_kit.glb` | Cross-case NPCs & silhouettes | `[ ] Todo` | Modular human/coat/hat/silhouette variants (keep draw calls & rig clean) |