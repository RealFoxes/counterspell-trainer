param([ValidateRange(1024,65535)][int]$ControlPort = 27068)
. (Join-Path $PSScriptRoot 'tools\Common.ps1')
$health = Get-ServerHealth $ControlPort
if (-not $health) { Write-Host 'Trainer server is already stopped.'; return }
Assert-ServerOwner $health
$hostProcess = $null
try { $hostProcess = [Diagnostics.Process]::GetProcessById([int]$health.pid) } catch { }
Invoke-RestMethod -Uri "http://127.0.0.1:$ControlPort/stop" -Method Post -Headers @{ 'X-Trainer-Control' = 'stop' } -UseBasicParsing -TimeoutSec 3 | Out-Null
$deadline = (Get-Date).AddSeconds(10)
do { Start-Sleep -Milliseconds 200; $health = Get-ServerHealth $ControlPort } while ($health -and (Get-Date) -lt $deadline)
if ($health) { throw 'The server has not stopped yet. See .runtime\server.log.' }
if ($hostProcess -and -not $hostProcess.WaitForExit(10000)) { throw 'The server host is still shutting down. See .runtime\server.log.' }
Write-Host 'Trainer server stopped.'
