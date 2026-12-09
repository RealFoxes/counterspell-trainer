$ErrorActionPreference = 'Stop'
$ReleaseRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$RuntimeRoot = Join-Path $ReleaseRoot '.runtime'
function Get-ServerHealth([int]$ControlPort = 27068) {
    try { Invoke-RestMethod -Uri "http://127.0.0.1:$ControlPort/health" -TimeoutSec 2 -UseBasicParsing } catch { $null }
}
function Assert-ServerOwner($Health) {
    if ($Health -and -not [String]::Equals($Health.root, $ReleaseRoot, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Another trainer owns this port. Stop it using its own Stop-Server.cmd first.'
    }
}
