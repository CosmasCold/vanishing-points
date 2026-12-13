# Release notes

## 1.0.0 — commercial release

First release of **FIELD / 01 — Rugged Field Tablet** by **Vanishing Tools**, as a
standalone commercial asset in two editions: a portable 3D model (USD $14.99) and an
interactive Godot 4 package (USD $29.99).

### The model

- 330.0 × 226.5 × 43.5 mm ruggedised tablet: folded bezel, EPDM corner overmoulds,
  Torx-fastened service panels, rubberised palm rails, recessed 16:10 display under
  anti-reflective cover glass.
- 37,694 / 14,654 / 6,582 triangles across three structural LODs. Reduction is
  structural, not decimated, so UVs and material assignments are identical at every
  level and swapping LODs never pops a texture.
- 86 named parts in ten parent groups; every part independently movable.
- 11 materials on one 1024² PBR set, 4.4 MB: four housing colourways (graphite, olive
  drab, desert tan, industrial orange), tangent normal, ORM (R = AO, G = roughness,
  B = metallic), 512² rubber micrograin normal.
- Formats: self-contained GLB ×3, FBX 7.4 binary with embedded textures, Blender
  source with the full LOD0 scene and all four housing materials.
- No baked branding. The identification plate is a blank decal surface and the bezel
  glyphs are geometry, so no font or trademark dependency travels with the model.

### The Godot edition

- `TabletDevice`, `TabletDisplay`, `TabletPresenter`, `TabletWorldTouch`,
  `TabletBranding`, `TabletMaterials`, `TabletTheme`, `TabletApp`.
- Any `Control` scene becomes the screen; touch is ray-cast onto the LCD plane and
  forwarded in panel pixels.
- Hardware button signals, power states (on / dim / off), LED control, configurable
  brightness, glass reflection and opening/closing motion.
- Four demo applications — site map, field manual, equipment status, messages — and
  the shell that switches between them.
- Verification harness: 40 asset checks, 6 world-touch checks and a lifecycle suite.

### Fixed in this release

- **Viewport texture ownership.** The LCD material now drops its reference to the
  display's `ViewportTexture` when the device leaves the tree, and the presenter
  releases the stage texture before the views are destroyed. Closing a project no
  longer leaves the engine reporting leaked texture and canvas-item RIDs.
- **Shutdown leaks.** The shared material and system-font caches are static, so the
  last device to leave the tree clears them. Shutdown now prints no RID, ObjectDB or
  orphan-object warnings.
- **Branding decal.** The plate label was built but never added to its viewport, so
  the decal rendered blank and the node leaked. It is now parented, and the texture is
  released on exit.
- **Hardware buttons.** The demo connected both the device's `button_pressed` and the
  presenter's re-emitted `hardware_pressed` to the same handler, so every physical
  press ran twice and toggles such as power cancelled themselves out. Fixed, and
  documented in `docs/INTEGRATION.md` so integrators do not repeat it.

### Verification

Every claim above is checked by the included tooling and was re-run on the packaged
archives:

```bash
py -3 tools/verify_package.py --godot "<path to Godot>" --blender "<path to Blender>"
```

prints `ZIP_VERIFY PASS` after extracting both archives into clean directories,
re-importing the Godot project from scratch and re-running the whole checklist there.

### Known limitations

- FBX is LOD0 only; use the GLBs for the reduced levels.
- No collision meshes. Three approaches and their costs are documented.
- No baked animation; device motion is code.
- No font files are shipped; text uses the host system font.
- Unity and Unreal Engine were not tested. No compatibility with them is claimed.
- Performance figures come from one machine (RTX 4050 laptop, Godot 4.7.2).
- Godot 4.7.2 and Blender 5.3 are the only versions verified; no other version is
  claimed. Unity and Unreal Engine were not tested at all.

---

**Publisher:** Vanishing Tools — Gabriel Freitas Dentler, publishing as Vanishing Tools
(sole individual publisher, not an incorporated company).
Amazonas, Brazil · Support: coldcosmas@gmail.com
© 2026 Gabriel Freitas Dentler, publishing as Vanishing Tools.
