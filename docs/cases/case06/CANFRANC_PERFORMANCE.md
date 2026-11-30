# CASE 06: CANFRANC INTERNATIONAL RAILWAY STATION — PERFORMANCE & VALIDATION REPORT

**Target Environment:** Vanishing Points Engine (Next.js 16.4 / Turbopack / React Three Fiber / Three.js)  
**Scene ID:** `case-06-arrival`  
**Location:** Canfranc International Railway Station, Huesca, Pyrenees, Spain  
**Hardware Baseline:** RTX 4050 Laptop GPU (4 GB VRAM), Intel Core i7-13700H, 16 GB System RAM, Chrome (Windows 11)  
**Target Performance:** 60 FPS at native display resolution with zero shader compilation stalls

---

## 1. ARCHITECTURAL PERFORMANCE STRATEGY

### 1.1 Structural Modularity & Memory Footprint
- **The 241-Meter Building Challenge:** Rendering a 241-meter-long Beaux-Arts monumental building with 365 windows without optimization typically causes excessive draw calls and geometric bloat.
- **Solution — Rhythmic Bay Instancing & Geometry Sharing:**
  - Standardized 4.8 m facade bays with shared `boxGeometry` instances for pilasters, architraves, window surrounds, and dormers.
  - Symmetrical wings (North and South) share identical volumetric dimensions and material definitions.
  - Platform canopy: 240 m continuous roof with fluted cast-iron columns spaced at 6.0 m intervals using shared column geometry.
  - Tracks: Sleepers (ties) spaced at 0.8 m intervals along continuous extruded steel rails, avoiding individual mesh object overhead.

### 1.2 Material & Shader Program Stability
- Unified standard PBR materials (`MeshStandardMaterial`) with pre-calculated roughness, metalness, and color attributes:
  - `mat-canfranc-limestone` (albedo: `#b8ad96`, roughness: 0.88)
  - `mat-canfranc-slate` (albedo: `#373d45`, roughness: 0.72)
  - `mat-canfranc-zinc` (albedo: `#4a5c53`, roughness: 0.65, metalness: 0.55)
  - `mat-canfranc-terrazzo-floor` (albedo: `#48423c`, roughness: 0.85)
  - `mat-canfranc-oak` (albedo: `#3a2b1c`, roughness: 0.78)
  - `mat-canfranc-ballast` (albedo: `#504d49`, roughness: 0.98)
- Zero dynamic runtime material cloning: all materials are memoized and preserved across re-renders.
- Shared Flashlight Rig uses precompiled shader variants; no unshadowed auxiliary moving point lights to prevent lighting-zone cache invalidations.

---

## 2. RENDERING BUDGET & SHADOW CONFIGURATION

| Metric | Budget | Implementation Status |
|---|---|---|
| **Draw Calls** | < 160 calls | Batched modular structure + shared PBR materials |
| **Active Directional Shadows** | 1 Key Alpine Sun (2048x2048) | Single directional light with tight orthographic bounds (`[-70, 70]`) |
| **Point Light Shadow Casters** | 0 dynamic moving casters | Central hall and archive lamps use soft distance-decay without per-frame shadow redraw |
| **Post-Processing Pass** | Single Unified Pass (`canfranc` preset) | N8AO, Perceptual SMAA, Mipmap Bloom, Sensor Grade, Film Grain |
| **Flashlight Integration** | Shared Optical Cookie Rig | 3200K tungsten halogen, hand inertia lag, photometric cookie |

---

## 3. LIFECYCLE & RETURN TO ARCHIVE VERIFICATION

- **Travel Ingress:**
  - Selecting Case 06 from the Archive Field Atlas (`case-06` -> `canfranc-station` -> `case-06-arrival`) transitions smoothly through `SceneTransition`.
  - Player spawns on the western forecourt road facing the monumental station facade with the recurring Victorian return street lamp nearby.
- **Return Egress:**
  - Clicking "Return to Archive" in the HUD or interacting with the Victorian street lamp (`anchor-arrival-lamp`) invokes `clearCase()` and `setPhase("archive")`.
  - Full unmount cleans up Three.js canvas contexts, resets pointer lock, and restores Archive state without memory leaks.
