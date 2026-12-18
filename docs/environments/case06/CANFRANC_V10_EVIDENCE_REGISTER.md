# CANFRANC V10 — HISTORICAL EVIDENCE & CONFIDENCE REGISTER

Every dimension used by the reconstruction is recorded here with its source, the
confidence class it can honestly claim, and the world-space coordinates it
occupies. Nothing measured is labelled surveyed unless a drawing actually gives
the number.

## Confidence classes

| Class | Meaning |
| --- | --- |
| **M** | Measured — dimension taken from a scaled drawing or a published figure. |
| **D** | Documented — stated in text (inventory, restoration pliego, guide, thesis). |
| **P** | Photographically inferred — read from archival photographs, perspective-corrected. |
| **I** | Interpretive — reasoned from constraints (geometry, structure, headroom) where no direct evidence survives. |

The source list is the one supplied with the brief; each row names the source
it actually relies on.

## Sources

| Ref | Source |
| --- | --- |
| S1 | *Buildings* 16(22):4515 — original 1924 plans and structural drawings (Fig. 1c ground plan, Fig. 4 façade, Fig. 5 concrete frame, Fig. 6 canopy, Fig. 7 roof, Fig. 8 cross-section). https://www.mdpi.com/2075-5309/16/22/4515 |
| S2 | Aragón heritage inventory, SIPCA 1-INM-HUE-001-078-009. https://www.sipca.es/censo/1-INM-HUE-001-078-009/.html |
| S3 | Docutren railway photographic archive, Canfranc. https://archivo.docutren.com/index.php/canfranc-estacion |
| S4 | Ayuntamiento de Canfranc, *Antigua puerta de la estación*. https://www.canfranc.es/descargas/jardin/Antigua%20puerta%20de%20la%20estacion.pdf |
| S5 | Canfranc official guided-visit guide. https://www.canfranc.es/descargas/visitasguiadas.pdf |
| S6 | Universidad de Zaragoza doctoral thesis, 2022. https://zaguan.unizar.es/record/118679/files/TESIS-2022-200.pdf |
| S7 | *Tectónica* — Ingennus restoration of the station. https://tectonica.archi/articles/rehabilitacion-de-la-estacion-internacional-de-canfranc-por-inggenus/ |
| S8 | Pre-restoration vestibule photographs: lamochilademama.com, turismodeobservacion.com, placo.es case study. |
| S9 | 2017 Aragón *Pliego de Prescripciones Técnicas* for the restoration (marble balustrade, baluster replacement, slippery steps). |

Local copies of the photographs actually used for the stair are kept in
`docs/environments/case06/reference/`: `ref-1990-hall.jpg`, `ref-2005-hall.jpg`,
`ref-2013-vestibule-a.jpg`, `ref-2013-vestibule-b.jpg`, `crop-well-1990.jpg`,
`crop-well-2013.jpg`.

## Register — building and setting

| Feature | Value used | Class | Source | World coordinates | Notes / discrepancy corrected |
| --- | --- | --- | --- | --- | --- |
| Overall length | 241.0 m | M | S1, S2 | z −120.5 … +120.5 | Preserved from earlier passes; re-validated against the 241 m figure. |
| Overall depth | 12.5 m | M | S1 | x −6.25 … +6.25 | 0.8 m masonry each side of a 10.9 m clear hall. |
| Vestibule clear width | 10.9 m | M | S1 Fig. 1c | x −5.45 … +5.45 | Interior face; previously used loosely as ±5.65. |
| Vestibule length | 31.2 m | M | S1 Fig. 1c | z −15.6 … +15.6 | Central pavilion, three portal bays per façade. |
| Portal centres | z −8 / 0 / +8 | P | S1 Fig. 4, S8 | 3.3 m clear openings | North portal void spans z −9.65 … −6.35. |
| Ground floor level | 0.00 | D | S1, S5 | y = 0 | |
| Platform level | +0.30 | D | S1 Fig. 6 | y = 0.30 | |
| Track level | −0.15 | D | S1 Fig. 6/8 | y = −0.15 | |
| First floor level | +6.00 | M | S1 Fig. 8 | y = 6.00 | Clear height 5.34 m to the attic slab. |
| Attic floor level | +11.50 | M | S1 Fig. 7/8 | y = 11.50 | Clear height 5.86 m below, mansard above. |
| Underpass floor | −4.20 | D | S4, S5 | y = −4.20 | The documented hall-to-passage fall. |
| Façade divisions | 7 structural masses, 5 visible compositions | M | S1 Fig. 4 vs. S2 | — | Reconciles the two counts: central pavilion, 2 galleries, 2 intermediate pavilions, 2 terminals. |
| Windows | 365 | D | S2, S5 | — | Not individually re-counted; bays follow the 5.1 m rhythm. |
| Doors | 75 per side | D | S2, S5 | — | Same caveat. |

## Register — monumental vestibule stair (the V10 priority)

