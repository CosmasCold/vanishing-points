# Case 02: Bodie Ghost Town — Spatial Reference & Architectural Plan

> **Status (Phase 9.2): NOT a canonical case identity.** The definitive roster (`docs/narrative/game-bible.md` §0) assigns Case 02 to **Falkenruh** (the Beelitz-inspired sanatorium implementation). The Bodie implementation tree is orphaned and unregistered; this document is retained as its historical record. Its disposition (delete, repurpose, or keep as a non-campaign scene) is a separate technical decision — it must not be presented as Case 02 content.

## 1. Historical & Survey Baseline
- **Location**: Bodie State Historic Park, Mono County, California. High desert plateau at ~8,375 ft (2,553 m) elevation on the eastern slopes of the Sierra Nevada.
- **Topography & Vegetation**: Undulating arid hills, dry powdery alkaline soil, weathered bedrock outcrops, sparse low-growing sagebrush clumps (*Artemisia tridentata*).
- **Physical Atmospheric Profile**: Arid high-altitude sunlight, sharp directional shadows, minimal atmospheric moisture haze, pale washed azure sky (`#7b9fb8` to `#9eb8ce`), sun-bleached silver-grey wood (`#7d7567`), oxidized orange-brown iron roofing (`#825a3a`).

## 2. Spatial Layout & Circulation Axis
- **Orientation**: Main Street runs North-South.
- **Player Arrival / Vehicle Point**: South entrance road approaching Main Street [0, 0, 32], facing North into town (yaw: Math.PI).
- **Primary Buildings in Blockout**:
  1. **Bodie Schoolhouse (East Slope)**:
     - Position: Elevated eastern rise [X: 18.0, Y: 1.2, Z: -12.0], facing West overlooking Main Street.
     - Architecture: Single-story rectangular timber frame (10m x 7m x 4.5m) with pitched gabled roof, belfry bell tower, covered entry vestibule.
     - Interior: Front-facing blackboard wall, 3 rows of wooden student desks, cast-iron potbelly heating stove in center, teacher's desk with ledger, window wall facing west with view of town.
     - Evidence / Interactions: Surveyor closure recording tape player, schoolbooks on desk, blackboard handwriting fragment.
  2. **Preserved Domestic Residence (Cain House type / Carrel 7-B equivalent)**:
     - Position: West side of Main Street [X: -12.0, Y: 0.0, Z: 5.0].
     - Architecture: Gabled timber residence with front porch, weathered siding, sash windows.
     - Interior: Front parlor / dining room with round table, set plates/cups, empty chairs, kitchen stove.
     - Key Moment: Unserved dinner table, chair track through dust, internal weathering cross-section sample.
  3. **Main Street False-Front Commercial Structures**:
     - Miners Union Hall / Museum facade [X: -14.0, Y: 0.0, Z: -18.0].
     - General Store / Saloon false-front block [X: 14.0, Y: 0.0, Z: 8.0].
     - Creaking wooden trade sign on rusted wrought-iron bracket (signature audio/visual motif).
  4. **Distant Mining Infrastructure (Bodie Bluff / Standard Hill Silhouette)**:
     - High hill backdrop to the Northeast [X: 65.0, Y: 18.0, Z: -90.0].
     - Standard Mill stamp mill silhouette, headframes, mine tailings slope, oxidized corrugated iron roofs.

## 3. Circulation & Movement Constraints
- Main street width: 14 meters of packed dry earth with subtle wagon ruts.
- Walking trails connecting Main Street to the Schoolhouse rise via wooden riser steps.
- Complete collision mesh preventing walking into solid walls or off map boundaries.
- Unified locomotion physics identical to St. Elmo and Greater Archive (1.9484m standing height, 1.2784m crouch height, 2.2 m/s walk speed, biomechanical head bob).

## 4. Lighting & Environment Setup
- **Sun Directional Light**: Positioned high and southwest [-35, 65, 30], warm high-desert daylight (`#fff5e0`, intensity 2.4) casting crisp contact shadows.
- **Sky Dome / Ambient Light**: Pale dry sky blue (`#8bb0cb`, intensity 0.75) with warm dusty ground bounce (`#9c8365`, intensity 0.45).
- **Dust Motifs**: Sunbeams / subtle dust particle drift inside schoolhouse and residence windows.

