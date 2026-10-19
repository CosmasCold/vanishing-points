$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$caseDir = Join-Path $root 'components\case01'
$terrainPath = Join-Path $caseDir 'StElmoLocationTerrain.tsx'

if (-not (Test-Path $terrainPath)) { throw "Could not find $terrainPath. Extract this package into the project root." }
foreach ($name in @('StElmoJettyBushRecovery.tsx','StElmoBurnedGroundTrail.tsx')) {
  if (-not (Test-Path (Join-Path $caseDir $name))) { throw "Missing recovery component: $name" }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "$terrainPath.recovery-backup-$stamp"
Copy-Item $terrainPath $backup -Force
$text = Get-Content $terrainPath -Raw
$newLine = [Environment]::NewLine

$jettyImport = 'import StElmoJettyBushRecovery from "./StElmoJettyBushRecovery";'
$trailImport = 'import StElmoBurnedGroundTrail from "./StElmoBurnedGroundTrail";'
if ($text -notmatch [regex]::Escape($jettyImport)) {
  $text = $text.Replace('"use client";', '"use client";' + $newLine + $newLine + $jettyImport)
}
if ($text -notmatch [regex]::Escape($trailImport)) {
  $text = $text.Replace('"use client";', '"use client";' + $newLine + $newLine + $trailImport)
}

if ($text -notmatch '<StElmoJettyBushRecovery\s*/>') {
  $pattern = '(?s)(<mesh\s+name="st-elmo-primary-ground".*?</mesh>)'
  if (-not [regex]::IsMatch($text, $pattern)) { throw 'Could not find st-elmo-primary-ground.' }
  $text = [regex]::Replace($text, $pattern, { param($m) $m.Groups[1].Value + $newLine + '      <StElmoJettyBushRecovery />' }, 1)
}
if ($text -notmatch '<StElmoBurnedGroundTrail\s*/>') {
  $pattern = '(?s)(<StElmoJettyBushRecovery\s*/>)'
  if (-not [regex]::IsMatch($text, $pattern)) { throw 'Could not find the inserted jetty recovery component.' }
  $text = [regex]::Replace($text, $pattern, { param($m) $m.Groups[1].Value + $newLine + '      <StElmoBurnedGroundTrail />' }, 1)
}

Set-Content -Path $terrainPath -Value $text -Encoding UTF8
Write-Host "Installed St. Elmo visual recovery. Backup: $backup" -ForegroundColor Green
Write-Host 'Run after stopping the dev server:'
Write-Host '  Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue'
Write-Host '  npm run dev'
