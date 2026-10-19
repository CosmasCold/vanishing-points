$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$case01 = Join-Path $root 'components\case01'

if (-not (Test-Path $case01)) {
  throw "Could not find components\case01 under $root. Run this script from the Vanishing Points project root."
}

function Backup-Once([string]$path) {
  if (-not (Test-Path $path)) { return }
  $backup = "$path.before-fog-bush-fix"
  if (-not (Test-Path $backup)) {
    Copy-Item -LiteralPath $path -Destination $backup
    Write-Host "Backup: $backup"
  }
}

function Add-ImportOnce([string]$path, [string]$anchor, [string]$importLine, [string]$description) {
  $text = Get-Content -LiteralPath $path -Raw
  if ($text.Contains($importLine)) {
    Write-Host "Already present: $description"
    return
  }
  $index = $text.IndexOf($anchor)
  if ($index -lt 0) {
    throw "Could not find insertion anchor for $description in $path"
  }
  $newText = $text.Replace($anchor, $anchor + "`r`n" + $importLine)
  Set-Content -LiteralPath $path -Value $newText -NoNewline
  Write-Host "Added: $description"
}

# Restore the existing ThinVolumetricFog pass. This does not remove or alter
# fogExp2, rain, droplets, Bloom, ACES tone mapping, Vignette, or other passes.
$fogSource = Join-Path $root 'ThinVolumetricFog.tsx'
$environment = Join-Path $case01 'StElmoEnvironment.tsx'

if (-not (Test-Path $fogSource)) {
  throw "ThinVolumetricFog.tsx is missing from the project root after extraction."
}
if (-not (Test-Path $environment)) {
  throw "Could not find StElmoEnvironment.tsx."
}

Backup-Once $environment

Add-ImportOnce `
  $environment `
  'import ColdBreath from "./ColdBreath";' `
  'import ThinVolumetricFog from "./ThinVolumetricFog";' `
  'ThinVolumetricFog import'

$envText = Get-Content -LiteralPath $environment -Raw
if (-not $envText.Contains('<ThinVolumetricFog />')) {
  $fogAnchor = '      <ColdBreath />'
  if (-not $envText.Contains($fogAnchor)) {
    throw 'Could not find the ColdBreath render anchor in StElmoEnvironment.tsx.'
  }
  $envText = $envText.Replace($fogAnchor, "      <ThinVolumetricFog />`r`n`r`n$fogAnchor")
  Set-Content -LiteralPath $environment -Value $envText -NoNewline
  Write-Host 'Added: ThinVolumetricFog render'
} else {
  Write-Host 'Already present: ThinVolumetricFog render'
}

# Add extra native bush coverage on the LANDWARD side of the jetty only.
# The authored coastal lip is around z=15.15. The new component enforces a
# strict z guard below that lip, so these bushes cannot spill into the ocean-side
# rocky apron. Existing recovered bushes remain untouched.
$fillSource = Join-Path $root 'StElmoJettyBushLandwardFill.tsx'
$terrain = Join-Path $case01 'StElmoLocationTerrain.tsx'

if (-not (Test-Path $fillSource)) {
  throw "StElmoJettyBushLandwardFill.tsx is missing from the project root after extraction."
}
if (-not (Test-Path $terrain)) {
  throw "Could not find StElmoLocationTerrain.tsx."
}

Backup-Once $terrain

Add-ImportOnce `
  $terrain `
  'import StElmoJettyBushRecovery from "./StElmoJettyBushRecovery";' `
  'import StElmoJettyBushLandwardFill from "./StElmoJettyBushLandwardFill";' `
  'StElmoJettyBushLandwardFill import'

$terrainText = Get-Content -LiteralPath $terrain -Raw
if (-not $terrainText.Contains('<StElmoJettyBushLandwardFill />')) {
  $anchor = '      <StElmoJettyBushRecovery />'
  if (-not $terrainText.Contains($anchor)) {
    throw 'Could not find the existing StElmoJettyBushRecovery render. I am not modifying the terrain file without that existing recovery layer.'
  }
  $terrainText = $terrainText.Replace($anchor, $anchor + "`r`n      <StElmoJettyBushLandwardFill />")
  Set-Content -LiteralPath $terrain -Value $terrainText -NoNewline
  Write-Host 'Added: StElmoJettyBushLandwardFill render'
} else {
  Write-Host 'Already present: StElmoJettyBushLandwardFill render'
}

Write-Host ''
Write-Host 'St. Elmo fog + landward jetty bush fill installed.' -ForegroundColor Green
Write-Host 'Existing terrain, jetty rocks, recovered bushes, and post-processing were left in place.'
