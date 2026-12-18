# CASE 06: CANFRANC INTERNATIONAL RAILWAY STATION — 3D ARCHITECTURAL & SPATIAL PLAN
**Scene ID:** `case-06-arrival`  
**Coordinate Space:** Three.js World Coordinates (+X: East/Platforms/Tracks, -X: West/Forecourt/Road, +Y: Up, +Z: South Pavilion, -Z: North Pavilion)  
**Building Axis:** The 241-meter-long main building lies along the **Z axis** from **Z = -120.5 m** to **Z = +120.5 m**.  
**Standard Units:** 1 unit = 1.0 Real-World Meter

---

## 1. SPATIAL TOPOLOGY & ELEVATION PROFILE

```
                                  NORTH (-Z: -120.5 m)
                               [North Terminal Pavilion]
                                           |
                               [North Connecting Wing]
                                           |
WEST (-X: -30 m) ----------------- [Central Pavilion] ----------------- EAST (+X: +30 m)
[Forecourt Road & Arrival]           (Z: -16m to +16m)                  [Passenger Platform]
[Victorian Return Lamp]          [Great Ticket Vestibule]               [Iron Canopy & Tracks]
(-18.0, 0.0, 10.0)                 (0.0, 0.0, 0.0)                      (7.5, 0.3, 0.0)
                                           |
                               [South Connecting Wing]
                                           |
                               [South Terminal Pavilion]
                                  SOUTH (+Z: +120.5 m)
```

### 1.1 Vertical Elevations
- **Valley Floor & Forecourt:** Y = 0.00 m
- **Station Interior Finished Floor:** Y = 0.00 m
- **Central Vestibule Vault Apex:** Y = +9.20 m
- **Central Dome / Clock Apex:** Y = +19.50 m
- **Wing Cornice Line:** Y = +11.80 m
- **Wing Roof Ridge:** Y = +15.20 m
- **Passenger Platform Surface:** Y = +0.30 m (+0.30 m curb above track ballast)
- **Platform Iron Canopy Glazing:** Y = +5.20 m
- **Track Ballast Bed:** Y = -0.35 m (rails top at -0.15 m)
- **Surrounding Pyrenean Peaks:** Y = +35.0 m to +85.0 m (flanking the valley at X = ±65 m to ±140 m)

---

## 2. STRUCTURAL BREAKDOWN & MODULE SPECIFICATIONS

### 2.1 The 241-Meter Passenger Building (`CanfrancStationArchitecture.tsx`)
1. **Central Pavilion (*Pabellón Central*):**
   - Span: Z = -16.0 m to +16.0 m (32.0 m wide), X = -6.25 m to +6.25 m (12.5 m deep).
   - Ground level: Grand three-portal triumphal arched entryway on west facade with monumental stone steps.
   - Second level: Tall arched clerestory lunette windows.
   - Upper level: Curved French Beaux-Arts mansard dome with zinc ridge cresting and monumental four-faced station clock housing.
2. **Symmetrical Intermediate Wings:**
   - North Wing: Z = -16.0 m to -95.5 m (79.5 m long).
   - South Wing: Z = +16.0 m to +95.5 m (79.5 m long).
   - Façade bay modularity: Rhythmic 4.5 m bays featuring ground-floor French arched doors, upper floor paired casement windows with stone architraves, classical fluted pilasters, dentiled cornice, and slate mansard roof with zinc dormers (*buhardillas*).
3. **End Terminal Pavilions:**
   - North Pavilion: Z = -95.5 m to -120.5 m (25.0 m long).
   - South Pavilion: Z = +95.5 m to +120.5 m (25.0 m long).
   - Taller independent mansard caps (+14.5 m), French masonry chimneys, and decorative pediments.

### 2.2 Interior Architecture (`CanfrancStationInterior.tsx`)
1. **The Great Ticket Hall (*Gran Vestíbulo*):**
   - Z: -14.5 m to +14.5 m, X: -5.5 m to +5.5 m, Y: 0.0 m to +9.0 m.
   - Coffered plaster barrel vault ceiling with classical ribs.
   - Hand-crafted dark-oak ticket counter suites with authentic brass wickets and ticket slots.
   - Station wall clocks on north and south tympanums.
   - French and Spanish customs division gates.
2. **Archival Records Room:**
   - Located off the central hall in the adjacent wing at Z: -18.0 m to -26.0 m, X: -5.5 m to +5.5 m.
   - Floor-to-ceiling wooden and iron ledger shelving stocked with archival document boxes, railway manifests, and bound registers.
   - Heavy oak examiner's desk with brass gooseneck lamp and the primary **1943 Freight Manifest**.

### 2.3 Railway Platforms & Tracks (`CanfrancRailInfrastructure.tsx`)
1. **Monumental Iron Canopy (*Marquesina de Andén*):**
   - Continuous 240-meter covered platform at X = +6.25 m to +13.5 m.
   - Rhythmic fluted cast-iron columns spaced every 6 meters along Z.
   - Riveted steel lattice trusses supporting corrugated zinc and wire-glass canopy roof.
