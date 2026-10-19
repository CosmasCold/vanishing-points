$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$terrainPath = Join-Path $root 'components\case01\StElmoLocationTerrain.tsx'

if (-not (Test-Path $terrainPath)) {
  throw "Could not find $terrainPath. Extract this package into the project root."
}

$text = Get-Content $terrainPath -Raw
$changed = $false
$newLine = [Environment]::NewLine

$patterns = @(
  '\r?\nimport StElmoBurnedGroundTrail from "\./StElmoBurnedGroundTrail";',
  '\r?\n\s*<StElmoBurnedGroundTrail\s*/>',
  '\r?\nimport StElmoBurnedGroundTrail from ''\./StElmoBurnedGroundTrail'';',
  '\r?\n\s*<StElmoBurnedGroundTrail\s*/>'
)

foreach ($pattern in $patterns) {
  $updated = [regex]::Replace($text, $pattern, '', 1)
  if ($updated -ne $text) {
    $text = $updated
    $changed = $true
  }
}

# Also remove a generated recovery import if it was introduced with single quotes.
$text2 = [regex]::Replace($text, '\r?\nimport StElmoBurnedGroundTrail from ["'']\./StElmoBurnedGroundTrail["''];', '', 1)
if ($text2 -ne $text) {
  $text = $text2
  $changed = $true
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "$terrainPath.pre-trail-cleanup-$stamp"
Copy-Item $terrainPath $backup -Force

Set-Content -Path $terrainPath -Value $text -Encoding UTF8

if ($changed) {
  Write-Host 'Removed the standalone burned-ground overlay.' -ForegroundColor Green
  Write-Host 'The authored burned-ground trail in StElmoLocationTerrain is left intact.' -ForegroundColor Green
} else {
  Write-Host 'No standalone burned-ground overlay reference was found. No terrain changes were made.' -ForegroundColor Yellow
}
Write-Host "Backup: $backup" -ForegroundColor Cyan
Write-Host ''
Write-Host 'Then run:'
Write-Host '  Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue'
Write-Host '  npm run dev'
