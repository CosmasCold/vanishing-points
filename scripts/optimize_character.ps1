<#
.SYNOPSIS
  Optimizes public/models/male_character_animated.glb into
  public/models/male_character_opt.glb using @gltf-transform/cli.

.DESCRIPTION
  Pipeline (each step works on a copy; the source GLB is never modified):
    1. inspect   - record source counts/sizes
    2. resize    - cap every texture at 1024x1024. All 49 source textures in
                   this character (including Std_Skin_Head at 1024x1024) are
                   already <= 1024, so the 2048 head allowance needs no
                   separate pass; the cap is a safe no-op here and enforces
                   the limit if a higher-res source is ever re-baked.
    3. webp      - baseColor/emissive -> WebP quality 90 (lossy)
    4. webp      - normal/metallicRoughness/occlusion -> lossless WebP
    5. meshopt   - EXT_meshopt_compression at high level (geometry+animation)

  Deliberately NOT used: `partition`. On this asset it flattens the scene to
  one root per mesh, duplicates the skin per mesh and drops node names, which
  breaks the preserved Sketchfab_model -> CC_Base hierarchy. A previous
  partition-based output was discarded for that reason.

  No geometry is decimated, no mesh/part/material is removed, skinning,
  joint weights, material assignments and animation tracks pass through
  untouched apart from meshopt attribute compression.

  The project's loader (drei useGLTF) sets a MeshoptDecoder by default and
  EXT_texture_webp decodes in every supported browser, so both extensions
  are compatible with the actual GLTFLoader configuration; this is asserted
  again by scripts/verification/verify-male-character.mjs.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/optimize_character.ps1
#>
[CmdletBinding()]
param(
    [string]$InputGlb  = "public/models/male_character_animated.glb",
    [string]$OutputGlb = "public/models/male_character_opt.glb",
    [string]$CliVersion = "4.5.1"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$WorkDir  = Join-Path $RepoRoot "artifacts/tmp-character-opt"
$ReportPath = Join-Path $RepoRoot "artifacts/reports/character_optimization.json"
$CliPkg = "@gltf-transform/cli@$CliVersion"

function Invoke-Gltf {
    param([Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)][string[]]$GltfArgs)
    Write-Host "  npx --yes $CliPkg $($GltfArgs -join ' ')" -ForegroundColor DarkGray
    & npx --yes $CliPkg @GltfArgs
    if ($LASTEXITCODE -ne 0) {
        throw "gltf-transform failed (exit $LASTEXITCODE): $($GltfArgs -join ' ')"
    }
}

function Get-FileSize([string]$Path) {
    if (Test-Path -LiteralPath $Path) { return (Get-Item -LiteralPath $Path).Length }
    return 0
}

# gltf-transform 4.5.1 `inspect` only prints tables (no JSON), so read the
# GLB JSON chunk directly for the machine-readable before/after summary.
function Get-GlbSummary([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $jsonLen = [BitConverter]::ToInt32($bytes, 12)
    $json = [Text.Encoding]::UTF8.GetString($bytes, 20, $jsonLen) | ConvertFrom-Json
    $count = { param($prop) if ($null -ne $json.$prop) { @($json.$prop).Count } else { 0 } }
    return [ordered]@{
        nodes       = & $count 'nodes'
        meshes      = & $count 'meshes'
        skins       = & $count 'skins'
        materials   = & $count 'materials'
        textures    = & $count 'textures'
        images      = & $count 'images'
        animations  = & $count 'animations'
        extensionsUsed = @($json.extensionsUsed)
        sceneRoots  = @($json.scenes[0].nodes).Count
    }
}

if (-not (Test-Path -LiteralPath $InputGlb)) { throw "Input GLB not found: $InputGlb" }
if (Test-Path -LiteralPath $WorkDir) { Remove-Item -Recurse -Force -LiteralPath $WorkDir }
New-Item -ItemType Directory -Force -Path $WorkDir, (Split-Path -Parent $ReportPath) | Out-Null

$report = [ordered]@{
    tool        = $CliPkg
    input       = $InputGlb
    output      = $OutputGlb
    inputBytes  = Get-FileSize $InputGlb
    inputSha256Before = (Get-FileHash -Algorithm SHA256 -LiteralPath $InputGlb).Hash
    steps       = @()
    startedAt   = (Get-Date).ToString("o")
}

$current = Join-Path $WorkDir "step0-input.glb"
Copy-Item -LiteralPath $InputGlb -Destination $current

function Invoke-Step {
    param(
        [string]$Name,
        [string]$NextFile,
        [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)][string[]]$StepArgs
    )
    $stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
    Write-Host "== $Name ==" -ForegroundColor Cyan
    Invoke-Gltf @StepArgs $current $NextFile
    $stopwatch.Stop()
    $script:report.steps += [ordered]@{
        step    = $Name
        output  = [IO.Path]::GetFileName($NextFile)
        bytes   = Get-FileSize $NextFile
        seconds = [math]::Round($stopwatch.Elapsed.TotalSeconds, 2)
    }
    $script:current = $NextFile
}