2. **Track Infrastructure:**
   - Dual track pairs:
     - Platform Track 1 (Spanish Broad Gauge: 1,668 mm) at X = +15.0 m.
     - International Siding Track 2 & 3 at X = +18.5 m and +22.0 m.
     - French Standard Gauge Tracks (1,435 mm) on western siding loops.
   - Wooden sleepers (cross-ties), steel rails, crushed granite stone ballast, cast-iron buffer stops (*topes de vía*), switchstands, and semaphore signal masts.

### 2.4 Pyrenean Alpine Terrain (`CanfrancTerrain.tsx`)
1. **Valley of Los Arañones:**
   - Valley floor: 400 m long × 120 m wide alpine plateau along Z axis.
   - Flanking mountain slopes: Steep Pyrenean ridges rising on east (+X: +60 m to +160 m) and west (-X: -50 m to -150 m) up to +80 m height.
   - Rocky limestone crags and dense subalpine Scots pine (*Pinus sylvestris*) and silver fir forests.
   - West forecourt arrival roadway, gravel paths, and perimeter retaining walls.

---

## 3. INVESTIGATION ANCHORS SPECIFICATION (`CanfrancInvestigationAnchors.tsx`)

| Anchor ID | Transform (X, Y, Z) | Narrative Purpose & Evidence Connection |
|---|---|---|
| `anchor-arrival-lamp` | `[-18.0, 0.0, 10.0]` | The Recurring Victorian Street Lamp (Return to the Greater Archive) |
| `anchor-station-entrance` | `[-6.8, 0.0, 0.0]` | Grand West Facade Portal & Entrance Steps |
| `anchor-ticket-hall` | `[0.0, 0.0, 0.0]` | Central Ticket Hall (Gran Vestíbulo) exploration |
| `anchor-manifest-desk` | `[-2.0, 0.8, -20.5]` | Primary Document Desk: 1943 Freight Manifest (`2047` timestamp) |
| `anchor-archive-filing` | `[3.5, 0.5, -22.0]` | Archival shelving: Missing railway movement register |
| `anchor-platform-main` | `[9.5, 0.3, 0.0]` | Main East Platform under the historic iron canopy |
| `anchor-platform-plaque` | `[6.8, 2.2, 8.5]` | Enamelled cast-iron station plaque: "CANFRANC - ADUANA INTERNACIONAL" |
| `anchor-station-clock` | `[0.0, 5.8, -14.2]` | Central Hall Monumental Wall Clock |
| `anchor-siding-movement` | `[18.5, -0.15, -15.0]` | International Siding Track 3 (The physical site of the 1943 movement) |
| `anchor-customs-checkpoint` | `[-4.0, 0.0, 14.5]` | Historical Spanish / French Customs Partition Barrier |
| `anchor-photo-comparison` | `[-22.0, 0.0, -12.0]` | Western forecourt viewpoint: Historical 1943 photograph comparison |
| `anchor-signal-box` | `[14.0, 0.3, 85.0]` | South Platform Track Switch & Mechanical Semaphore Signal |
| `anchor-freight-scale` | `[10.2, 0.3, -42.0]` | Heavy cast-iron railway luggage/cargo platform scale |
| `anchor-passenger-records`| `[1.5, 0.8, -19.0]` | Ledger: 1943 passenger transit documentation |
| `anchor-valley-vista` | `[-25.0, 0.0, 0.0]` | Elevated viewpoint: Pyrenean alpine valley of Los Arañones |

---

## 4. MATERIAL & PERFORMANCE STRATEGY

- **Instancing:** The 241-meter facade relies on instanced/batched modular bays (4.5 m window/pilaster modules), instanced cast-iron canopy columns, and instanced railway ties.
- **PBR Material Library:**
  - Weathered Beaux-Arts limestone/concrete: `mat-canfranc-limestone` (albedo: `#c2b8a3`, roughness: 0.88).
  - Slate mansard tiles: `mat-canfranc-slate` (albedo: `#3d444b`, roughness: 0.72, metalness: 0.15).
  - Oxidized green zinc and painted iron: `mat-canfranc-iron` (albedo: `#4a5e55`, roughness: 0.65, metalness: 0.55).
  - Aged timber ticket booths: `mat-canfranc-oak` (albedo: `#3e2d1d`, roughness: 0.78, metalness: 0.05).
  - Pyrenean granite ballast: `mat-canfranc-ballast` (albedo: `#585550`, roughness: 0.95).
- **Lighting & Post-Processing:**
  - Directional morning alpine sun + skylight fill + warm interior ticket-hall accents.
  - Shared post-processing preset `"canfranc"` with rich contrast, cool shadows, crisp highlights, and N8AO ambient occlusion.
