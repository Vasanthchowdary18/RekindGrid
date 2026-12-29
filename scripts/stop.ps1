$jar = Join-Path (Split-Path -Parent $PSScriptRoot) 'release\RekindGrid.jar'
$processes = Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object {
    $_.CommandLine -like "*-jar $jar --spring.profiles.active=demo" -and
    $_.ExecutablePath -like "$(Split-Path -Parent $PSScriptRoot)\tools\corretto-25\*\bin\java.exe"
}
if (@($processes).Count -eq 1) {
    Stop-Process -Id $processes.ProcessId -ErrorAction Stop
    Write-Host 'Stopped the packaged RekindGrid server. PostgreSQL remains running.'
} else {
    Write-Host 'No unique packaged server found. No process was stopped.'
}
