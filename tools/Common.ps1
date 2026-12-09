$ErrorActionPreference = 'Stop'
$TrainerRoot = Split-Path -Parent $PSScriptRoot
$TrainerRuntime = Join-Path $TrainerRoot '.runtime'
function Get-TrainerTools {
    New-Item -ItemType Directory -Force -Path $TrainerRuntime | Out-Null
    $toolCandidates = @((Join-Path $TrainerRoot 'node_modules\@modlock\win32-x64\bin\modlock.exe'))
    $modlockPath = $toolCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $modlockPath) { throw 'Modlock missing. Run npm install in the trainer folder.' }
    $nodePath = (Get-Command node.exe -ErrorAction Stop).Source
    $steamPath = (Get-ItemProperty -LiteralPath 'HKCU:\Software\Valve\Steam').SteamPath
    $steamExe = Join-Path $steamPath 'steam.exe'
    $libraries = @($steamPath)
    $libraryFile = Join-Path $steamPath 'steamapps\libraryfolders.vdf'
    if (Test-Path -LiteralPath $libraryFile) {
        $libraries += [regex]::Matches([IO.File]::ReadAllText($libraryFile), '"path"\s+"([^"]+)"') | ForEach-Object { $_.Groups[1].Value.Replace('\\', '\') }
    }
    $gameDir = $libraries | ForEach-Object { Join-Path $_ 'steamapps\common\Deadlock' } | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'game\citadel\pak01_dir.vpk') } | Select-Object -First 1
    if (-not $gameDir) { throw 'Installed Deadlock not found in Steam libraries.' }
    $tools = [pscustomobject]@{ modlock = $modlockPath; node = $nodePath; steam = $steamExe; game = $gameDir }
    [IO.File]::WriteAllText((Join-Path $TrainerRuntime 'tools.json'), ($tools | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
    return $tools
}
function Get-TrainerHealth {
    try { return Invoke-RestMethod -Uri 'http://127.0.0.1:27068/health' -TimeoutSec 2 -UseBasicParsing } catch { return $null }
}
