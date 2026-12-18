# Field Equipment Requirements Audit

## Scope

This audit reviews the 15 cases, their evidence and backtracking notes, the existing investigation/equipment systems, and the asset tracker. It identifies which field equipment the game actually needs next. No implementation is started here.

## Existing shared systems to reuse

- Investigation state and evidence: `stores/gameStore.ts`, `lib/investigation/`
- Equipment lifecycle: `lib/equipment/equipmentRegistry.ts`, `lib/equipment/equipmentStore.ts`
- Portable 3D equipment renderer: `components/shared/equipment/HydrophoneKitModel.tsx`
- Input, interaction, traversal, camera, audio: existing shared systems listed in `AGENTS.md`
- Narrative tool gates: `data/narrativeTypes.ts`

## Equipment already implemented

- `hydrophone-kit` (`T-01`): H-28 hydrophone field kit with surface placement, water deployment, monitoring, recording, and evidence sampling. Narrative tool: `waders`.

## Narrative tools established but not yet implemented as field equipment

From `data/narrativeTypes.ts` and `docs/narrative/game-bible.md`:

| Tool | Established by | Used for |
| --- | --- | --- |
| `laser-prism` | Case 04, Ani | Long-range sightlines and traverse closures |
| `uv-lamp` | Archive Repository after Case 05 | Revealing erased or faded document annotations |
| `maintenance-turnkey` | Case 02, Falkenruh | Opening locked doors/hatches and listening behind masonry |
| `timing-calibrator` | Case 06, Canfranc | Calibrating the passive array at Voron-2 |
| `hydrostatic-logger` | Case 07, Gedi | Logging synchronous water/pressure curves |
| `vault-b90`, `observatory` | Archive/St Kilda | Archive access, not field instruments |

## Case-by-case need summary

- Case 01, St. Elmo: waders/hydrophone already needed for SE-06; no new instrument beyond T-01.
- Case 02, Falkenruh: maintenance turnkey for service tunnel doors and hatches; UV lamp for bleached transfer annotations on FK-01.
- Case 03, Borovsko: hydrophone implemented; laser prism for BO-04 precision sightline.
- Case 04, Ani: laser prism is the Case 04 reward and is required for AN-04; UV lamp for faded 1915 ink margins.
- Case 05, Sedlec: no new field instrument beyond UV lamp issuance.
- Case 06, Canfranc: timing calibrator for signal-box timing and relay calibration.
- Case 07, Gedi: hydrostatic logger for between-wells phase-lag comparison.
- Case 08, Vallencourt: laser prism for VL-04 sightline; survey kit for traverse measurement.
- Case 09, Hashima: no new instrument beyond existing survey/traversal tools.
- Case 10, Goli Otok: no new instrument established in the available documentation.
- Case 11, Villa Epecuen: survey kit for plan-versus-grid comparison.
- Case 12, Kamen-12: timing calibrator chain; no new instrument.
- Case 13, Veyrsk: no new instrument established beyond traversal and flashlight.
- Case 14, Voron-2: timing calibrator for passive receiving array calibration.
- Case 15, St Kilda: no new field instrument established beyond survey/traversal.

## Ranked candidates

1. **Laser prism (`laser-prism`, T-02)**
   - Supporting references: Case 04 AN-04, Case 03 BO-04, Case 08 VL-04, `docs/narrative/game-bible.md`, `asset-sourcing-tracker.md`.
   - Action enabled: long-range sightline shots between fixed points to test vertical and horizontal residuals.
   - Asset: missing (`tools/laser_prism_and_rig.glb`).
   - Needs: 3D model, placement/aiming interaction, beam visualization, measurement output, case lifecycle registration.
   - Dependencies: traversal, camera, input, investigation evidence state.
   - Why first: it is the next tool in case order after the hydrophone, it is used in multiple cases, and it has a clear, documented gameplay action.

2. **UV examination lamp (`uv-lamp`, T-03)**
   - Supporting references: Case 02 FK-01, Case 04 AN-04, Archive Repository.
   - Action enabled: revealing erased or faded annotations on documents.
   - Asset: missing (`tools/uv_examination_lamp.glb`).
   - Needs: portable lamp model, interaction toggle, visual reveal effect, document inspection integration.
   - Dependencies: input, archive/case document surfaces, investigation state.

3. **Maintenance turnkey and acoustic stethoscope (`maintenance-turnkey`, T-06)**
   - Supporting references: Case 02, Archive Floor 3 and Basement B.
   - Action enabled: opening locked doors/hatches and listening behind sealed masonry.
   - Asset: missing (`tools/maintenance_turnkey_and_stethoscope.glb`).
   - Needs: key interaction, audio listening mode, hatch/door state integration.
   - Dependencies: input, interaction, audio, archive/case environment state.

4. **Hydrostatic depth logger (`hydrostatic-logger`, T-05)**
   - Supporting references: Case 07 GE-04, Borovsko phase-lag comparison.
   - Action enabled: logging synchronous water/pressure curves.
   - Asset: missing (`tools/hydrostatic_depth_logger.glb`).
   - Needs: probe deployment, data logging, comparison UI or observation output.
   - Dependencies: water systems, evidence state, existing hydrophone deployment patterns.

5. **Signal-box timing calibrator (`timing-calibrator`, T-04)**
   - Supporting references: Case 06 CA evidence, Case 14 Voron-2, Case 12 Kamen-12.
   - Action enabled: calibrating passive receiving arrays and relay timing.
   - Asset: missing (`tools/timing_calibrator.glb`).
   - Needs: meter interaction, calibration output, cross-case data link.
   - Dependencies: investigation state, case-specific array state.

6. **Survey kit bundle (T-08)**
   - Supporting references: Case 05, Case 08, Case 11, general fieldwork.
   - Action enabled: plumb, tape, and level measurements.
   - Asset: missing (`tools/survey_kit_bundle.glb`).
   - Needs: measurement interaction and observation output.
   - Dependencies: traversal, investigation state.

7. **Custody and observatory keys (T-07)**
   - Supporting references: Archive, Case 15.
   - Action enabled: opening vaults and observatory access.
   - Asset: missing (`tools/custody_and_observatory_keys.glb`).
   - Needs: key interaction and access gating.
   - Dependencies: archive state, narrative tool gates.

## Recommended next implementation task

Implement the **laser prism field instrument (T-02, `laser-prism`)** as the next portable equipment system.

Reason: it is the next tool in case order after the hydrophone, it is explicitly established by the documentation for Case 04 and reused in Case 03 and Case 08, and it enables a concrete, measurable gameplay action: shooting a calibrated sightline between fixed points and recording where the beam terminates. It should reuse the existing equipment lifecycle, input, camera, and investigation evidence systems rather than creating a parallel implementation.
