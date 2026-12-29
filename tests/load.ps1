. "$PSScriptRoot\env.ps1"
$k6 = Join-Path $RepoRoot 'tools\k6-v2.4.0-windows-amd64\k6.exe'
$env:K6_NO_USAGE_REPORT='true'
$env:K6_NO_COLOR='true'
$env:APPDATA="$RepoRoot\.cache\local"
$env:XDG_CONFIG_HOME="$RepoRoot\.cache\local"
if ((psql.exe -X -Atc "SELECT current_database()||':'||count(*) FROM device") -ne 'rg_test:24') { throw 'Requires rg_test with 24 fixtures' }
try {
    psql.exe -X -v ON_ERROR_STOP=1 -f seed-load.sql
    if ($LASTEXITCODE) {throw 'Load fixtures failed'}
    & $k6 run --quiet --no-usage-report -e WARM=yes load.js > results/warmup.txt
    & $k6 run --quiet --no-usage-report --out json=results/load.json.gz --summary-export results/metrics.json load.js > results/load.txt
    $code=$LASTEXITCODE
    Get-Content results/load.txt
    if ($code) {throw 'Load gate failed'}
} finally {
    psql.exe -X -v ON_ERROR_STOP=1 -c "DELETE FROM device WHERE current_database()='rg_test' AND id BETWEEN 100001 AND 109976 AND active_order_id IS NULL"
}
