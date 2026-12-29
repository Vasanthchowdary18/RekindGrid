param([switch]$Rebuild)
. "$PSScriptRoot\dev-env.ps1" -WithDatabase
pg_ctl.exe -D $env:PGDATA status | Out-Null
if ($LASTEXITCODE) { & "$PSScriptRoot\pg-start.ps1" }
Set-Location "$RepoRoot\server"
$jar = 'target\rg-1.0\rekindgrid-1.0.0.jar'
if ($Rebuild -or !(Test-Path $jar)) {
    .\mvnw.cmd package '-Dmaven.test.skip=true'
    if ($LASTEXITCODE) { throw 'Server packaging failed' }
}
java.exe "-Djava.io.tmpdir=$env:TEMP" -jar $jar --spring.profiles.active=demo
