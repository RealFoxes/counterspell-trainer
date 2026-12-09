param([string]$Author = 'RealFoxes')
. (Join-Path $PSScriptRoot 'Common.ps1')
$tools = Get-TrainerTools
$manifest = Get-Content -LiteralPath (Join-Path $TrainerRoot 'mod.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($manifest.version -notmatch '^\d+\.\d+\.\d+([.-][A-Za-z0-9.-]+)?$') { throw 'Invalid release version.' }
$version = $manifest.version
$output = Join-Path $TrainerRoot ('dist\' + $version)
$work = Join-Path $TrainerRuntime ('release-stage-' + [DateTime]::UtcNow.Ticks)
$dmm = Join-Path $work 'dmm'
$server = Join-Path $work 'server\Counterspell-Trainer'
foreach ($dir in @($output, $dmm, $server, (Join-Path $server 'runtime'), (Join-Path $server 'mod'), (Join-Path $server 'licenses'), (Join-Path $dmm 'licenses'))) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
Push-Location $TrainerRoot
try {
    & $tools.modlock build --release
    if ($LASTEXITCODE -ne 0) { throw 'Modlock build failed.' }
    & (Join-Path $TrainerRoot 'node_modules\.bin\tsc.cmd') --noEmit
    if ($LASTEXITCODE -ne 0) { throw 'TypeScript checks failed.' }
    & npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
} finally { Pop-Location }
$menu = Join-Path $dmm 'counterspell_trainer_menu.vpk'
& (Join-Path $PSScriptRoot 'Build-Menu.ps1') -Stock -WorkRoot (Join-Path $work 'menu') -OutputFile $menu | Out-Null
$menuInfo = Get-Content -LiteralPath (Join-Path $work 'menu\menu-source.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $menuInfo.rendererArchive) { throw 'The official renderer is missing. Prepare it with Start-Trainer.cmd before building a release.' }
if ($menuInfo.sourceArchive -ne (Join-Path $tools.game 'game\citadel\pak01_dir.vpk')) { throw 'Public release must use the stock Escape menu.' }
$layout = [IO.File]::ReadAllText((Join-Path $work 'menu\menu-source\panorama\layout\hud_escape_menu.xml'))
if ($layout -match '(?i)qollock|qol_lock|ModSettingsBtn') { throw 'Third-party menu modifications leaked into the public package.' }
$license = Join-Path $TrainerRoot 'third_party\MODLOCK-LICENSE.txt'
if (-not (Test-Path -LiteralPath $license)) { throw 'Modlock license is missing.' }
Copy-Item -LiteralPath $license -Destination (Join-Path $server 'licenses\MODLOCK-LICENSE.txt')
Copy-Item -LiteralPath $license -Destination (Join-Path $dmm 'licenses\MODLOCK-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $TrainerRoot 'LICENSE') -Destination (Join-Path $server 'licenses\TRAINER-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $TrainerRoot 'LICENSE') -Destination (Join-Path $dmm 'licenses\TRAINER-LICENSE.txt')
Copy-Item -Path (Join-Path $TrainerRoot 'release\server\*') -Destination $server -Recurse
Copy-Item -LiteralPath (Join-Path $TrainerRoot 'release\dmm\README.txt') -Destination $dmm
Copy-Item -LiteralPath $tools.modlock -Destination (Join-Path $server 'runtime\modlock.exe')
foreach ($file in @('mod.js', 'mod.json')) { Copy-Item -LiteralPath (Join-Path $TrainerRoot ('build\' + $file)) -Destination (Join-Path $server ('mod\' + $file)) }
$utf8 = New-Object Text.UTF8Encoding($false)
$release = [ordered]@{
    name = 'Counterspell Trainer'; version = $version; author = $Author; status = 'prototype'; platform = 'windows-x64';
    gameBuild = '27191891'; heroes = 44; abilitySlots = 176; validatedAbilities = 11;
    modlock = @{ version = '0.1.136'; sha256 = (Get-FileHash -LiteralPath $tools.modlock -Algorithm SHA256).Hash.ToLowerInvariant(); upstream = 'https://github.com/paralin/modlock' };
    components = @('DMM menu addon', 'Required local server companion'); requiresNode = $false; automaticServerStartFromDmm = $false
}
[IO.File]::WriteAllText((Join-Path $server 'release.json'), ($release | ConvertTo-Json -Depth 5), $utf8)
$dmmZip = Join-Path $output "Counterspell-Trainer-$version-DMM.zip"
$serverZip = Join-Path $output "Counterspell-Trainer-$version-Server-Windows.zip"
Compress-Archive -Path (Join-Path $dmm '*') -DestinationPath $dmmZip -CompressionLevel Optimal -Force
Compress-Archive -LiteralPath $server -DestinationPath $serverZip -CompressionLevel Optimal -Force
Copy-Item -Path (Join-Path $TrainerRoot 'release\publication\*') -Destination $output -Force
$release['files'] = @($dmmZip, $serverZip) | ForEach-Object { @{ name = [IO.Path]::GetFileName($_); bytes = (Get-Item -LiteralPath $_).Length; sha256 = (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash.ToLowerInvariant() } }
[IO.File]::WriteAllText((Join-Path $output 'release.json'), ($release | ConvertTo-Json -Depth 6), $utf8)
$sums = ($release.files | ForEach-Object { $_.sha256 + '  ' + $_.name }) -join "`n"
[IO.File]::WriteAllText((Join-Path $output 'SHA256SUMS.txt'), ($sums + "`n"), $utf8)
# Keep private staging metadata outside the publishable directory.
[IO.File]::WriteAllText((Join-Path $TrainerRuntime 'release-last.json'), (@{ version = $version; stage = $work; output = $output } | ConvertTo-Json), $utf8)
Write-Host "Release prepared in $output"
