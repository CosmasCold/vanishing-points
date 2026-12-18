# Architecture

Vanishing Points is a single-page Next.js application that renders one
persistent three.js canvas. The Archive hub and every case environment are
scene sub-trees mounted into that canvas and driven by one shared player.

```
app/page.tsx
└─ components/shell/GameShell.tsx        ← session, pointer lock, HUD, travel
   ├─ components/archive/*               ← hub: rooms, corridor, repository, carrel
   └─ components/caseNN/*                ← one mounted environment at a time
      └─ components/shared/*             ← player, locomotion, rendering, audio
```

## Documents

> **Naming note (Phase 9.2):** several documents below mention **Wittenoom**
> and **Kalyra**. Those are technical references to existing
> implementations (`components/case04/Wittenoom*`, `components/case15/Kalyra*`)
> whose measurements and patterns remain useful records — not canonical
> campaign identities. The definitive roster (`docs/narrative/game-bible.md` §0)
> assigns Case 04 to Ani and Case 15 to St Kilda; Wittenoom and Kalyra are
> retired identities pending a separate technical disposition. Serialized
> route identifiers are unchanged (see `case-environments.md`).

| File | Covers |
| --- | --- |
| [repository-layout.md](repository-layout.md) | Directory ownership and what belongs where |
| [gameplay-systems.md](gameplay-systems.md) | Input, locomotion, traversal, swimming, camera, condition |
| [expedition-and-persistence.md](expedition-and-persistence.md) | Expedition lifecycle, investigation state, saves |
| [rendering-and-performance.md](rendering-and-performance.md) | Render stack, materials, lighting, perf budget |
| [asset-and-world-pipeline.md](asset-and-world-pipeline.md) | Phase 5: asset lifecycle, world definitions, validation, memory accounting |
| [rendering-framework.md](rendering-framework.md) | Phases 4–4.1: enforced frame schedule, resource ownership, per-pass telemetry, post-profile audit, before/after evidence |
| [assets-and-lfs.md](assets-and-lfs.md) | Asset placement, glTF companions, LFS rules |
| [case-environments.md](case-environments.md) | Adapter contract, travel registry, adding a case |
| [verification.md](verification.md) | Test suites, known failures, browser verification |
| [framework-foundation.md](framework-foundation.md) | GameRuntime/WorldManager/etc.: responsibilities, what was reused |
| [world-streaming.md](world-streaming.md) | Streaming manager semantics, Wittenoom integration, test evidence |
| [world-streaming-validation.md](world-streaming-validation.md) | Measured Phase 1.1 comparison, stress tests and verdict |
| [borovsko-streaming.md](borovsko-streaming.md) | Phase 2: Borovsko streaming integration, persistent systems, verification and A/B/C comparison |
| [unified-traversal-framework.md](unified-traversal-framework.md) | Phase 3: one traversal state model, authoritative player record, case adapters, streaming/physics continuity |

## Ground rules

1. One implementation per concern. New behaviour extends the shared module,
   it does not fork it.
2. `components/shared/` never imports `components/caseNN/` or
   `components/archive/`.
3. Serialized identifiers (case IDs, store keys, evidence IDs, door IDs) are
   stable contracts.
4. Structural work never changes lighting, materials, camera, movement or
   progression constants.
