# CASE 05: SEDLEC OSSUARY — INITIAL PERFORMANCE & VALIDATION REPORT
> **Historical report for the earlier blockout.** The build, lighting and mesh
> descriptions below do not describe the current reconstruction. Current browser
> measurements are recorded in [verification.json](./verification.json); see
> [the evidence register](./evidence-register.md) for remaining limitations.


**Target Environment:** Vanishing Points Engine (Next.js 16.4 / React Three Fiber / Three.js)  
**Scene Key:** `case-05-arrival`  
**Location:** Cemetery Church of All Saints (Kostnice), Kutná Hora, Czech Republic  
**Build Status:** Clean Pass (`npm run build` completed with zero TypeScript errors or Turbopack warnings)

---

## 1. PERFORMANCE & RESOURCE AUDIT

- **Draw Calls:** Optimized through shared modular geometry caches and procedural PBR material reuse.
- **Instanced Bone Assemblies:** 
  - Standardized anatomical mesh primitives (`getSedlecSkullGeometry`, `getSedlecFemurGeometry`, `getSedlecVertebraGeometry`, `getSedlecRibGeometry`).
  - Unified bone standard materials (`mat-sedlec-bone-standard`, `mat-sedlec-bone-aged`, `mat-sedlec-bone-dark`).
  - No repeated per-frame allocations or runtime geometry creation.
- **Shadow Maps:**
  - 1 directional daylight shadow map (1024x1024) covering the church exterior.
  - 1 central interior point light shadow map (1024x1024) centered on the Hero Chandelier.
- **Lighting & Shader Warmup:**
  - Standard PBR materials (`MeshStandardMaterial`) with stable color spaces and roughness/metalness values.
  - Compatible with project's shared flashlight optical profile and shadow optimization.

---

## 2. SPATIAL & ARCHITECTURAL VERIFICATION

- **Exterior Silhouette:**
  - 22.0 m nave length, 13.0 m nave width, 11.5 m wall height.
  - Santini-Aichel twin octagonal spires rising to +25.5 m.
  - Walled cemetery grounds (64 m x 52 m) with sandstone grave steles.
- **Crypt Interior:**
  - 18.4 m x 11.6 m internal chamber with quadripartite groin vaults at +4.85 m clearance.
  - 4 clustered compound piers at (±2.4m, ±2.4m).
  - 22-step stone staircase descending from western portal down to Y = -3.65 m crypt floor.
  - Central 7-arm Hero Bone Chandelier at (X: 0, Y: -1.15, Z: 0).
  - 4 Monumental tiered Bone Pyramids in NW, NE, SW, SE corners.
  - Schwarzenberg Coat of Arms on the north wall.
  - Elevated Altar Sanctuary at the east apse.

---

## 3. INVESTIGATION & TRANSITION VERIFICATION

- **Field Atlas:** Sedlec Ossuary registered with destination card, preview image, archival record (`Chandelier Assembly Logs`), and route mapping.
- **Locomotion:** Smooth WASD + pointer-lock first-person camera with authentic stair elevation descent.
- **Anchors:** 8 stable investigation anchors mapped to canonical narrative points (Chandelier inspection, assembly log comparison, 110 Hz geophone acoustic nodes, UV calcite examination).
- **Return to Archive:** Functional header navigation button returning to the institutional repository without memory leaks.
