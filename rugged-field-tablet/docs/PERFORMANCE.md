# Performance

All numbers below were measured on the build machine, not estimated. Anything not
measured is marked as such.

## Test environment

| | |
|---|---|
| GPU | NVIDIA RTX 4050 Laptop |
| Engine | Godot 4.7.2, Forward+, Vulkan |
| Scene | `demo/main.tscn`: presenter stage + device + offscreen panel |
| Window | 1600 × 900, vsync off, `Engine.max_fps = 0` |
| Method | 80 frames per sample, three alternating passes, fastest taken, repeated across five separate runs |

## Geometry cost

| LOD | Meshes | Surfaces | Triangles | Draw calls (device only) |
|---|---|---|---|---|
| LOD0 | 86 | 86 | 37,694 | ≤ 86 |
| LOD1 | 68 | 68 | 14,654 | ≤ 68 |
| LOD2 | 41 | 41 | 6,582 | ≤ 41 |

Every part is its own mesh, so the device is **one draw call per part** — 86 at LOD0.
That is the price of keeping every component independently movable, which the brief
requires. If you need fewer draws:

- collapse the `Fasteners`, `Legends` and `Grips` groups into the bezel mesh in
  Blender (saves ~30 draws, loses independent movement of those small parts);
- or use LOD1/2 in the distance, which are already reduced;
- or merge by material in your own importer.

The full demo scene measured **267 draw calls / 20,604 primitives**, which includes
the UI canvas, the presenter stage and the offscreen panel.

## Offscreen panel cost

This is the dominant cost, and it is entirely under your control.

| State | Frame time |
|---|---|
| Panel live at 1280 × 800 | **1.253 – 1.289 ms** |
| Offscreen buffers released | **0.483 – 0.528 ms** |
| **Cost of the panel** | **≈ 0.75 ms/frame** |

Five runs gave a tight spread (1.25–1.29 ms live, 0.48–0.53 ms released), so the
panel's own cost is about **0.75 ms per frame** at 1280 × 800 on this GPU.

The very first run after a cold start measured 4.221 ms live and 1.050 ms released.
That reading includes one-off shader compilation and viewport allocation, so it is
not representative of steady state — quoted here only so the number is not
mysteriously absent. Budget roughly 0.8 ms in steady state and allow a few
milliseconds for the first frame after loading.

The panel is a full GUI render target: layout, draw, and a texture upload each frame.
Scaling to 2560 × 1600 is roughly 4× the pixel work.

Levers, in order of effect:

1. **Stop rendering when nobody is looking.** `presenter.present(false)` shrinks both
   viewports to 2 × 2 and disables updates — this is the difference between the two
   rows above. `TabletDisplay.set_active(false)` does it for the panel alone.
2. **Lower `resolution`.** 960 × 600 is often indistinguishable behind glass at arm's
   length and costs ~45 % less than 1280 × 800.
3. **Do not update every frame.** If your UI is static, drive it with
   `SubViewport.UPDATE_ONCE` and request a redraw only when something changes. The
   demo apps animate (gauges, clock), so they use `UPDATE_ALWAYS`.
4. **`render_always = false`** on `TabletDisplay` if the screen is usually hidden.

## Memory

Measured engine monitors in the running demo (these include engine-internal buffers,
not only this asset):

| Monitor | Value |
|---|---|
| `RENDER_TEXTURE_MEM_USED` | 109.9 MB |
| `RENDER_VIDEO_MEM_USED` | 179.3 MB |
| Draw calls | 267 |
| Primitives | 20,604 |

The asset's own contribution:

| Item | On disk | Uncompressed | VRAM (BC) |
|---|---|---|---|
| 4 × 1024² albedo | 1.11 MB | 16.8 MB | ~4.4 MB |
| 1024² normal | 2.29 MB | 4.2 MB | ~1.1 MB |
| 1024² ORM | 0.67 MB | 4.2 MB | ~1.1 MB |
| 512² rubber normal | 0.11 MB | 1.0 MB | ~0.3 MB |
| **Texture set** | **4.4 MB** | **~26 MB** | **~7 MB** |
| LOD0 meshes | — | ~5 MB | ~5 MB |

### A known duplication

Each GLB embeds its own copy of the texture set so the file is self-contained and
portable. When you load the GLB into Godot *and* drive the housing through
`TabletMaterials`, the housing maps exist twice: once as the embedded copy the imported
mesh still references, and once as the loose PNGs in `assets/textures/polymer/`.

That is roughly 3.6 MB of GLB-embedded texture data, of which the housing maps are
most of it. It is the deliberate trade for a single-file, engine-agnostic model.

To eliminate it entirely in a Godot-first build, strip the textures from the GLB (export
with `export_image_format='NONE'`) and let `TabletMaterials` supply every surface — the
device scene already overrides housing, glass, screen and branding, so only the rubber
and metal surfaces would need code-side materials too. The model-only edition then
needs a separate self-contained GLB.

This was **not** done in this release because the portable single-file GLB is the more
valuable property for a commercial asset. It is documented rather than hidden.

## Startup

The device scene instantiates one GLB and builds its materials on `_ready()`. No
asynchronous loading, no shader compilation stalls observed beyond the first frame of
a new material variant (the four housing materials compile on demand).

The first run after a cold start measured 4.2 ms/frame versus 1.27 ms in steady
state; the difference is one-off shader compilation and viewport allocation. No
separate, isolated startup measurement was taken.

## Not measured

- Performance on hardware other than the RTX 4050 test machine.
- Performance in Unity or Unreal (only Blender round-trip and Godot were tested).
- GPU frame timing per pass (no GPU profiler was used); the figures above are
  end-to-end frame times.
- Sustained thermal behaviour over long sessions.

## Reproducing these numbers

```bash
godot --path . res://godot_tools/verify.tscn
godot --headless --path . res://godot_tools/verify_lifecycle.tscn
```

The first prints draw calls, primitives, texture/video memory and the live-vs-released
frame comparison. The second reports the object count before and after 25 device
builds, 25 display builds and 12 full-demo builds, and confirms shutdown emits no
resource-leak warnings.
