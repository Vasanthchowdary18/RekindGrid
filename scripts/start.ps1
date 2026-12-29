. "$PSScriptRoot\dev-env.ps1" -WithDatabase
$jar = "$RepoRoot\release\RekindGrid.jar"
if (!(Test-Path $jar)) { throw 'Run scripts\release.ps1 first.' }
if ((Get-FileHash $jar -Algorithm SHA256).Hash -ne (Get-Content "$RepoRoot\release\RekindGrid.sha256")) {
    throw 'Release checksum mismatch. Rebuild the package.'
}
pg_ctl.exe -D $env:PGDATA status | Out-Null
if ($LASTEXITCODE) { & "$PSScriptRoot\pg-start.ps1" }
java.exe "-Djava.io.tmpdir=$env:TEMP" -jar $jar --spring.profiles.active=demo
if ($LASTEXITCODE) { throw 'Server stopped unexpectedly.' }
