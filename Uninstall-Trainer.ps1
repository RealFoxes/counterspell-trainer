. (Join-Path $PSScriptRoot 'tools\Common.ps1')
if (Get-Process -Name deadlock -ErrorAction SilentlyContinue) { throw 'Close Deadlock before removing the menu button.' }
& (Join-Path $PSScriptRoot 'Stop-Trainer.ps1')
$tools = Get-TrainerTools
$infoPath = Join-Path $tools.game 'game\citadel\gameinfo.gi'
$info = [IO.File]::ReadAllText($infoPath)
$info = [regex]::Replace($info, '(?ms)^\s*// COUNTERSPELL TRAINER BEGIN\r?\n.*?// COUNTERSPELL TRAINER END\r?\n?', '')
[IO.File]::WriteAllText($infoPath, $info, (New-Object Text.UTF8Encoding($false)))
Write-Host 'Trainer menu unmounted. Other gameinfo changes were preserved.'
