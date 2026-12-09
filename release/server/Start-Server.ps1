param([ValidateRange(1024,65535)][int]$Port = 27067, [ValidateRange(1024,65535)][int]$ControlPort = 27068)
. (Join-Path $PSScriptRoot 'tools\Common.ps1')
if ($Port -eq $ControlPort) { throw 'The game and control ports must be different.' }
$manifest = Get-Content -LiteralPath (Join-Path $ReleaseRoot 'release.json') -Raw | ConvertFrom-Json
$command = Join-Path $ReleaseRoot 'runtime\modlock.exe'
if (-not (Test-Path -LiteralPath $command) -or -not (Test-Path -LiteralPath (Join-Path $ReleaseRoot 'mod\mod.js'))) { throw 'Extract the whole server ZIP into a folder before starting it.' }
if ((Get-FileHash -LiteralPath $command -Algorithm SHA256).Hash.ToLowerInvariant() -ne $manifest.modlock.sha256) { throw 'modlock.exe differs from the release. Extract a fresh copy of the server ZIP.' }
$health = Get-ServerHealth $ControlPort
Assert-ServerOwner $health
$helper = $null
if (-not $health) {
    New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
    $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $PSScriptRoot 'tools\ServerHost.ps1') + '"'), '-Port', $Port, '-ControlPort', $ControlPort)
    $helper = Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -ArgumentList $arguments -WorkingDirectory $ReleaseRoot -WindowStyle Hidden -PassThru
}
Write-Host 'Starting Counterspell Trainer. First launch may download the matching Modlock runtime.'
$deadline = (Get-Date).AddMinutes(3)
$nextNotice = (Get-Date).AddSeconds(15)
do {
    $health = Get-ServerHealth $ControlPort
    Assert-ServerOwner $health
    if ($health.failure) { throw $health.failure }
    if ($health.ready) { break }
    if ($helper -and $helper.HasExited) { throw "Server stopped during startup. See $RuntimeRoot\server.log" }
    if ((Get-Date) -gt $deadline) { throw "Server startup timed out. See $RuntimeRoot\server.log. Stop-Server.cmd can stop the pending startup." }
    if ((Get-Date) -gt $nextNotice) { Write-Host 'Still preparing the server...'; $nextNotice = (Get-Date).AddSeconds(15) }
    Start-Sleep -Milliseconds 300
} while ($true)
Write-Host 'Server ready. In DMM enable the Counterspell Trainer menu addon and choose Launch Modded.'
Write-Host 'In the hideout: Esc > Counterspell Trainer. Hold Tab to configure.'
