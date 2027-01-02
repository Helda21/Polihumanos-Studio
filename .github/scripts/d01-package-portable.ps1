param(
  [Parameter(Mandatory=$true)][string]$StageRoot,
  [Parameter(Mandatory=$true)][string]$OutputDirectory,
  [Parameter(Mandatory=$true)][string]$SmokeDirectory,
  [switch]$SkipStartupSmoke
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stageRootFull = [IO.Path]::GetFullPath($StageRoot)
$manifestPath = Join-Path $stageRootFull 'portable-stage-manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "Missing stage manifest: $manifestPath" }
$stageManifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($stageManifest.schemaVersion -ne 1) { throw 'Unsupported stage manifest schema' }
if ($stageManifest.kdenliveCommit -ne '21698b5ea67adb8276dc8223ed6d448bcde3750e') { throw 'Stage manifest Kdenlive commit mismatch' }
if ($stageManifest.craftCommit -ne 'c36b04b18e2b1b36744e8695852c8c07a375545d') { throw 'Stage manifest Craft commit mismatch' }
$portableName = [string]$stageManifest.portableRoot
if ([string]::IsNullOrWhiteSpace($portableName) -or [IO.Path]::IsPathRooted($portableName) -or $portableName.Contains('..') -or $portableName.Contains('/') -or $portableName.Contains('\')) {
  throw "Unsafe portableRoot in stage manifest: $portableName"
}
$portableRoot = [IO.Path]::GetFullPath((Join-Path $stageRootFull $portableName))
$stagePrefix = $stageRootFull.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
if (-not $portableRoot.StartsWith($stagePrefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Portable root escaped stage root' }
if (-not (Test-Path -LiteralPath $portableRoot -PathType Container)) { throw "Portable root missing: $portableRoot" }
$exePath = Join-Path $portableRoot 'bin\kdenlive.exe'
if (-not (Test-Path -LiteralPath $exePath -PathType Leaf)) { throw "Expected executable missing: $exePath" }
$expected = @($stageManifest.files)
if ($expected.Count -eq 0) { throw 'Stage manifest has no files' }
$expectedByPath = [Collections.Generic.Dictionary[string,object]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($item in $expected) {
  $rel = ([string]$item.path).Replace('\','/')
  if ([string]::IsNullOrWhiteSpace($rel) -or [IO.Path]::IsPathRooted($rel) -or $rel -match '(^|/)\.\.(/|$)' -or $rel.StartsWith('/')) {
    throw "Unsafe manifest file path: $rel"
  }
  if ($expectedByPath.ContainsKey($rel)) { throw "Duplicate manifest path: $rel" }
  $expectedByPath.Add($rel,$item)
}
$actualFiles = @(Get-ChildItem -LiteralPath $portableRoot -Recurse -Force)
foreach ($entry in $actualFiles) {
  if (($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Reparse point not allowed in portable stage: $($entry.FullName)" }
  $full = [IO.Path]::GetFullPath($entry.FullName)
  if (-not $full.StartsWith($portableRoot.TrimEnd([IO.Path]::DirectorySeparatorChar)+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) {
    throw "Stage path escaped portable root: $full"
  }
}
$actualRegularFiles = @($actualFiles | Where-Object { -not $_.PSIsContainer })
if ($actualRegularFiles.Count -ne $expectedByPath.Count) { throw "Stage inventory count differs from manifest: $($actualRegularFiles.Count) vs $($expectedByPath.Count)" }
foreach ($file in $actualRegularFiles) {
  $rel = $file.FullName.Substring($portableRoot.TrimEnd([IO.Path]::DirectorySeparatorChar).Length+1).Replace('\','/')
  if (-not $expectedByPath.ContainsKey($rel)) { throw "Unlisted file in stage: $rel" }
  $want = $expectedByPath[$rel]
  if ([int64]$file.Length -ne [int64]$want.sizeBytes) { throw "Stage size mismatch: $rel" }
  $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($hash -ne ([string]$want.sha256).ToLowerInvariant()) { throw "Stage SHA-256 mismatch: $rel" }
}
if (-not (Test-Path -LiteralPath $OutputDirectory)) { New-Item -ItemType Directory -Path $OutputDirectory | Out-Null }
if (-not (Test-Path -LiteralPath $SmokeDirectory)) { New-Item -ItemType Directory -Path $SmokeDirectory | Out-Null }
$outFull = [IO.Path]::GetFullPath($OutputDirectory)
$smokeFull = [IO.Path]::GetFullPath($SmokeDirectory)
$launcherName = 'Kdenlive Portable.cmd'
$launcherPath = Join-Path $portableRoot $launcherName
if (Test-Path -LiteralPath $launcherPath) { throw "Refusing to overwrite launcher in portable stage: $launcherPath" }
$launcherContent = "@echo off`r`nsetlocal`r`nset `"KDENLIVE_ROOT=%~dp0`"`r`nset `"PATH=%KDENLIVE_ROOT%bin;%KDENLIVE_ROOT%mingw64\bin;%KDENLIVE_ROOT%lib;%SystemRoot%\System32;%SystemRoot%;%SystemRoot%\System32\Wbem`"`r`n`"%KDENLIVE_ROOT%bin\kdenlive.exe`" %*`r`nexit /b %errorlevel%`r`n"
[IO.File]::WriteAllText($launcherPath,$launcherContent,[Text.Encoding]::ASCII)
$launcherItem = [pscustomobject]@{ path=$launcherName; sizeBytes=[int64](Get-Item -LiteralPath $launcherPath).Length; sha256=(Get-FileHash -LiteralPath $launcherPath -Algorithm SHA256).Hash.ToLowerInvariant() }
if ($expectedByPath.ContainsKey($launcherName)) { throw "Launcher unexpectedly exists in stage manifest: $launcherName" }
$expectedByPath.Add($launcherName,$launcherItem)
$expected = @($expected) + $launcherItem
$zipName = 'Kdenlive-26.12.0-Windows-x64-Portable.zip'
$zipPath = Join-Path $outFull $zipName
$externalManifestPath = Join-Path $outFull 'Kdenlive-26.12.0-Windows-x64-Portable.manifest.json'
$checksumsPath = Join-Path $outFull 'SHA256SUMS.txt'
foreach ($p in @($zipPath,$externalManifestPath,$checksumsPath)) {
  if (Test-Path -LiteralPath $p) { throw "Refusing to overwrite existing output: $p" }
}
[IO.Compression.ZipFile]::CreateFromDirectory($portableRoot,$zipPath,[IO.Compression.CompressionLevel]::Optimal,$true)
$archive = [IO.Compression.ZipFile]::OpenRead($zipPath)
try {
  $fileEntries = @($archive.Entries | Where-Object { -not [string]::IsNullOrEmpty($_.Name) })
  if ($fileEntries.Count -ne $expectedByPath.Count) { throw "ZIP file count differs from stage: $($fileEntries.Count) vs $($expectedByPath.Count)" }
  foreach ($entry in $fileEntries) {
    $name = $entry.FullName.Replace('\','/')
    if ($name.StartsWith('/') -or $name -match '(^|/)\.\.(/|$)' -or $name -match '^[A-Za-z]:') { throw "Unsafe ZIP entry: $name" }
    $prefix = $portableName + '/'
    if (-not $name.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw "Unexpected ZIP root: $name" }
    $rel = $name.Substring($prefix.Length)
    if (-not $expectedByPath.ContainsKey($rel)) { throw "Unexpected ZIP file: $rel" }
    $entryStream = $entry.Open()
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $entryHash = ([BitConverter]::ToString($sha.ComputeHash($entryStream))).Replace('-','').ToLowerInvariant() }
    finally { $entryStream.Dispose(); $sha.Dispose() }
    if ($entryHash -ne ([string]$expectedByPath[$rel].sha256).ToLowerInvariant()) { throw "ZIP entry hash mismatch: $rel" }
  }
} finally { $archive.Dispose() }
$extractPath = Join-Path $smokeFull 'Portable Kdenlive Smoke Path'
if (Test-Path -LiteralPath $extractPath) { throw "Refusing to reuse smoke path: $extractPath" }
[IO.Compression.ZipFile]::ExtractToDirectory($zipPath,$extractPath)
$extractedRoot = Join-Path $extractPath $portableName
$extractedExe = Join-Path $extractedRoot 'bin\kdenlive.exe'
if (-not (Test-Path -LiteralPath $extractedExe -PathType Leaf)) { throw 'Extracted Kdenlive executable missing' }
foreach ($item in $expected) {
  $rel = ([string]$item.path).Replace('/',[IO.Path]::DirectorySeparatorChar)
  $p = Join-Path $extractedRoot $rel
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Extracted file missing: $rel" }
  if ((Get-Item -LiteralPath $p).Length -ne [int64]$item.sizeBytes) { throw "Extracted size mismatch: $rel" }
  if ((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() -ne ([string]$item.sha256).ToLowerInvariant()) { throw "Extracted SHA-256 mismatch: $rel" }
}
$startup = [ordered]@{ skipped=[bool]$SkipStartupSmoke; versionExitCode=$null; versionOutput=''; processStayedAlive=$null; mainWindowHandle=$null; note='' }
$startupFailure = $null
if (-not $SkipStartupSmoke) {
  try {
    $systemPath = "$env:WINDIR\System32;$env:WINDIR;$env:WINDIR\System32\Wbem"
    $portablePath = "$extractedRoot\bin;$extractedRoot\mingw64\bin;$extractedRoot\lib;$systemPath"
    $versionInfo = [Diagnostics.ProcessStartInfo]::new()
    $versionInfo.FileName = $extractedExe
    $versionInfo.WorkingDirectory = $extractedRoot
    $versionInfo.UseShellExecute = $false
    $versionInfo.RedirectStandardOutput = $true
    $versionInfo.RedirectStandardError = $true
    $versionInfo.Environment['PATH'] = $portablePath
    $versionInfo.ArgumentList.Add('--version')
    $versionProcess = [Diagnostics.Process]::Start($versionInfo)
    if (-not $versionProcess.WaitForExit(60000)) { $versionProcess.Kill($true); throw 'Version smoke timed out' }
    $versionOutput = $versionProcess.StandardOutput.ReadToEnd() + $versionProcess.StandardError.ReadToEnd()
    $startup.versionExitCode = $versionProcess.ExitCode
    $startup.versionOutput = $versionOutput.Trim()
    $versionProcess.Dispose()
    if ($startup.versionExitCode -ne 0) { throw "Portable --version smoke failed: $($startup.versionExitCode) $($startup.versionOutput)" }
    $profileRoot = Join-Path $smokeFull 'isolated-user-profile'
    $appData = Join-Path $profileRoot 'Roaming'
    $localAppData = Join-Path $profileRoot 'Local'
    New-Item -ItemType Directory -Path $appData,$localAppData | Out-Null
    $guiInfo = [Diagnostics.ProcessStartInfo]::new()
    $guiInfo.FileName = $extractedExe
    $guiInfo.WorkingDirectory = $extractedRoot
    $guiInfo.UseShellExecute = $false
    $guiInfo.Environment['PATH'] = $portablePath
    $guiInfo.Environment['APPDATA'] = $appData
    $guiInfo.Environment['LOCALAPPDATA'] = $localAppData
    $guiProcess = [Diagnostics.Process]::Start($guiInfo)
    $startup.processStayedAlive = -not $guiProcess.WaitForExit(20000)
    if ($guiProcess.HasExited) { throw "Kdenlive exited during startup smoke with code $($guiProcess.ExitCode)" }
    $guiProcess.Refresh()
    $startup.mainWindowHandle = [int64]$guiProcess.MainWindowHandle
    if (-not $guiProcess.CloseMainWindow()) {
      $guiProcess.Kill($true)
    } elseif (-not $guiProcess.WaitForExit(10000)) {
      $guiProcess.Kill($true)
    }
    $guiProcess.Dispose()
    $startup.note = 'Process remained alive for 20 seconds after launch with PATH limited to portable bin, mingw64 bin, lib, and Windows system paths. A zero window handle is not GUI acceptance.'
  } catch {
    $startupFailure = $_.Exception.Message
    $startup.note = "Startup smoke failed: $startupFailure"
  }
}
$zipItem = Get-Item -LiteralPath $zipPath
$zipSha = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
$manifest = [ordered]@{
  schemaVersion = 1
  product = 'Kdenlive 26.12.0 Windows x64 Portable'
  kdenliveCommit = [string]$stageManifest.kdenliveCommit
  craftCommit = [string]$stageManifest.craftCommit
  runId = $env:GITHUB_RUN_ID
  stageManifestSha256 = (Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant()
  archive = $zipItem.Name
  archiveSizeBytes = [int64]$zipItem.Length
  archiveSha256 = $zipSha
  launcher = $launcherName
  startupFailure = $startupFailure
  fileCount = $expectedByPath.Count
  files = @($expected | ForEach-Object { [ordered]@{ path=$_.path; sizeBytes=[int64]$_.sizeBytes; sha256=$_.sha256 } })
  startupSmoke = $startup
  humanAcceptance = 'PENDING'
}
[IO.File]::WriteAllText($externalManifestPath,($manifest | ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($checksumsPath,($zipSha+'  '+$zipName+[Environment]::NewLine),[Text.Encoding]::ASCII)
Write-Output ($manifest | ConvertTo-Json -Depth 8)
if ($startupFailure) { throw "Portable startup smoke failed after ZIP integrity checks: $startupFailure" }

