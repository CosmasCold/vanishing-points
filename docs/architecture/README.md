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

| File | Covers |
| --- | --- |
| [repository-layout.md](repository-layout.md) | Directory ownership and what belongs where |
| [gameplay-systems.md](gameplay-systems.md) | Input, locomotion, traversal, swimming, camera, condition |
| [expedition-and-persistence.md](expedition-and-persistence.md) | Expedition lifecycle, investigation state, saves |
| [rendering-and-performance.md](rendering-and-performance.md) | Render stack, materials, lighting, perf budget |
| [assets-and-lfs.md](assets-and-lfs.md) | Asset placement, glTF companions, LFS rules |
| [case-environments.md](case-environments.md) | Adapter contract, travel registry, adding a case |
| [verification.md](verification.md) | Test suites, known failures, browser verification |

## Ground rules

1. One implementation per concern. New behaviour extends the shared module,
   it does not fork it.
2. `components/shared/` never imports `components/caseNN/` or
   `components/archive/`.
3. Serialized identifiers (case IDs, store keys, evidence IDs, door IDs) are
   stable contracts.
4. Structural work never changes lighting, materials, camera, movement or
   progression constants.
