param([Parameter(Mandatory)][Guid]$EventId)
. "$PSScriptRoot\dev-env.ps1" -WithDatabase
$previous = $env:PGPASSWORD
try {
    $env:PGPASSWORD=$env:SPRING_DATASOURCE_PASSWORD
    $result = "UPDATE outbox SET tries=0,available_at=clock_timestamp() WHERE event_id=:'event' AND sent_at IS NULL AND available_at IS NULL AND tries>=5 RETURNING event_id;" |
        psql.exe -w -X -qAt -h 127.0.0.1 -U rg_dev -d rg_dev -v ON_ERROR_STOP=1 -v "event=$EventId"
    if ($LASTEXITCODE -or !$result) { throw 'No parked event was requeued.' }
    Write-Host "Queued event $result"
} finally {
    $env:PGPASSWORD=$previous
}
