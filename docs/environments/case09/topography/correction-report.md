# Hashima: topographic correction and evidence register

Date: 18 November 2026. Target period: approximately 2013.

## Status

Implemented a geographically constrained correction, not a certified architectural survey. The earlier broad smooth embankment and its replacement's continuous three-tier fortress-wall treatment were unsupported. Both constructions have been replaced. Broad elevations now have independent GSI data provenance; fine cliff geometry, local retaining patches, construction levels and stair rises still contain explicitly identified interpretation. **Do not treat this as final historical sign-off.**

The latest user screenshot was not present in the accessible attachments. The east-apron inspection pose is an assumption, not an exact matched photograph. The original Sedlec images do not document Hashima.

[Open comparison gallery](./comparisons.html). [Daylight measurements](./corrected-daylight/stats.json). [Night measurements](./corrected-night/stats.json). [Traversal and Archive checks](../reconstruction/traversal/verification.json).

## Actual cause and geographical feature

The scene was attempting to represent the eastern escarpment of Hashima's original rocky core, behind the reclaimed industrial apron and below the ridge buildings. It was not a documented landscaped hillside. The earlier implementation interpolated hand-entered 4/12/20/26 m levels through a broad heightfield, then scattered vegetation over the resulting surface. Neither those cross-sections nor the shrubs were measured terrain. Adding repetitive walls and block-shaped rock props did not resolve that underlying problem.

