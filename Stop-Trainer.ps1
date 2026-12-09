. (Join-Path $PSScriptRoot 'tools\Common.ps1')
$health = Get-TrainerHealth
if (-not $health) { Write-Host 'Trainer is already stopped.'; return }
if ($health.root -ne $TrainerRoot) { throw 'A different trainer owns the port. Nothing was stopped.' }
Invoke-RestMethod -Uri 'http://127.0.0.1:27068/stop' -Method Post -Headers @{ 'X-Trainer-Control' = 'stop' } -TimeoutSec 3 | Out-Null
Write-Host 'Trainer stopped.'
