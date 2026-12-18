# CANFRANC V10 — VESTIBULE STAIR: SCALED PLAN, SECTION AND POSITION COMPARISON

All dimensions in metres. Coordinates are the authoritative world frame used by
`components/case06/canfrancSpatialPlan.ts`: +x is east (platform side), −x is
west (forecourt side), z runs along the building with the centre portal at
z = 0, y is up with the hall floor at 0.

## 1. Location relative to the vestibule

```
                         NORTH END WALL  z = -15.6
   +-------------------------------------------------------------+
   |  aisle 1.4  |            WELL  z -14.2..-10.8               |
   |             |                                               |
   |   north     |   +-----------------------------------+       |  <- north portal
   |   portal    |   |                                   |       |     opening
   |   z -9.65   |   |          open well 7.2 x 3.4      |       |     z -9.65
   |   ..-6.35   |   |       (flight fills the well)     |       |     ..-6.35
   |             |   +-----------------------------------+       |
   |             |                                               |
   |  aisle 1.85 |                                               |  <- south aisle
   +-------------------------------------------------------------+
      x -5.45                                                   x +5.45
             WEST AISLE                            EAST AISLE
```

- Well clear plan: **x −3.60 … +3.60** (7.20 m) by **z −14.20 … −10.80** (3.40 m).
- North aisle between well and end wall: 1.40 m walkable.
- Aisles east and west of the well: **1.85 m** each (x −5.45…−3.60 and +3.60…+5.45).
- The north portal void (z −9.65…−6.35) is clear of the well by 1.15 m, so the
  entrance axis is never obstructed.
- Balustrade runs on the north, south and west edges only; the **east edge is
  open** and is where the descent begins.

## 2. Longitudinal section on the stair axis (z = −12.50)

```
 y
 0.00  hall floor  +-------------------+                              (x -3.64..3.64 floor hole)
                    |                   |\
                    |                   | \  riser 0.175, going 0.267
                    |                   |  \________________________
                    |                   |                          \
                    |                   |                           \
                    |                   |                            \
                    |                   |                             \
 -1.05  ------------|-------------------|------------------------------\---- underpass ceiling
                    |                   |                               \   (open over the well)
                    |                   |                                \
                    |                   |                                 \
                    |                   |                                  \
                    |                   |                                   \
 -4.20  ============+===================+====================================+========= underpass floor
      x=-5.45     x=-3.60           x=-2.80                              x=+3.60
                     landing 0.80 m     <------ 24 risers, 7.0 m going ------>

  Columns: west aisle | landing | flight (ascending east) | top nosing
```

Vertical relationships:

| Element | Elevation |
| --- | --- |
| Hall floor | 0.000 |
| Top nosing | 0.000 |
| First tread | −0.175 |
| Landing / underpass floor | −4.200 |
| Underpass ceiling | −1.050 |
| Headroom over the flight at mid-run | ≥ 3.4 m to the open hall |
| Headroom over the bottom landing | 3.15 m |

The well is open to the hall over its full plan, so the flight is lit from
above; the brick tunnel ceiling resumes at x = −3.8, west of the landing.

## 3. Stair geometry

| Quantity | Value | Check |
| --- | --- | --- |
| Total fall | 4.200 m | 24 × 0.175 |
| Riser | 0.175 m | within the 0.16–0.18 public range |
| Going | 0.2667 m | 7.0 m / 24 |
| Blondel check | 2R + G = 0.617 m | 0.60–0.64 accepted range |
| Flight width | 3.40 m clear | matches the well depth |
| Pitch | 33.3° | comfortable for a public stair |
| Landing | 0.80 × 3.40 m | at least half a going + clearance |

## 4. Underpass alignment

```
 plan, y = -4.20

        x=-27.5        x=-22.5                    x=+3.6   x=+9.6  x=+12.8
  ---------+--------------+--------------------------+--------+--------+---------
  west     |  Antigua     |      main north underpass | stair  | east   | platform
  portal   |  Puerta      |   z -14.4 ......... -10.6 | head   | stair  | head
           |  stair 18R   |      (3.8 m wide)         |        |  16R   |
  ---------+--------------+--------------------------+--------+--------+---------
                                                    landing at x -3.6..-2.8
```

- The stair lands **inside** the underpass (landing x −3.60…−2.80), so the
  route continues west without a turn or a second flight.
- Walking east from the landing climbs straight into the hall through the well.
- The west stair rises 18 risers over 5.0 m to the Antigua Puerta at grade.
- The east stair rises 16 risers to the platform at +0.30.
- The south (freight-side) underpass at z −68 is a separate structure and is
  not connected to this route.

## 5. Old versus new position

| Item | V9 (before) | V10 (now) | Reason |
| --- | --- | --- | --- |
| Flight axis | north → south | east → west | 4.75 m bay cannot hold a 7.0 m run for 4.2 m fall |
| Well position | centred in hall at z ≈ 0 | z −14.2…−10.8 (north end) | photographs + north portal constraint |
| Well size | not explicitly modelled | 7.2 × 3.4 m | balustrade runs in S8 |
| Underpass axis | z −8 | z −12.5 | land the flight in the passage |
| Ticket suites | flanking the well | z 3.4 and z 12.2 | clear the aisles and the well |
| Descent entry | none (inaccessible) | open east edge at x = +3.6 | player enters from the platform-side aisle |
| Well in render | capped by soil plane and foundation slab | open to the hall | found in-engine, not in source |

## 6. Acceptance test

| Requirement | Result | Evidence |
| --- | --- | --- |
| Approach the opening in the vestibule | pass | `main underpass: the monumental vestibule stair reaches the tunnel and the western portal` |
| Walk the surrounding balustrade | pass | balustrade colliders on three edges; east edge open |
| Enter the stair naturally | pass | descent path starts at x 4.7 → 3.55 |
| Descend every step without jitter | pass | stair profile test samples every riser |
| Reach the lower landing | pass | path reaches x −3.2 at y −4.2 |
| Continue into the passage | pass | path continues to x −22.6, then the west stair |
| Reach the documented surface connection | pass | west stair to x −27.35 at y 0.0 |
| Reverse without obstruction | pass | ascent leg in the same test |
| No barriers across treads | pass | collision dresses only the three closed edges |
| Headroom ≥ 2.1 m | pass | `headroom: reconstructed interiors keep at least 2.1 m above finished floor` |

Full results: `node --test scripts/performance/canfranc-circulation.test.mjs`
— 14/14 pass; `node scripts/validate-canfranc-v7.cjs` — exit 0.

Rendered comparison: `docs/environments/case06/canfranc-13-monumental-underpass-staircase.png`
(hall, looking into the well), `canfranc-13b-vestibule-stair-descent.png`
(standing at the top nosing), `canfranc-24-vestibule-stair-from-underpass.png`
(from the passage floor looking up).
