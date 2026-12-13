# Editions

**FIELD / 01 — Rugged Field Tablet** is published by Vanishing Tools in two editions.
They contain the **same physical model** — same geometry, same UVs, same materials,
same texture set — and differ only in what surrounds it.

| | Model edition | Godot edition |
|---|---|---|
| Package | `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` |
| Price | USD $14.99 | USD $29.99 |
| Intended buyer | Artists and teams using any 3D tool or engine | Godot 4 developers (built and verified on 4.7.2) |
| GLB, three LODs | ✔ | ✔ |
| FBX, LOD0 | ✔ | ✔ |
| Blender source `.blend` | ✔ | ✔ |
| PBR texture set | ✔ | ✔ |
| Build pipeline (`tools/`) | ✔ | ✔ |
| Product renders, video, docs | ✔ | ✔ |
| Godot project, scenes, `.tscn` | — | ✔ |
| Reusable GDScript components | — | ✔ |
| Four demo applications | — | ✔ |
| Verification and capture harness | — | ✔ |
| License and provenance files | ✔ | ✔ |

## Which one to buy

**Buy the Model Edition** if you will import the tablet into Godot, Blender, three.js,
a DCC tool, a product configurator or a render pipeline, and write your own behaviour
around it. You get the full physical asset and everything needed to rebuild or
re-export it. (Unity and Unreal Engine were not tested — see below.)

**Buy the Interactive Godot Edition** if you want a working device on screen quickly:
the model plus a `TabletPresenter` that frames it in a handheld view, a `TabletDisplay`
that hosts any Godot `Control` scene as the screen, ray-cast touch mapping, hardware
button events, power states and four demo applications to start from.

## What is not included in either edition

- **No collision meshes.** The device is a prop. `docs/TECHNICAL_SPECIFICATION.md`
  suggests three collision approaches and their costs.
- **No Unity or Unreal project.** Those engines were not tested and no compatibility
  is claimed. The GLB is standard glTF 2.0 and the FBX is FBX 7.4 binary; both are
  formats those engines read, but the import was not verified here.
- **No audio.** The device has no speaker geometry and no sound assets.
- **No animations.** The opening motion, button travel and LED pulses are code
  (Godot edition) rather than baked clips, so they are free to retune.
- **No fonts.** Text is rendered with the host machine's system font.
- **No third-party plugins.** Nothing to install, nothing to license separately.

## Upgrading

The Interactive Godot Edition is a superset. If you bought the Model Edition and later
need the interactive device, the components drop into a project that already contains
the model — copy `addons/rugged_tablet/`, `assets/models/*.glb` and
`assets/textures/polymer/` and follow `docs/INSTALLATION.md`.

---

*Published by Vanishing Tools — Gabriel Freitas Dentler, Amazonas, Brazil ·
Support: coldcosmas@gmail.com · © 2026 Gabriel Freitas Dentler.*
