$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'dev-env.ps1')

$repoRoot = Split-Path -Parent $PSScriptRoot
$pgCtl = Join-Path $repoRoot 'tools\postgresql-17.12\pgsql\bin\pg_ctl.exe'
if (Test-Path -LiteralPath (Join-Path $env:PGDATA 'PG_VERSION')) {
    & $pgCtl -D $env:PGDATA -m fast stop
    if ($LASTEXITCODE -ne 0) {
        throw 'PostgreSQL failed to stop cleanly.'
    }
}
