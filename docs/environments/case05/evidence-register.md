# Sedlec evidence and reconstruction limits

**Latest interior/detail pass:** See the [source-bounded interior inventory](../sedlec/interior-completion-inventory.md),
[refinement report](../sedlec/refinement-report.md) and [matched before/after comparisons](../sedlec/interior-comparisons.html).
These document further geometry and historical-object corrections. Earlier reports below remain provenance, not a claim of exhaustive completion.

**Update, 2026-11-17:** The active scene has received a further architectural correction and live verification pass. See the
[current reality-check report](./SEDLEC_REALITY_CHECK_REPORT.md) and its
[reference / before / after viewer](./SEDLEC_VISUAL_COMPARISONS.html). The
[earlier rebuild report](./SEDLEC_REBUILD_REPORT.md) is retained as history. Measurements and run results below headed as earlier baseline
describe the pre-rebuild scene; they are retained as provenance, not current QA.

## Period

The target is the complete bone installation before the restoration begun in 2014.
Current official restoration photographs are useful for identifying construction,
but do not establish the earlier paint, furniture positions, or visitor routes.

## Site data in the application

| Element | Evidence | Limits |
| --- | --- | --- |
| Ground | ČÚZK DMR 5G height field, metre coordinates | Terrain acquisition and updates span multiple dates. It is not an exact 2013 surface survey. |
| Land cover | ČÚZK archival orthophoto, 2013 | Trees and oblique photography hide some plots; aerial lighting is baked into the raster. |
| Church footprint | OpenStreetMap cadastral footprint registered to the same coordinate frame | Exterior outline; it does not establish interior room dimensions. |
| Neighbouring buildings | Mapped footprints and ČÚZK DMP 1G surface heights; 22 checked against the 2013 aerial | Exterior surface meshes, not complete architectural models or accessible interiors. |
| Cemetery monuments | 2011–2012 photographs listed below | Twelve visible plot centres are traced approximately from the aerial; twenty-four additional centres are explicitly photo-estimated, including north/west groups. Forms follow the photographs, but assignment to individual plots is not verified. No invented names or portraits. |

Terrain, ortho and surface data: [ČÚZK Geoportal](https://geoportal.cuzk.gov.cz/).
ČÚZK data used here are credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The rendered raster is desaturated and its baked illumination reduced for the night scene.
Original source data and coordinate frame are in [site-survey-audit.json](./site-survey-audit.json).
The roof mesh for footprint `562427147` is excluded: a tree covers the small
building in the aerial, and its DSM elevations produced a false tall spire.
The footprint remains in the source data and collision map. Other neighbouring
surface meshes still require architectural refinement; DSM samples alone do not
establish facade details or the exact form beneath vegetation.

Period cemetery photographs:

- [All Saints chapel and cemetery, 2012, Gerd Eichmann](https://commons.wikimedia.org/wiki/File:Sedlec-Ossarium-04-Allerheiligenkapelle-2012-gje.jpg).
- [Sedlec cemetery church, period exterior view](https://commons.wikimedia.org/wiki/File:Sedlec_(KH),_karner.jpg).

These photographs are research references; they are not used as in-game textures.

## Architecture reconciliation update

The earlier 12.6 m lower blockout is no longer mounted. The current lower
chamber is estimated at 20.9 × 20.7 m inside the registered ~24 m exterior.
This is a proportional interpretation of the unscaled published plan, **not** a
verified survey dimension. Its eastern upper chapel and roof remain provisional.
Do not describe the new architecture as exact or conservation-grade.

The [published lower-chapel plan](https://commons.wikimedia.org/wiki/File:P%C5%AFdorys_Kostnice,_Sedlec.jpg)
provides bay topology and moulding patterns, but has no stated survey scale.
The archaeological plan in [Brzobohatá et al., 2023, figure 2](https://iansa.eu/papers/iansa-2023-01-brzobohata.pdf)
provides additional archaeological context. Its excavation boxes are not modern grave plots.
The scale and registration of these drawings must be reconciled before treating
their interior dimensions as measurements.

The upper chapel has an estimated floor, walls, minimal altar, and exterior
side stair/landing; it is not a fully documented upper interior. No service
rooms or unverified altar point lights were introduced.

## New survey lead

[Mechanical Whispers' Sedlec project](https://sedlecossuary.mechanicalwhispers.com/)
documents a photogrammetric preservation project. Its
[public VIVERSE experience](https://worlds.viverse.com/DoAfBZs) states that photography
was taken in 2017 with parish permission. It is useful as a later interior reference;
it does not by itself establish pre-2014 furnishings, upper rooms, or permission to
redistribute its meshes. No protected model assets have been extracted or copied.

The 1902 Hasak illustration with pointed spires is not sufficient evidence of the
actual Baroque exterior. It has not been used to justify an invented roof or rooms.

## Earlier baseline verification (before the 2026-11-17 rebuild)

Nine layout, terrain, collision and skeletal geometry checks pass; TypeScript also
passes. These validate the current implementation, not its historical accuracy.

The full [Chrome DevTools run](./verification.json) successfully selected the real
Sedlec dossier button, returned through the Victorian lamp, remounted the scene,
and preserved existing case/evidence state. Scene counts were stable at 63
geometries and 63 textures across two recorded remounts. This does not establish
that every external cache or driver allocation has been released.

That run failed its fixed-duration stair traversal assertion: the player had not
reached the bottom within 6.8 seconds under the low frame rate. The focused
rerun uses actual arrival conditions and records the traversed positions instead
of treating a fixed input duration as arrival. In
[verification-functional.json](./verification-functional.json), descent reached
the lower floor in 19.84 s and ascent reached the exterior in 10.17 s. Archive
return, dossier selection, two remounts, and saved evidence were also recorded.
That run still has a failing overall result because its grave-boundary assertion
used a hard-coded coordinate. Body-radius colliders have since been added to the
grave surrounds. The separate
[cemetery check](./cemetery-verification.json) passes: continuous movement stops
at x = 18.756 m, before the body-clearance limit of x = 18.795 m. That check
recorded no JavaScript console errors. The complete browser suite has not yet
been rerun with the corrected grave assertion; its previous failing records are
retained rather than relabelled as passes.

### GPU investigation

At 1440 × 900 CSS pixels, with DPR up to 1.5, the current desktop run recorded
median frame times of approximately 64–147 ms across eighteen views. A stable
target frame rate is not established. The renderer was ANGLE / D3D11 on an NVIDIA
RTX 4050 Laptop GPU. That machine has 6 GB VRAM; the requested 4 GB target has
not been tested. Texture byte estimates exclude composer buffers and driver caches.

The [diagnostic comparison](./gpu-isolation.json), at the same chapel pose, recorded:

| Diagnostic state | Median frame time | Rendered triangles |
| --- | ---: | ---: |
| Complete scene | 145.8 ms | 5,260,270 |
| Skeletal installation hidden temporarily | 65.8 ms | 338,669 |
| Site and skeletal installation hidden temporarily | 65.3 ms | 163,693 |
| Entire environment hidden temporarily | 63.3 ms | 31 |
| Complete scene restored | 146.2 ms | 5,260,270 |

These visibility changes were diagnostic only and were restored. The comparison
shows substantial remaining time without environment geometry; it does not prove
which post-processing pass or competing GPU workload accounts for that time.
No cinematic feature or bone installation was removed to claim a passing result.
The full run also recorded Three.js clock deprecation and shader compiler warnings;
there were no recorded JavaScript console errors in that run.
