# Assets and Git LFS

## Placement

| Kind | Location |
| --- | --- |
| Shared props, furniture, architectural pieces | `public/objects/` |
| Case-specific environment GLB/GLTF + textures + BIN | `public/objects/caseNN/` (companions stay together) |
| PBR texture libraries | `public/textures/` (+ `public/textures/archive`, `case01`, `case03`, `voron`) |
| HDRIs and skyboxes | `public/hdri/`, `public/skybox/` |
| Model libraries (character, viewmodel) | `public/models/` |
| Character runtime assets | `public/characters/` |
| Audio | `public/audio/` |
| UI imagery, loading art, field atlases | `public/images/` |
| Survey drawings and case documents | `public/case08/drawings/`, `public/assets/` |
| Static data | `public/data/` |
| Unprocessed sources | `raw_assets/` (never served) |
| `.blend` authoring scenes | `blender/` |
| DCC character exports | `characters/` |

`public/` is served at `/`, so runtime URLs are `/objects/…`, `/textures/…`.
Never place sources, backups or exports under `public/`.

Case 08 keeps its drawings under `public/case08/`; it is the only case with a
public folder outside the typed asset directories. Leave it there — moving it
would rewrite runtime URLs for no functional gain.

## glTF companions

- Keep `.bin`, `.gltf`, buffers, and referenced textures together in the same
  relative layout; glTF URIs are relative to the file.
- Do not rename third-party assets whose names appear inside glTF/GLB payloads.
- Preserve texture associations: albedo/normal/roughness/AO files are matched by
  name in material setup code.

## Git LFS

`.gitattributes` routes these through LFS:

```
*.glb *.gltf *.fbx *.blend *.bin *.exr *.rar
public/hdri/**  public/**/*.hdr
per-path *.png / *.jpg rules under public/, assets/, characters/, raw_assets/
```

- After moving assets, confirm `git lfs ls-files` still lists them (tracking is
  path-pattern based; moving between tracked patterns keeps LFS).
- `git lfs fsck` must report no missing objects before a checkpoint commit.
- Do not run LFS migrations or history rewrites.
- Report large ordinary Git files rather than converting them silently.

## Storage notes

`public/objects` dominates repository size. Exact duplicates were removed during
the 2026-11 cleanup (see `docs/development/reports/cleanup-2026-11.md`); remaining look-alike
textures (e.g. shared bark/ground maps copied into several case folders) are
kept because each is an independent runtime URL whose consolidation would
require touching many material definitions with no visual benefit.
