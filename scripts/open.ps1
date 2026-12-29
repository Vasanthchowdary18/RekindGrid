param([switch]$NoBrowser)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$origin='http://127.0.0.1:8080/'
function Get-GridReady {
    try {
        $response=Invoke-WebRequest -Uri $origin -UseBasicParsing -TimeoutSec 4
        return $response.Content -like '*<title>RekindGrid*'
    } catch { return $false }
}
if (!(Get-GridReady)) {
    if (Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue) {
        throw 'Port 8080 is in use or the server is still starting. Try again shortly.'
    }
    $log=Join-Path $root ('.cache\start-'+(Get-Date -Format yyyyMMddHHmmss))
    $launcher=Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList '-NoProfile','-File',('"' + $PSScriptRoot + '\start.ps1"') -WorkingDirectory $root -RedirectStandardOutput "$log.log" -RedirectStandardError "$log.err" -PassThru
    Write-Host 'Starting RekindGrid...'
    $deadline=(Get-Date).AddMinutes(2)
    while (!(Get-GridReady)) {
        if ($launcher.HasExited -or (Get-Date) -gt $deadline) {throw "Check $log.log and $log.err"}
        Start-Sleep -Milliseconds 500
    }
}
Write-Host "RekindGrid is ready at $origin"
if (!$NoBrowser) {Start-Process -FilePath $origin}