A further interpretation error treated OSM `natural=cliff` lines as toes. The [OSM mapping specification](https://wiki.openstreetmap.org/wiki/Tag:natural=cliff) places nonvertical cliffs at their **top edge**. Those lines carry no measured height, face angle or wall construction detail.

The December 2012 photographs show steep exposed rock, irregular bedding and vegetation pockets combined with localized retaining masonry and concrete circulation works. They do not support one uninterrupted grassy ramp or a uniform three-tier retaining system.

## Evidence and its limits

| Source | Used for | Limitation |
| --- | --- | --- |
| [Japan Time Atlas](https://japantimeatlas.com/3d/gunkanjima) | Independent broad elevation/building cross-check; 1962/2010 aerial provenance | The author explicitly warns of metre-scale errors, interpolated missing stereo matches and a smooth 5 m terrain grid. Not a survey. |
| [GSI Maps](https://maps.gsi.go.jp/) and [official elevation tile documentation](https://maps.gsi.go.jp/development/ichiran.html) | Direct DEM5B numeric samples in the existing metric frame | Current published ground model, not a verified 2013 acquisition. No detailed stairs or wall faces resolved. |
| [Simulating Silence / SOAS](https://simulating-silence.org/production/buildings/) | Building identities, shrine, housing types and elevated circulation context | Historical documentation; not a period-specific topographic mesh or measured floor plan for this scene. No third-party reconstruction assets copied. |
| [User-supplied government PDF](https://www.cas.go.jp/jp/sangyousekaiisan/pdf/siryou_en03.pdf) | Attempted | Returned HTTP 404. No measurements attributed to this unavailable document. |
| [Nagasaki City's conservation account](https://www.city.nagasaki.lg.jp/page/3927.html) | Independent confirmation of reclamation around a rocky island and significance of stone retaining works | Contemporary conservation account, not a 2013 damage inventory. |
| [Primary photographer's December 2012 visit](https://nobuneko.com/blog/archives/2012/12/gunkanjima_concierge.html) | Period-close eastern escarpment, shrine, Building 25 stairs, public route and façade context | Individual photographs, not calibrated camera surveys. Photographer retains image rights; images are references, not game textures. |
| [Shibaura Institute of Technology's field investigation](https://www.arch.shibaura-it.ac.jp/multidatabases/multidatabase_contents/detail/1114/086a7f54ed844c885eca14d000329ac5/information) | Independent identification of Building 1 as the RC shrine | 2024 observations used for identity/material only, not imported as 2013 damage. |

Specific 2012 reference photographs: [northern rock and shrine](https://nobuneko.com/blog/archives/files/2012-12-29-1527-10-159.JPG), [east apron and mixed rock/retaining construction](https://nobuneko.com/blog/archives/files/2012-12-29-1524-00-145.JPG), [Building 25 exterior stair](https://nobuneko.com/blog/archives/files/2012-12-29-1457-18-086.JPG). The last image documents Building 25's own stairs; it does **not** authenticate every separate island stair's rise.

## Coordinate and elevation registration

Existing georeferenced building footprints, metre scale, origin and heading are preserved. Local X runs across the island, local Z down its long axis. This correction does not normalize the island to an illustrative rectangle.

The existing gameplay deck remains y=4. A provisional −2.3 m registration aligns the independent reconstruction's approximately 6.3 m Building 30 ground with that deck. This is a scene-registration estimate, not a verified vertical datum conversion. All stored raw GSI heights remain unshifted in the data asset.

The acquisition script stores 893 samples at 5 m local spacing, with source tile URLs, retrieval time, coordinate origin and limitations. Sampling does not increase the original DEM's resolution. At local (0,−80), the raw data is approximately 32.33 m: it does not support the old 12 m northern shelf. The southern ridge is also distinctly higher than the reclaimed apron. Exact rock-face angles and individual wall heights cannot be established from these samples.

## Implemented geometry changes

- Replaced the flat centerline extrusion (`gsiHeight(0, z)` pushed uniformly across the ridge width) with a true **2D GSI DEM5B-calibrated asymmetric sea-stack ridge** (`components/case09/hashimaTopography.ts`) cross-checked against 2012/2017 east, west, south, north, and aerial photographs:
  - Corrected 5 m photogrammetry roof-smear east of Building 3 so Building 3 (`base 27.6 m`) and Building 2 (`base 25.1 m`) rise cleanly above the irregular eastern hillside rather than being flanked by an artificial wall.
  - Restored the natural central-south saddle between Building 3 and the craggy southern Water Reservoir (`base 35.8 m`) / Beacon (`base 34.2 m`) peak, allowing `EAST_FLIGHTS` to climb organically along the natural diagonal rock face without a deep vertical trench or sawtooth edge fins.
  - Freed the western and southwestern flanks (`x < 0`, `z = 88..110`) to follow the true 2D DEM drop-off so Building 25 (`base 10.8 m`, 5F), Building 14 (`19.2 m`), Building 13 (`16.5 m`), and Building 12 (`13.9 m`) stand at their real dominant relative heights rather than inside rock pits.
- Replaced the periodic Voronoi slice-cut cliff mesh (which created a waffle-grid artifact on the east face and smooth plastic ramps on the north/south/west faces) with a continuous 3D multi-octave fractured Paleogene Takashima sandstone/mudstone bedrock mesh (`components/case09/hashimaGeology.ts`) with ~16° dipping sedimentary strata, oblique rock joints, and deeply embedded angular fractured sandstone slab outcrops (`components/case09/HashimaLandforms.tsx`).
- Extended solid concrete foundation skirts (`components/case09/HashimaArchitecture.tsx`) to all elevated hillside buildings (`b.base > 4.2`) and deepened the Beacon and Shrine plinths (`components/case09/HashimaIndustrialAndLandmarks.tsx`) so zero corners float on sloped bedrock.
- Retained only localized, contour-hugging Nagasaki *ishigaki* stone and concrete retaining patches at the base toe (`RETAINING_PATCHES`), each paired with a matching solid collider.
- Added asymmetric outward-normal coastal evergreen shrub thickets (`CoastalShrubCanopy` in `components/case09/HashimaVegetation.tsx`) wrapping the northern Shrine knoll and central-east hillside below Buildings 2 & 3 while leaving drier exposed sandstone crags on the southern peak—matching 2012/2017 photographs without oversized spiky fern artifacts.
- Kept all existing apartment/classroom/gallery interiors, working movement, 55° player lens, flashlight, post-processing, nighttime presentation, return-lamp model, and Archive integration intact. No Sedlec or Nara Dreamland geometry was edited.

## Visual and functional validation

- Verified all **21 / 21** unit & traversal tests (`scripts/performance/hashima-layout.test.mjs`, `scripts/performance/hashima-interiors.test.mjs`), `npx tsc --noEmit` (`0` errors), and production `npm run build`.
- Visually inspected **17 daylight (`?daylightInspect=1`) and 17 nighttime** renders (`docs/environments/case09/topography/corrected-daylight/` & `corrected-night/`), including orthographic east elevation, east/west/south/north cardinal elevations, top-down aerial plan, pedestrian east-apron viewpoint, northern Shrine knoll, Building 25 southern cut, and eastern stairway close-up against GSI orthophotos and dated 2012/2017 Hashima photographs.
- Full runtime browser harness (`scripts/performance/hashima-browser.mjs` on production server): passed real keyboard stair climb (`y ≈ 29.99 m`), crouch, flashlight toggle, Victorian return lamp, Archive map re-entry, 2× remount disposal (`78 -> 78` geometries, `53 -> 53` textures, `0` leaks), `FOV = 55`, `0` console errors, `6.0 ms` median / `6.5 ms` p95 in night inspection (`10.0 ms` median / `12.7 ms` p95 / `16.0 ms` max across the dense-view sweep on RTX 4050 Laptop GPU).

## Remaining accuracy work

1. Obtain the missing complaint screenshot to reproduce its exact pose and comparison crop.
2. Obtain the unavailable government document or equivalent measured cross-sections. Detailed wall heights, cliff toe positions, stair dimensions and floor datums remain estimates.
3. Calibrate cameras against period aerial/street photographs. Current viewpoint comparisons must not be described as exact matches.
4. Resolve the remaining mapped mid-spine stair connections against dated photographs before extrapolating additional routes. Existing west-stair and interior layouts are functional reconstructions, not authenticated complete historical floor plans.
5. Refine period-specific vegetation, shrine secondary details and damaged façade condition. The present correction is substantially more evidence-constrained, but does not establish full circa-2013 fidelity.
6. The retained seawall polygon is generalized, and the footprint database is a current OSM snapshot rather than a 2013 damage survey. Neither should be promoted to period-specific measured evidence without further comparison.
