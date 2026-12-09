param([ValidateRange(1024,65535)][int]$Port = 27067, [ValidateRange(1024,65535)][int]$ControlPort = 27068)
. (Join-Path $PSScriptRoot 'Common.ps1')
New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
$encoding = New-Object Text.UTF8Encoding($false)
$log = New-Object IO.StreamWriter((Join-Path $RuntimeRoot 'server.log'), $true, $encoding)
$log.AutoFlush = $true
$listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $ControlPort)
$child = $null
$ready = $false
$failure = ''
$stopping = $false
try {
    $listener.Start()
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = Join-Path $ReleaseRoot 'runtime\modlock.exe'
    $start.Arguments = 'play "' + (Join-Path $ReleaseRoot 'mod') + '" --no-game --watch=false --json --port ' + $Port
    $start.WorkingDirectory = $ReleaseRoot
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.StandardOutputEncoding = $encoding
    $start.StandardErrorEncoding = $encoding
    $start.EnvironmentVariables['MODLOCK_NO_UPDATE_CHECK'] = '1'
    $child = New-Object Diagnostics.Process
    $child.StartInfo = $start
    if (-not $child.Start()) { throw 'Could not start Modlock.' }
    # Modlock treats stdin EOF as shutdown. Keep the pipe open until /stop.
    $stdout = $child.StandardOutput.ReadLineAsync()
    $stderr = $child.StandardError.ReadLineAsync()
    $log.WriteLine('Counterspell Trainer server host started.')
    while (-not $stopping) {
        while ($stdout -and $stdout.IsCompleted) {
            $line = $stdout.GetAwaiter().GetResult()
            if ($null -eq $line) { $stdout = $null; break }
            $log.WriteLine($line)
            if ($line -match '"ready"\s*:' -or $line -match 'server ready on dl_midtown') { $ready = $true }
            $stdout = $child.StandardOutput.ReadLineAsync()
        }
        while ($stderr -and $stderr.IsCompleted) {
            $line = $stderr.GetAwaiter().GetResult()
            if ($null -eq $line) { $stderr = $null; break }
            $log.WriteLine($line)
            $stderr = $child.StandardError.ReadLineAsync()
        }
        if ($child.HasExited) { $failure = 'Modlock exited with code ' + $child.ExitCode; throw $failure }
        if ($listener.Pending()) {
            $client = $listener.AcceptTcpClient()
            try {
                $client.ReceiveTimeout = 1000
                $client.SendTimeout = 1000
                $stream = $client.GetStream()
                $reader = New-Object IO.StreamReader($stream, $encoding, $false, 1024, $true)
                $request = $reader.ReadLine()
                $headers = @{}
                $bytesRead = 0
                while ($null -ne ($line = $reader.ReadLine()) -and $line -ne '') {
                    $bytesRead += $line.Length
                    if ($bytesRead -gt 8192) { throw 'Request headers are too large.' }
                    $parts = $line -split ':', 2
                    if ($parts.Count -eq 2) { $headers[$parts[0].Trim()] = $parts[1].Trim() }
                }
                $status = '200 OK'
                if ($request -match '^GET /health HTTP/1\.[01]$') {
                    $body = @{ ready = $ready; failure = $failure; root = $ReleaseRoot; pid = $PID; serverPid = $child.Id; port = $Port } | ConvertTo-Json -Compress
                } elseif ($request -match '^POST /stop HTTP/1\.[01]$' -and $headers['X-Trainer-Control'] -eq 'stop') {
                    $stopping = $true
                    $body = '{"stopping":true}'
                } else { $status = '404 Not Found'; $body = '{}' }
                $payload = $encoding.GetBytes($body)
                $head = $encoding.GetBytes("HTTP/1.1 $status`r`nContent-Type: application/json; charset=utf-8`r`nContent-Length: $($payload.Length)`r`nConnection: close`r`n`r`n")
                $stream.Write($head, 0, $head.Length)
                $stream.Write($payload, 0, $payload.Length)
                $stream.Flush()
            } catch { $log.WriteLine('Control request: ' + $_.Exception.Message) }
            finally { $client.Close() }
        }
        Start-Sleep -Milliseconds 40
    }
} catch { $log.WriteLine('Host error: ' + $_.Exception.Message); exit 1 }
finally {
    $listener.Stop()
    if ($child -and -not $child.HasExited) {
        $child.StandardInput.Close()
        if (-not $child.WaitForExit(5000)) { $child.Kill(); $child.WaitForExit(2000) | Out-Null }
    }
    $log.WriteLine('Counterspell Trainer server host stopped.')
    $log.Dispose()
}
