param([switch]$Stock, [string]$OutputFile, [string]$WorkRoot)
. (Join-Path $PSScriptRoot 'Common.ps1')
$tools = Get-TrainerTools
$menuWork = if ($WorkRoot) { [IO.Path]::GetFullPath($WorkRoot) } else { $TrainerRuntime }
$menuRoot = Join-Path $menuWork 'menu-source'
$layoutDir = Join-Path $menuRoot 'panorama\layout'
New-Item -ItemType Directory -Force -Path $layoutDir | Out-Null
$layoutResource = 'panorama/layout/hud_escape_menu.vxml_c'
# Read the layout that the game actually mounts, including existing UI mods.
# Filesystem logs use pakNN.vpk aliases even when the disk file is pakNN_dir.vpk.
$archives = [Collections.Generic.List[string]]::new()
$gameLog = Join-Path $tools.game 'game\citadel\console.log'
if (-not $Stock -and (Test-Path -LiteralPath $gameLog)) {
    $logStream = [IO.File]::Open($gameLog, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    $logReader = New-Object IO.StreamReader($logStream, [Text.Encoding]::UTF8)
    try { $logText = $logReader.ReadToEnd() } finally { $logReader.Dispose() }
    foreach ($match in [regex]::Matches($logText, '\[Filesystem\]\s+GAME\s+"([^"]+\.vpk)"\s+\(vpk\)')) {
        $candidate = $match.Groups[1].Value
        if ($candidate -like '*\counterspell_trainer_menu\*') { continue }
        if (-not (Test-Path -LiteralPath $candidate)) { $candidate = $candidate -replace '\.vpk$', '_dir.vpk' }
        if ((Test-Path -LiteralPath $candidate) -and -not $archives.Contains($candidate)) { $archives.Add($candidate) }
    }
}
$addons = Join-Path $tools.game 'game\citadel\addons'
if (-not $Stock -and (Test-Path -LiteralPath $addons)) {
    foreach ($archiveFile in (Get-ChildItem -LiteralPath $addons -Filter '*.vpk' -File | Sort-Object Name)) {
        if (-not $archives.Contains($archiveFile.FullName)) { $archives.Add($archiveFile.FullName) }
    }
}
$stockArchive = Join-Path $tools.game 'game\citadel\pak01_dir.vpk'
if (-not $archives.Contains($stockArchive)) { $archives.Add($stockArchive) }
$sourceArchive = $null
foreach ($candidate in $archives) {
    $entries = & $tools.modlock vpk list $candidate
    if ($LASTEXITCODE -ne 0) { throw "Could not inspect $candidate" }
    if ($entries -match ('\s' + [regex]::Escape($layoutResource) + '$')) { $sourceArchive = $candidate; break }
}
if (-not $sourceArchive) { throw 'The active Escape menu layout was not found. No game files were modified.' }
$xmlLines = & $tools.modlock panorama decompile --archive $sourceArchive $layoutResource
if ($LASTEXITCODE -ne 0) { throw 'Could not decompile the Escape menu.' }
$xml = $xmlLines -join "`n"
[xml]$document = $xml
$menuNode = $document.SelectSingleNode('/root/CitadelHudEscapeMenu/Panel[@id="LeftStripe"]/Panel[@id="Menu"]')
if (-not $menuNode) { throw 'Escape menu structure changed: LeftStripe/Menu was not found.' }
$newButton = @'
<Button id="CounterspellTrainer" class="nav_menu_item primary" style="visibility: visible; opacity: 1; horizontal-align: left; vertical-align: top; margin: 48px 0px 0px 0px; width: 420px; height: 52px; padding: 8px 16px; background-color: #39264fea; border: 1px solid #9670c8; border-radius: 5px;" onactivate="$.CounterspellTrainerConnect();" onmouseover="CitadelUIShowTextTooltip('Counterspell Trainer: local practice server');" onmouseout="CitadelUIHideTextTooltip()">
  <Label text="Counterspell Trainer" class="menuButtonLabel" style="color: #dfc8ff; font-size: 28px; opacity: 1; vertical-align: center;" />
</Button>
'@
$fragment = $document.CreateDocumentFragment()
$fragment.InnerXml = $newButton
$menuNode.PrependChild($fragment) | Out-Null
$scripts = $document.SelectSingleNode('/root/scripts')
if (-not $scripts) {
    $scripts = $document.CreateElement('scripts')
    $document.DocumentElement.InsertBefore($scripts, $document.SelectSingleNode('/root/CitadelHudEscapeMenu')) | Out-Null
}
$include = $document.CreateElement('include')
$include.SetAttribute('src', 'file://{resources}/scripts/counterspell_trainer_menu.js')
$scripts.AppendChild($include) | Out-Null
$legacyLayout = Join-Path $layoutDir 'dashboard.xml'
if (Test-Path -LiteralPath $legacyLayout) { Remove-Item -LiteralPath $legacyLayout }
[IO.File]::WriteAllText((Join-Path $layoutDir 'hud_escape_menu.xml'), $document.OuterXml, (New-Object Text.UTF8Encoding($false)))
$scriptDir = Join-Path $menuRoot 'panorama\scripts'
New-Item -ItemType Directory -Force -Path $scriptDir | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'menu-diagnostics.js') -Destination (Join-Path $scriptDir 'counterspell_trainer_menu.js') -Force
$metadata = [pscustomobject]@{ revision = 4; resource = $layoutResource; sourceArchive = $sourceArchive; sourceArchiveModified = (Get-Item -LiteralPath $sourceArchive).LastWriteTimeUtc.ToString('o'); existingScriptIncludes = $scripts.SelectNodes('include').Count - 1; rendererArchive = $null }
[IO.File]::WriteAllText((Join-Path $menuWork 'menu-source.json'), ($metadata | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
$vpk = if ($OutputFile) { [IO.Path]::GetFullPath($OutputFile) } else { Join-Path $TrainerRuntime 'counterspell-menu.vpk' }
& $tools.modlock panorama compile $menuRoot -o $vpk
if ($LASTEXITCODE -ne 0) { throw 'Menu compilation failed.' }
# Hyperline also replaces latest_news, which normally boots Modlock's renderer.
# Carry the official renderer resources and boot it from our button if absent.
$rendererRoot = Join-Path $tools.game 'game\citadel\modlock_dev'
$rendererArchive = $null
if (Test-Path -LiteralPath $rendererRoot) {
    foreach ($candidate in (Get-ChildItem -LiteralPath $rendererRoot -Filter '*.vpk' -File -Recurse | Sort-Object LastWriteTimeUtc -Descending)) {
        $entries = & $tools.modlock vpk list $candidate.FullName
        if ($entries -match '\spanorama/layout/modlock/ui\.vxml_c$') { $rendererArchive = $candidate.FullName; break }
    }
}
if ($rendererArchive) {
    $stageRoot = Join-Path $menuWork 'menu-package'
    & $tools.modlock vpk unpack $vpk $stageRoot
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage the menu package.' }
    & $tools.modlock vpk unpack $rendererArchive $stageRoot 'panorama/layout/modlock' 'panorama/scripts/modlock/ui.vjs_c' 'panorama/scripts/modlock/layout.vjs_c'
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage the official interface renderer.' }
    & $tools.modlock vpk pack $stageRoot $vpk
    if ($LASTEXITCODE -ne 0) { throw 'Could not pack the menu and interface resources.' }
    $metadata.rendererArchive = $rendererArchive
} else { Write-Warning 'Interface renderer is not prepared yet. Start-Trainer.cmd will prepare it before launching the game.' }
[IO.File]::WriteAllText((Join-Path $menuWork 'menu-source.json'), ($metadata | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
Write-Output $vpk
