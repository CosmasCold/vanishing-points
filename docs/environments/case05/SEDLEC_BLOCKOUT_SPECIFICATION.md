# CASE 05: SEDLEC OSSUARY — 3D BLOCKOUT & GEOMETRY SPECIFICATION
> **Legacy blockout specification.** This document describes the previous
> estimated implementation and is not an as-built plan. Consult
> [the evidence register](./evidence-register.md) before using any dimension.

**Scene ID:** `case-05-arrival`  
**Coordinate Space:** Three.js World Coordinates (+X: East/Altar, -X: West/Entrance, +Y: Up, +Z: South, -Z: North)  
**Standard Units:** 1 unit = 1.0 Real-World Meter

---

## 1. COORDINATE SYSTEM & SPATIAL HIERARCHY

```
                     NORTH (-Z)
                         |
  [NW Pyramid]     [Schwarzenberg]    [NE Pyramid]
 (-5.2, -3.65, -3.5)  (-2.0, -3.65, -4.8) (5.2, -3.65, -3.5)
                         |
WEST (-X) ------------- (0,0) ------------- EAST (+X)
[Entrance Vestibule] [Chandelier]       [Altar Sanctuary]
(-9.0, 0.0, 0.0)    (0.0, -1.5, 0.0)    (7.5, -3.65, 0.0)
                         |
  [SW Pyramid]     [Entrance Plaque]  [SE Pyramid]
 (-5.2, -3.65, 3.5)  (-6.5, -3.65, 3.8)  (5.2, -3.65, 3.5)
                         |
                     SOUTH (+Z)
```

- **Exterior Ground Level:** Y = 0.00 m
- **Upper Chapel Floor:** Y = +1.20 m
- **Western Vestibule Entrance:** X = -9.20 m, Y = 0.00 m, Z = 0.00 m
- **Staircase Descent:** Run from X = -8.50 m down to X = -2.50 m, dropping from Y = 0.00 m to Y = -3.65 m
- **Lower Chapel Crypt Floor:** Y = -3.65 m
- **Lower Chapel Vault Springline:** Y = -1.00 m (+2.65 m above crypt floor)
- **Lower Chapel Vault Keystone:** Y = +1.20 m (+4.85 m above crypt floor)
- **Upper Chapel Vault Keystone:** Y = +8.50 m
- **Twin West Spire Tips:** Y = +25.50 m

---

## 2. STRUCTURAL BREAKDOWN

### 2.1 Exterior & Cemetery (`SedlecExterior.tsx`)
1. **Church Nave Envelope:** 22.0 m (L) × 12.8 m (W) × 16.5 m (H) Gothic masonry shell.
2. **West Facade & Twin Towers:**
   - Twin octagonal Baroque-Gothic spires at X = -9.5 m, Z = ±3.8 m, height: 25.5 m.
   - Stepped gable with central ogee window and crowned stone crucifix.
   - Ground-level Gothic portal arch with recessed wooden doors.
3. **Cemetery Grounds:**
   - 60 m × 50 m walled cemetery perimeter with stone retaining walls.
   - Gravel pathways flanked by 19th-century cast-iron and sandstone grave steles.
   - Mature linden and yew trees (*Tilia cordata*, *Taxus baccata*).

### 2.2 Upper Chapel (`SedlecUpperChapel.tsx`)
- Accessed via twin stair turrets or liturgical portal.
- Light, airy Gothic hall church with tall lancet windows, plaster walls, and cross-rib vaulting.
- Balcony overlook gazing down into the lower crypt stairwell well.

### 2.3 Lower Crypt Architecture (`SedlecLowerChapel.tsx`)
1. **Four Clustered Compound Piers:**
   - Positions: (X: -2.4m, Z: -2.4m), (X: 2.4m, Z: -2.4m), (X: -2.4m, Z: 2.4m), (X: 2.4m, Z: 2.4m).
   - Compound profile with sandstone shaft rings, molded bases, and decorated capitals.
2. **Pointed Arches & Rib Vaults:**
   - Transverse pointed arches spanning 4.8 m between pillars and perimeter walls.
   - Quadripartite groin vaults with molded limestone ribs and circular carved keystones.
3. **Altar Sanctuary:**
   - Polygonal apsidal bay at X = +5.0 m to +8.5 m.
   - Elevated stone predella (+0.30 m) with historic Baroque altar retable and bone crucifixes.

### 2.4 Bone Arrangements (`SedlecBoneArrangements.tsx`)
1. **Central Chandelier (Hero):**
   - Position: X = 0.0 m, Y = -1.0 m to -3.65 m, Z = 0.0 m.
   - 7-arm radial Gothic wrought-iron and bone framework with skull sconces, suspended pelvic rings, and bone garlands.
2. **Four Monumental Corner Pyramids:**
   - Bell-shaped timber cores clad in interlocked rows of skull-and-femur masonry.
   - NW: (-5.2, -3.65, -3.2)
   - NE: (5.2, -3.65, -3.2)
   - SW: (-5.2, -3.65, 3.2)
   - SE: (5.2, -3.65, 3.2)
3. **Schwarzenberg Coat of Arms:**
   - Wall-mounted relief at X = -1.8 m, Y = -2.2 m, Z = -5.4 m.
   - Quartered heraldic shield with skull coronet and raven motif.
4. **Altar Candelabras / Chalices:**
   - Two 3.2m freestanding bone monstrances flanking altar entrance at X = 4.2 m, Z = ±1.8 m.

---

## 3. INVESTIGATION ANCHORS SPECIFICATION (`SedlecInvestigationAnchors.tsx`)

| Anchor ID | Transform (Position, Rotation) | Narrative Purpose |
|---|---|---|
| `anchor-chandelier-inspect` | `[0.0, -2.4, 1.2]` | Central Chandelier close visual inspection |
| `anchor-chandelier-log` | `[-0.8, -2.8, 0.8]` | Document comparison: Chandelier Assembly Logs |
| `anchor-geophone-primary` | `[0.0, -3.65, 0.0]` | Primary 110 Hz acoustic floor transducer |
| `anchor-geophone-pyramid-nw` | `[-4.5, -3.65, -2.5]` | Pyramid baseline vibration measurement |
| `anchor-geophone-control-stone` | `[4.8, -3.65, -4.8]` | Control measurement on bare limestone pier |
| `anchor-uv-chandelier-spindle` | `[0.0, -1.8, 0.4]` | UV fluorescence: Calcite residue mark |
| `anchor-uv-schwarzenberg-shield` | `[-1.8, -2.2, -5.2]` | UV inspection: Rint heraldic inscription |
| `anchor-uv-pyramid-sw` | `[-4.2, -2.8, 2.5]` | UV inspection: Bone tier stacking glyph |
| `anchor-exterior-portal` | `[-9.2, 0.0, 0.0]` | Entrance portal & travel return prompt |

---

## 4. PERFORMANCE & RENDERING BUDGET

- **Target Frame Rate:** 60 FPS on RTX 4050 / Intel i7.
- **Draw Call Limit:** Under 140 draw calls total.
- **Instanced Bone Meshes:** Skulls, femurs, and vertebrae rendered using instanced matrices (`InstancedMesh`) with unified PBR bone materials.
- **Static Lighting:** 1 key directional daylight source + 1 interior shadow-casting point light at chandelier + precomputed ambient occlusion / spherical harmonics.
- **Shader Warmup:** Zero-stall precompilation of standard PBR materials and flashlight variants.
