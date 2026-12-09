param([switch]$NoGame)
. (Join-Path $PSScriptRoot 'tools\Common.ps1')
$tools = Get-TrainerTools
$health = Get-TrainerHealth
if ($health -and $health.root -ne $TrainerRoot) { throw 'Port 27068 belongs to a different trainer. Stop it first.' }
if (-not $health) {
    $hostScript = Join-Path $PSScriptRoot 'tools\host.mjs'
    Start-Process -FilePath $tools.node -ArgumentList @('"' + $hostScript + '"') -WorkingDirectory $TrainerRoot -WindowStyle Hidden
}
$limit = (Get-Date).AddSeconds(90)
do {
    $health = Get-TrainerHealth
    if ($health.failure) { throw $health.failure }
    if ($health.ready) { break }
    if ((Get-Date) -gt $limit) { throw 'Server startup timed out. See .runtime\launcher.log and %LOCALAPPDATA%\modlock\server.log.' }
    Start-Sleep -Milliseconds 500
} while ($true)
if (-not (Get-Process -Name deadlock -ErrorAction SilentlyContinue)) {
    # The server prepares its renderer first; then the Escape menu carries it too.
    & (Join-Path $PSScriptRoot 'Install-Trainer.ps1') -MenuOnly
}
if (-not $NoGame -and -not (Get-Process -Name deadlock -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $tools.steam -ArgumentList @('-applaunch', '1422450', '-console', '-condebug')
}
Write-Host 'Trainer ready. Click Counterspell Trainer in the main menu.'
