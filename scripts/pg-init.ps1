$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'dev-env.ps1')

$repoRoot = Split-Path -Parent $PSScriptRoot
$dataRoot = Join-Path $repoRoot 'data'
$adminPasswordFile = Join-Path $repoRoot '.cache\postgres-admin-password.tmp'
$bootstrapSql = Join-Path $repoRoot '.cache\postgres-bootstrap.sql'
$localEnvironment = Join-Path $dataRoot 'local-env.ps1'

if (Test-Path -LiteralPath (Join-Path $env:PGDATA 'PG_VERSION')) {
    throw 'PostgreSQL is already initialized. This script will not reset it.'
}
if (Test-Path -LiteralPath $localEnvironment) {
    throw "Local credentials already exist at $localEnvironment; refusing to replace them."
}

New-Item -ItemType Directory -Force -Path $dataRoot,(Split-Path -Parent $adminPasswordFile) | Out-Null
$owner = [Security.Principal.WindowsIdentity]::GetCurrent().Name
foreach ($privatePath in @($dataRoot,(Split-Path -Parent $adminPasswordFile))) {
    icacls.exe $privatePath /inheritance:r /grant:r "$($owner):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE) { throw 'Could not protect project data.' }
}

function New-LocalPassword {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($bytes)
        return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $generator.Dispose()
    }
}

$adminPassword = New-LocalPassword
$devPassword = New-LocalPassword
$testPassword = New-LocalPassword

@"
`$env:RG_POSTGRES_ADMIN_PASSWORD = '$adminPassword'
`$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://127.0.0.1:5432/rg_dev'
`$env:SPRING_DATASOURCE_USERNAME = 'rg_dev'
`$env:SPRING_DATASOURCE_PASSWORD = '$devPassword'
`$env:RG_TEST_DATABASE_URL = 'jdbc:postgresql://127.0.0.1:5432/rg_test'
`$env:RG_TEST_DATABASE_USERNAME = 'rg_test'
`$env:RG_TEST_DATABASE_PASSWORD = '$testPassword'
"@ | Set-Content -LiteralPath $localEnvironment -Encoding ASCII

$adminPassword | Set-Content -LiteralPath $adminPasswordFile -Encoding ASCII -NoNewline
& (Join-Path $script:PostgresHome 'bin\initdb.exe') -D $env:PGDATA -U postgres --pwfile=$adminPasswordFile --auth=scram-sha-256 --encoding=UTF8 --no-locale --no-instructions
if ($LASTEXITCODE -ne 0) {
    throw 'initdb failed. The partial data folder was kept for inspection; no cleanup was attempted.'
}

@"
CREATE ROLE rg_dev LOGIN PASSWORD '$devPassword';
CREATE DATABASE rg_dev OWNER rg_dev;
CREATE ROLE rg_test LOGIN PASSWORD '$testPassword';
CREATE DATABASE rg_test OWNER rg_test;
REVOKE CONNECT ON DATABASE rg_dev, rg_test FROM PUBLIC;
GRANT CONNECT ON DATABASE rg_dev TO rg_dev;
GRANT CONNECT ON DATABASE rg_test TO rg_test;
"@ | Set-Content -LiteralPath $bootstrapSql -Encoding ASCII

& (Join-Path $PSScriptRoot 'pg-start.ps1')
$env:PGPASSWORD = $adminPassword
try {
    & (Join-Path $script:PostgresHome 'bin\psql.exe') -X -h 127.0.0.1 -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -f $bootstrapSql
    if ($LASTEXITCODE -ne 0) {
        throw 'Database role and database setup failed. The initialized cluster was kept for inspection.'
    }
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $bootstrapSql) {
        Remove-Item -LiteralPath $bootstrapSql -Force
    }
    if (Test-Path -LiteralPath $adminPasswordFile) {
        Remove-Item -LiteralPath $adminPasswordFile -Force
    }
}

Write-Host 'PostgreSQL initialized on loopback with separate rg_dev and rg_test databases.'
Write-Host 'Credentials are stored only in ignored data/local-env.ps1.'
