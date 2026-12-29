$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'dev-env.ps1')

$repoRoot = Split-Path -Parent $PSScriptRoot
$logDirectory = Join-Path $repoRoot 'data\logs'
$logFile = Join-Path $logDirectory 'postgres.log'
$pgCtl = Join-Path $repoRoot 'tools\postgresql-17.12\pgsql\bin\pg_ctl.exe'

if (-not (Test-Path -LiteralPath (Join-Path $env:PGDATA 'PG_VERSION'))) {
    throw "PostgreSQL data is not initialized. Run scripts/pg-init.ps1 first."
}

New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null
& $pgCtl -D $env:PGDATA -l $logFile -o '-c listen_addresses=127.0.0.1 -p 5432' start
if ($LASTEXITCODE -ne 0) {
    throw "PostgreSQL failed to start. Check $logFile"
}