| Feature | Value used | Class | Source | World coordinates | Notes |
| --- | --- | --- | --- | --- | --- |
| Existence of a stair from vestibule to underpass | Yes | D | S4, S5, S8 | — | The passenger route to the platforms and to the Antigua Puerta. |
| Marble balustrade | Yes | D | S9 | perimeter, three sides | Pliego requires restoring the marble balustrade and replacing the balusters that had been substituted in wood. |
| Pale stone/marble treads, worn nosings | Yes | P | S8 (1990, 2013) | see flight | Steps described as slippery polished marble in S9. |
| White glazed tile lining, dark plinth | Yes | P | S8 | well walls | Tile courses and a dark skirting are visible in both pre-restoration interiors. |
| Enamelled "SALIDA" plate at the foot | Yes | P | S8 (1990) | x −1.9, y −3.3, z −14.18 | Size (1.02 × 0.30 m) is interpretive. |
| Well width (across hall) | 7.2 m | I | S8 + S1 | x −3.6 … +3.6 | Set by the balustrade runs visible in S8 and the 1.85 m aisles left at each side. |
| Well depth (along hall) | 3.4 m | I | S8 + S1 | z −14.2 … −10.8 | Fits between the north portal reveal and the north end wall. |
| Fall | 4.2 m | D | S4, S5 | y 0 → −4.2 | Matches the underpass level. |
| Flight direction | East → west, straight | I | derived | top x +3.6, bottom x −2.8 | See derivation below. |
| Risers | 24 | I | S8 | 23 treads + landing | Riser 0.175 m, going 0.267 m (2 × 0.175 + 0.267 = 0.617 m, close to the Blondel optimum). |
| Bottom landing | 0.8 m × 3.4 m | I | derived | x −3.6 … −2.8 | Meets the underpass floor and the tunnel mouth. |
| Balustrade height | 1.02 m to rail top | P | S8 | perimeter | Plinth 0.20 m, balusters 0.82 m, moulded rail. |
| Square piers | 7 | P | S8 | corners, mid-run, west centre | Base and cap mouldings modelled. |
| Bulkhead lamps | 2 per long wall | P | S8 | z walls, y −1.6 | Warm, low output, one point light at the foot. |

### Why the flight runs across the hall

The centre portal opening occupies z −9.65 … −6.35; the north end wall is at
z −15.6. A north–south flight in that bay would have only 4.75 m of run for a
4.2 m fall, i.e. a pitch steeper than 1:1.1 — not a public stair, and not what
the 1990/2013 photographs show. The photographs show a broad well with the
balustrade returning on three sides and the flight turning out of the hall
side, which is consistent with an east–west flight across the 10.9 m hall:
7.0 m of going plus a 0.8 m landing fits the 7.8 m between the platform-side
aisle and the west aisle exactly. This is therefore class **I**, but it is
constrained on every side by measured geometry.

## Register — underpasses and surface connections

| Feature | Value used | Class | Source | World coordinates | Notes |
| --- | --- | --- | --- | --- | --- |
| Number of pedestrian underpasses | 2 | D | S4, S5 | — | One at the vestibule, one under the south canopy. Drainage culverts are **not** passenger routes. |
| North (vestibule) underpass axis | z −12.5 | I | S4 + stair | z −14.4 … −10.6 | Re-registered in V10 so the flight lands inside it. |
| North underpass extent | x −27.5 … +12.8 | I | S4, S5 | 40.3 m | Connects the west forecourt portal to the platform stair. |
| Underpass width | 3.8 m | I | S8 | 3.8 m clear | Matches the well depth plus wall thickness. |
| Underpass ceiling | −1.05 | I | headroom | y −1.05 | 3.15 m clear above the passage floor. |
| West surface stair ("Antigua Puerta") | 18 risers, 5.0 m run | I | S4 | x −27.5 … −22.5, width 3.6 | Historic western entrance connection. |
| East platform stair | 16 risers | I | S1 Fig. 6 | x 9.6 … 12.8, z −10.7 … −5.6 | Rises to platform +0.30. |
| South (freight-side) underpass | x 5.45 … 26.5, z −69.8 … −66.2 | I | S1, S2 | floor −4.2 | Separate structure serving the baggage hall and freight apron; not merged with the passenger route. |
| Drainage culverts | — | D | S1 | not modelled as walkable | Explicitly excluded from the passenger network. |

## Discrepancies found and corrected in V10

| # | Old state | Evidence | Correction |
| --- | --- | --- | --- |
| 1 | V9 flight ran north–south inside a 4.75 m bay | Geometry contradicts a 4.2 m fall; photographs show a cross-hall well | Flight re-authored east→west across the hall; well 7.2 × 3.4 m. |
| 2 | Underpass centred at z −8, i.e. under the centre portal | S4 places the passage at the north end of the vestibule | Axis moved to z −12.5; west and east stairs moved with it. |
| 3 | Ticket suites occupied the well and the aisles | S8 shows the well surrounded by open floor | Suites moved to z 3.4 and z 12.2, both south of the well. |
| 4 | V9 blind east arch with a railing at z −8 | S1 shows a real platform doorway | Railing and blind arch removed; doorway reopened. |
| 5 | The well was visually capped 10 cm below floor level | Render inspection | The valley soil plane and the central stone foundation slab both spanned the well; both are now cut as rings/openings. |
| 6 | Balusters read as smooth barrels | S8 shows turned classical balusters | Profile rebuilt: 31 points, 20 radial segments, plinth/torus/vase/neck/capital. |
| 7 | "SALIDA" plate was six identical bars | S8 (1990) shows lettering and an arrow | Canvas-drawn enamel plate with legible lettering and arrow. |

## Not verifiable from the sources consulted

- The exact plan position and clear width of the historic vestibule stair: no
  scaled drawing of this stair survived in S1/S2 as consulted. Position is
  inferred from photographs together with the portal and end-wall constraints.
- Whether the original flight was a single straight run or included an
  intermediate landing. A straight run is used because the photographs show an
  uninterrupted descent.
- Historic tile module, plinth height and grout colour in the well.
- The exact wording, typeface and dimensions of the "SALIDA" plate.
- Underpass ceiling construction and height (brick vault assumed from S8).
- Function assignment for most wing rooms. Only customs, baggage, waiting
  rooms, records and the hotel public rooms are documented; the rest is a
  restrained, plausible schedule (see the coverage report).
- Attic subdivision and the mansard's service circulation.
- Whether the south underpass carried passengers as well as freight.
- The hotel's timber grand stair: documented as a separate feature and **not**
  reconstructed in this pass.
