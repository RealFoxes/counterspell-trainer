param([switch]$MenuOnly)
. (Join-Path $PSScriptRoot 'tools\Common.ps1')
$tools = Get-TrainerTools
if (Get-Process -Name deadlock -ErrorAction SilentlyContinue) { throw 'Close Deadlock before installing the menu button, then run Install-Trainer.cmd again.' }
if (-not $MenuOnly -or -not (Test-Path -LiteralPath (Join-Path $TrainerRoot 'build\mod.json'))) {
    Push-Location $TrainerRoot
    try { & $tools.modlock build; if ($LASTEXITCODE -ne 0) { throw 'Trainer build failed.' } } finally { Pop-Location }
}
& (Join-Path $PSScriptRoot 'tools\Build-Menu.ps1') | Out-Null
$citadel = Join-Path $tools.game 'game\citadel'
$infoPath = Join-Path $citadel 'gameinfo.gi'
$info = [IO.File]::ReadAllText($infoPath)
$original = $info
$info = [regex]::Replace($info, '(?ms)^\s*// COUNTERSPELL TRAINER BEGIN\r?\n.*?// COUNTERSPELL TRAINER END\r?\n?', '')
$block = "`r`n            // COUNTERSPELL TRAINER BEGIN`r`n            Game                citadel/counterspell_trainer_menu`r`n            // COUNTERSPELL TRAINER END`r`n"
$search = [regex]::new('(SearchPaths\s*\{)')
if (-not $search.IsMatch($info)) { throw 'SearchPaths not found. No game files were modified.' }
$info = $search.Replace($info, ('$1' + $block), 1)
$backup = Join-Path $TrainerRuntime ('gameinfo.before-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.gi')
[IO.File]::WriteAllText($backup, $original, (New-Object Text.UTF8Encoding($false)))
$destination = Join-Path $citadel 'counterspell_trainer_menu'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Copy-Item -LiteralPath (Join-Path $TrainerRuntime 'counterspell-menu.vpk') -Destination (Join-Path $destination 'pak01_dir.vpk') -Force
[IO.File]::WriteAllText($infoPath, $info, (New-Object Text.UTF8Encoding($false)))
Write-Host 'Installed. Run Start-Trainer.cmd, then click Counterspell Trainer in the Deadlock main menu.'
