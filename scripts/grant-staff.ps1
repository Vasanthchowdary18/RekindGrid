param([Parameter(Mandatory)][string]$Email)

. "$PSScriptRoot\dev-env.ps1" -WithDatabase
$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $env:SPRING_DATASOURCE_PASSWORD
    $normalized = $Email.Trim().ToLowerInvariant()
    $updated = "UPDATE account SET role='STAFF' WHERE email=:'email' RETURNING id;" |
        psql.exe -X -w -qAt -h 127.0.0.1 -p 5432 -U rg_dev -d rg_dev -v ON_ERROR_STOP=1 -v "email=$normalized"
    if ($LASTEXITCODE) { throw 'Could not grant staff access.' }
    if (!$updated) { throw 'No matching local account.' }
    Write-Host 'Staff access granted. Sign out and sign back in to load the new role.'
}
finally {
    $env:PGPASSWORD = $previousPassword
}
