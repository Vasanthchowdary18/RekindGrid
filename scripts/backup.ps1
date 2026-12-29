. "$PSScriptRoot\dev-env.ps1" -WithDatabase
$dir = Join-Path $RepoRoot 'data\backups'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$file = Join-Path $dir ("rg_dev-" + (Get-Date -Format 'yyyyMMdd-HHmmssfff') + '.dump')
$previous = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $env:SPRING_DATASOURCE_PASSWORD
    pg_dump.exe -h 127.0.0.1 -p 5432 -U rg_dev -d rg_dev -w -Fc -f $file
    if ($LASTEXITCODE) { throw 'Database backup failed.' }
    Write-Host "Backup saved to $file"
} finally {
    $env:PGPASSWORD = $previous
}
