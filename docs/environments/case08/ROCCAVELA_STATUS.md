# Case 08: Roccavela implementation status

> **Canonical-identity note (Phase 9.2):** The definitive roster (`docs/narrative/game-bible.md` §0) assigns Case 08 to **Vallencourt**. "Roccavela" was an earlier internal implementation name for the Case 08 environment (Craco-inspired ridge settlement); the route's serialized location identifier is `"vallencourt-estate"`. This status document is retained as implementation history; claims below that the route/dossier "use Roccavela" describe that earlier internal naming, not the current canonical identity.

## Research basis

- [Italian tourism authority](https://www.italia.it/en/basilicata/matera/craco): Craco Vecchia is a medieval settlement on a cliff in the *calanchi* landscape. The page identifies the 1963 landslide abandonment, the mother church, and surviving noble palaces.
- [Luino et al., *Land* 12 (2023), 1751](https://www.mdpi.com/2073-445X/12/9/1751): the old town extends along a NW–SE ridge, approximately 390 m above sea level. The paper describes conglomerates, sands, and clays, multiple slope failures, retaining-wall damage, and three broad phases of urban growth around a Norman tower.
- [Geoheritage study, *Sustainability* 16 (2024), 2761](https://www.mdpi.com/2071-1050/16/7/2761): Craco is treated as a combined geological and cultural heritage site. The study supports preserving the relationship between the terrain and town rather than treating the village as an isolated monument.

The regional tourism page and national heritage catalogue timed out during this pass. The Ministry of Culture historical report has not yet been reviewed. No unverified detail from those sources is treated as a historical fact here.

## Built in this pass

- Case 08 route and Archive dossier now use Roccavela while retaining `case-08` and `case-08-arrival`.
- A shared-coordinate ridge with branching erosion channels, a winding graded approach, and a stone tower are rendered in the field scene under a dark night sky.
- The tower has a south doorway, coursed masonry, an undercroft, upper chambers, interior stair circulation, and a walkable summit.
- Twenty different village structures occupy the crest and both side terraces: houses, workshops, granaries, a church, a chapel, two palazzi, ruins, and a watchhouse. Each has an open ground-floor entry and a connected hillside lane. The rooflines, heights, dimensions, openings, and damage vary by building.
- The shared terrain walker, flashlight, return lamp, and post-processing are reused. A scene loading overlay and Case 08 dossier illustration are present.
- M opens a survey with search, category filtering, zoom, drag pan, a facing marker, discovery markers, and ground-floor footprints. The survey uses the same coordinates and ground-height function as the scene.

## Fictional design choices

The name Roccavela, its specific ridge dimensions, route, tower name, and exact survey coordinates are invented for the game. They are inspired by Craco's documented ridge setting, tower-centered early settlement, and unstable slopes. The current terrain is an authored procedural interpretation, not a measured digital elevation model.

## Quality gate status

| Gate | Status | Remaining work |
| --- | --- | --- |
| A. World geometry | Partial | Refine material breakup and the transition from terrace pads to the clay flanks |
| B. Hero tower | Partial | Refine masonry weathering and close-up visual review |
| C–F. Village and underground | Partial | Ground rooms and streets exist; upper residential floors, cellars, furnished rooms, and underground passages remain |
| G. Survey and investigation | Partial | Ground-floor footprints exist; underground layers and evidence interactions remain |
| H. Visual and gameplay review | Partial | Full playthrough, required screenshot set, and performance targets remain |

The settlement is explorable at ground level, but the full environment brief is still in progress. Upper residential floors and underground spaces have not been built.

## Verification from this pass

- `node --test scripts/performance/roccavela-plan.test.mjs`: 4 passing tests, including lane grades, doorway clearance, and routes avoiding other buildings.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed on Next.js 16.4.2 after the build's one-time security advisory reminder. A Next.js security upgrade is recommended separately.
- Browser: the night sky, expanded village, side terraces, and close-range masonry were visually inspected in the live field scene.
- The existing terrain screenshots predate the village additions and need to be recaptured for a final review. Performance after the expanded village has not been benchmarked against the target.
