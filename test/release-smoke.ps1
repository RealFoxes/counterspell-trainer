param([string]$ReleaseDirectory)
$ErrorActionPreference = 'Stop'
$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $ReleaseDirectory) {
    $version = (Get-Content -LiteralPath (Join-Path $project 'mod.json') -Raw | ConvertFrom-Json).version
    $ReleaseDirectory = Join-Path $project ('dist\' + $version)
}
$zip = Get-ChildItem -LiteralPath $ReleaseDirectory -Filter '*-Server-Windows.zip' | Select-Object -First 1
if (-not $zip) { throw 'Build the release first.' }
try { $existing = Invoke-RestMethod -Uri http://127.0.0.1:27068/health -UseBasicParsing -TimeoutSec 1 } catch { $existing = $null }
if ($existing) { throw 'Stop the normal trainer before this smoke test.' }
$smokeRoot = Join-Path $project ('.runtime\release smoke ' + [DateTime]::UtcNow.Ticks)
Expand-Archive -LiteralPath $zip.FullName -DestinationPath $smokeRoot
$candidateRoot = Join-Path $smokeRoot 'Counterspell-Trainer'
$priorPath = $env:PATH
try {
    # The extracted player package must work without a development toolchain.
    $env:PATH = "$env:SystemRoot\System32;$env:SystemRoot"
    if (Get-Command node.exe -ErrorAction SilentlyContinue) { throw 'Node is still on the test PATH.' }
    & (Join-Path $candidateRoot 'Start-Server.ps1')
    $health = Invoke-RestMethod -Uri http://127.0.0.1:27068/health -TimeoutSec 3 -UseBasicParsing
    if (-not $health.ready -or $health.root -ne $candidateRoot -or $health.port -ne 27067) { throw 'Wrong or unavailable server.' }
    $firstPid = $health.serverPid
    & (Join-Path $candidateRoot 'Start-Server.ps1')
    $again = Invoke-RestMethod -Uri http://127.0.0.1:27068/health -TimeoutSec 3 -UseBasicParsing
    if ($again.serverPid -ne $firstPid) { throw 'Repeated start created a duplicate server.' }
    try {
        Invoke-WebRequest -Uri http://127.0.0.1:27068/stop -Method Post -UseBasicParsing -TimeoutSec 3 | Out-Null
        throw 'Unauthenticated stop was accepted.'
    } catch { if ($_.Exception.Response.StatusCode.value__ -ne 404) { throw } }
    $health = Invoke-RestMethod -Uri http://127.0.0.1:27068/health -TimeoutSec 3 -UseBasicParsing
    if (-not $health.ready) { throw 'Invalid stop changed server state.' }
    & (Join-Path $candidateRoot 'Stop-Server.ps1')
    if (Get-Process -Id $firstPid -ErrorAction SilentlyContinue) { throw 'Modlock process remained after stop.' }
    $log = [IO.File]::ReadAllText((Join-Path $candidateRoot '.runtime\server.log'))
    if ($log -notmatch 'COUNTERSPELL TRAINER 0\.2\.1' -or $log -notmatch '"ready"' -or $log -match 'Host error:') { throw 'Unexpected packaged server log.' }
    'Release smoke PASS: extracted ZIP, spaces in path, no Node/npm, native map ready, repeat start, invalid stop rejection, graceful stop.'
} finally {
    $env:PATH = $priorPath
    & (Join-Path $candidateRoot 'Stop-Server.ps1')
}