# 1. Inspect the source so the report carries before/after counts.
Write-Host "== inspect (source) ==" -ForegroundColor Cyan
Invoke-Gltf inspect $InputGlb --format md
$report.before = Get-GlbSummary $InputGlb

# 2. Resize cap (1024 ordinary; head allowance 2048 unused - see header).
Invoke-Step -Name "resize-1024" -NextFile (Join-Path $WorkDir "step1-resized.glb") `
    resize --width 1024 --height 1024

# 3+4. WebP conversion. The CLI --slots/--formats options take a single
# glob/value per flag (repeated flags keep only the last), so each texture
# slot gets its own pass. Data slots run first, losslessly; colour slots
# then run lossy q90. --formats defaults to "*" which is safe here because
# --slots restricts every pass to one slot type. This model has no
# emissive/occlusion textures, so those two passes are safe no-ops.
Invoke-Step -Name "webp-normal-lossless" -NextFile (Join-Path $WorkDir "step2-webp-normal.glb") `
    webp --slots normal --lossless true --effort 6
Invoke-Step -Name "webp-metallicroughness-lossless" -NextFile (Join-Path $WorkDir "step3-webp-mr.glb") `
    webp --slots metallicRoughness --lossless true --effort 6
Invoke-Step -Name "webp-occlusion-lossless" -NextFile (Join-Path $WorkDir "step4-webp-occ.glb") `
    webp --slots occlusion --lossless true --effort 6
Invoke-Step -Name "webp-basecolor-q90" -NextFile (Join-Path $WorkDir "step5-webp-base.glb") `
    webp --slots baseColor --quality 90 --effort 6
Invoke-Step -Name "webp-emissive-q90" -NextFile (Join-Path $WorkDir "step6-webp-emissive.glb") `
    webp --slots emissive --quality 90 --effort 6

# 5. Meshopt compression (high). No partition: hierarchy + single skin kept.
Invoke-Step -Name "meshopt-high" -NextFile (Join-Path $WorkDir "step7-meshopt.glb") `
    meshopt --level high

# Final inspect + publish.
Write-Host "== inspect (optimized) ==" -ForegroundColor Cyan
Invoke-Gltf inspect $current --format md
$report.after = Get-GlbSummary $current
$report.after.animationNames = @()
$animBytes = [IO.File]::ReadAllBytes($current)
$animJsonLen = [BitConverter]::ToInt32($animBytes, 12)
$animJson = [Text.Encoding]::UTF8.GetString($animBytes, 20, $animJsonLen) | ConvertFrom-Json
$report.after.animationNames = @($animJson.animations | ForEach-Object { $_.name })

$outFull = Join-Path $RepoRoot $OutputGlb
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outFull) | Out-Null
Copy-Item -Force -LiteralPath $current -Destination $outFull

$report.outputBytes = Get-FileSize $outFull
$report.inputSha256After = (Get-FileHash -Algorithm SHA256 -LiteralPath $InputGlb).Hash
$report.inputUnchanged = ($report.inputSha256Before -eq $report.inputSha256After)
$report.finishedAt = (Get-Date).ToString("o")

# Write UTF-8 without BOM (PS 5.1 Set-Content -Encoding utf8 emits a BOM
# that breaks strict JSON parsers).
[IO.File]::WriteAllText($ReportPath, ($report | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
Write-Host ""
Write-Host "Input : $($report.inputBytes) bytes"
Write-Host "Output: $($report.outputBytes) bytes -> $OutputGlb"
Write-Host "Report: $ReportPath"
if (-not $report.inputUnchanged) { throw "Source GLB changed during optimization - aborting." }
Remove-Item -Recurse -Force -LiteralPath $WorkDir
